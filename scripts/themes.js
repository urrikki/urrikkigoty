// ===== UNIVERS VISUELS =====
// Un univers = une palette, une police de titre et un monde 3D du même nom dans scripts/worlds/.
// Pour en ajouter un : une entrée ici, un fichier là-bas, puis "theme": "son-id" dans data/library.json.
//
// Palette : bg fond, surface panneaux, ink texte, muted texte discret,
//           accent couleur forte (tier S), on texte posé sur l'accent.

// ── Univers ─────────────────────────────────────────

const world = (label, font, [bg, surface, ink, muted, accent, on], extra = {}) =>
    ({ label, font, bg, surface, ink, muted, accent, on, ...extra });

export const THEMES = {
    goty:      world('Cérémonie', 'Anybody:wdth,wght@50..150,400..900', ['#040C0E', '#0D1E22', '#F1F6F4', '#94ADAE', '#F0A062', '#1D0F04'], { weight: 800 }),
    licences:  world('Boutique', 'Bricolage Grotesque:opsz,wght@12..96,400..800', ['#CFDCE4', '#E4ECF1', '#152230', '#43566A', '#B4281A', '#FFFFFF'], { weight: 800 }),
    indes:     world('Fanzine', 'Bagel Fat One', ['#F9DCE4', '#FFEEF2', '#1E2A9C', '#4A4F9E', '#2436C9', '#FFFFFF']),
    course:    world('Circuit', 'Barlow Condensed:ital,wght@1,800', ['#434A52', '#343A41', '#FFFFFF', '#CBD2D8', '#FFD91A', '#1B1E22'], { weight: 800, style: 'italic' }),

    'assassins-creed':  world('Animus', 'Jura:wght@300..700', ['#EDF1F4', '#FFFFFF', '#1D2730', '#566370', '#B3121D', '#FFFFFF'], { weight: 400 }),
    'batman-arkham':    world('Nuit gothique', 'Grenze Gotisch:wght@400..800', ['#17262C', '#213640', '#E4ECE4', '#A3B7B6', '#9BD35A', '#10200C'], { weight: 700 }),
    bioshock:           world('Cité engloutie', 'Limelight', ['#07393F', '#0D4C53', '#F3EBD2', '#A9C6BF', '#E8B65A', '#1E1605']),
    'call-of-duty':     world('Zone de combat', 'Stardos Stencil:wght@700', ['#A9A886', '#BDBC9C', '#1D2114', '#363B2A', '#7A1A0C', '#FFFFFF'], { weight: 700 }),
    'elder-scrolls':    world('Terres du Nord', 'Cinzel:wght@400..900', ['#C6CDD1', '#DAE0E3', '#1C242A', '#48545D', '#2F4A66', '#FFFFFF'], { weight: 600 }),
    fallout:            world('Abri', 'Righteous', ['#12477A', '#1A568F', '#FFF6D6', '#BFD3E2', '#FFD23B', '#14283B']),
    'gears-of-war':     world('Béton et acier', 'Saira Stencil One', ['#8E8D89', '#A19F9A', '#14110F', '#2A2522', '#7E0B12', '#FFFFFF']),
    'god-of-war':       world('Sparte', 'Caesar Dressing', ['#D9D2C7', '#E8E3DA', '#231A17', '#5C4E47', '#A3140F', '#FFFFFF']),
    'grand-theft-auto': world('Planche de BD', 'Bowlby One', ['#FFB787', '#FFD0AE', '#1C1420', '#54364B', '#8E1450', '#FFFFFF']),
    halo:               world('Anneau', 'Oxanium:wght@400..800', ['#22394A', '#2D4A5E', '#EDF5F7', '#A9C2CF', '#7FD6C2', '#0C2320'], { weight: 700 }),
    'mass-effect':      world('Relais cosmodésique', 'Saira:wght@400..800', ['#0C1430', '#172145', '#EEF2FA', '#A2AECB', '#FF5A4D', '#23060A'], { weight: 600 }),
    'metal-gear-solid': world('Codec', 'Share Tech', ['#16302B', '#1F403A', '#DDF5E6', '#96BBAB', '#5FE3A1', '#07241A']),
    'super-mario':      world('Plaines colorées', 'Lilita One', ['#8FD3FF', '#C4E8FF', '#2A1408', '#4B3A3A', '#B3101C', '#FFFFFF']),
    uncharted:          world('Carnet de fouilles', 'Covered By Your Grace', ['#CDB78C', '#DECDA8', '#2B2012', '#5A472C', '#8C2A10', '#FFFFFF']),
    zelda:              world('Forêt sacrée', 'Almendra:wght@400;700', ['#10382A', '#194A38', '#F5EED2', '#A9C7AE', '#F0C64A', '#1D1A05'], { weight: 700 }),

    libre:     world('Neutre (couleur au choix)', 'Bricolage Grotesque:opsz,wght@12..96,400..800', ['#E6E8EC', '#F6F7F9', '#1B1F27', '#525A68', '#3A57A8', '#FFFFFF'], { weight: 800 })
};

export const themeOf = id => (THEMES[id] ? id : 'libre');

const fontName = theme => theme.font.split(':')[0];

// La même police, pour écrire dans un canvas
export const canvasFont = (theme, size) => `${theme.style || 'normal'} ${theme.weight || 400} ${size}px "${fontName(theme)}"`;

// Une règle par univers : tout élément [data-theme] porte sa propre palette.
export function installThemes() {
    const css = Object.entries(THEMES).map(([id, t]) => `[data-theme="${id}"]{
        --bg:${t.bg};--surface:${t.surface};--ink:${t.ink};--muted:${t.muted};--accent:${t.accent};--on:${t.on};
        --display:'${fontName(t)}';--display-weight:${t.weight || 400};--display-style:${t.style || 'normal'}}`).join('\n');
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
}

// Police déjà demandée : sa promesse se résout quand la feuille de style est là
const requested = new Map();

export function loadFonts(ids) {
    const fonts = [...new Set(ids.map(id => THEMES[themeOf(id)].font))];
    const fresh = fonts.filter(f => !requested.has(f));
    if (fresh.length) {
        const link = document.createElement('link');
        const ready = new Promise(done => { link.onload = link.onerror = done; });
        fresh.forEach(f => requested.set(f, ready));
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?${fresh.map(f => `family=${f.replaceAll(' ', '+')}`).join('&')}&display=swap`;
        document.head.append(link);
    }
    return Promise.all(fonts.map(f => requested.get(f)));
}

const channels = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
const toHex = rgb => `#${rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
const tooLight = ([r, g, b]) => (r * 299 + g * 587 + b * 114) / 1000 > 110;

// Couleur libre : on garde l'accent lisible en l'assombrissant si besoin.
export function customAccent(color) {
    if (!color) return '';
    const accent = tooLight(channels(color)) ? `color-mix(in oklab, ${color} 55%, black)` : color;
    return `--accent:${accent};--bg:color-mix(in oklab, ${color} 14%, #EDEFF3);--surface:color-mix(in oklab, ${color} 5%, #FAFBFC)`;
}

// Les mêmes mélanges, en code couleur : la 3D et les canvas ne lisent pas color-mix.
export const customBackground = color => (color ? toHex(channels(color).map((c, i) => c * 0.14 + [0xED, 0xEF, 0xF3][i] * 0.86)) : undefined);

export function paletteOf(list) {
    const theme = THEMES[themeOf(list?.theme)];
    if (!list?.color) return theme;
    const rgb = channels(list.color);
    return { ...theme, bg: customBackground(list.color), accent: tooLight(rgb) ? toHex(rgb.map(c => c * 0.442)) : list.color };
}
