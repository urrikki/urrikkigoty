// ===== MOUVEMENT : défilement doux, entrées, scènes épinglées, lien avec la 3D =====
// Rien ici n'est indispensable : sans ce fichier, ou si le visiteur a demandé moins
// d'animations, les listes restent complètes et lisibles.
import { gsap, ScrollTrigger, SplitText, Lenis } from '../vendor/motion.js';
import { $, calm } from './dom.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const root = document.documentElement;
const wide = matchMedia('(min-width: 1000px) and (pointer: fine)');
const wait = ms => new Promise(done => setTimeout(done, ms));
const clamp = gsap.utils.clamp;

let lenis = null;
let stage = null;
let stageReady = Promise.resolve(null);
let view = null;      // animations de la vue affichée
let last = null;      // de quoi les rejouer si la fenêtre change de format
let heroRun = 0;
let trip = 0;
let entrance = null;  // entrée du titre en cours
let peeking = false;  // menu des mondes ouvert sur le décor
let warm = 0;
let open = false;     // classement posé sur des panneaux : le décor reste visible autour

const REST = 30; // angle de repos du boîtier : la tranche et son titre restent visibles

export const moving = () => root.classList.contains('motion');
export const getStage = () => stageReady;

// ── Démarrage ──
export function startMotion() {
    stageReady = import('./stage.js').then(({ Stage }) => {
        stage = new Stage($('stage'));
        stage.still = calm.matches;
        return stage;
    }).catch(err => {
        // Pas de WebGL : la page garde ses fonds unis
        console.warn('[3D] Scène indisponible', err);
        $('stage').hidden = true;
        root.classList.add('flat');
        return null;
    });

    if (!calm.matches) {
        root.classList.add('motion');
        smoothScroll(true);
        // Départ écrit noir sur blanc : lu pendant le chargement, il vaudrait « invisible »
        gsap.fromTo('#heroText', { yPercent: 0, autoAlpha: 1 }, {
            yPercent: -14, autoAlpha: 0, ease: 'none',
            scrollTrigger: { trigger: '#hero', start: 'top top', end: () => `+=${innerHeight * 0.55}`, scrub: true, invalidateOnRefresh: true }
        });
        tiltCovers();
        magnets();
    }

    ScrollTrigger.addEventListener('refresh', () => { heroRun = Math.max(0, $('hero').offsetHeight - innerHeight); });
    heroRun = Math.max(0, $('hero').offsetHeight - innerHeight);
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add((time, delta) => {
        lenis?.raf(time * 1000);
        const y = scrollY;
        $('topbar').classList.toggle('solid', y > heroRun + innerHeight * 0.55);
        if (!stage) return;
        const sheet = $('detail').open && !$('detail').classList.contains('leaving');
        stage.spotTo = sheet ? 1 : 0;
        stage.scroll = calm.matches || peeking || sheet ? 0 : clamp(0, 1, y / (heroRun + innerHeight * 0.3));
        stage.veilTo = peeking || sheet ? 0 : clamp(0, 1, (y - heroRun * 0.7) / (innerHeight * 0.72)) * (stage.current?.veil ?? 0.86) * (open ? 0.5 : 1);
        stage.speed = lenis ? lenis.velocity / 30 : 0;
        stage.paused = Boolean(document.querySelector('.atlas[open]:not(.live)'));
        stage.tick(delta / 1000);
    });
    addEventListener('resize', spotCase);
    wide.addEventListener('change', () => { if (last) playView(...last); });
}

// L'admin garde le défilement natif : le glisser-déposer fait défiler la page tout seul
export function smoothScroll(on) {
    if (on === Boolean(lenis) || calm.matches) return;
    if (!on) { lenis.destroy(); lenis = null; return; }
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1.05, virtualScroll: glide, prevent: node => Boolean(node.closest?.('dialog')) });
    lenis.on('scroll', ScrollTrigger.update);
}

export function scrollTo(target, { instant = false } = {}) {
    if (lenis) lenis.scrollTo(target, { immediate: instant, force: true, duration: 1.5, easing: t => 1 - Math.pow(1 - t, 4) });
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'instant' });
    else target.scrollIntoView({ behavior: 'instant', block: 'start' });
}

export const toList = options => scrollTo($('contenu').offsetTop, options);

// Un seul cran de molette mène du décor au classement entier, et inversement
const GLIDE = 1.5; // secondes
let arrival = -1e4, rolled = 0;
function glide({ deltaY, event }) {
    if (event.type !== 'wheel' || event.ctrlKey || !deltaY || document.querySelector('dialog[open]')) return true;
    const gap = event.timeStamp - rolled;
    rolled = event.timeStamp;
    const gliding = event.timeStamp < arrival;
    // L'élan d'un pavé tactile dure plus longtemps que le trajet : il ne doit pas dépasser la liste
    const inertia = gap < 80 && event.timeStamp - arrival < 600;
    const top = $('contenu').offsetTop, down = deltaY > 0;
    const leaves = down ? scrollY < top - 4 : scrollY > 0 && scrollY <= top + 4;
    if (!gliding && !inertia && !leaves) return true;
    event.preventDefault();
    if (gliding || inertia) return false;
    arrival = event.timeStamp + GLIDE * 1000;
    lenis.scrollTo(down ? top : 0, { duration: GLIDE, force: true, easing: t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) });
    return false;
}

// ── D'un monde à l'autre ──
const PAGE = '#heroPin, #contenu, #next, .footer';

// Un lien sous le pointeur : son monde se prépare, le passage sera immédiat
export function prepare(theme) {
    clearTimeout(warm);
    warm = setTimeout(() => stage?.load(theme).catch(() => {}), 90);
}

// Menu des mondes : le décor du lien survolé passe en direct derrière la liste
export const canPeek = () => Boolean(stage?.current) && moving() && wide.matches;
export function peek(theme, options) {
    peeking = true;
    clearTimeout(warm);
    warm = setTimeout(() => stage.go(theme, options), 140);
}
export function endPeek(theme, options) {
    if (!peeking) return;
    peeking = false;
    clearTimeout(warm);
    if (theme) stage.go(theme, options);
}

export async function travel(update, { theme, color, tint, first = false }) {
    const mine = ++trip;
    const settle = (s, options) => { if (s) { s.home = theme; s.go(theme, { color, tint, ...options }); } };
    if (!moving()) {
        update();
        window.scrollTo(0, 0);
        root.classList.remove('booting');
        settle(await stageReady, { instant: true });
        return;
    }
    if (first) {
        update();
        stageReady.then(s => { if (mine === trip) settle(s); });
        await Promise.race([document.fonts.ready, wait(900)]);
        root.classList.remove('booting');
        if (mine === trip) titleIn(theme);
        return;
    }
    // Le nouveau monde se charge pendant que la page s'efface
    const ready = stage?.load(theme).catch(() => null);
    await gsap.to(`${PAGE}, #atlas > *`, { autoAlpha: 0, y: -46, duration: 0.38, ease: 'power2.in', overwrite: true });
    await Promise.race([ready, wait(1100)]);
    if (mine !== trip) return;
    entrance?.progress(1); // sinon l'ancien titre se remettrait en place par-dessus le nouveau
    update();
    scrollTo(0, { instant: true });
    stageReady.then(s => { if (mine === trip) settle(s); });
    gsap.set(PAGE, { clearProps: 'transform,opacity,visibility' });
    gsap.from('#contenu, #next, .footer', { autoAlpha: 0, duration: 0.6, delay: 0.3, clearProps: 'opacity,visibility' });
    titleIn(theme);
    ScrollTrigger.refresh();
}

// Entrée du titre : chaque univers a son geste
const rise = { yPercent: 115, rotation: 4, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: 0.028 };
const TITLES = {
    goty: { yPercent: 130, rotationX: -85, autoAlpha: 0, transformOrigin: '50% 100%', duration: 1.5, ease: 'expo.out', stagger: { each: 0.035, from: 'center' } },
    indes: { y: () => gsap.utils.random(-160, -60), rotation: () => gsap.utils.random(-40, 40), scale: 1.5, autoAlpha: 0, duration: 0.9, ease: 'steps(7)', stagger: 0.07 },
    course: { x: 900, skewX: -45, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.035 },
    'assassins-creed': { y: -620, autoAlpha: 0, scaleY: 2.4, duration: 1.2, ease: 'power4.out', stagger: { each: 0.03, from: 'random' } },
    'batman-arkham': { y: 70, autoAlpha: 0, filter: 'blur(18px)', duration: 1.5, ease: 'power3.out', stagger: { each: 0.06, from: 'random' } },
    bioshock: { y: 190, rotation: () => gsap.utils.random(-24, 24), autoAlpha: 0, duration: 2.2, ease: 'power3.out', stagger: 0.07 },
    'call-of-duty': { scale: 2.6, autoAlpha: 0, duration: 0.28, ease: 'power4.in', stagger: 0.055 },
    'elder-scrolls': { scaleY: 0, transformOrigin: '50% 100%', autoAlpha: 0, duration: 1.4, ease: 'expo.out', stagger: 0.05 },
    fallout: { rotation: -120, y: 60, autoAlpha: 0, duration: 1, ease: 'back.out(2)', stagger: 0.06 },
    'gears-of-war': { y: -520, duration: 0.95, ease: 'bounce.out', stagger: { each: 0.05, from: 'random' } },
    'god-of-war': { x: -260, skewX: 50, autoAlpha: 0, duration: 0.7, ease: 'expo.out', stagger: 0.03 },
    'grand-theft-auto': { scale: 0, rotation: -28, duration: 0.7, ease: 'back.out(2.6)', stagger: 0.035 },
    halo: { scaleX: 4, autoAlpha: 0, filter: 'blur(12px)', duration: 1.4, ease: 'expo.out', stagger: { each: 0.05, from: 'center' } },
    'mass-effect': { x: 420, scaleX: 7, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: 0.035 },
    'super-mario': { y: -420, duration: 1.05, ease: 'bounce.out', stagger: 0.07 },
    zelda: { y: 40, autoAlpha: 0, filter: 'blur(16px) brightness(3)', duration: 1.7, ease: 'power2.out', stagger: { each: 0.05, from: 'random' } }
};

function decode(el, text) {
    const glyphs = '01<>/\\|=+#%$ABCDEFX';
    const state = { n: 0 };
    el.setAttribute('aria-label', text);
    return gsap.to(state, {
        n: text.length, duration: 1.3, ease: 'none',
        onUpdate: () => {
            const done = Math.floor(state.n);
            el.textContent = text.slice(0, done) + [...text.slice(done)].map(c => (c === ' ' ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)])).join('');
        },
        onComplete: () => { el.textContent = text; el.removeAttribute('aria-label'); }
    });
}

function titleIn(theme) {
    const el = $('title');
    gsap.fromTo('#back, #heroText .hero-foot > *', { y: 34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, delay: 0.5, ease: 'power3.out', stagger: 0.1, overwrite: true, clearProps: 'transform,opacity,visibility' });
    if (theme === 'metal-gear-solid') { entrance = decode(el, el.textContent); return; }
    if (theme === 'uncharted') {
        entrance = gsap.fromTo(el, { clipPath: 'inset(-20% 100% -20% -5%)' }, { clipPath: 'inset(-20% -5% -20% -5%)', duration: 1.5, ease: 'power1.inOut', clearProps: 'clipPath' });
        return;
    }
    const split = new SplitText(el, { type: 'words,chars' });
    entrance = gsap.from(split.chars, { ...(TITLES[theme] || rise), delay: 0.12, onComplete: () => split.revert() });
}

// ── Vue : arrivée des jaquettes, défilé, frise, mur ──
const drop = { y: 90, autoAlpha: 0, duration: 0.95, ease: 'power3.out' };
const DROPS = {
    goty: { y: 120, rotationX: -50, transformOrigin: '50% 100%', autoAlpha: 0, duration: 1.1, ease: 'expo.out' },
    indes: { y: -40, rotation: 16, scale: 1.35, autoAlpha: 0, duration: 0.5, ease: 'steps(5)' },
    course: { x: 480, skewX: -22, autoAlpha: 0, duration: 0.75, ease: 'expo.out' },
    'assassins-creed': { y: -260, autoAlpha: 0, duration: 0.9, ease: 'power4.out' },
    'batman-arkham': { y: 60, autoAlpha: 0, filter: 'brightness(0) blur(8px)', duration: 1.2, ease: 'power2.out' },
    bioshock: { y: 160, rotation: () => gsap.utils.random(-9, 9), autoAlpha: 0, duration: 1.7, ease: 'power3.out' },
    'call-of-duty': { scale: 1.7, autoAlpha: 0, duration: 0.32, ease: 'power4.in' },
    fallout: { rotation: -35, y: 90, autoAlpha: 0, duration: 0.9, ease: 'back.out(1.8)' },
    'gears-of-war': { y: -340, autoAlpha: 0, duration: 0.8, ease: 'bounce.out' },
    'god-of-war': { x: -160, skewX: 24, autoAlpha: 0, duration: 0.7, ease: 'expo.out' },
    'grand-theft-auto': { scale: 0.2, rotation: 14, autoAlpha: 0, duration: 0.6, ease: 'back.out(2)' },
    halo: { scaleX: 1.9, autoAlpha: 0, filter: 'blur(14px)', duration: 1, ease: 'expo.out' },
    'mass-effect': { x: 340, scaleX: 3, autoAlpha: 0, duration: 0.9, ease: 'expo.out' },
    'metal-gear-solid': { clipPath: 'inset(0 0 100% 0)', autoAlpha: 0.2, duration: 0.7, ease: 'steps(12)' },
    'super-mario': { y: -240, autoAlpha: 0, duration: 0.95, ease: 'bounce.out' },
    uncharted: { y: -60, rotation: () => gsap.utils.random(-26, 26), scale: 1.5, autoAlpha: 0, duration: 0.6, ease: 'power3.in' },
    zelda: { y: 50, autoAlpha: 0, filter: 'brightness(3) blur(10px)', duration: 1.2, ease: 'power2.out' }
};
const CLEAR = 'transform,translate,rotate,scale,opacity,visibility,filter,clipPath';

export function playView(container, { theme, animate = true }) {
    view?.revert();
    view = null;
    last = [container, { theme, animate: false }];
    open = Boolean(container.querySelector('.board, .few'));
    if (!moving()) return;
    view = gsap.context(() => {
        const cleanups = [];
        const pinned = wide.matches;
        const timeline = container.querySelector('.timeline');
        const wall = container.querySelector('.wall');
        if (timeline && pinned) cleanups.push(slide(timeline, timeline.querySelector('.timeline-track'), '.year', timeline.querySelector('.year-index')));
        if (wall && pinned) cleanups.push(spread(wall, animate));

        container.querySelectorAll('.tier').forEach(tier => {
            ScrollTrigger.create({ trigger: tier, start: 'top 82%', once: true, onEnter: () => tier.classList.add('in') });
        });
        const cards = [...container.querySelectorAll('.item')].filter(el => !el.matches('.wall .item') && !(pinned && el.closest('.timeline')));
        if (animate && cards.length) {
            const from = DROPS[theme] || drop;
            gsap.set(cards, { autoAlpha: 0 });
            ScrollTrigger.batch(cards, {
                start: 'top 96%', once: true, interval: 0.08, batchMax: 80,
                onEnter: batch => gsap.fromTo(batch, { ...from, duration: undefined, ease: undefined },
                    { x: 0, y: 0, rotation: 0, rotationX: 0, skewX: 0, scale: 1, scaleX: 1, autoAlpha: 1, ...(from.filter && { filter: 'brightness(1) blur(0px)' }), ...(from.clipPath && { clipPath: 'inset(0 0 0% 0)' }), duration: from.duration, ease: from.ease, stagger: Math.min(0.055, 1.1 / batch.length), clearProps: CLEAR })
            });
        }
        return () => cleanups.forEach(fn => fn?.());
    });
    ScrollTrigger.refresh();
}

// Section épinglée : on défile vers le bas, le contenu part vers la gauche
function slide(section, track, selector, index) {
    const cells = [...track.querySelectorAll(selector)];
    let distance = 0, boxes = [];
    const measure = () => {
        distance = Math.max(0, track.scrollWidth - track.clientWidth);
        section.style.height = `${innerHeight + distance}px`;
        boxes = cells.map(el => ({ el, middle: el.offsetLeft + el.offsetWidth / 2 }));
    };
    const buttons = index ? [...index.querySelectorAll('button')] : [];
    const move = progress => {
        const x = progress * distance;
        section.style.setProperty('--x', x.toFixed(1));
        let best = null;
        for (const { el, middle } of boxes) {
            const c = ((middle - x) / innerWidth) * 2 - 1;
            el.style.setProperty('--c', clamp(-2, 2, c).toFixed(3));
            if (!best || Math.abs(c) < Math.abs(best.c)) best = { el, c };
        }
        const year = best?.el.dataset.year;
        buttons.forEach(b => b.toggleAttribute('aria-current', b.dataset.year === year));
    };
    const top = () => section.getBoundingClientRect().top + scrollY;
    const goTo = el => scrollTo(top() + clamp(0, distance, el.offsetLeft + el.offsetWidth / 2 - innerWidth / 2));

    measure();
    ScrollTrigger.addEventListener('refreshInit', measure);
    gsap.to(track, {
        x: () => -distance, ease: 'none',
        scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true, onUpdate: self => move(self.progress), onRefresh: self => move(self.progress) }
    });
    move(0);
    const onFocus = e => { const el = e.target.closest(selector); if (el && e.target.matches(':focus-visible')) goTo(el); };
    const onPick = e => { const b = e.target.closest('button[data-year]'); if (b) goTo(cells.find(c => c.dataset.year === b.dataset.year)); };
    track.addEventListener('focusin', onFocus);
    index?.addEventListener('click', onPick);
    return () => {
        ScrollTrigger.removeEventListener('refreshInit', measure);
        track.removeEventListener('focusin', onFocus);
        index?.removeEventListener('click', onPick);
        section.style.height = '';
        section.style.removeProperty('--x');
    };
}

// Galerie : un mur courbe sans fin, qu'on attrape et qu'on fait glisser
function spread(wall, animate) {
    const plane = wall.querySelector('.wall-plane');
    const cards = [...plane.querySelectorAll('.item')];
    const cols = Math.round(Math.sqrt(cards.length * 1.75));
    const rows = Math.ceil(cards.length / cols);
    const doubles = Array.from({ length: cols * rows - cards.length }, (_, i) => {
        const copy = cards[(i * 7) % cards.length].cloneNode(true);
        copy.tabIndex = -1;
        copy.setAttribute('aria-hidden', 'true');
        plane.append(copy);
        return copy;
    });
    const tiles = [...cards, ...doubles];
    const at = { x: 0, y: 0 }, push = { x: 0.5, y: 0.28 };
    let step = [0, 0], held = null, seen = true, dropped = -1e3;
    const layout = () => {
        const w = Math.max(150, innerWidth * 0.128);
        wall.style.setProperty('--tile', `${w}px`);
        step = [w * 1.16, w * 1.5 + w * 0.2];
    };
    const wrap = (v, size) => ((((v + size / 2) % size) + size) % size) - size / 2;
    const draw = () => {
        if (!seen || document.querySelector('dialog[open]')) return;
        if (!held) {
            at.x += push.x; at.y += push.y;
            push.x += (Math.sign(push.x || 1) * 0.35 - push.x) * 0.04;
            push.y += (Math.sign(push.y || 1) * 0.18 - push.y) * 0.04;
        }
        const W = cols * step[0], H = rows * step[1], halfW = innerWidth / 2, halfH = wall.clientHeight / 2;
        tiles.forEach((el, i) => {
            const c = i % cols, r = Math.floor(i / cols);
            const x = wrap(c * step[0] + at.x, W), y = wrap(r * step[1] + (c % 2) * step[1] * 0.5 + at.y, H);
            const nx = x / halfW, ny = y / halfH;
            el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${((nx * nx + ny * ny) * 130 - 60).toFixed(1)}px) rotateY(${(-nx * 24).toFixed(2)}deg) rotateX(${(ny * 13).toFixed(2)}deg)`;
        });
    };
    const down = e => {
        if (e.button) return;
        held = { x: e.clientX, y: e.clientY, far: 0 };
    };
    const drag = e => {
        if (!held) return;
        const dx = e.clientX - held.x, dy = e.clientY - held.y;
        held.far += Math.abs(dx) + Math.abs(dy);
        if (held.far > 6 && !wall.classList.contains('grabbing')) { wall.classList.add('grabbing'); wall.setPointerCapture(e.pointerId); }
        at.x += dx; at.y += dy;
        push.x = dx * 0.9; push.y = dy * 0.9;
        held.x = e.clientX; held.y = e.clientY;
    };
    const up = e => {
        if (held?.far > 6) dropped = e.timeStamp;
        setTimeout(() => wall.classList.remove('grabbing'), 30);
        held = null;
    };
    // Le clic qui suit un glissé n'ouvre pas la jaquette restée sous le pointeur
    const click = e => { if (e.timeStamp - dropped < 80) { e.preventDefault(); e.stopPropagation(); } };
    const focus = e => {
        const i = tiles.indexOf(e.target.closest('.item'));
        if (i < 0 || !e.target.matches(':focus-visible')) return;
        push.x = push.y = 0;
        const c = i % cols, r = Math.floor(i / cols);
        gsap.to(at, { x: at.x - wrap(c * step[0] + at.x, cols * step[0]), y: at.y - wrap(r * step[1] + (c % 2) * step[1] * 0.5 + at.y, rows * step[1]), duration: 0.6, ease: 'power3.out' });
    };
    layout();
    draw();
    if (animate) gsap.from(plane, { scale: 1.6, rotation: 3, autoAlpha: 0, duration: 1.5, ease: 'expo.out' });
    const eye = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
    eye.observe(wall);
    gsap.ticker.add(draw);
    const off = new AbortController(), { signal } = off;
    addEventListener('resize', layout, { signal });
    for (const [type, fn] of Object.entries({ pointerdown: down, pointermove: drag, pointerup: up, pointercancel: up, focusin: focus })) wall.addEventListener(type, fn, { signal });
    wall.addEventListener('click', click, { signal, capture: true });
    return () => {
        eye.disconnect();
        gsap.ticker.remove(draw);
        off.abort();
        doubles.forEach(el => el.remove());
        tiles.forEach(el => { el.style.transform = ''; });
    };
}

// ── Sous le pointeur ──
function tiltCovers() {
    let card = null;
    const reset = () => { card?.style.removeProperty('--rx'); card?.style.removeProperty('--ry'); card = null; };
    addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const next = e.target.closest?.('.item.game');
        if (next !== card) { reset(); card = next; }
        if (!card) return;
        const box = card.querySelector('.cover').getBoundingClientRect();
        const x = clamp(0, 1, (e.clientX - box.left) / box.width), y = clamp(0, 1, (e.clientY - box.top) / box.height);
        card.style.setProperty('--rx', `${((0.5 - y) * 20).toFixed(1)}deg`);
        card.style.setProperty('--ry', `${((x - 0.5) * 26).toFixed(1)}deg`);
        card.style.setProperty('--gx', `${(x * 100).toFixed(0)}%`);
        card.style.setProperty('--gy', `${(y * 100).toFixed(0)}%`);
    }, { passive: true });
    document.addEventListener('pointerleave', reset);
}

// Les grands boutons suivent un peu le pointeur
function magnets() {
    document.addEventListener('pointermove', e => {
        const el = e.target.closest?.('.enter, .worlds-btn');
        if (!el || e.pointerType === 'touch') return;
        const box = el.getBoundingClientRect();
        gsap.to(el, { x: (e.clientX - box.left - box.width / 2) * 0.22, y: (e.clientY - box.top - box.height / 2) * 0.3, duration: 0.4, overwrite: 'auto' });
        if (el.magnet) return;
        el.magnet = true;
        el.addEventListener('pointerleave', () => { el.magnet = false; gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .4)', overwrite: 'auto' }); }, { once: true });
    }, { passive: true });
}

// Le sujet du décor se place derrière le boîtier
function spotCase() {
    const stand = $('detail').querySelector('.case');
    if (!stand || !stage) return;
    const box = stand.getBoundingClientRect();
    stage.spot = [((box.left + box.width / 2) / innerWidth) * 2 - 1, 1 - ((box.top + box.height / 2) / innerHeight) * 2];
}

// ── Fiche : la jaquette quitte la liste, devient un boîtier et se pose ──
export function openCase(sheet, from, direction = 0) {
    // Une fermeture encore en cours refermerait cette fiche-ci
    gsap.killTweensOf(sheet);
    gsap.set(sheet, { clearProps: 'opacity,visibility,transform' });
    sheet.classList.remove('leaving');
    spotCase();
    const box = sheet.querySelector('.case-box');
    const drag = turnable(sheet.querySelector('.case'), box);
    if (!moving()) return;
    const stand = sheet.querySelector('.case');
    const tl = gsap.timeline();
    if (from) {
        const a = from.getBoundingClientRect(), b = stand.getBoundingClientRect();
        tl.from(stand, { x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2, scale: a.height / b.height, duration: 1.05, ease: 'expo.inOut', clearProps: 'transform' }, 0)
            .fromTo(drag, { turn: 0 }, { turn: 360 + REST, duration: 1.35, ease: 'power3.inOut', onComplete: () => { drag.turn = REST; } }, 0)
            .from(sheet.querySelector('.case-light'), { autoAlpha: 0, duration: 0.9 }, 0.6);
    } else {
        tl.fromTo(drag, { turn: REST - (direction || 1) * 220 }, { turn: REST, duration: 1, ease: 'expo.out' }, 0);
    }
    const at = from ? 0.55 : 0.1;
    tl.from(sheet.querySelector('.sheet-rank'), { scale: 2.6, autoAlpha: 0, duration: 0.45, ease: 'power4.in' }, at)
        .fromTo(sheet.querySelector('article'), { x: -7 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, .25)', clearProps: 'transform' }, at + 0.45)
        .from(sheet.querySelectorAll('.body > :not(.sheet-rank)'), { y: 46, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07, clearProps: 'transform,opacity,visibility' }, at);
}

export function closeCase(sheet) {
    if (!moving()) { sheet.close(); return; }
    sheet.classList.add('leaving'); // la liste réapparaît pendant que la fiche s'efface
    gsap.to(sheet, { autoAlpha: 0, scale: 0.97, duration: 0.26, ease: 'power2.in', onComplete: () => { sheet.close(); gsap.set(sheet, { clearProps: 'opacity,visibility,transform' }); } });
}

// Le boîtier tourne sous le doigt et garde son élan
function turnable(stand, box) {
    box.style.setProperty('--half', `${stand.offsetWidth / 2}px`);
    const state = { turn: REST, tip: 3, spin: 0 };
    let held = null;
    const draw = () => {
        if (!box.isConnected) { gsap.ticker.remove(draw); return; }
        if (!held) { state.turn += state.spin; state.spin *= 0.94; }
        box.style.transform = `rotateX(${state.tip.toFixed(2)}deg) rotateY(${state.turn.toFixed(2)}deg)`;
    };
    gsap.ticker.add(draw);
    stand.addEventListener('pointerdown', e => { held = e.clientX; stand.setPointerCapture(e.pointerId); });
    stand.addEventListener('pointermove', e => {
        if (held === null) return;
        state.spin = (e.clientX - held) * 0.5;
        state.turn += state.spin;
        held = e.clientX;
    });
    for (const type of ['pointerup', 'pointercancel']) stand.addEventListener(type, () => { held = null; });
    draw();
    return state;
}

// ── Panneaux ──
export function playPanel(panel) {
    if (!moving()) return;
    gsap.from(panel, { y: 60, autoAlpha: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    gsap.from(panel.querySelectorAll('.bar'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.9, ease: 'expo.out', stagger: 0.03, delay: 0.15, clearProps: 'transform' });
}

export { gsap };
