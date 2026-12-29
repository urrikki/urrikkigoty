// ===== TABLEAU : toute la tier list d'un seul coup d'œil =====
import { $ } from './dom.js';

const BIG = 300, SMALL = 70, SMALL_PHONE = 56; // hauteur d'une jaquette, en pixels

// La plus grande taille de jaquette qui laisse tout le tableau à l'écran, barre d'outils comprise
export function fitBoard() {
    const board = document.querySelector('.board:not(.arrange)');
    if (!board) return;
    const above = board.getBoundingClientRect().top - $('contenu').getBoundingClientRect().top;
    const room = innerHeight - above - 14;
    const least = innerWidth < 760 ? SMALL_PHONE : SMALL;
    let size = BIG;
    do board.style.setProperty('--tile', `${Math.round(size)}px`);
    while (board.offsetHeight > room && (size *= 0.97) > least);
}

// Au doigt, la barre d'adresse change la hauteur en plein défilement : seule la largeur compte
export function watchBoard() {
    const touch = matchMedia('(pointer: coarse)');
    let width = innerWidth;
    addEventListener('resize', () => {
        if (touch.matches && innerWidth === width) return;
        width = innerWidth;
        fitBoard();
    });
    const above = new ResizeObserver(fitBoard);
    for (const bar of [document.querySelector('.toolbar'), $('filters')]) above.observe(bar);
}

// ── Couleur d'un cadre : la teinte la plus présente sur la jaquette ──
const tones = new Map();
const pad = Object.assign(document.createElement('canvas'), { width: 20, height: 28 });

function readTone(img) {
    const c = pad.getContext('2d', { willReadFrequently: true });
    c.clearRect(0, 0, pad.width, pad.height);
    c.drawImage(img, 0, 0, pad.width, pad.height);
    const { data } = c.getImageData(0, 0, pad.width, pad.height);
    const hues = Array.from({ length: 18 }, () => ({ weight: 0, x: 0, y: 0 }));
    for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
        const high = Math.max(r, g, b), chroma = high - Math.min(r, g, b);
        if (chroma < 0.12) continue;
        const hue = ((high === r ? (g - b) / chroma : high === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * 60 + 360) % 360;
        const bin = hues[Math.floor(hue / 20) % 18], angle = (hue * Math.PI) / 180;
        bin.weight += chroma;
        bin.x += Math.cos(angle) * chroma;
        bin.y += Math.sin(angle) * chroma;
    }
    const best = hues.reduce((a, b) => (b.weight > a.weight ? b : a));
    if (best.weight < 9) return '#C4CDD2'; // jaquette en noir et blanc : cadre argenté
    return `hsl(${Math.round((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360} 72% 58%)`;
}

export function dye(card, img, picture) {
    const apply = () => card.style.setProperty('--tone', tones.get(picture));
    if (tones.has(picture)) { apply(); return; }
    img.addEventListener('load', () => {
        try { tones.set(picture, readTone(img)); } catch { return; } // image d'un autre site : illisible, le cadre garde l'accent
        apply();
    }, { once: true });
}
