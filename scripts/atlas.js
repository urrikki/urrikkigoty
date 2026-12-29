// ===== TOUS LES MONDES : chaque titre dans sa police, et son décor en direct derrière la liste =====
import { $, h, plural } from './dom.js';
import { topLists, getList, itemsOf } from './data.js';
import { themeOf, loadFonts, customAccent, customBackground } from './themes.js';
import { moving, gsap, canPeek, peek, endPeek } from './motion.js';

const scenery = list => [themeOf(list.theme), { color: customBackground(list.color), tint: list.color }];
let home = null; // la liste ouverte derrière le menu

export function openAtlas(currentId) {
    const dialog = $('atlas');
    const live = canPeek();
    const licences = topLists().filter(l => l.type === 'licences').flatMap(l => l.items.map(i => getList(i.list))).filter(Boolean);
    loadFonts([...topLists(), ...licences].map(l => l.theme));
    home = getList(currentId);

    const link = list => h('a', {
        href: `#/${list.id}`,
        dataset: { list: list.id },
        'aria-current': list.id === currentId ? 'page' : null,
        // Vers une autre liste, le menu reste en place jusqu'à ce qu'elle soit prête (voir main.js)
        onclick: () => { if (list.id === currentId) closeAtlas(); }
    }, h('span', { dataset: { theme: themeOf(list.theme) } }, list.nav || list.title),
    h('small', {}, plural(itemsOf(list.id).length, ...(list.type === 'licences' ? ['licence', 'licences'] : ['jeu', 'jeux']))));

    const paint = list => {
        dialog.dataset.theme = themeOf(list.theme);
        dialog.style.cssText = customAccent(list.color);
        if (live) peek(...scenery(list));
    };
    dialog.classList.toggle('live', live);
    dialog.classList.remove('leaving');
    let shown = currentId;
    const look = e => {
        const id = e.target.closest('a')?.dataset.list;
        if (id && id !== shown) { shown = id; paint(getList(id)); }
    };
    const nav = (kind, label, lists) => h(`nav.${kind}`, { 'aria-label': label, onpointerover: look, onfocusin: look }, lists.map(link));
    dialog.replaceChildren(
        h('button.close', { type: 'button', onclick: closeAtlas }, 'Fermer'),
        nav('atlas-top', 'Catégories', topLists()),
        nav('atlas-licences', 'Licences', licences));
    paint(home);
    dialog.onclose = () => endPeek(...scenery(home)); // fermé par le navigateur sans passer par closeAtlas
    dialog.showModal();
    if (!moving()) return;
    gsap.fromTo(dialog, { clipPath: live ? 'inset(0 100% 0 0)' : 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0% 0% 0)', duration: 0.75, ease: 'expo.inOut', clearProps: 'clipPath' });
    gsap.from(dialog.querySelectorAll('a'), { yPercent: 90, autoAlpha: 0, duration: 0.8, ease: 'expo.out', stagger: 0.025, delay: 0.3, clearProps: 'transform,opacity,visibility' });
}

// Sans choix : le menu se replie et le décor de la page revient
export function closeAtlas() {
    const dialog = $('atlas');
    if (!dialog.open || dialog.classList.contains('leaving')) return;
    endPeek(...scenery(home));
    if (!moving()) { dialog.close(); return; }
    dialog.classList.add('leaving');
    gsap.to(dialog, { clipPath: dialog.classList.contains('live') ? 'inset(0 100% 0 0)' : 'inset(0 0 100% 0)', duration: 0.42, ease: 'power3.inOut', onComplete: () => { dialog.close(); gsap.set(dialog, { clearProps: 'clipPath' }); } });
}

// Une liste a été choisie : elle prend la place du menu, son décor est déjà là
export function leaveAtlas() {
    endPeek();
    if ($('atlas').open) $('atlas').close();
}
