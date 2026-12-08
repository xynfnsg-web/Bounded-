const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_FILE = path.join(__dirname, 'activities.json');

function loadData() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const raw = fs.readFileSync(DATA_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            return {
                activities: Array.isArray(parsed.activities) ? parsed.activities : [],
                activeByUser: parsed.activeByUser && typeof parsed.activeByUser === 'object' ? parsed.activeByUser : {},
                syncKeys: parsed.syncKeys && typeof parsed.syncKeys === 'object' ? parsed.syncKeys : {},
                favoritesByUser: parsed.favoritesByUser && typeof parsed.favoritesByUser === 'object' ? parsed.favoritesByUser : {}
            };
        }
    } catch (err) {
        console.error('[ACTIVITIES] Failed to load activities.json:', err.message);
    }
    return {
        activities: [
            {
                id: 'lovelyshell-default',
                title: 'lovelyshell.xyz',
                type: 0, // 0=Playing, 1=Streaming, 2=Listening, 3=Watching, 5=Competing
                name: 'lovelyshell.xyz',
                details: 'Chilling in lovelyshell',
                state: 'Active chat, VC & music',
                largeImageUrl: 'https://lovelyshell.xyz/assets/owners/rori.png',
                largeImageText: 'lovelyshell',
                smallImageUrl: '',
                smallImageText: '',
                buttonLabel: 'Join Discord',
                buttonUrl: 'https://discord.gg/lovelyshell',
                showElapsed: true,
                isPublic: true,
                authorId: 'system',
                authorName: 'lovelyshell',
                authorAvatar: null,
                uses: 12,
                createdAt: Date.now()
            }
        ],
        activeByUser: {},
        syncKeys: {},
        favoritesByUser: {}
    };
}

function saveData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
        console.error('[ACTIVITIES] Failed to save activities.json:', err.message);
    }
}

function getOrCreateSyncKey(userId) {
    const data = loadData();
    if (!data.syncKeys[userId]) {
        data.syncKeys[userId] = crypto.randomBytes(16).toString('hex');
        saveData(data);
    }
    return data.syncKeys[userId];
}

function getUserIdBySyncKey(syncKey) {
    const data = loadData();
    for (const [uid, key] of Object.entries(data.syncKeys)) {
        if (key === syncKey) return uid;
    }
    return null;
}

function listActivities({ userId = null, filter = 'public', sort = 'top', search = '' } = {}) {
    const data = loadData();
    const userFavs = new Set(userId && Array.isArray(data.favoritesByUser[userId]) ? data.favoritesByUser[userId] : []);

    let list = data.activities.filter((act) => {
        if (filter === 'yours') {
            return userId && act.authorId === userId;
        }
        if (filter === 'favs') {
            return userId && userFavs.has(act.id) && (act.isPublic || act.authorId === userId);
        }
        return act.isPublic === true;
    });

    if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter((act) =>
            (act.title || '').toLowerCase().includes(q) ||
            (act.name || '').toLowerCase().includes(q) ||
            (act.details || '').toLowerCase().includes(q) ||
            (act.state || '').toLowerCase().includes(q) ||
            (act.authorName || '').toLowerCase().includes(q)
        );
    }

    const enriched = list.map((act) => {
        let favCount = 0;
        for (const favArr of Object.values(data.favoritesByUser)) {
            if (Array.isArray(favArr) && favArr.includes(act.id)) favCount++;
        }
        return {
            ...act,
            favCount,
            isFavorited: userFavs.has(act.id)
        };
    });

    if (sort === 'newest') {
        enriched.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else {
        enriched.sort((a, b) => ((b.uses || 0) + b.favCount * 2) - ((a.uses || 0) + a.favCount * 2));
    }

    return enriched;
}

function createActivity(user, payload) {
    const data = loadData();
    const cleanStr = (v, max = 128) => String(v || '').trim().slice(0, max);
    const typeNum = [0, 2, 3, 5].includes(Number(payload.type)) ? Number(payload.type) : 0;

    let buttonUrl = cleanStr(payload.buttonUrl, 256);
    if (buttonUrl && !/^https?:\/\//i.test(buttonUrl)) {
        buttonUrl = '';
    }

    let largeImageUrl = cleanStr(payload.largeImageUrl, 512);
    if (largeImageUrl && !/^https?:\/\//i.test(largeImageUrl)) {
        largeImageUrl = '';
    }

    let smallImageUrl = cleanStr(payload.smallImageUrl, 512);
    if (smallImageUrl && !/^https?:\/\//i.test(smallImageUrl)) {
        smallImageUrl = '';
    }

    const activity = {
        id: crypto.randomBytes(8).toString('hex'),
        title: cleanStr(payload.title, 60) || cleanStr(payload.name, 60) || 'Custom Activity',
        type: typeNum,
        name: cleanStr(payload.name, 128) || 'lovelyshell.xyz',
        details: cleanStr(payload.details, 128),
        state: cleanStr(payload.state, 128),
        largeImageUrl,
        largeImageText: cleanStr(payload.largeImageText, 128),
        smallImageUrl,
        smallImageText: cleanStr(payload.smallImageText, 128),
        buttonLabel: cleanStr(payload.buttonLabel, 32),
        buttonUrl,
        showElapsed: Boolean(payload.showElapsed),
        isPublic: payload.isPublic !== false,
        authorId: user.id,
        authorName: user.global_name || user.username,
        authorAvatar: user.avatar || null,
        uses: 0,
        createdAt: Date.now()
    };

    data.activities.unshift(activity);
    saveData(data);
    return { ...activity, favCount: 0, isFavorited: false };
}

function deleteActivity(id, userId) {
    const data = loadData();
    const idx = data.activities.findIndex((a) => a.id === id);
    if (idx === -1) return { ok: false, status: 404, error: 'Activity not found' };
    if (data.activities[idx].authorId !== userId) {
        return { ok: false, status: 403, error: 'You can only delete your own activities' };
    }
    data.activities.splice(idx, 1);
    for (const [uid, active] of Object.entries(data.activeByUser)) {
        if (active && active.activityId === id) {
            delete data.activeByUser[uid];
        }
    }
    saveData(data);
    return { ok: true };
}

function toggleFavorite(id, userId) {
    const data = loadData();
    const exists = data.activities.some((a) => a.id === id);
    if (!exists) return { ok: false, status: 404, error: 'Activity not found' };

    if (!Array.isArray(data.favoritesByUser[userId])) {
        data.favoritesByUser[userId] = [];
    }
    const list = data.favoritesByUser[userId];
    const idx = list.indexOf(id);
    let isFavorited;
    if (idx === -1) {
        list.push(id);
        isFavorited = true;
    } else {
        list.splice(idx, 1);
        isFavorited = false;
    }
    saveData(data);
    return { ok: true, isFavorited };
}

function useActivity(id, userId) {
    const data = loadData();
    const act = data.activities.find((a) => a.id === id);
    if (!act) return { ok: false, status: 404, error: 'Activity not found' };
    if (!act.isPublic && act.authorId !== userId) {
        return { ok: false, status: 403, error: 'This activity is private' };
    }

    act.uses = (act.uses || 0) + 1;
    data.activeByUser[userId] = {
        activityId: act.id,
        startedAt: Date.now(),
        activity: {
            type: act.type,
            name: act.name,
            details: act.details,
            state: act.state,
            largeImageUrl: act.largeImageUrl,
            largeImageText: act.largeImageText,
            smallImageUrl: act.smallImageUrl,
            smallImageText: act.smallImageText,
            buttonLabel: act.buttonLabel,
            buttonUrl: act.buttonUrl,
            showElapsed: act.showElapsed
        }
    };
    saveData(data);
    return { ok: true, active: data.activeByUser[userId], uses: act.uses };
}

function clearActiveActivity(userId) {
    const data = loadData();
    delete data.activeByUser[userId];
    saveData(data);
    return { ok: true };
}

function getActiveActivity(userId) {
    const data = loadData();
    return data.activeByUser[userId] || null;
}

module.exports = {
    getOrCreateSyncKey,
    getUserIdBySyncKey,
    listActivities,
    createActivity,
    deleteActivity,
    toggleFavorite,
    useActivity,
    clearActiveActivity,
    getActiveActivity
};
