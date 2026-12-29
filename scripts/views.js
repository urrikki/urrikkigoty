// ===== VUES : tier list, cérémonies / années, galerie =====
import { h, plural, excerpt } from './dom.js';
import { RANKS, rankName, setPicture, slug, itemsOf, getList, licenceOf, winnerOf, winningYear } from './data.js';
import { themeOf, customAccent } from './themes.js';
import { dye } from './board.js';

const FEW = 3;        // en dessous, chaque jeu a droit à une grande fiche
const WALL = 40;      // au-dessus, la galerie devient un mur à parcourir

const byPosition = (a, b) => (a.position ?? 999) - (b.position ?? 999);

function picture(item, options) {
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: false });
    setPicture(img, item.picture, options);
    return img;
}

// Jaquette d'un jeu. rich : avec l'année et le début de la critique.
// Son cadre a la forme de sa licence (à défaut, de la liste) et la couleur de sa propre jaquette.
function gameCard(item, listId, { rich = false, full = false } = {}) {
    const year = listId === 'goty' ? winningYear(item) : null;
    const img = picture(item, { full });
    const card = h(`a.item.game${year ? '.winner' : ''}${rich ? '.rich' : ''}`, {
        href: `#/${listId}/${slug(item.name)}`,
        draggable: false,
        dataset: { name: item.name, skin: themeOf((licenceOf(item) ?? getList(listId)).theme) }
    },
    h('span.cover', {}, img),
    rich
        ? h('span.blurb', {}, h('span.name', {}, item.name), h('span.sub', {}, year ? `Jeu de l'année ${year}` : String(item.year ?? '')), h('span.quote', {}, excerpt(item.review)))
        : h('span.name', {}, item.name),
    year && !rich && h('span.won', {}, 'GOTY ', h('span', {}, year)));
    dye(card, img, item.picture);
    return card;
}

// Coffret d'une licence : porte déjà les couleurs de sa propre page
function licenceCard(item) {
    const list = getList(item.list);
    const games = itemsOf(item.list);
    const others = games.filter(g => g.picture !== item.picture).slice(0, 2);
    return h('a.item.licence', {
        href: `#/${item.list}`,
        draggable: false,
        dataset: { name: item.name, theme: themeOf(list?.theme) },
        style: customAccent(list?.color)
    },
    h('span.fan', {}, others.map(g => h('span.cover', {}, picture(g))), h('span.cover', {}, picture(item))),
    h('span.name', {}, item.name),
    h('span.sub', {}, plural(games.length, 'jeu')));
}

// admin : grille simple, celle qui se réorganise au glisser-déposer
export function renderTiers(list, items, { admin = false } = {}) {
    const few = !admin && !list.type && itemsOf(list.id).length <= FEW;
    const card = item => (item.list ? licenceCard(item) : gameCard(item, list.id, { rich: few }));
    const row = (rank, label) => {
        const own = items.filter(i => (i.rank ?? null) === rank).sort(byPosition);
        if (!own.length && !admin) return null;
        return h('section.tier', { dataset: { rank: rank ?? '' }, 'aria-label': rankName(rank) },
            h('div.tier-pin', {},
                h('h2.letter', {}, h('span', {}, label)),
                h('div.items', { dataset: { rank: rank ?? '' } }, own.map(card))));
    };
    const ranked = RANKS.map(r => row(r, r));
    const tray = row(null, 'À classer');
    // En admin, ce qui reste à classer passe devant : c'est de là que partent les cartes
    const kind = few ? '.few' : list.type ? '' : admin ? '.board.arrange' : '.board';
    return h(`div.tiers${kind}`, {}, admin ? [tray, ...ranked] : [...ranked, tray]);
}

export function renderYears(list, items) {
    const years = [...new Set(items.map(i => i.year))].filter(Boolean).sort((a, b) => b - a);
    const rankIndex = i => (i.rank ? RANKS.indexOf(i.rank) : RANKS.length);
    const sections = years.map(year => {
        const games = items.filter(i => i.year === year).sort((a, b) => rankIndex(a) - rankIndex(b) || byPosition(a, b));
        const won = list.id === 'goty' ? winnerOf(year) : null;
        const winner = won && games.find(g => winningYear(g) === String(year));
        const card = (g, options) => {
            const el = gameCard(g, list.id, options);
            el.append(h('span.rank', { 'aria-label': rankName(g.rank) }, g.rank || '?'));
            return el;
        };
        return h('section.year', { dataset: { year } },
            h('h2', {}, String(year)),
            winner && h('div.laureate', {}, card(winner, { full: true })),
            h('div.nominees', {},
                won && h('p.absent', {}, winner ? 'Aussi en lice' : `Gagnant : ${won.title}, pas encore noté.`),
                h('div.items', {}, games.filter(g => g !== winner).map(g => card(g)))));
    });
    const timeline = years.length > 3;
    return h(`div.years${timeline ? '.timeline' : ''}`, {},
        h('div.timeline-pin', {},
            timeline && h('nav.year-index', { 'aria-label': 'Aller à une année' }, years.map(y => h('button', { type: 'button', dataset: { year: y } }, String(y)))),
            h('div.timeline-track', {}, sections)));
}

export function renderGallery(list, items) {
    if (!list.type && items.length >= WALL) {
        const cards = items.map(item => gameCard(item, list.id));
        return h('div.wall', { role: 'group', 'aria-label': 'Mur de jaquettes, à faire glisser' },
            h('div.wall-plane', {}, cards), h('p.wall-hint', {}, 'Attrape le mur et fais-le glisser'));
    }
    return h('div.gallery', {}, items.map(item => {
        const el = item.list ? licenceCard(item) : gameCard(item, list.id);
        if (!item.list) el.append(h('span.sub', {}, [item.year, rankName(item.rank)].filter(Boolean).join(', ')));
        return el;
    }));
}

export function renderEmpty(list, filtered) {
    return h('p.empty', {}, filtered
        ? 'Aucun jeu ne correspond à ces filtres.'
        : `Aucun jeu noté dans ${list.title} pour le moment.`);
}
