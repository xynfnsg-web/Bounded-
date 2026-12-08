const express = require('express');
const path = require('path');
const crypto = require('crypto');
const activities = require('./activities');

function formatUptime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    if (m > 0) parts.push(`${m}m`);
    if (sec > 0 || parts.length === 0) parts.push(`${sec}s`);
    return parts.join(' ');
}

function getSessionSecret() {
    if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
    const seed = process.env.DISCORD_CLIENT_SECRET || process.env.DISCORD_TOKEN || 'lovelyshell-bounded-secret';
    return crypto.createHash('sha256').update(seed).digest('hex');
}

function signToken(payloadObj) {
    const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
    const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
    return `${payload}.${sig}`;
}

function verifyToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
        const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (parsed.exp && Date.now() > parsed.exp) return null;
        return parsed;
    } catch {
        return null;
    }
}

function extractUser(req) {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    return verifyToken(token);
}

function requireAuth(req, res, next) {
    const user = extractUser(req);
    if (!user) {
        return res.status(401).json({ error: 'Unauthorized. Please log in with Discord.' });
    }
    req.user = user;
    next();
}

function getBaseUrl(req) {
    if (process.env.PUBLIC_BOT_URL) return process.env.PUBLIC_BOT_URL.replace(/\/$/, '');
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.get('host');
    return `${proto}://${host}`;
}

function isAllowedRedirect(url) {
    if (!url) return false;
    try {
        const u = new URL(url);
        const allowedHosts = new Set([
            'lovelyshell.xyz',
            'www.lovelyshell.xyz',
            'localhost',
            '127.0.0.1'
        ]);
        return allowedHosts.has(u.hostname) || u.hostname.endsWith('.vercel.app');
    } catch {
        return false;
    }
}

function startWebServer(client) {
    const app = express();
    const PORT = process.env.PORT || (process.env.SPACE_ID ? 7860 : 3000);
    const HOST = '0.0.0.0';

    app.use(express.json({ limit: '256kb' }));

    // CORS for lovelyshell.xyz and local development
    app.use((req, res, next) => {
        const origin = req.headers.origin;
        if (origin) {
            res.setHeader('Access-Control-Allow-Origin', origin);
            res.setHeader('Vary', 'Origin');
        } else {
            res.setHeader('Access-Control-Allow-Origin', '*');
        }
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
        next();
    });

    // Serve static frontend
    const publicDir = path.join(__dirname, 'public');
    app.use(express.static(publicDir));

    // Health check endpoint (for Render, UptimeRobot, BetterStack)
    app.get('/health', (req, res) => {
        const isReady = client && typeof client.isReady === 'function' ? client.isReady() : false;
        res.status(200).json({
            status: 'healthy',
            service: 'bounded-discord-bot',
            botOnline: isReady,
            botTag: client?.user?.tag || null,
            botId: client?.user?.id || null,
            guilds: client?.guilds?.cache?.size || 0,
            uptimeSeconds: Math.floor(process.uptime()),
            uptimeFormatted: formatUptime(process.uptime()),
            timestamp: Date.now()
        });
    });

    // Quick ping endpoint
    app.get('/ping', (req, res) => {
        res.status(200).send('pong');
    });

    // Live statistics API for the website dashboard
    app.get('/api/stats', (req, res) => {
        let totalMembers = 0;
        let guildsCount = 0;
        let ping = 0;

        if (client && client.guilds && client.guilds.cache) {
            guildsCount = client.guilds.cache.size;
            totalMembers = client.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0);
            ping = Math.round(client.ws?.ping || 0);
        }

        res.json({
            online: true,
            guilds: guildsCount,
            members: totalMembers,
            ping: ping,
            uptime: process.uptime(),
            uptimeFormatted: formatUptime(process.uptime()),
            bot: client?.user ? {
                id: client.user.id,
                tag: client.user.tag,
                username: client.user.username,
                avatarUrl: client.user.displayAvatarURL ? client.user.displayAvatarURL() : null
            } : null
        });
    });

    // ----------------- DISCORD OAUTH2 (LINKED TO BOUNDED BOT) -----------------
    app.get('/api/auth/discord', (req, res) => {
        const clientId = process.env.DISCORD_CLIENT_ID || client?.user?.id;
        if (!clientId) {
            return res.status(503).send('Discord bot is still starting up. Please try again in a moment.');
        }

        const returnTo = isAllowedRedirect(req.query.return_to)
            ? req.query.return_to
            : (process.env.LOVELYSHELL_URL || 'https://lovelyshell.xyz');

        const redirectUri = `${getBaseUrl(req)}/api/auth/callback`;
        const state = signToken({ returnTo, exp: Date.now() + 10 * 60 * 1000 });

        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: 'identify rpc rpc.activities.write',
            state
        });

        res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
    });

    app.get('/api/auth/callback', async (req, res) => {
        const { code, state, error } = req.query;
        const stateData = verifyToken(state);
        const returnTo = (stateData && isAllowedRedirect(stateData.returnTo))
            ? stateData.returnTo
            : (process.env.LOVELYSHELL_URL || 'https://lovelyshell.xyz');

        if (error || !code) {
            return res.redirect(`${returnTo}#auth_error=${encodeURIComponent(error || 'cancelled')}`);
        }

        const clientId = process.env.DISCORD_CLIENT_ID || client?.user?.id;
        const clientSecret = process.env.DISCORD_CLIENT_SECRET;
        if (!clientId || !clientSecret) {
            return res.redirect(`${returnTo}#auth_error=${encodeURIComponent('missing_client_secret')}`);
        }

        const redirectUri = `${getBaseUrl(req)}/api/auth/callback`;

        try {
            const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    client_id: clientId,
                    client_secret: clientSecret,
                    grant_type: 'authorization_code',
                    code: String(code),
                    redirect_uri: redirectUri
                })
            });

            if (!tokenRes.ok) {
                const text = await tokenRes.text();
                console.error('[OAUTH] Token exchange failed:', text);
                return res.redirect(`${returnTo}#auth_error=token_exchange_failed`);
            }

            const tokenData = await tokenRes.json();
            const userRes = await fetch('https://discord.com/api/users/@me', {
                headers: { Authorization: `Bearer ${tokenData.access_token}` }
            });

            if (!userRes.ok) {
                return res.redirect(`${returnTo}#auth_error=user_fetch_failed`);
            }

            const discordUser = await userRes.json();
            const avatarUrl = discordUser.avatar
                ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.${discordUser.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128`
                : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(discordUser.id) >> 22n) % 6}.png`;

            const sessionUser = {
                id: discordUser.id,
                username: discordUser.username,
                global_name: discordUser.global_name || discordUser.username,
                avatar: avatarUrl,
                exp: Date.now() + 30 * 24 * 60 * 60 * 1000
            };

            const sessionToken = signToken(sessionUser);
            const cleanReturn = returnTo.split('#')[0];
            res.redirect(`${cleanReturn}#auth_token=${encodeURIComponent(sessionToken)}`);
        } catch (err) {
            console.error('[OAUTH] Callback error:', err);
            res.redirect(`${returnTo}#auth_error=server_error`);
        }
    });

    app.get('/api/auth/me', requireAuth, (req, res) => {
        const syncKey = activities.getOrCreateSyncKey(req.user.id);
        const active = activities.getActiveActivity(req.user.id);
        res.json({
            user: {
                id: req.user.id,
                username: req.user.username,
                global_name: req.user.global_name,
                avatar: req.user.avatar
            },
            syncKey,
            activeActivity: active,
            botId: process.env.DISCORD_CLIENT_ID || client?.user?.id || null
        });
    });

    // ----------------- CUSTOM ACTIVITIES API -----------------
    app.get('/api/activities', (req, res) => {
        const user = extractUser(req);
        const filter = ['public', 'yours', 'favs'].includes(req.query.filter) ? req.query.filter : 'public';
        const sort = req.query.sort === 'newest' ? 'newest' : 'top';
        const search = typeof req.query.q === 'string' ? req.query.q : '';
        const list = activities.listActivities({
            userId: user ? user.id : null,
            filter,
            sort,
            search
        });
        res.json({ activities: list });
    });

    app.post('/api/activities', requireAuth, (req, res) => {
        const created = activities.createActivity(req.user, req.body || {});
        res.status(201).json({ activity: created });
    });

    app.delete('/api/activities/:id', requireAuth, (req, res) => {
        const result = activities.deleteActivity(req.params.id, req.user.id);
        if (!result.ok) return res.status(result.status).json({ error: result.error });
        res.json({ ok: true });
    });

    app.post('/api/activities/:id/favorite', requireAuth, (req, res) => {
        const result = activities.toggleFavorite(req.params.id, req.user.id);
        if (!result.ok) return res.status(result.status).json({ error: result.error });
        res.json(result);
    });

    app.post('/api/activities/:id/use', requireAuth, (req, res) => {
        const result = activities.useActivity(req.params.id, req.user.id);
        if (!result.ok) return res.status(result.status).json({ error: result.error });
        res.json(result);
    });

    app.post('/api/activities/clear', requireAuth, (req, res) => {
        activities.clearActiveActivity(req.user.id);
        res.json({ ok: true });
    });

    app.get('/api/activities/active', requireAuth, (req, res) => {
        res.json({ active: activities.getActiveActivity(req.user.id) });
    });

    // ----------------- DISCORD LOCAL RPC SYNC BRIDGE -----------------
    app.get('/api/rpc/poll/:syncKey', (req, res) => {
        const userId = activities.getUserIdBySyncKey(req.params.syncKey);
        if (!userId) return res.status(404).json({ error: 'Invalid sync key' });
        const active = activities.getActiveActivity(userId);
        res.json({
            clientId: process.env.DISCORD_CLIENT_ID || client?.user?.id || null,
            active
        });
    });

    app.get('/api/rpc/client.js', (req, res) => {
        const baseUrl = getBaseUrl(req);
        const script = `#!/usr/bin/env node
// lovelyshell x bounded Discord Rich Presence Sync
// Zero dependencies! Run with: node lovelyshell-rpc.js YOUR_SYNC_KEY
const net = require('net');
const os = require('os');
const crypto = require('crypto');

const SYNC_KEY = process.argv[2] || process.env.LOVELYSHELL_SYNC_KEY;
const API_BASE = ${JSON.stringify(baseUrl)};

if (!SYNC_KEY) {
  console.error('Usage: node lovelyshell-rpc.js <YOUR_SYNC_KEY>');
  process.exit(1);
}

let socket = null;
let connectedClientId = null;
let lastHash = '';

function encodeFrame(op, data) {
  const payload = Buffer.from(JSON.stringify(data), 'utf8');
  const header = Buffer.alloc(8);
  header.writeInt32LE(op, 0);
  header.writeInt32LE(payload.length, 4);
  return Buffer.concat([header, payload]);
}

function getIpcPath(id = 0) {
  if (os.platform() === 'win32') return '\\\\\\\\?\\\\pipe\\\\discord-ipc-' + id;
  const dir = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
  return dir + '/discord-ipc-' + id;
}

function connectDiscord(clientId) {
  return new Promise((resolve, reject) => {
    let i = 0;
    function tryNext() {
      if (i > 9) return reject(new Error('Could not find running Discord Desktop client'));
      const sock = net.createConnection(getIpcPath(i++));
      sock.once('connect', () => {
        sock.write(encodeFrame(0, { v: 1, client_id: clientId }));
        sock.once('data', () => resolve(sock));
      });
      sock.once('error', () => {
        sock.destroy();
        tryNext();
      });
    }
    tryNext();
  });
}

async function syncOnce() {
  try {
    const res = await fetch(API_BASE + '/api/rpc/poll/' + encodeURIComponent(SYNC_KEY));
    if (!res.ok) return;
    const data = await res.json();
    if (!data.clientId) return;

    if (!socket || connectedClientId !== data.clientId) {
      if (socket) socket.destroy();
      socket = await connectDiscord(data.clientId);
      connectedClientId = data.clientId;
      lastHash = '';
      console.log('[lovelyshell] Connected to Discord Desktop RPC!');
      socket.on('close', () => { socket = null; lastHash = ''; });
    }

    const hash = JSON.stringify(data.active || null);
    if (hash === lastHash) return;
    lastHash = hash;

    let activityPayload = null;
    if (data.active && data.active.activity) {
      const a = data.active.activity;
      activityPayload = {
        type: a.type || 0,
        details: a.details || a.name || undefined,
        state: a.state || undefined
      };
      if (a.showElapsed) {
        activityPayload.timestamps = { start: Math.floor((data.active.startedAt || Date.now()) / 1000) };
      }
      if (a.largeImageUrl || a.smallImageUrl) {
        activityPayload.assets = {};
        if (a.largeImageUrl) {
          activityPayload.assets.large_image = a.largeImageUrl;
          if (a.largeImageText) activityPayload.assets.large_text = a.largeImageText;
        }
        if (a.smallImageUrl) {
          activityPayload.assets.small_image = a.smallImageUrl;
          if (a.smallImageText) activityPayload.assets.small_text = a.smallImageText;
        }
      }
      if (a.buttonLabel && a.buttonUrl) {
        activityPayload.buttons = [{ label: a.buttonLabel, url: a.buttonUrl }];
      }
    }

    socket.write(encodeFrame(1, {
      cmd: 'SET_ACTIVITY',
      args: { pid: process.pid, activity: activityPayload },
      nonce: crypto.randomUUID()
    }));
    console.log(activityPayload ? '[lovelyshell] Updated Discord status: ' + (data.active.activity.name || 'Custom') : '[lovelyshell] Cleared Discord status');
  } catch (err) {
    console.error('[lovelyshell] Sync error:', err.message);
  }
}

console.log('[lovelyshell] Starting Discord Rich Presence sync...');
syncOnce();
setInterval(syncOnce, 8000);
`;
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="lovelyshell-rpc.js"');
        res.send(script);
    });

    // Fallback middleware serves index.html for any unmatched route
    app.use((req, res) => {
        res.sendFile(path.join(publicDir, 'index.html'));
    });

    const server = app.listen(PORT, HOST, () => {
        console.log(`\x1b[32m[WEB SERVER] Website & Health API listening on http://${HOST}:${PORT}\x1b[0m`);
        console.log(`[WEB SERVER] Render Keep-Alive endpoint available at /health`);
    });

    return server;
}

module.exports = { startWebServer };
