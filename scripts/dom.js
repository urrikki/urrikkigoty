// ===== PETITS OUTILS DOM =====
export const $ = id => document.getElementById(id);

// h('a.cover', { href }, enfants…) : le texte passe toujours par textContent, jamais par innerHTML.
export function h(selector, props = {}, ...children) {
    const [tag, ...classes] = selector.split('.');
    const el = document.createElement(tag || 'div');
    if (classes.length) el.className = classes.join(' ');
    for (const [key, value] of Object.entries(props)) {
        // draggable="false" doit être écrit : un lien se glisse par défaut, ce qui bloque Sortable
        if (value === undefined || value === null || (value === false && key !== 'draggable')) continue;
        if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
        else if (key === 'dataset') Object.assign(el.dataset, value);
        else if (key === 'style') el.style.cssText = value;
        else if (key in el && key !== 'list' && key !== 'form') el[key] = value;
        else el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
    return el;
}

export function toast(message, isError = false) {
    const el = h(`p.toast${isError ? '.error' : ''}`, {}, message);
    $('toasts').append(el);
    setTimeout(() => el.remove(), isError ? 6000 : 2800);
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

export const plural = (n, one, many = `${one}x`) => `${n} ${n > 1 ? many : one}`;

// Début d'une critique, coupé à la fin d'une phrase
export function excerpt(text = '', max = 190) {
    const flat = text.replace(/\s+/g, ' ').trim();
    if (flat.length <= max) return flat;
    const cut = flat.slice(0, max);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    return end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

export function openPanel(title, ...content) {
    const panel = $('panel');
    panel.replaceChildren(
        h('header', {}, h('h2', { id: 'panelTitle' }, title), h('button.close', { type: 'button', onclick: () => panel.close() }, 'Fermer')),
        ...content.filter(Boolean)
    );
    if (!panel.open) panel.showModal();
    return panel;
}
