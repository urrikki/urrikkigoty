// ===== DONNÉES =====
// games.json : les GOTY. library.json : toutes les autres listes (licences, leurs jeux, catégories).

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
export const API = isLocal ? '' : 'https://urrikkigoty-production.up.railway.app';
const RAW_PICTURES = 'https://raw.githubusercontent.com/urrikki/urrikkigoty/main/pictures/';

export const RANKS = ['S', 'A', 'B', 'C', 'D', 'E', 'F', 'NP'];
export const rankName = rank => (rank === 'NP' ? 'Non joué' : rank ? `Tier ${rank}` : 'À classer');

export const store = {
    games: [],
    library: { winners: {}, lists: [] },
    // Vrai quand les données viennent de l'API : on n'autorise aucune écriture avant.
    live: { games: false, library: false }
};

const GOTY = {
    id: 'goty',
    title: 'Game of the Year',
    nav: 'GOTY',
    theme: 'goty',
    intro: "Je joue à tous les nominés et gagnants du jeu de l'année, puis je les classe."
};

export const getList = id => (id === 'goty' ? GOTY : store.library.lists.find(l => l.id === id));
export const topLists = () => [GOTY, ...store.library.lists.filter(l => !l.parent)];

// Un élément { source: 'goty' } reprend la fiche du jeu GOTY : une seule critique à tenir à jour.
export function itemsOf(id) {
    if (id === 'goty') return store.games;
    const list = getList(id);
    if (!list) return [];
    return list.items.flatMap(item => {
        if (item.source !== 'goty') return [item];
        const game = store.games.find(g => g.name === item.name);
        if (!game) return [];
        return [{
            ...game,
            source: 'goty',
            rank: item.rank === undefined ? game.rank : item.rank,
            position: item.position ?? game.position
        }];
    });
}

const plain = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const isWinnerEntry = (winner, game) =>
    winner.picture ? winner.picture === game.picture || plain(winner.title) === plain(game.name) : plain(winner.title) === plain(game.name);

export const winnerOf = year => store.library.winners?.[year];
export function winningYear(game) {
    const entry = Object.entries(store.library.winners || {}).find(([year, w]) => year === String(game.year) && isWinnerEntry(w, game));
    return entry?.[0];
}

export function licenceOf(game) {
    return store.library.lists.find(l => l.parent && l.items.some(i => i.source === 'goty' && i.name === game.name));
}

export const slug = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function getJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

// Fichiers publiés avec le site : affichage immédiat, sans attendre le réveil de Railway.
export async function loadStatic() {
    const stamp = Date.now();
    const [games, library] = await Promise.all([
        getJson(`data/games.json?v=${stamp}`),
        getJson(`data/library.json?v=${stamp}`)
    ]);
    if (!store.live.games) store.games = games.games;
    if (!store.live.library) store.library = library;
}

// Pour savoir si la version de l'API change quelque chose à ce qui est affiché
export const snapshot = () => JSON.stringify([store.games, store.library]);

// Version de l'API, toujours à jour
export async function loadLive() {
    const [games, library] = await Promise.allSettled([getJson(`${API}/api/games`), getJson(`${API}/api/library`)]);
    if (games.value?.ok) {
        store.games = games.value.games;
        store.live.games = true;
    }
    if (library.value?.ok) {
        store.library = library.value.library;
        store.live.library = true;
    }
}

// ── Écriture (admin) ──
export async function post(path, body) {
    let res;
    try {
        res = await fetch(API + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...body, token: localStorage.getItem('adminToken') })
        });
    } catch {
        throw new Error('Serveur injoignable. Réessaie dans quelques secondes.');
    }
    const data = await res.json().catch(() => ({ ok: false, error: `Le serveur a répondu ${res.status}.` }));
    if (!data.ok) throw new Error(data.error || 'Erreur serveur.');
    if (data.games) store.games = data.games;
    if (data.library) store.library = data.library;
    return data;
}

export const canWrite = listId => store.live.games && (listId === 'goty' || store.live.library);

// ── Images : miniature, puis original, puis dépôt (image tout juste ajoutée), puis rien ──
export function pictureSources(picture, { full = false } = {}) {
    if (!picture) return [];
    if (/^(data:|https?:)/.test(picture)) return [picture];
    const file = encodeURIComponent(picture), originals = [`pictures/${file}`, RAW_PICTURES + file];
    return full ? originals : [`pictures/mini/${file}.webp`, ...originals];
}

export function setPicture(img, picture, options) {
    const sources = pictureSources(picture, options);
    if (!sources.length) { img.classList.add('no-picture'); return; }
    img.onerror = () => {
        const next = sources.shift();
        if (next) img.src = next;
        else { img.onerror = null; img.classList.add('no-picture'); img.removeAttribute('src'); }
    };
    img.src = sources.shift();
}

// ── Favoris (sur cet appareil) ──
export function favorites() {
    try { return JSON.parse(localStorage.getItem('gotyFavorites') || '[]'); } catch { return []; }
}
export function toggleFavorite(name) {
    const favs = favorites();
    const next = favs.includes(name) ? favs.filter(n => n !== name) : [...favs, name];
    localStorage.setItem('gotyFavorites', JSON.stringify(next));
    return next.includes(name);
}
