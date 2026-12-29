// ===== RAYON DES LICENCES : relie les boîtiers 3D (worlds/licences.js) à la page =====
import { $, h, plural } from './dom.js';
import { RANKS, getList, itemsOf, rankName, setPicture } from './data.js';
import { themeOf, paletteOf, customAccent } from './themes.js';
import { getStage, moving, gsap } from './motion.js';

let boxes = [], at = 0, world = null, stage = null, last = null, shown = '', run = 0, rest = 0, held = null, turned = 0;
let el = null;

const wrap = i => (i + boxes.length) % boxes.length;

function build() {
    const step = (by, label) => h(`button.${by < 0 ? 'before' : 'after'}`, { type: 'button', 'aria-label': label, onclick: () => choose(wrap(at + by)) });
    el = {
        name: h('strong', {}), sub: h('span', {}), say: h('span.sr-only', { 'aria-live': 'polite' }), picture: h('img', { alt: '', hidden: true }),
        open: h('a.enter', { href: '#/licences', onclick: e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) world?.dive(); } }, 'Ouvrir la tier list')
    };
    el.card = h('div.shelf-card', { role: 'group', 'aria-label': 'Choisir une licence', onkeydown: onKey },
        el.picture, el.name, el.sub, h('div.shelf-actions', {}, step(-1, 'Licence précédente'), el.open, step(1, 'Licence suivante')), el.say);
    const shelf = $('shelf');
    shelf.replaceChildren(el.card);
    shelf.addEventListener('pointerdown', onDown);
    shelf.addEventListener('pointermove', onMove);
    shelf.addEventListener('pointerup', onUp);
    shelf.addEventListener('pointercancel', onUp);
    shelf.addEventListener('click', onClick);
    shelf.addEventListener('wheel', onWheel, { passive: false });
    addEventListener('resize', place);
    addEventListener('scroll', paintBar, { passive: true });
}

// L'en-tête suit la couleur du rayon tant qu'on l'a sous les yeux
let painted = null;
function paintBar() {
    const bar = $('topbar'), box = !$('shelf').hidden && scrollY < innerHeight * 0.55 ? boxes[at] : null;
    if (box === painted) return;
    painted = box;
    if (box) bar.dataset.theme = box.theme;
    else delete bar.dataset.theme;
    bar.style.cssText = box ? customAccent(box.color) : '';
}

// La légende se place sous le boîtier sorti, sans dépasser de l'écran
let pose = 0;
function place(x = pose) {
    pose = typeof x === 'number' ? x : pose;
    if (!el || $('shelf').hidden) return;
    const room = Math.max(0, innerWidth / 2 - el.wide / 2 - Math.max(16, Math.min(64, innerWidth * 0.035)));
    el.card.style.setProperty('--x', `${Math.max(-room, Math.min(room, (pose * innerWidth) / 2)).toFixed(1)}px`);
}

function choose(i, { quiet = false } = {}) {
    if (i === at && !quiet) return;
    at = i;
    const box = boxes[at], pin = $('heroPin');
    world?.select(at);
    pin.dataset.theme = box.theme;
    pin.style.cssText = customAccent(box.color);
    el.name.textContent = box.name;
    el.sub.textContent = [plural(box.count, 'jeu'), box.rank ? rankName(box.rank) : 'à classer'].join(', ');
    el.open.href = `#/${box.id}`;
    if (!el.picture.hidden) setPicture(el.picture, box.picture);
    paintBar();
    el.wide = el.card.offsetWidth;
    place();
    if (moving() && !quiet) gsap.fromTo([el.name, el.sub], { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.42, ease: 'power3.out', stagger: 0.04, overwrite: true });
    // On s'arrête dessus : jaquette nette, et son monde se prépare en coulisse
    clearTimeout(rest);
    rest = setTimeout(() => {
        if ($('shelf').hidden || boxes[at] !== box) return;
        el.say.textContent = `${box.name}, ${el.sub.textContent}`;
        el.wide = el.card.offsetWidth;
        place();
        world?.sharpen(at);
        stage?.load(box.theme).catch(() => {});
    }, 550);
}

function open() {
    world?.dive();
    location.hash = `#/${boxes[at].id}`;
}

const spot = e => (world ? world.pick((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2) : -1);
const onCard = e => Boolean(e.target.closest('.shelf-card'));

function onDown(e) {
    turned = 0;
    if (e.pointerType !== 'mouse' && !onCard(e)) held = { x: e.clientX, from: at, v: 0, t: e.timeStamp };
}

function onMove(e) {
    if (held) {
        const next = held.from - (e.clientX - held.x) / (innerWidth * 0.24);
        held.v = (next - (held.at ?? held.from)) / Math.max(1, e.timeStamp - held.t);
        held.at = next;
        held.t = e.timeStamp;
        turned = Math.max(turned, Math.abs(e.clientX - held.x));
        world?.select(next);
        const near = Math.max(0, Math.min(boxes.length - 1, Math.round(next)));
        if (near !== at) { choose(near); world?.select(next); }
        return;
    }
    if (e.pointerType !== 'mouse') return;
    const i = onCard(e) ? -1 : spot(e);
    $('shelf').classList.toggle('over', i >= 0);
    if (i >= 0) choose(i);
}

function onUp() {
    if (!held) return;
    const end = Math.max(0, Math.min(boxes.length - 1, Math.round((held.at ?? at) + Math.max(-3, Math.min(3, held.v * 130)))));
    held = null;
    if (end === at) world?.select(at);
    else choose(end);
}

function onClick(e) {
    if (onCard(e) || turned > 8) return;
    const i = spot(e);
    if (i < 0) return;
    // Au doigt, on ouvre le boîtier déjà sorti ; un autre commence par sortir du rang
    if (e.pointerType === 'mouse' || i === at) { choose(i); open(); }
    else choose(i);
}

let swept = 0;
function onWheel(e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    swept += e.deltaX;
    if (Math.abs(swept) < 70) return;
    choose(Math.max(0, Math.min(boxes.length - 1, at + Math.sign(swept))));
    swept = 0;
}

function onKey(e) {
    const to = { ArrowLeft: wrap(at - 1), ArrowRight: wrap(at + 1), Home: 0, End: boxes.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    choose(to);
}

export async function showShelf(items) {
    const order = i => (i.rank ? RANKS.indexOf(i.rank) : RANKS.length);
    const next = [...items].sort((a, b) => order(a) - order(b) || (a.position ?? 999) - (b.position ?? 999)).map(item => {
        const list = getList(item.list);
        return { id: item.list, name: item.name, rank: item.rank, picture: item.picture, count: itemsOf(item.list).length, theme: themeOf(list?.theme), color: list?.color, look: paletteOf(list) };
    });
    const shelf = $('shelf'), fresh = shelf.hidden;
    shelf.hidden = !next.length;
    if (!next.length) return;
    if (!el) build();
    const same = JSON.stringify(next) === shown;
    if (same && !fresh) { world?.select(at); return; }
    shown = JSON.stringify(next);
    const keep = fresh ? last : boxes[at]?.id;
    boxes = next;
    const home = boxes.findIndex(b => b.id === keep);
    const first = home >= 0 ? home : Math.floor(boxes.length / 2);
    choose(first, { quiet: true });

    const mine = ++run;
    stage = await getStage();
    world = await stage?.load('licences').catch(() => null) ?? null;
    if (mine !== run) return;
    shelf.classList.toggle('flat', !world);
    el.picture.hidden = Boolean(world);
    if (!world) { choose(at, { quiet: true }); return; }
    world.onPose = place;
    world.show(boxes, { at, home: home >= 0 });
}

// current : la liste ouverte à la place, pour retrouver son boîtier au retour
export function hideShelf(current) {
    last = current;
    run++;
    clearTimeout(rest);
    $('shelf').hidden = true;
    delete $('heroPin').dataset.theme;
    $('heroPin').style.cssText = '';
    paintBar();
}
