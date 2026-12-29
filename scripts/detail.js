// ===== FICHE D'UN JEU, COMPARAISON, STATISTIQUES =====
import { $, h, openPanel, plural } from './dom.js';
import { RANKS, rankName, setPicture, slug, winningYear, licenceOf, favorites, toggleFavorite } from './data.js';
import { openCase, closeCase, playPanel } from './motion.js';

function cover(item) {
    const img = h('img', { alt: `Jaquette de ${item.name}`, draggable: false });
    setPicture(img, item.picture, { full: true });
    return h('div.cover', {}, img);
}

const review = item => h('div.review', {},
    (item.review || 'Pas encore de critique.').split(/\n+/).map(p => h('p', {}, p)));

// Boîtier de jeu en volume : face, tranche, dos
function gameCase(item, ratio) {
    const light = h('img', { alt: '' });
    setPicture(light, item.picture);
    return h('div.case', { style: `--ratio:${ratio}` },
        h('span.case-light', { 'aria-hidden': 'true' }, light),
        h('div.case-box', {},
            cover(item),
            h('span.case-spine', { 'aria-hidden': 'true' }, h('b', {}, item.name)),
            h('span.case-edge', { 'aria-hidden': 'true' }),
            h('span.case-back', { 'aria-hidden': 'true' }, h('b', {}, item.rank || '?'), h('i', {}, item.name))));
}

let shown = null;

export function showDetail(item, list, siblings, admin) {
    const dialog = $('detail');
    const index = siblings.indexOf(item);
    const link = (target, label) => target && h('a', { href: `#/${list.id}/${slug(target.name)}` }, h('small', {}, label), target.name);
    const won = winningYear(item);
    const licence = licenceOf(item);
    const isFav = favorites().includes(item.name);

    const favBtn = h('button', { type: 'button', 'aria-pressed': String(isFav) }, isFav ? 'Retirer des favoris' : 'Ajouter aux favoris');
    favBtn.addEventListener('click', () => {
        const now = toggleFavorite(item.name);
        favBtn.textContent = now ? 'Retirer des favoris' : 'Ajouter aux favoris';
        favBtn.setAttribute('aria-pressed', String(now));
    });

    // La vignette cliquée donne ses proportions et son point de départ au boîtier
    const tile = [...document.querySelectorAll('#view .item.game')].find(el => el.dataset.name === item.name && !el.hasAttribute('aria-hidden'));
    const thumb = tile?.querySelector('.cover');
    const img = thumb?.querySelector('img');
    const box = thumb?.getBoundingClientRect();
    const visible = box && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
    const ratio = img?.naturalWidth ? (img.naturalWidth / img.naturalHeight).toFixed(4) : 0.7;
    const wasOpen = dialog.open;
    const direction = shown === null ? 0 : Math.sign(index - shown);
    shown = index;

    dialog.dataset.rank = item.rank || '';
    dialog.replaceChildren(
        h('button.close', { type: 'button', onclick: () => closeCase(dialog) }, 'Fermer'),
        h('article', {},
            gameCase(item, ratio),
            h('div.body', {},
                h('span.sheet-rank', { 'aria-hidden': 'true' }, item.rank || '?'),
                h('h2', { id: 'detailTitle' }, item.name),
                h('p.facts', {},
                    h('strong.badge', {}, rankName(item.rank)),
                    item.year && h('span', {}, String(item.year)),
                    won && h('span', {}, `Jeu de l'année ${won}`)),
                review(item),
                h('div.actions', {}, favBtn,
                    licence && licence.id !== list.id && h('a.button', { href: `#/${licence.id}` }, `Voir la licence ${licence.title}`),
                    admin && h('button', { type: 'button', onclick: admin }, 'Modifier')),
                h('nav.siblings', { 'aria-label': 'Autres jeux' },
                    link(siblings[index - 1], 'Précédent'), link(siblings[index + 1], 'Suivant')))));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    openCase(dialog, !wasOpen && visible ? thumb : null, wasOpen ? direction : 0);
}

export function showComparison(pair) {
    playPanel(openPanel('Comparaison', h('div.versus', {}, pair.map(item =>
        h('article', {}, cover(item), h('h3', {}, item.name),
            h('p.facts', {}, h('strong.badge', {}, rankName(item.rank)), item.year && h('span', {}, String(item.year))),
            review(item))))));
}

function bars(entries) {
    const max = Math.max(...entries.map(([, n]) => n), 1);
    return h('dl.bars', {}, entries.flatMap(([label, n]) => [
        h('dt', {}, label),
        h('dd', {}, h('span.bar', { style: `width:${(n / max) * 100}%` }), h('span', {}, String(n)))
    ]));
}

export function showStats(list, items) {
    const count = test => items.filter(test).length;
    const years = [...new Set(items.map(i => i.year))].filter(Boolean).sort((a, b) => a - b);
    const ranked = count(i => i.rank && i.rank !== 'NP');
    const wins = list.id === 'goty' ? items.filter(winningYear) : [];
    playPanel(openPanel(`${list.nav || list.title} en chiffres`,
        h('p', {}, `${plural(items.length, list.type === 'licences' ? 'licence' : 'jeu', list.type === 'licences' ? 'licences' : 'jeux')} dans la liste, dont ${ranked} avec une note de S à F.`,
            wins.length ? ` ${plural(wins.length, 'gagnant', 'gagnants')} du jeu de l'année, ${wins.filter(g => 'SA'.includes(g.rank)).length} en S ou A.` : ''),
        h('h3', {}, 'Par tier'),
        bars([...RANKS.map(r => [r, count(i => i.rank === r)]), ['À classer', count(i => !i.rank)]].filter(([l, n]) => n || l !== 'À classer')),
        years.length > 1 && h('h3', {}, 'Par année'),
        years.length > 1 && bars(years.map(y => [String(y), count(i => i.year === y)]))));
}
