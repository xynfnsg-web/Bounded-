const fs = require('fs');
const path = require('path');

const CONSENT_PATH = path.join(__dirname, 'pingConsent.json');
const MIN_INTERVAL_MINUTES = 60;
const MAX_INTERVAL_MINUTES = 1440;
const MAX_PINGS_PER_SESSION = 3;
const MAX_RECENT_SESSIONS = 100;

function readDefaultInterval() {
    const raw = process.env.PING_DEFAULT_INTERVAL_MINUTES;
    if (raw === undefined || raw === '') return MIN_INTERVAL_MINUTES;

    const value = Number(raw);
    if (!Number.isInteger(value) || value < MIN_INTERVAL_MINUTES || value > MAX_INTERVAL_MINUTES) {
        throw new Error(`PING_DEFAULT_INTERVAL_MINUTES must be an integer from ${MIN_INTERVAL_MINUTES} to ${MAX_INTERVAL_MINUTES}.`);
    }
    return value;
}

const DEFAULT_INTERVAL_MINUTES = readDefaultInterval();

let consentByGuild = {};
const activeSessions = new Map();
const recentSessions = new Map();

try {
    if (fs.existsSync(CONSENT_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(CONSENT_PATH, 'utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('Expected a guild-to-user consent object.');
        }
        consentByGuild = parsed;
    }
} catch (error) {
    console.error('[PING] Failed to load pingConsent.json; all users will need to opt in again:', error);
    consentByGuild = {};
}

function sessionKey(guildId, userId) {
    return `${guildId}:${userId}`;
}

function hasConsent(guildId, userId) {
    return consentByGuild[guildId]?.[userId] === true;
}

function setConsent(guildId, userId, enabled) {
    const next = {
        ...consentByGuild,
        [guildId]: { ...(consentByGuild[guildId] || {}) }
    };

    if (enabled) {
        next[guildId][userId] = true;
    } else {
        delete next[guildId][userId];
        if (Object.keys(next[guildId]).length === 0) delete next[guildId];
    }

    fs.writeFileSync(CONSENT_PATH, JSON.stringify(next, null, 2), 'utf8');
    consentByGuild = next;
}

function saveRecentSession(session) {
    const key = sessionKey(session.guildId, session.targetUserId);
    recentSessions.delete(key);
    recentSessions.set(key, session);

    while (recentSessions.size > MAX_RECENT_SESSIONS) {
        recentSessions.delete(recentSessions.keys().next().value);
    }
}

function finishSession(session, status) {
    if (session.status !== 'active') return false;

    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    session.status = status;
    session.endedAt = Date.now();

    const key = sessionKey(session.guildId, session.targetUserId);
    if (activeSessions.get(key) === session) activeSessions.delete(key);
    saveRecentSession(session);
    return true;
}

async function deliverPing(session) {
    if (session.status !== 'active') return;

    try {
        await session.channel.send({
            content: `<@${session.targetUserId}>`,
            allowedMentions: { parse: [], users: [session.targetUserId] }
        });
    } catch (error) {
        if (finishSession(session, 'failed')) {
            console.error(`[PING] Session to ${session.targetUserId} failed:`, error);
            session.channel.send({
                content: `The opt-in reminder session for <@${session.targetUserId}> stopped after a delivery error.`,
                allowedMentions: { parse: [] }
            }).catch(reportError => console.error('[PING] Could not report delivery failure:', reportError));
        }
        return;
    }

    session.pingCount += 1;
    if (session.status !== 'active') {
        saveRecentSession(session);
        return;
    }

    if (session.pingCount >= MAX_PINGS_PER_SESSION) {
        finishSession(session, 'completed');
        return;
    }

    session.timer = setTimeout(() => {
        session.timer = null;
        deliverPing(session).catch(error => {
            if (finishSession(session, 'failed')) {
                console.error('[PING] Unexpected reminder scheduler error:', error);
            }
        });
    }, session.intervalMinutes * 60 * 1000);
}

function startSession({ guildId, targetUserId, starterUserId, channel, intervalMinutes }) {
    if (!Number.isInteger(intervalMinutes) ||
        intervalMinutes < MIN_INTERVAL_MINUTES ||
        intervalMinutes > MAX_INTERVAL_MINUTES) {
        return { ok: false, reason: 'invalid_interval' };
    }

    const key = sessionKey(guildId, targetUserId);
    if (activeSessions.has(key)) return { ok: false, reason: 'target_active' };

    const starterHasSession = [...activeSessions.values()].some(session =>
        session.guildId === guildId && session.starterUserId === starterUserId
    );
    if (starterHasSession) return { ok: false, reason: 'starter_active' };

    const session = {
        guildId,
        targetUserId,
        starterUserId,
        channel,
        intervalMinutes,
        pingCount: 0,
        status: 'active',
        startedAt: Date.now(),
        endedAt: null,
        timer: null
    };
    activeSessions.set(key, session);
    saveRecentSession(session);
    setTimeout(() => {
        deliverPing(session).catch(error => {
            if (finishSession(session, 'failed')) {
                console.error('[PING] Unexpected initial delivery error:', error);
            }
        });
    }, 0);

    return { ok: true, session };
}

function stopSessionsForUser(guildId, userId) {
    const stopped = [];
    for (const session of activeSessions.values()) {
        if (session.guildId === guildId &&
            (session.starterUserId === userId || session.targetUserId === userId) &&
            finishSession(session, 'stopped')) {
            stopped.push(session);
        }
    }
    return stopped;
}

function stopSessionsForTarget(guildId, targetUserId) {
    const session = activeSessions.get(sessionKey(guildId, targetUserId));
    if (!session || !finishSession(session, 'stopped')) return null;
    return session;
}

function getSessionsForUser(guildId, userId) {
    const sessions = new Map();
    for (const session of recentSessions.values()) {
        if (session.guildId === guildId &&
            (session.starterUserId === userId || session.targetUserId === userId)) {
            sessions.set(sessionKey(session.guildId, session.targetUserId), session);
        }
    }
    for (const session of activeSessions.values()) {
        if (session.guildId === guildId &&
            (session.starterUserId === userId || session.targetUserId === userId)) {
            sessions.set(sessionKey(session.guildId, session.targetUserId), session);
        }
    }
    return [...sessions.values()].sort((a, b) => b.startedAt - a.startedAt);
}

module.exports = {
    DEFAULT_INTERVAL_MINUTES,
    MIN_INTERVAL_MINUTES,
    MAX_INTERVAL_MINUTES,
    MAX_PINGS_PER_SESSION,
    hasConsent,
    setConsent,
    startSession,
    stopSessionsForUser,
    stopSessionsForTarget,
    getSessionsForUser
};
