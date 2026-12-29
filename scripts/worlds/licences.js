// Licences : le rayon d'une boutique. Chaque licence est un boîtier rangé par la tranche, aux couleurs de son monde.
// Celui qu'on désigne sort du rang et se tourne vers nous, et toute la boutique prend sa couleur.
import { THREE, clamp, damp, ease, lerp, seeded, smoothstep, instanced, patch, studio } from './kit.js';
import { canvasFont, loadFonts } from '../themes.js';
import { pictureSources } from '../data.js';

const W = 1.42, H = 2, D = 0.3;            // un boîtier
const SLOT = D + 0.04, OPEN = W + 0.42;    // place prise sur l'étagère, rangé puis sorti
const FRONT = W / 2, OUT = 1.3, EYE = 0.4;
const WAVES = 6;                           // ondes de couleur en route au même moment

function shell() {
    const r = 0.06, b = 0.018, x = W / 2 - b, y = H / 2 - b, s = new THREE.Shape();
    s.moveTo(r - x, -y);
    s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, r - y);
    s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(r - x, y); s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, r - y); s.quadraticCurveTo(-x, -y, r - x, -y);
    return new THREE.ExtrudeGeometry(s, { depth: D - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, b - D / 2);
}

// Tranche : un bandeau avec la note, puis le nom dans la police de la licence
function paintSpine(canvas, { name, rank, look }) {
    const c = canvas.getContext('2d'), wide = canvas.width, tall = canvas.height, band = tall * 0.1;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = look.bg; c.fillRect(0, 0, wide, tall);
    c.fillStyle = look.accent; c.fillRect(0, 0, wide, band);
    c.textBaseline = 'middle';
    if (rank) {
        c.fillStyle = look.on; c.textAlign = 'center'; c.font = canvasFont(look, wide * (rank.length > 1 ? 0.5 : 0.68));
        c.fillText(rank, wide / 2, band * 0.54);
    }
    c.translate(wide / 2, band + wide * 0.32);
    c.rotate(Math.PI / 2);
    c.fillStyle = look.ink; c.textAlign = 'left';
    c.font = canvasFont(look, 100);
    c.font = canvasFont(look, Math.min(wide * 0.62, (100 * (tall - band - wide * 0.6)) / c.measureText(name).width));
    c.fillText(name, 0, 0);
}

// En attendant l'image, ou si elle manque : le nom sur fond uni
function paintBlank(canvas, { name, look }) {
    const c = canvas.getContext('2d'), wide = canvas.width, words = name.split(' ');
    c.fillStyle = look.bg; c.fillRect(0, 0, wide, canvas.height);
    c.fillStyle = look.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = canvasFont(look, 100);
    const size = Math.min(wide * 0.2, (100 * wide * 0.86) / Math.max(...words.map(word => c.measureText(word).width)));
    c.font = canvasFont(look, size);
    words.forEach((word, i) => c.fillText(word, wide / 2, canvas.height / 2 + (i - (words.length - 1) / 2) * size * 1.05));
}

async function readPicture(sources, tall) {
    for (const url of sources) {
        try {
            const res = await fetch(url);
            if (res.ok) return await createImageBitmap(await res.blob(), { resizeHeight: tall, resizeQuality: 'high', imageOrientation: 'flipY' });
        } catch { /* image refusée ou illisible : on essaie la suivante */ }
    }
    return null;
}

function toTexture(image, flipY = true) {
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.flipY = flipY;
    texture.needsUpdate = true;
    return texture;
}

// Remplit la face avant sans déformer l'image
function crop(texture) {
    const k = (texture.image.width / texture.image.height) / (W / H);
    if (k > 1) { texture.repeat.x = 1 / k; texture.offset.x = (1 - 1 / k) / 2; }
    else { texture.repeat.y = k; texture.offset.y = (1 - k) / 2; }
    return texture;
}

const blank = (wide, tall) => Object.assign(document.createElement('canvas'), { width: wide, height: tall });

export default function shop(w) {
    w.fov = 30;
    w.focus = [0, 0.35];
    w.focusTall = [0, 0.27];
    w.mask = 'cases';
    w.enterTime = 2.4;
    w.veil = 0.9;
    w.look = { film: 0, exposure: 1, bloom: 0, grain: 0.022, vignette: 0.1, fringe: 0, scan: 0 };
    const { camera } = w;

    // ── Lumière ──
    studio(w, [{ color: '#FFFFFF', power: 5, at: [-5, 5, 6], size: [2.4, 5] }, { color: '#FFFFFF', power: 3, at: [6, 3, 5], size: [1.2, 6] }, { color: '#FFFFFF', power: 1.4, at: [0, 8, 1], size: [10, 4] }], '#5A6066');
    w.scene.environmentIntensity = 0.32;
    w.add(new THREE.HemisphereLight('#FFFFFF', '#C9CDD2', 1.1));
    const key = new THREE.DirectionalLight('#FFF6EA', 2.5);
    key.position.set(-4, 7, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 5, bottom: -5, near: 1, far: 24 });
    Object.assign(key.shadow, { bias: -0.0004, normalBias: 0.02, radius: 5, intensity: 0.62 });
    w.add(key);

    // ── La boutique : tout est peint d'une seule couleur, qui se répand depuis le boîtier choisi ──
    const flood = {
        uBase: { value: w.colors.bg.clone() },
        uWave: { value: Array.from({ length: WAVES }, () => new THREE.Vector2()) },         // départ, rayon
        uDye: { value: Array.from({ length: WAVES }, () => new THREE.Color()) }
    };
    const waves = [];
    const paint = shade => patch(new THREE.MeshLambertMaterial({ color: new THREE.Color().setScalar(shade) }), w, {
        uniforms: flood,
        color: `vec3 dye = uBase; for (int i = 0; i < ${WAVES}; i++){ float r = uWave[i].y, d = distance(vAt, vec3(uWave[i].x, 0., .7)); dye = mix(dye, uDye[i], smoothstep(r, r - .25 - r * .07, d)); } diffuseColor.rgb *= dye;`
    });
    const spill = (color, from) => {
        if (waves.length === WAVES) flood.uBase.value.copy(waves.shift().color);
        waves.push({ color: color.clone(), from, r: 0 });
    };
    const spread = (dt, speed = 15) => {
        waves.forEach(wave => { wave.r += dt * (speed + wave.r * 2.4); });
        while (waves.length && waves[0].r > 24) flood.uBase.value.copy(waves.shift().color);
        for (let i = 0; i < WAVES; i++) {
            const wave = waves[i];
            flood.uWave.value[i].set(wave?.from ?? 0, wave?.r ?? -1);
            if (wave) flood.uDye.value[i].copy(wave.color);
        }
    };
    const slab = (size, at, shade) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), paint(shade));
        mesh.position.set(...at);
        mesh.castShadow = mesh.receiveShadow = true;
        return w.add(mesh);
    };
    slab([70, 30, 0.2], [0, 0, -1], 0.93);
    const fronton = slab([70, 3, 0.3], [0, 3.28, -0.75], 1); // où se pose le menu du site
    slab([70, 0.13, 3], [0, -1.065, 0.38], 1);
    slab([70, 20, 0.2], [0, -11.13, 1.7], 0.97);
    const filler = (count, side, seed) => {
        const rnd = seeded(seed), list = [];
        let x = 0;
        for (let i = 0; i < count; i++) {
            const deep = D * (0.7 + rnd() * 0.6), gap = rnd() < 0.07 ? 0.25 + rnd() * 0.5 : 0.022;
            list.push([x + gap + deep / 2, deep, H * (0.83 + rnd() * 0.17), 0.88 + rnd() * 0.13, rnd() * -0.12]);
            x += gap + deep;
        }
        const mesh = instanced(w, new THREE.BoxGeometry(1, 1, W).translate(0, 0.5, 0), paint(1), count, (o, i) => {
            const [at, deep, tall, tone, back] = list[i];
            o.position.set(at * side, -1, back);
            o.scale.set(deep, tall, 1);
            return new THREE.Color(tone, tone, tone);
        });
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
    };
    const left = filler(46, -1, 5), right = filler(46, 1, 8);

    // ── Les licences ──
    const body = shell(), face = new THREE.PlaneGeometry(W - 0.045, H - 0.045), side = new THREE.PlaneGeometry(D - 0.045, H - 0.045);
    w.garbage.push(body, face, side);
    const row = new THREE.Group();
    w.add(row);
    let hue = null, washed = false;
    let boxes = [], target = 0, focus = -1, settled = false, diving = false, dive = 0, shown = null, travel = 0, places = [];

    const clear = () => {
        for (const box of boxes) {
            box.gone = true;
            for (const m of box.materials) { m.map?.dispose(); m.dispose(); }
        }
        row.clear();
        boxes = [];
    };
    const setCover = (box, texture) => {
        if (box.gone) { texture.dispose(); return; }
        box.cover.map?.dispose();
        box.cover.map = crop(texture);
        box.cover.needsUpdate = true;
        w.stage.dirty = true;
    };

    // list : { name, rank, picture, theme, look }. at : boîtier sorti. home : il l'était déjà en partant.
    w.show = (list, { at = 0, home = false } = {}) => {
        const key2 = JSON.stringify(list);
        settled = home;
        target = at;
        if (key2 === shown) return;
        shown = key2;
        clear();
        boxes = list.map(item => {
            const spine = toTexture(blank(168, 1264)), draft = blank(355, 500);
            paintSpine(spine.image, item);
            paintBlank(draft, item);
            const materials = [
                new THREE.MeshStandardMaterial({ color: item.look.accent, roughness: 0.38 }),
                new THREE.MeshStandardMaterial({ roughness: 0.42, map: crop(toTexture(draft)) }),
                new THREE.MeshStandardMaterial({ roughness: 0.42, map: spine })
            ];
            const group = new THREE.Group(), [plastic, cover, back] = [new THREE.Mesh(body, materials[0]), new THREE.Mesh(face, materials[1]), new THREE.Mesh(side, materials[2])];
            cover.position.z = D / 2 + 0.003;
            back.position.x = -W / 2 - 0.003;
            back.rotation.y = -Math.PI / 2;
            plastic.castShadow = true;
            for (const mesh of [plastic, cover, back]) mesh.receiveShadow = true;
            group.add(plastic, cover, back);
            row.add(group);
            const box = { group, materials, cover: materials[1], bg: new THREE.Color(item.look.bg), item };
            readPicture(pictureSources(item.picture), 640).then(image => image && !box.sharp && setCover(box, toTexture(image, false)));
            loadFonts([item.theme]).then(() => document.fonts.load(canvasFont(item.look, 64), item.name)).then(() => {
                paintSpine(spine.image, item);
                spine.needsUpdate = true;
                w.stage.dirty = true;
            }).catch(() => {});
            return box;
        });
        focus = settled ? target : -1;
    };
    w.select = at => { diving = false; target = clamp(at, 0, Math.max(0, boxes.length - 1)); w.stage.dirty = true; };
    w.dive = () => { diving = true; w.stage.dirty = true; };
    w.onEnter = () => { diving = false; dive = 0; focus = settled ? target : -1; };
    // Belle définition pour le boîtier sur lequel on s'arrête
    w.sharpen = async at => {
        const box = boxes[at];
        if (!box || box.asked) return;
        box.asked = true;
        const image = await readPicture(pictureSources(box.item.picture, { full: true }), 1000);
        if (!image) { box.asked = false; return; }
        box.sharp = true;
        setCover(box, toTexture(image, false));
    };

    // ── Cadre : la scène défile avec la page, pour que la légende reste sous son boîtier ──
    let view = [1, 1], shift = 0;
    const resize = w.resize.bind(w);
    w.resize = (width, height) => {
        resize(width, height);
        view = [width, height];
        fronton.position.y = w.tall ? 12 : 3.28; // sur téléphone, son arête couperait la phrase d'introduction
    };
    const frameView = () => {
        shift = (w.tall ? w.focusTall : w.focus)[1] + (2 * scrollY) / innerHeight;
        camera.setViewOffset(...view, 0, (shift * view[1]) / 2, ...view);
    };
    const slope = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

    // Quel boîtier se trouve en ce point de l'écran (de -1 à 1) ? -1 : aucun
    w.pick = (x, y) => {
        if (!boxes.length || diving) return -1;
        const reach = slope() * (camera.position.z - FRONT);
        const up = (y - shift) * reach + camera.position.y, at = x * reach * camera.aspect + camera.position.x;
        if (up < -H / 2 - 0.1 || up > H / 2 + 0.2) return -1;
        if (!travel) return places.findIndex(([middle, wide]) => Math.abs(at - middle) <= wide / 2);
        if (Math.abs(at) > travel + OPEN / 2) return -1;
        return Math.round(clamp((at + travel) / (2 * travel), 0, 1) * (boxes.length - 1));
    };

    w.frame = ({ dt, s, px, py, enter }) => {
        const still = !dt, last = boxes.length - 1, far = w.tall ? 8.2 : 9.6;
        w.aim(0, EYE, far, 0, EYE, 0, 0.12);
        frameView();
        if (last < 0) return;
        // Le rayon rend sa couleur à la page quand on descend vers le classement
        washed = washed ? s > 0.45 : s > 0.6;
        const wanted = washed ? w.colors.bg : boxes[Math.round(target)].bg;
        if (hue !== wanted && (still || enter > 0.3)) { hue = wanted; spill(hue, places[Math.round(target)]?.[0] ?? 0); }
        spread(still ? 9 : dt);

        if (still) focus = target;
        else if (enter > 0.34) focus += clamp(damp(focus, target, 8, dt) - focus, -13 * dt, 13 * dt);
        dive = still ? Number(diving) : clamp(dive + (diving ? dt : -dt) / 0.62, 0, 1);

        // Chacun pousse ses voisins à mesure qu'il se tourne
        const opened = boxes.map((_, i) => smoothstep(1 - Math.abs(i - focus), 0, 1));
        let x = 0;
        places = opened.map(o => { const wide = lerp(SLOT, OPEN, o); x += wide; return [x - wide / 2, wide]; });
        const reach = slope() * (far - FRONT) * camera.aspect;
        travel = w.tall ? 0 : Math.max(0, Math.min((last * SLOT) / 2, reach - OPEN / 2 - 0.35));
        const f = clamp(focus, 0, last), a = Math.floor(f), b = Math.min(last, a + 1);
        const middle = last ? lerp(-travel, travel, f / last) : 0, slide = middle - lerp(places[a][0], places[b][0], f - a);
        places.forEach(place => { place[0] += slide; });
        left.position.x = slide - 0.02;
        right.position.x = slide + x;

        boxes.forEach(({ group }, i) => {
            const o = opened[i], land = still ? 1 : clamp((enter * w.enterTime - 0.1 - i * 0.04) / 0.62, 0, 1);
            group.position.set(places[i][0], (1 - ease(land)) * 3.8, smoothstep(o, 0, 0.6) * OUT);
            group.rotation.set(-py * 0.1 * o, (1 - smoothstep(o, 0.2, 1)) * (Math.PI / 2) + o * (0.17 + px * 0.16), 0);
            if (!dive || i !== Math.round(target)) return;
            // Il avance jusqu'à remplir l'écran
            const k = dive * dive * (3 - 2 * dive), near = Math.min(H / 2 / slope(), W / 2 / (slope() * camera.aspect)) * 0.9;
            group.position.set(lerp(group.position.x, camera.position.x, k), lerp(group.position.y, camera.position.y - shift * slope() * near, k), lerp(group.position.z, camera.position.z - near - D / 2, k * k));
            group.rotation.x *= 1 - k;
            group.rotation.y *= 1 - k;
        });
        w.onPose?.((middle - camera.position.x) / (slope() * (far - OUT - D / 2) * camera.aspect));
    };
}
