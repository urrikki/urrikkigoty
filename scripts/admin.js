// ===== ADMIN : connexion, ajout, modification, glisser-déposer =====
import { $, h, toast, openPanel } from './dom.js';
import { API, RANKS, rankName, store, getList, itemsOf, post, canWrite } from './data.js';
import { THEMES } from './themes.js';

export const admin = { active: false };
let app = { render() {} };

const SORTABLE = 'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.2/Sortable.min.js';
const SORTABLE_HASH = 'sha512-TelkP3PCMJv+viMWynjKcvLsQzx6dJHvIGhfqzFtZKgAjKM1YPqcwzzDEoTc/BHjf43PcPzTQOjuTr4YdE8lNQ==';
let sortableReady = null;
let sortables = [];

// ── Session ──
export function initAdmin(callbacks) {
    app = callbacks;
    let clicks = 0;
    let timer;
    // Accès discret : trois clics sur le grand titre
    $('title').addEventListener('click', () => {
        clearTimeout(timer);
        if (++clicks === 3) { clicks = 0; if (!admin.active) openLogin(); return; }
        timer = setTimeout(() => { clicks = 0; }, 500);
    });
    restoreSession();
}

async function restoreSession() {
    const token = localStorage.getItem('adminToken');
    const expiry = Number(localStorage.getItem('adminTokenExpiry') || 0);
    if (!token || Date.now() >= expiry) return;
    try {
        const res = await fetch(`${API}/api/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });
        if ((await res.json()).ok) setAdmin(true);
        else clearSession();
    } catch {
        toast('Serveur injoignable : mode admin indisponible pour le moment.', true);
    }
}

function clearSession() {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminTokenExpiry');
}

function setAdmin(active) {
    admin.active = active;
    if (!active) clearSession();
    if (itemsOf('goty').length) app.render();
}

function openLogin() {
    const error = h('p.error', { role: 'alert' });
    const input = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
    const panel = openPanel('Accès administrateur', h('form', {
        onsubmit: async e => {
            e.preventDefault();
            error.textContent = '';
            try {
                const data = await post('/api/login', { password: input.value });
                localStorage.setItem('adminToken', data.token);
                localStorage.setItem('adminTokenExpiry', String(data.expiry));
                panel.close();
                setAdmin(true);
                toast('Mode admin activé.');
            } catch (err) {
                error.textContent = err.message;
            }
        }
    }, h('label', {}, 'Mot de passe', input), error, h('div.actions', {}, h('button.primary', { type: 'submit' }, 'Se connecter'))));
    input.focus();
}

// ── Barre d'admin ──
export function renderAdminBar(list) {
    const bar = $('adminbar');
    bar.hidden = !admin.active;
    if (!admin.active) return;
    const button = (label, onclick) => h('button', { type: 'button', onclick }, label);
    if (!canWrite(list.id)) {
        bar.replaceChildren(h('p', {}, store.live.games
            ? 'Cette liste se modifie dès que le serveur Railway sera à jour.'
            : 'Connexion au serveur en cours…'),
        button('Quitter', () => setAdmin(false)));
        return;
    }
    const isShelf = list.type === 'licences';
    const removable = list.id !== 'goty' && !list.parent && !isShelf && !list.items.length;
    bar.replaceChildren(...[
        button(isShelf ? 'Ajouter une licence' : 'Ajouter un jeu', () => openItemForm(list)),
        list.id !== 'goty' && !isShelf && button('Reprendre un GOTY', () => openSourcePicker(list)),
        isShelf && button('Modifier une licence', () => openLicencePicker(list)),
        store.live.library && button('Nouvelle catégorie', openListForm),
        removable && button('Supprimer la catégorie', () => run(() => post('/api/lists/delete', { listId: list.id }), 'Catégorie supprimée.', () => { location.hash = '#/goty'; })),
        button('Exporter', exportData),
        button('Quitter', () => setAdmin(false))
    ].filter(Boolean));
}

async function run(action, message, after = () => app.render()) {
    try {
        await action();
        $('panel').close();
        toast(message);
        after();
        return true;
    } catch (err) {
        toast(err.message, true);
        return false;
    }
}

function exportData() {
    const blob = new Blob([JSON.stringify({ games: store.games, library: store.library }, null, 2)], { type: 'application/json' });
    const link = h('a', { href: URL.createObjectURL(blob), download: `goty-export-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    URL.revokeObjectURL(link.href);
}

// ── Formulaires ──
// Réduit l'image avant l'envoi : une jaquette n'a pas besoin de dépasser 800 px de large.
async function shrink(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 800 / bitmap.width);
    const canvas = h('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL('image/webp', 0.86);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.86);
}

const field = (label, control) => h('label', {}, label, control);

function themeFields(list) {
    const theme = h('select', {}, Object.entries(THEMES).filter(([id]) => id !== 'goty')
        .map(([id, t]) => h('option', { value: id }, t.label)));
    theme.value = list?.theme || 'libre';
    const color = h('input', { type: 'color', value: list?.color || '#3a57a8' });
    const colorField = field('Couleur', color);
    const sync = () => { colorField.hidden = theme.value !== 'libre'; };
    theme.addEventListener('change', sync);
    sync();
    return { nodes: [field('Univers visuel', theme), colorField], read: () => ({ theme: theme.value, color: theme.value === 'libre' ? color.value : undefined }) };
}

export function openItemForm(list, item) {
    const isShelf = list.type === 'licences';
    // Un jeu repris des GOTY se modifie à la source : la critique est commune aux deux listes.
    const targetId = item?.source === 'goty' ? 'goty' : list.id;
    const original = targetId === 'goty' && item ? store.games.find(g => g.name === item.name) : item;

    const name = h('input', { required: true, value: original?.name || '' });
    const year = h('input', { type: 'number', min: 1950, max: 2100, required: !isShelf, value: original?.year || '' });
    const canBeUnranked = isShelf || Boolean(original && !original.rank);
    const rank = h('select', {}, (canBeUnranked ? [null, ...RANKS] : RANKS).map(r => h('option', { value: r || '' }, rankName(r))));
    rank.value = original?.rank || (canBeUnranked ? '' : 'S');
    const picture = h('input', { required: true, value: original?.picture || '', placeholder: 'exemple.jpg' });
    const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/avif' });
    const review = h('textarea', { rows: 8, required: !isShelf, value: original?.review || '' });
    const look = isShelf ? themeFields(item && getList(item.list)) : null;
    let upload = null;

    file.addEventListener('change', async () => {
        if (!file.files[0]) return;
        try {
            upload = await shrink(file.files[0]);
            picture.value = file.files[0].name;
        } catch {
            toast('Image illisible. Essaie un fichier JPG, PNG ou WebP.', true);
        }
    });
    picture.addEventListener('input', () => { upload = null; });

    const save = h('button.primary', { type: 'submit' }, 'Enregistrer');
    const submit = async e => {
        e.preventDefault();
        save.disabled = true;
        const data = { name: name.value.trim(), rank: rank.value || null, picture: upload || picture.value.trim(), review: review.value.trim() };
        if (year.value) data.year = Number(year.value);
        const isGoty = targetId === 'goty';
        const action = () => {
            if (isGoty) return original
                ? post('/api/games/update', { originalName: original.name, game: { position: original.position, ...data } })
                : post('/api/games/add', { game: { ...data, position: itemsOf('goty').filter(g => g.rank === data.rank).length } });
            const body = { listId: targetId, item: data, ...look?.read() };
            return original
                ? post('/api/lists/items/update', { ...body, originalName: original.name })
                : post('/api/lists/items/add', { ...body, item: { ...data, position: itemsOf(targetId).filter(g => (g.rank ?? null) === data.rank).length } });
        };
        await run(async () => {
            await action();
            // Un GOTY renommé change aussi de nom dans les licences
            if (isGoty && original && original.name !== data.name) store.library = (await (await fetch(`${API}/api/library`)).json()).library || store.library;
        }, 'Enregistré.', () => { $('detail').close(); app.render(); });
        save.disabled = false;
    };

    const remove = () => {
        const fromList = item.source === 'goty' && list.id !== 'goty';
        const question = fromList ? `Retirer « ${item.name} » de ${list.title} ? Il reste dans les GOTY.` : `Supprimer « ${item.name} » ?`;
        if (!confirm(question)) return;
        run(() => (list.id === 'goty'
            ? post('/api/games/delete', { name: item.name })
            : post('/api/lists/items/delete', { listId: list.id, name: item.name })),
        fromList ? 'Retiré de la liste.' : 'Supprimé.', () => { $('detail').close(); app.render(); });
    };

    openPanel(item ? `Modifier ${item.name}` : isShelf ? 'Ajouter une licence' : 'Ajouter un jeu',
        h('form', { onsubmit: submit },
            field('Nom', name),
            !isShelf && field('Année', year),
            field(isShelf ? 'Note de la licence' : 'Tier', rank),
            field('Jaquette (nom du fichier dans pictures)', picture),
            field('ou envoyer une image', file),
            look?.nodes,
            field(isShelf ? 'Avis sur la série' : 'Critique', review),
            h('div.actions', {}, save, item && h('button.danger', { type: 'button', onclick: remove }, 'Supprimer'))));
}

function openLicencePicker(list) {
    openPanel('Modifier une licence', h('ul.picker', {}, itemsOf(list.id).map(item =>
        h('li', {}, h('button', { type: 'button', onclick: () => openItemForm(list, item) }, item.name)))));
}

function openSourcePicker(list) {
    const taken = new Set(list.items.map(i => i.name));
    const games = store.games.filter(g => !taken.has(g.name)).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    openPanel(`Reprendre un GOTY dans ${list.title}`,
        h('p', {}, 'La note et la critique restent celles des GOTY.'),
        h('ul.picker', {}, games.map(g => h('li', {}, h('button', {
            type: 'button',
            onclick: () => run(() => post('/api/lists/items/add', { listId: list.id, item: { name: g.name, source: 'goty' } }), `${g.name} ajouté.`)
        }, g.name)))));
}

function openListForm() {
    const title = h('input', { required: true, placeholder: 'Jeux d’horreur' });
    const look = themeFields();
    openPanel('Nouvelle catégorie', h('form', {
        onsubmit: async e => {
            e.preventDefault();
            await run(() => post('/api/lists/create', { title: title.value.trim(), ...look.read() }), 'Catégorie créée.', () => {
                location.hash = `#/${store.library.lists.at(-1).id}`;
            });
        }
    }, field('Nom', title), look.nodes, h('div.actions', {}, h('button.primary', { type: 'submit' }, 'Créer la catégorie'))));
}

// ── Glisser-déposer ──
function loadSortable() {
    sortableReady ??= new Promise((resolve, reject) => {
        const script = h('script', { src: SORTABLE, integrity: SORTABLE_HASH, crossOrigin: 'anonymous', onload: () => resolve(window.Sortable), onerror: () => { sortableReady = null; reject(new Error('Glisser-déposer indisponible.')); } });
        document.head.append(script);
    });
    return sortableReady;
}

export function disableDrag() {
    sortables.forEach(s => s.destroy());
    sortables = [];
}

export async function enableDrag(list) {
    const rows = document.querySelectorAll('.tiers .items');
    try {
        const Sortable = await loadSortable();
        if (![...rows].every(r => r.isConnected)) return;
        disableDrag();
        sortables = [...rows].map(row => Sortable.create(row, {
            group: 'items',
            animation: 180,
            forceFallback: true,
            fallbackTolerance: 5,
            delay: 180,
            delayOnTouchOnly: true,
            swapThreshold: 0.6,
            invertedSwapThreshold: 1, // sinon, lâcher au milieu d'une jaquette d'un autre tier ne fait rien
            onStart: () => document.body.classList.add('dragging'),
            onEnd: e => {
                // Le clic qui suit le lâcher ne doit pas ouvrir la fiche
                e.item.addEventListener('click', stop, { capture: true, once: true });
                setTimeout(() => e.item.removeEventListener('click', stop, { capture: true }), 60);
                document.body.classList.remove('dragging');
                if (e.from !== e.to || e.oldIndex !== e.newIndex) saveOrder(list);
            }
        }));
    } catch (err) {
        toast(err.message, true);
    }
}

const stop = e => { e.preventDefault(); e.stopPropagation(); };

let saving = Promise.resolve();
function saveOrder(list) {
    const order = [...document.querySelectorAll('.tiers .items')].flatMap(row =>
        [...row.querySelectorAll('.item')].map((el, position) => ({ name: el.dataset.name, rank: row.dataset.rank || null, position })));
    // Un seul enregistrement à la fois : le dernier geste gagne
    saving = saving.then(async () => {
        try {
            if (list.id === 'goty') {
                const place = new Map(order.map(o => [o.name, o]));
                await post('/api/games/reorder', {
                    games: [...store.games]
                        .map(g => ({ ...g, ...place.get(g.name) }))
                        .map(g => ({ ...g, rank: g.rank || 'NP' }))
                        .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || a.position - b.position)
                });
            } else {
                // Un jeu GOTY laissé dans son tier d'origine n'est pas figé : il suivra la note GOTY
                const origin = new Map(getList(list.id).items.filter(i => i.source === 'goty')
                    .map(i => [i.name, store.games.find(g => g.name === i.name)?.rank]));
                await post('/api/lists/reorder', {
                    listId: list.id,
                    order: order.map(o => (origin.get(o.name) === o.rank ? { name: o.name, position: o.position } : o))
                });
            }
            toast('Classement enregistré.');
        } catch (err) {
            toast(`Classement non enregistré. ${err.message}`, true);
            app.render();
        }
    });
}
