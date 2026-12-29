// ===== TABLEAU : toute la tier list d'un seul coup d'œil =====
import { $ } from './dom.js';

const BIG = 300, SMALL = 40; // hauteur d'une jaquette, en pixels

// La plus grande taille de jaquette qui laisse tout le tableau à l'écran, barre d'outils comprise
export function fitBoard() {
    const board = document.querySelector('.board:not(.arrange)');
    if (!board) return;
    const above = board.getBoundingClientRect().top - $('contenu').getBoundingClientRect().top;
    const room = innerHeight - above - 14;
    let size = BIG;
    do board.style.setProperty('--tile', `${Math.round(size)}px`);
    while (board.offsetHeight > room && (size *= 0.97) > SMALL);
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
