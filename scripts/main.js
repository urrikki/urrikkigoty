// ===== POINT D'ENTRÉE : adresse, en-tête, barre d'outils =====
import { $, h, toast, plural } from './dom.js';
import { RANKS, rankName, getList, topLists, itemsOf, loadStatic, loadLive, snapshot, slug, favorites, canWrite } from './data.js';
import { THEMES, installThemes, themeOf, loadFonts, customAccent, customBackground } from './themes.js';
import { renderTiers, renderYears, renderGallery, renderEmpty } from './views.js';
import { showDetail, showComparison, showStats } from './detail.js';
import { admin, initAdmin, renderAdminBar, enableDrag, disableDrag, openItemForm } from './admin.js';
import { fitBoard, watchBoard } from './board.js';
import { startMotion, travel, prepare, playView, scrollTo, toList, smoothScroll, closeCase, moving, gsap } from './motion.js';
import { openAtlas, closeAtlas, leaveAtlas } from './atlas.js';
import { showShelf, hideShelf } from './shelf.js';

const state = {
    listId: null,
    view: 'tiers',
    filters: { q: '', year: '', rank: '', sort: 'default', fav: false },
    compare: null
};

let heading = null; // liste demandée : affichée, ou encore en route

const VIEWS = { tiers: 'Tier list', years: 'Par année', gallery: 'Galerie' };
const isFiltered = () => {
    const { q, year, rank, sort, fav } = state.filters;
    return Boolean(q || year || rank || fav || sort !== 'default');
};

function visibleItems() {
    const { q, year, rank, sort, fav } = state.filters;
    const favs = fav ? favorites() : null;
    const items = itemsOf(state.listId).filter(i =>
        (!q || i.name.toLowerCase().includes(q.toLowerCase()))
        && (!year || String(i.year) === year)
        && (!rank || (i.rank || 'none') === rank)
        && (!favs || favs.includes(i.name)));
    if (sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    if (sort === 'year') items.sort((a, b) => (b.year || 0) - (a.year || 0));
    return sort === 'default' ? items : items.map((item, position) => ({ ...item, position }));
}

// Ordre de lecture d'une fiche à l'autre : du tier S vers le bas
function readingOrder() {
    const index = i => (i.rank ? RANKS.indexOf(i.rank) : RANKS.length);
    return [...itemsOf(state.listId)].sort((a, b) => index(a) - index(b) || (a.position ?? 999) - (b.position ?? 999));
}

function renderView({ animate = false } = {}) {
    const list = getList(state.listId);
    const items = visibleItems();
    const filtered = isFiltered();
    const editing = admin.active && canWrite(list.id);
    const canDrag = editing && state.view === 'tiers' && !filtered;
    disableDrag();
    smoothScroll(!canDrag);
    let content;
    if (!items.length && !canDrag) content = renderEmpty(list, filtered);
    else if (state.view === 'years') content = renderYears(list, items);
    else if (state.view === 'gallery') content = renderGallery(list, items);
    else content = renderTiers(list, items, { admin: canDrag });
    $('view').replaceChildren(content);
    fitBoard();
    if (canDrag) enableDrag(list);
    playView($('view'), { theme: themeOf(list.theme), animate: animate && !canDrag });

    const what = list.type === 'licences' ? ['licence', 'licences'] : ['jeu', 'jeux'];
    $('count').textContent = plural(items.length, ...what);
}

function switchView(id) {
    if (id === state.view) return;
    state.view = id;
    renderSwitch();
    if (!moving()) { renderView(); return; }
    gsap.to('#view', {
        autoAlpha: 0, y: 24, duration: 0.22, ease: 'power2.in', overwrite: true,
        onComplete: () => {
            gsap.set('#view', { clearProps: 'all' });
            renderView({ animate: true });
            if ($('view').getBoundingClientRect().top < 0) toList({ instant: true });
        }
    });
}

function renderSwitch() {
    const list = getList(state.listId);
    $('views').replaceChildren(...Object.entries(VIEWS).filter(([id]) => id !== 'years' || list.type !== 'licences').map(([id, label]) =>
        h('button', { type: 'button', 'aria-pressed': String(state.view === id), onclick: () => switchView(id) },
            id === 'years' && list.id === 'goty' ? 'Cérémonies' : label)));
}

// Le monde proposé en bas de page : la licence d'à côté, ou la catégorie suivante
function nextWorld(list) {
    const row = list.parent ? getList(list.parent).items.map(i => getList(i.list)).filter(Boolean) : topLists();
    return row[(row.findIndex(l => l.id === list.id) + 1) % row.length];
}

function renderChrome() {
    const list = getList(state.listId);
    const theme = themeOf(list.theme);
    const root = document.documentElement;
    const shelf = list.type === 'licences';
    root.dataset.theme = theme;
    root.style.cssText = customAccent(list.color);
    root.dataset.kind = list.type || (list.parent ? 'licence' : 'games');
    document.querySelector('meta[name="theme-color"]').content = THEMES[theme].bg;
    document.title = `${list.title}, tier list d'Urrikki`;

    $('lists').replaceChildren(...topLists().map(l => {
        const current = l.id === list.id || l.id === list.parent;
        return h('a', { href: `#/${l.id}`, 'aria-current': current ? 'page' : null }, l.nav || l.title);
    }));
    $('lists').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });

    $('title').textContent = list.title;
    $('title').style.setProperty('--longest', Math.max(...list.title.split(' ').map(w => w.length)));
    $('intro').textContent = list.intro || '';
    $('back').hidden = !list.parent;
    $('enter').href = `#/${list.id}`; // ouvert dans un autre onglet, il mène à la bonne liste
    renderSwitch();

    const items = itemsOf(list.id);
    const years = [...new Set(items.map(i => i.year))].filter(Boolean).sort((a, b) => b - a);
    $('yearFilter').replaceChildren(h('option', { value: '' }, 'Toutes'), ...years.map(y => h('option', { value: String(y) }, String(y))));
    $('rankFilter').replaceChildren(h('option', { value: '' }, 'Tous'), ...RANKS.map(r => h('option', { value: r }, rankName(r))), h('option', { value: 'none' }, 'À classer'));
    $('yearFilter').value = state.filters.year;
    $('rankFilter').value = state.filters.rank;
    $('search').placeholder = shelf ? 'Chercher une licence' : 'Chercher un jeu';
    $('search').setAttribute('aria-label', $('search').placeholder);
    // Comparer et Au hasard ouvrent des fiches de jeu : sans objet sur le rayon des licences
    $('compareBtn').hidden = $('randomBtn').hidden = shelf;
    renderAdminBar(list);

    const next = nextWorld(list);
    $('next').hidden = next.id === list.id;
    $('next').href = `#/${next.id}`;
    $('next').dataset.theme = themeOf(next.theme);
    $('next').style.cssText = customAccent(next.color);
    $('next').querySelector('strong').textContent = next.title;

    const fonts = [theme, themeOf(next.theme)];
    if (shelf) fonts.push(...items.map(i => getList(i.list)?.theme));
    loadFonts(fonts);
    if (shelf) showShelf(items);
    else hideShelf(list.id);
}

function render({ animate = false } = {}) {
    if (!state.listId) return;
    renderChrome();
    renderView({ animate });
}

function resetFilters() {
    state.filters = { q: '', year: '', rank: '', sort: 'default', fav: false };
    $('search').value = '';
    $('yearFilter').value = $('rankFilter').value = '';
    $('sort').value = 'default';
    $('favOnly').checked = false;
}

function setCompare(on) {
    state.compare = on ? [] : null;
    $('compareBtn').setAttribute('aria-pressed', String(on));
    document.body.classList.toggle('comparing', on);
    document.querySelectorAll('.item.picked').forEach(el => el.classList.remove('picked'));
}

// ── Adresse : #/liste ou #/liste/jeu ──
function address() {
    if (location.hash === '#contenu') return [];
    try { return decodeURIComponent(location.hash).replace(/^#\/?/, '').split('/'); } catch { return []; } // adresse abîmée
}

async function route() {
    if (location.hash === '#contenu' && state.listId) return;
    const [listId, gameSlug] = address();
    const list = getList(listId || 'goty');
    if (!list) { location.replace('#/goty'); return; }

    if (list.id !== state.listId || list.id !== heading) {
        heading = list.id;
        const first = state.listId === null;
        if ($('detail').open) $('detail').close();
        const update = () => {
            leaveAtlas();
            state.listId = list.id;
            if (list.type === 'licences' && state.view === 'years') state.view = 'tiers';
            resetFilters();
            setCompare(false);
            render({ animate: true });
        };
        await travel(update, { theme: themeOf(list.theme), color: customBackground(list.color), tint: list.color, first });
        if (state.listId !== list.id || heading !== list.id) return; // un autre monde a été demandé entre-temps
        if (!first && !gameSlug) $('title').focus({ preventScroll: true });
    }

    const siblings = readingOrder();
    const item = gameSlug && siblings.find(i => slug(i.name) === gameSlug);
    if (item) {
        const edit = admin.active && canWrite(list.id) ? () => openItemForm(list, item) : null;
        showDetail(item, list, siblings, edit);
    } else if ($('detail').open) $('detail').close();
}

function bindControls() {
    $('search').addEventListener('input', e => { state.filters.q = e.target.value.trim(); renderView(); });
    $('yearFilter').addEventListener('change', e => { state.filters.year = e.target.value; renderView(); });
    $('rankFilter').addEventListener('change', e => { state.filters.rank = e.target.value; renderView(); });
    $('sort').addEventListener('change', e => { state.filters.sort = e.target.value; renderView(); });
    $('favOnly').addEventListener('change', e => { state.filters.fav = e.target.checked; renderView(); });
    $('resetBtn').addEventListener('click', () => { resetFilters(); renderView(); });
    $('filterBtn').addEventListener('click', () => {
        $('filters').hidden = !$('filters').hidden;
        $('filterBtn').setAttribute('aria-expanded', String(!$('filters').hidden));
    });
    $('randomBtn').addEventListener('click', () => {
        const items = visibleItems();
        if (items.length) location.hash = `#/${state.listId}/${slug(items[Math.floor(Math.random() * items.length)].name)}`;
    });
    $('statsBtn').addEventListener('click', () => showStats(getList(state.listId), itemsOf(state.listId)));
    $('compareBtn').addEventListener('click', () => {
        setCompare(!state.compare);
        if (state.compare) toast('Choisis deux jeux à comparer.');
    });
    $('worldsBtn').addEventListener('click', () => openAtlas(state.listId));
    // Ces liens restent sur la page : l'adresse, elle, désigne une liste
    for (const link of document.querySelectorAll('a[href="#contenu"]')) link.addEventListener('click', e => {
        e.preventDefault();
        toList();
        $('contenu').focus({ preventScroll: true });
    });

    $('view').addEventListener('click', e => {
        const el = e.target.closest('.item');
        if (!el || !state.compare) return;
        e.preventDefault();
        const item = itemsOf(state.listId).find(i => i.name === el.dataset.name);
        const at = state.compare.findIndex(i => i.name === item.name);
        if (at >= 0) state.compare.splice(at, 1);
        else state.compare.push(item);
        el.classList.toggle('picked', at < 0);
        if (state.compare.length === 2) {
            showComparison(state.compare);
            setCompare(false);
        }
    });

    // Fermer la fiche (bouton ou Échap) ramène à l'adresse de la liste
    $('detail').addEventListener('close', () => {
        if (location.hash.split('/').length > 2) history.replaceState(null, '', `#/${state.listId}`);
    });
    $('detail').addEventListener('cancel', e => { e.preventDefault(); closeCase($('detail')); });
    $('atlas').addEventListener('cancel', e => { e.preventDefault(); closeAtlas(); });
    // Une fenêtre qui n'a rien à faire défiler ne laisse pas la molette bouger la page derrière
    for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('wheel', e => {
        const scrolls = el => el && el.scrollHeight > el.clientHeight;
        if (!scrolls(dialog) && !scrolls(e.target.closest('textarea'))) e.preventDefault();
    }, { passive: false });
    $('panel').addEventListener('click', e => {
        // Pas avec un formulaire ouvert : une critique en cours de saisie serait perdue
        if (e.target === $('panel') && !$('panel').querySelector('form')) $('panel').close();
    });

    // Lien sous le pointeur ou au clavier : le décor d'arrivée se prépare
    for (const type of ['pointerover', 'focusin']) document.addEventListener(type, e => {
        const list = getList(e.target.closest?.('a[href^="#/"]')?.hash.split('/')[1]);
        if (list && list.id !== state.listId && !$('atlas').open) prepare(themeOf(list.theme));
    });

    document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'f' && !document.querySelector('dialog[open]')) {
            e.preventDefault();
            toList();
            $('search').focus({ preventScroll: true });
        }
    });
}

async function start() {
    history.scrollRestoration = 'manual';
    installThemes();
    startMotion();
    watchBoard();
    initAdmin({ render });
    const live = loadLive();
    try {
        await loadStatic();
    } catch (err) {
        console.warn('[DATA] Fichiers du site illisibles, attente du serveur', err);
        await live;
    }
    if (!itemsOf('goty').length) {
        document.documentElement.classList.remove('booting');
        $('view').replaceChildren(h('p.empty', {}, 'Le classement ne se charge pas. Recharge la page dans une minute.'));
        return;
    }
    // Liste créée il y a peu : absente des fichiers publiés, mais connue du serveur
    const [wanted] = address();
    if (wanted && !getList(wanted)) await live;
    const shown = snapshot();
    bindControls();
    addEventListener('hashchange', route);
    await route();
    await live;
    if (snapshot() === shown && !admin.active) return;
    render();
    if (!$('detail').open) route(); // l'adresse visait peut-être un jeu tout juste ajouté
}

start();
