const express = require('express');
const crypto  = require('crypto');
const cors    = require('cors');
const fs      = require('fs/promises');
const path    = require('path');

const app = express();
// Les jaquettes envoyées depuis le formulaire passent en base64
app.use(express.json({ limit: '4mb' }));

// ── CORS : autorise uniquement ton domaine GitHub Pages ──
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
app.use(cors({
    origin: ALLOWED_ORIGIN,
    methods: ['POST'],
    allowedHeaders: ['Content-Type']
}));

// ── Rate limiting maison (en mémoire) ──
const attempts = new Map(); // ip → { count, blockedUntil }
const MAX_ATTEMPTS   = 5;
const BLOCK_DURATION = 15 * 60 * 1000; // 15 min

function isBlocked(ip) {
    const entry = attempts.get(ip);
    if (!entry) return false;
    if (entry.blockedUntil && Date.now() < entry.blockedUntil) return true;
    if (entry.blockedUntil && Date.now() >= entry.blockedUntil) {
        attempts.delete(ip);
        return false;
    }
    return false;
}

function registerFail(ip) {
    const entry = attempts.get(ip) || { count: 0, blockedUntil: null };
    entry.count++;
    if (entry.count >= MAX_ATTEMPTS) {
        entry.blockedUntil = Date.now() + BLOCK_DURATION;
        console.warn(`[AUTH] IP bloquée: ${ip} jusqu'à ${new Date(entry.blockedUntil).toISOString()}`);
    }
    attempts.set(ip, entry);
}

function registerSuccess(ip) {
    attempts.delete(ip);
}

// ── Hash SHA-384 ──
function sha384(str) {
    return crypto.createHash('sha384').update(str, 'utf8').digest('hex');
}

// ── POST /api/login ──
app.post('/api/login', (req, res) => {
    const ip  = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
    const pwd = req.body?.password;

    if (isBlocked(ip)) {
        const entry = attempts.get(ip);
        const remaining = Math.ceil((entry.blockedUntil - Date.now()) / 60000);
        return res.status(429).json({ ok: false, error: `Trop de tentatives. Réessaie dans ${remaining} min.` });
    }

    if (!pwd || typeof pwd !== 'string') {
        return res.status(400).json({ ok: false, error: 'Mot de passe manquant.' });
    }

    const hash = sha384(pwd);
    const expected = process.env.ADMIN_HASH;

    if (!expected) {
        console.error('[AUTH] ADMIN_HASH non défini dans les variables d\'environnement !');
        return res.status(500).json({ ok: false, error: 'Erreur serveur.' });
    }

    // Comparaison en temps constant (évite timing attacks)
    const hashBuf     = Buffer.from(hash,     'hex');
    const expectedBuf = Buffer.from(expected, 'hex');

    if (hashBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(hashBuf, expectedBuf)) {
        registerFail(ip);
        const entry = attempts.get(ip) || { count: 0 };
        const left  = MAX_ATTEMPTS - entry.count;
        return res.status(401).json({ ok: false, error: `Mot de passe incorrect. ${left} tentative${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''}.` });
    }

    registerSuccess(ip);

    // Token signé (HMAC) : payload + expiry
    const expiry  = Date.now() + 24 * 60 * 60 * 1000; // 24h
    const payload = `admin:${expiry}`;
    const secret  = process.env.TOKEN_SECRET;
    if (!secret) {
        console.error('[AUTH] TOKEN_SECRET non défini !');
        return res.status(500).json({ ok: false, error: 'Erreur serveur.' });
    }
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const token = Buffer.from(JSON.stringify({ payload, signature })).toString('base64');

    res.json({ ok: true, token, expiry });
});

// ── POST /api/verify ──
app.post('/api/verify', (req, res) => {
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ ok: false });

    try {
        const { payload, signature } = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
        const secret   = process.env.TOKEN_SECRET;
        const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');

        // Vérification signature + expiry
        const sigBuf = Buffer.from(signature, 'hex');
        const expBuf = Buffer.from(expected,  'hex');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return res.status(401).json({ ok: false, error: 'Token invalide.' });
        }

        const expiry = parseInt(payload.split(':')[1]);
        if (Date.now() > expiry) {
            return res.status(401).json({ ok: false, error: 'Session expirée.' });
        }

        res.json({ ok: true, expiry });
    } catch {
        res.status(400).json({ ok: false, error: 'Token malformé.' });
    }
});


// ═══════════════════════════════════════════
// GITHUB API — lecture/écriture de games.json
// ═══════════════════════════════════════════

const GITHUB_API   = 'https://api.github.com';
const GITHUB_REPO  = process.env.GITHUB_REPO;       // urrikki/urrikkigoty
const GITHUB_FILE  = process.env.GITHUB_FILE_PATH;  // data/games.json
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

function githubHeaders() {
    return {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json'
    };
}

// Toutes les listes autres que GOTY vivent à côté de games.json
const LIBRARY_FILE = (GITHUB_FILE || 'data/games.json').replace(/[^/]+$/, 'library.json');

// LOCAL=1 : lit et écrit les fichiers du disque au lieu de GitHub, et sert le site.
const LOCAL      = process.env.LOCAL === '1';
const LOCAL_ROOT = process.env.LOCAL_ROOT || __dirname;
const localPath  = file => path.join(LOCAL_ROOT, file);

async function readJson(file) {
    if (LOCAL) return { sha: null, content: JSON.parse(await fs.readFile(localPath(file), 'utf8')) };
    const res = await fetch(`${GITHUB_API}/repos/${GITHUB_REPO}/contents/${file}`, { headers: githubHeaders() });
    if (!res.ok) throw new Error(`GitHub GET error: ${res.status}`);
    const data = await res.json();
    return { sha: data.sha, content: JSON.parse(Buffer.from(data.content, 'base64').toString('utf8')) };
}

async function writeContent(file, buffer, sha, message) {
    if (LOCAL) return fs.writeFile(localPath(file), buffer);
    const res = await fetch(`${GITHUB_API}/repos/${GITHUB_REPO}/contents/${file}`, {
        method: 'PUT',
        headers: githubHeaders(),
        body: JSON.stringify({ message, content: buffer.toString('base64'), ...(sha ? { sha } : {}) })
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(`GitHub PUT error: ${res.status} — ${JSON.stringify(err)}`);
    }
}

const writeJson = (file, content, sha, message) =>
    writeContent(file, Buffer.from(JSON.stringify(content, null, 2)), sha, message);

const getFileInfo = () => readJson(GITHUB_FILE || 'data/games.json');
const writeFile   = (games, sha, message) => writeJson(GITHUB_FILE || 'data/games.json', { games }, sha, message);

// Une écriture à la fois : deux enregistrements rapprochés se marcheraient dessus (SHA périmé).
let writeQueue = Promise.resolve();
function queued(handler) {
    return (req, res) => {
        writeQueue = writeQueue.then(() => handler(req, res)).catch(err => {
            console.error(`[${req.path}]`, err.message);
            res.status(err.status || 500).json({ ok: false, error: err.message });
        });
        return writeQueue;
    };
}

function httpError(status, message) {
    return Object.assign(new Error(message), { status });
}

function slugify(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Une image envoyée en base64 devient un vrai fichier de pictures/ : games.json reste léger.
async function storePicture(item) {
    const match = /^data:image\/(webp|png|jpeg);base64,(.+)$/.exec(item.picture || '');
    if (!match) return item;
    const ext  = match[1] === 'jpeg' ? 'jpg' : match[1];
    const name = `${slugify(item.name) || 'jeu'}-${Date.now()}.${ext}`;
    await writeContent(`pictures/${name}`, Buffer.from(match[2], 'base64'), null, `🖼️ Jaquette : ${item.name}`);
    return { ...item, picture: name };
}

// Middleware : vérifie que la requête vient d'un admin authentifié
function requireAdmin(req, res, next) {
    const { token } = req.body || {};
    if (!token) return res.status(401).json({ ok: false, error: 'Token manquant.' });
    try {
        const { payload, signature } = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
        const secret   = process.env.TOKEN_SECRET;
        const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
        const sigBuf   = Buffer.from(signature, 'hex');
        const expBuf   = Buffer.from(expected,  'hex');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return res.status(401).json({ ok: false, error: 'Token invalide.' });
        }
        const expiry = parseInt(payload.split(':')[1]);
        if (Date.now() > expiry) return res.status(401).json({ ok: false, error: 'Session expirée.' });
        next();
    } catch {
        res.status(400).json({ ok: false, error: 'Token malformé.' });
    }
}

// ── GET /api/games — lire games.json depuis GitHub ──
app.get('/api/games', async (req, res) => {
    try {
        const { content } = await getFileInfo();
        res.json({ ok: true, games: content.games || [] });
    } catch (err) {
        console.error('[GAMES] Erreur lecture:', err.message);
        res.status(500).json({ ok: false, error: err.message });
    }
});

// ── POST /api/games/add — ajouter un jeu ──
app.post('/api/games/add', requireAdmin, queued(async (req, res) => {
    try {
        const game = req.body.game;
        if (!game?.name || !game?.year || !game?.rank) {
            return res.status(400).json({ ok: false, error: 'Données incomplètes.' });
        }
        const { sha, content } = await getFileInfo();
        const games = content.games || [];
        if (games.some(g => g.name.toLowerCase() === game.name.toLowerCase())) {
            return res.status(409).json({ ok: false, error: 'Ce jeu existe déjà.' });
        }
        games.push(await storePicture(game));
        await writeFile(games, sha, `➕ Ajout : ${game.name}`);
        res.json({ ok: true, games });
    } catch (err) {
        console.error('[GAMES] Erreur ajout:', err.message);
        res.status(500).json({ ok: false, error: err.message });
    }
}));

// ── POST /api/games/update — modifier un jeu ──
app.post('/api/games/update', requireAdmin, queued(async (req, res) => {
    try {
        const { originalName, game } = req.body;
        const { sha, content } = await getFileInfo();
        const games = content.games || [];
        const idx = games.findIndex(g => g.name === originalName);
        if (idx === -1) return res.status(404).json({ ok: false, error: 'Jeu introuvable.' });
        if (games.some((g, i) => i !== idx && sameName(g.name, game.name))) {
            return res.status(409).json({ ok: false, error: 'Un autre jeu porte déjà ce nom.' });
        }
        // Fusion : le formulaire n'envoie pas la position, il ne faut pas la perdre
        games[idx] = { ...games[idx], ...await storePicture(game) };
        await writeFile(games, sha, `✏️ Modif : ${game.name}`);
        if (game.name !== originalName) {
            // Le jeu est déjà enregistré : un échec ici ne doit pas passer pour un échec du formulaire
            await renameSource(originalName, game.name).catch(err => console.error('[LIBRARY] Renommage non reporté:', err.message));
        }
        res.json({ ok: true, games });
    } catch (err) {
        console.error('[GAMES] Erreur modif:', err.message);
        res.status(500).json({ ok: false, error: err.message });
    }
}));

// ── POST /api/games/delete — supprimer un jeu ──
app.post('/api/games/delete', requireAdmin, queued(async (req, res) => {
    try {
        const { name } = req.body;
        const { sha, content } = await getFileInfo();
        const games = (content.games || []).filter(g => g.name !== name);
        await writeFile(games, sha, `🗑️ Suppression : ${name}`);
        const library = await removeSource(name).catch(err => console.error('[LIBRARY] Références non retirées:', err.message));
        res.json({ ok: true, games, library });
    } catch (err) {
        console.error('[GAMES] Erreur suppression:', err.message);
        res.status(500).json({ ok: false, error: err.message });
    }
}));


// ── POST /api/games/reorder — sauvegarder le nouvel ordre ──
app.post('/api/games/reorder', requireAdmin, queued(async (req, res) => {
    try {
        const { games } = req.body;
        if (!Array.isArray(games)) {
            return res.status(400).json({ ok: false, error: 'Format invalide.' });
        }
        const { sha, content } = await getFileInfo();
        const current = content.games || [];
        const place = new Map(games.map(g => [g?.name, g]));
        if (current.some(g => !place.has(g.name))) {
            return res.status(409).json({ ok: false, error: 'La liste a changé entre-temps. Recharge la page.' });
        }
        // Seuls le tier et la position changent : un onglet périmé n'écrase aucune critique
        const merged = current.map(g => ({ ...g, rank: place.get(g.name).rank, position: place.get(g.name).position }));
        if (merged.some(g => !RANKS.includes(g.rank))) return res.status(400).json({ ok: false, error: 'Tier inconnu.' });
        merged.sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || a.position - b.position);
        await writeFile(merged, sha, '↕️ Réordonnancement de la tier list');
        res.json({ ok: true, games: merged });
    } catch (err) {
        console.error('[REORDER] Erreur:', err.message);
        res.status(500).json({ ok: false, error: err.message });
    }
}));

// ═══════════════════════════════════════════
// AUTRES LISTES — licences, leurs jeux, catégories (library.json)
// ═══════════════════════════════════════════

const ITEM_FIELDS = ['name', 'year', 'rank', 'picture', 'review', 'position', 'list', 'source'];
const RANKS = ['S', 'A', 'B', 'C', 'D', 'E', 'F', 'NP'];

function cleanItem(raw) {
    const item = {};
    for (const key of ITEM_FIELDS) if (raw?.[key] !== undefined) item[key] = raw[key];
    if (typeof item.name !== 'string' || !item.name.trim()) throw httpError(400, 'Nom manquant.');
    if (item.rank != null && !RANKS.includes(item.rank)) throw httpError(400, 'Tier inconnu.');
    return item;
}

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// Lit la bibliothèque, laisse `change` la modifier, puis l'enregistre avec le message rendu.
async function editLibrary(change) {
    const { sha, content } = await readJson(LIBRARY_FILE);
    const message = await change(content);
    if (message) await writeJson(LIBRARY_FILE, content, sha, message);
    return content;
}

function findList(library, id) {
    const list = library.lists.find(l => l.id === id);
    if (!list) throw httpError(404, 'Liste introuvable.');
    return list;
}

// Un jeu GOTY renommé garde sa place dans les licences qui le reprennent.
async function renameSource(from, to) {
    await editLibrary(library => {
        const refs = library.lists.flatMap(l => l.items).filter(i => i.source === 'goty' && i.name === from);
        refs.forEach(i => { i.name = to; });
        return refs.length ? `✏️ Renommage : ${to}` : null;
    });
}

// Un GOTY supprimé disparaît aussi des listes qui le reprennent.
function removeSource(name) {
    return editLibrary(library => {
        const isRef = i => i.source === 'goty' && i.name === name;
        const touched = library.lists.filter(l => l.items.some(isRef));
        touched.forEach(l => { l.items = l.items.filter(i => !isRef(i)); });
        return touched.length ? `🗑️ Suppression : ${name}` : null;
    });
}

function newList(library, { title, theme, color, parent }) {
    const id = slugify(title);
    if (!id) throw httpError(400, 'Nom invalide.');
    if (id === 'goty' || library.lists.some(l => l.id === id)) throw httpError(409, 'Cette liste existe déjà.');
    const list = { id, title, theme: theme || 'libre', items: [] };
    if (parent) list.parent = parent;
    if (/^#[0-9a-f]{6}$/i.test(color || '')) list.color = color;
    library.lists.push(list);
    return list;
}

app.get('/api/library', async (req, res) => {
    try {
        const { content } = await readJson(LIBRARY_FILE);
        res.json({ ok: true, library: content });
    } catch (err) {
        console.error('[LIBRARY] Erreur lecture:', err.message);
        res.status(500).json({ ok: false, error: err.message });
    }
});

app.post('/api/lists/create', requireAdmin, queued(async (req, res) => {
    const title = String(req.body.title || '').trim();
    const library = await editLibrary(lib => {
        newList(lib, { title, theme: req.body.theme, color: req.body.color });
        return `➕ Catégorie : ${title}`;
    });
    res.json({ ok: true, library });
}));

app.post('/api/lists/delete', requireAdmin, queued(async (req, res) => {
    const library = await editLibrary(lib => {
        const list = findList(lib, req.body.listId);
        if (list.items.length) throw httpError(409, 'Vide la catégorie avant de la supprimer.');
        if (list.parent || list.type === 'licences') throw httpError(400, 'Cette liste ne se supprime pas ici.');
        lib.lists = lib.lists.filter(l => l !== list);
        return `🗑️ Catégorie : ${list.title}`;
    });
    res.json({ ok: true, library });
}));

app.post('/api/lists/items/add', requireAdmin, queued(async (req, res) => {
    const library = await editLibrary(async lib => {
        const list = findList(lib, req.body.listId);
        let item = cleanItem(req.body.item);
        if (list.items.some(i => sameName(i.name, item.name))) throw httpError(409, 'Ce nom est déjà dans la liste.');
        if (list.type === 'licences') {
            item.list = newList(lib, { title: item.name, theme: req.body.theme, color: req.body.color, parent: list.id }).id;
        }
        if (!item.source) item = await storePicture(item);
        list.items.push(item);
        return `➕ Ajout : ${item.name} (${list.title})`;
    });
    res.json({ ok: true, library });
}));

app.post('/api/lists/items/update', requireAdmin, queued(async (req, res) => {
    const library = await editLibrary(async lib => {
        const list = findList(lib, req.body.listId);
        const idx = list.items.findIndex(i => i.name === req.body.originalName);
        if (idx === -1) throw httpError(404, 'Introuvable dans cette liste.');
        const item = cleanItem(req.body.item);
        if (list.items.some((i, n) => n !== idx && sameName(i.name, item.name))) throw httpError(409, 'Ce nom est déjà dans la liste.');
        const stored = await storePicture(item);
        list.items[idx] = { ...list.items[idx], ...stored };
        if (list.items[idx].list) {
            const child = findList(lib, list.items[idx].list);
            child.title = item.name;
            if (req.body.theme) child.theme = req.body.theme;
            if (/^#[0-9a-f]{6}$/i.test(req.body.color || '')) child.color = req.body.color;
            if (child.theme !== 'libre') delete child.color;
        }
        return `✏️ Modif : ${item.name} (${list.title})`;
    });
    res.json({ ok: true, library });
}));

app.post('/api/lists/items/delete', requireAdmin, queued(async (req, res) => {
    const library = await editLibrary(lib => {
        const list = findList(lib, req.body.listId);
        const item = list.items.find(i => i.name === req.body.name);
        if (!item) throw httpError(404, 'Introuvable dans cette liste.');
        if (item.list) {
            const child = findList(lib, item.list);
            if (child.items.some(i => !i.source)) throw httpError(409, 'Cette licence contient encore des jeux notés. Supprime-les avant.');
            lib.lists = lib.lists.filter(l => l !== child);
        }
        list.items = list.items.filter(i => i !== item);
        return `🗑️ Suppression : ${item.name} (${list.title})`;
    });
    res.json({ ok: true, library });
}));

// Reçoit seulement { name, rank, position } : le reste de chaque fiche ne bouge pas.
app.post('/api/lists/reorder', requireAdmin, queued(async (req, res) => {
    if (!Array.isArray(req.body.order)) throw httpError(400, 'Format invalide.');
    const library = await editLibrary(lib => {
        const list = findList(lib, req.body.listId);
        for (const { name, rank, position } of req.body.order) {
            if (rank != null && !RANKS.includes(rank)) throw httpError(400, 'Tier inconnu.');
            const item = list.items.find(i => i.name === name);
            if (!item) continue;
            item.position = position;
            // Sans rank : un jeu repris des GOTY continue de suivre sa note d'origine
            if (rank === undefined) delete item.rank;
            else item.rank = rank;
        }
        return `↕️ Réordonnancement : ${list.title}`;
    });
    res.json({ ok: true, library });
}));

if (LOCAL) app.use(express.static(LOCAL_ROOT, { dotfiles: 'ignore' }));

// ── Health check ──
app.get('/health', (_, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, LOCAL ? '127.0.0.1' : undefined, () => console.log(`[AUTH] Serveur démarré sur le port ${PORT}`));