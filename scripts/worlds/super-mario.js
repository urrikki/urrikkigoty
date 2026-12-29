// Super Mario : une petite planète de jeu de plateforme. Au défilement, elle roule sous nos pieds.
import { THREE, TAU, seeded, ease, lerp, backdrop, drawn, dust, fuse, instanced, patch, place, studio } from './kit.js';

const R = 3.4;
// Pose à la surface : a tourne le long du chemin (0 = sommet, positif vers nous), side écarte sur le côté
const on = (a, side, h = 0, turn = 0, size = 1) => new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeRotationZ(-side)).multiply(place(0, R + h, 0, 0, turn, 0, size));
const stack = (matrix, parts) => parts.map(([g, m, c]) => [g, m ? matrix.clone().multiply(m) : matrix, c]);
const shade = (r, matrix) => [new THREE.CircleGeometry(r, 24), matrix.clone().multiply(place(0, 0.022, 0, -Math.PI / 2)), '#2E8B33'];
const ball = (r, detail = 3) => new THREE.IcosahedronGeometry(r, detail);

const pipe = (m, h = 0.7) => [shade(0.62, m), ...stack(m, [[new THREE.CylinderGeometry(0.36, 0.36, h, 28), place(0, h / 2, 0), '#1E9E3E'], [new THREE.CylinderGeometry(0.46, 0.46, 0.26, 28), place(0, h, 0), '#2BC04F'], [new THREE.CylinderGeometry(0.33, 0.33, 0.02, 24), place(0, h + 0.13, 0), '#0B3316']])];
const tree = m => [shade(0.5, m), ...stack(m, [[new THREE.CylinderGeometry(0.1, 0.14, 0.6, 10), place(0, 0.28, 0), '#8A4B22'], [ball(0.42), place(0, 0.85, 0), '#1FA045'], [ball(0.3), place(0.26, 0.68, 0.1), '#27B34F'], [ball(0.28), place(-0.25, 0.7, 0.05), '#189040']])];
const shroom = (m, cap = '#E1202B') => [shade(0.34, m), ...stack(m, [[new THREE.CylinderGeometry(0.13, 0.18, 0.32, 16), place(0, 0.15, 0), '#FFF1DC'], [new THREE.SphereGeometry(0.34, 26, 14, 0, TAU, 0, 1.75), place(0, 0.3, 0, 0, 0, 0, 1, 0.92, 1), cap], ...[[0, 0], [1.05, 0.2], [1.05, 2.3], [1.05, 4.3]].map(([up, a]) => [new THREE.SphereGeometry(0.1, 12, 8), place(Math.sin(up) * Math.cos(a) * 0.32, 0.3 + Math.cos(up) * 0.3, Math.sin(up) * Math.sin(a) * 0.32, 0, 0, 0, 1, 0.5, 1), '#FFFFFF'])])];
const hill = (m, r, tall) => [...stack(m, [[new THREE.SphereGeometry(r, 26, 16, 0, TAU, 0, Math.PI / 2), place(0, -0.1, 0, 0, 0, 0, 1, tall, 1), '#5BD04B'], [new THREE.SphereGeometry(r * 0.2, 12, 8), place(r * 0.45, r * tall * 0.6, r * 0.62, 0, 0, 0, 1, 1, 0.4), '#3BAF38'], [new THREE.SphereGeometry(r * 0.15, 12, 8), place(-r * 0.3, r * tall * 0.4, r * 0.86, 0, 0, 0, 1, 1, 0.4), '#3BAF38']])];
const flower = (m, c) => stack(m, [[new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), place(0, 0.12, 0), '#1E8C35'], ...[0, 1, 2, 3, 4].map(i => [ball(0.065, 1), place(Math.cos((i / 5) * TAU) * 0.085, 0.27, Math.sin((i / 5) * TAU) * 0.085), c]), [ball(0.06, 1), place(0, 0.29, 0), '#FFD531']]);
const castle = m => [shade(1.3, m), ...stack(m, [
    [new THREE.BoxGeometry(1.7, 0.8, 1), place(0, 0.35, 0), '#F3DDBF'], [new THREE.BoxGeometry(0.42, 0.56, 0.06), place(0, 0.24, 0.5), '#5A2C1C'], [new THREE.CylinderGeometry(0.21, 0.21, 0.06, 20), place(0, 0.52, 0.5, Math.PI / 2), '#5A2C1C'],
    ...[-1, 1].flatMap(i => [[new THREE.CylinderGeometry(0.3, 0.32, 1.5, 20), place(i * 0.88, 0.7, 0.2), '#FBEBD2'], [new THREE.ConeGeometry(0.42, 0.7, 20), place(i * 0.88, 1.78, 0.2), '#E1202B'], [new THREE.BoxGeometry(0.12, 0.24, 0.04), place(i * 0.88, 1.0, 0.51), '#5A2C1C']]),
    [new THREE.CylinderGeometry(0.36, 0.4, 1.4, 20), place(0, 1.2, -0.25), '#F3DDBF'], [new THREE.ConeGeometry(0.52, 0.9, 20), place(0, 2.32, -0.25), '#E1202B'], [new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), place(0, 2.95, -0.25), '#8A4B22'], [new THREE.BoxGeometry(0.36, 0.2, 0.02), place(0.19, 3.08, -0.25), '#FFD531'],
    ...[-0.6, -0.2, 0.2, 0.6].map(x => [new THREE.BoxGeometry(0.2, 0.18, 0.2), place(x, 0.82, 0.42), '#F3DDBF'])
])];

const puff = scale => fuse([[0, 0, 0, 0.62], [0.62, -0.08, 0, 0.46], [-0.64, -0.1, 0.05, 0.44], [0.28, 0.3, -0.05, 0.42], [-0.28, 0.24, 0, 0.4], [1.02, -0.2, 0, 0.27], [-1.02, -0.22, 0, 0.26]].map(([x, y, z, r]) => [ball(r * scale), place(x * scale, y * scale, z * scale), '#ffffff']));

export default function plains(w) {
    w.fov = 34;
    w.focus = [0.36, -0.12];
    w.focusTall = [0, 0.24];
    w.mask = 'iris';
    w.scene.environmentIntensity = 0.5;
    w.look = { film: 0.12, exposure: 0.96, bloom: 0.08, grain: 0.02, vignette: 0, fringe: 0, scan: 0 };
    w.veil = 0.88;

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5; col = mix(vec3(.42, .78, 1.), vec3(.1, .43, .92), smoothstep(.2, 1.25, h));
        float a = atan(p.y + .1, p.x); col = mix(col, vec3(.72, .92, 1.), (.5 + .5 * sin(a * 14. + uTime * .12)) * .13 * smoothstep(.2, 1.2, length(p)));
        col = mix(col, vec3(1., .98, .86), exp(-2.6 * length(p - vec2(.1, .15))) * .55);
        // Bancs de nuages
        for (float i = 0.; i < 3.; i++){ float x = p.x * (1.5 - i * .25) + uTime * (.012 + i * .012) + i * 3.7 + uScroll * .3; float bump = abs(sin(x * 2.2)) * .1 + abs(sin(x * 3.7 + 1.)) * .07; float edge = -.62 - i * .16 + bump + uScroll * .25; col = mix(col, mix(vec3(.62, .87, 1.), vec3(1.), i * .5), smoothstep(.006, -.006, p.y - edge)); }`);
    studio(w, [{ color: '#FFFFFF', power: 5, at: [-5, 9, 5], size: [6, 6] }, { color: '#BFE6FF', power: 2, at: [8, 3, 2], size: [5, 9] }, { color: '#FFFFFF', power: 1.6, at: [0, 2, 12], size: [16, 8] }, { color: '#7BCB63', power: 1, at: [0, -8, 0], size: [20, 20] }], '#9FD4F5');
    w.add(new THREE.HemisphereLight('#FFFFFF', '#6FBF7A', 0.9));
    const sun = new THREE.DirectionalLight('#FFF6DE', 2.3); sun.position.set(-5, 8, 6);
    w.add(sun);
    const vinyl = (options = {}) => new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0, vertexColors: true, ...options });

    const globe = new THREE.Group();
    w.add(globe);
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), patch(new THREE.MeshStandardMaterial({ roughness: 0.62 }), w, {
        head: 'varying vec3 vRaw;', vertex: 'vRaw = position;',
        color: `vec3 n = normalize(vRaw); float a = atan(n.z, n.y), side = asin(clamp(n.x, -1., 1.));
            vec2 c = floor(vec2(a * 24. / 6.2832, side * 7.)); vec3 grass = mix(vec3(.105, .56, .085), vec3(.15, .66, .11), mod(c.x + c.y, 2.));
            float edge = abs(side) - .155 - .018 * sin(a * 26.) - .01 * sin(a * 61.);
            vec3 sand = mix(vec3(.93, .66, .27), vec3(.86, .55, .19), step(.5, fract(a * 9.)) * step(abs(side), .1) * .6); sand = mix(sand, vec3(.72, .42, .13), smoothstep(-.03, -.012, edge));
            diffuseColor.rgb = mix(sand, grass, smoothstep(-.004, .004, edge)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .4, .06), smoothstep(.022, .006, edge) * smoothstep(0., .006, edge));`
    })));

    // ── Décor posé sur la planète ──
    const rnd = seeded(8);
    const parts = [
        ...pipe(on(0.32, 0.46), 0.85), ...pipe(on(-0.62, -0.5), 0.6), ...pipe(on(-1.9, 0.42), 1.1), ...pipe(on(-3.4, -0.4), 0.8), ...castle(on(-1.05, 0.06, 0, 0, 1.05)),
        ...shroom(on(0.55, -0.34, 0, 0.4, 1.15)), ...shroom(on(0.68, -0.5, 0, 0, 0.7), '#2FA8E0'), ...shroom(on(-1.6, -0.36, 0, 0, 1.2)), ...shroom(on(-2.6, 0.36, 0, 0, 1.4), '#2BB24C'), ...shroom(on(1.5, 0.4)),
        ...hill(on(0.02, -0.72), 0.75, 1.5), ...hill(on(-0.2, 0.86), 0.6, 1.3), ...hill(on(-2.2, -0.62), 0.9, 1.5), ...hill(on(1.9, -0.5), 0.8, 1.4), ...hill(on(-3, 0.75), 0.8, 1.2),
        ...[[0.12, 0.72], [-0.35, 0.44], [0.9, 0.5], [0.3, -0.98], [-0.9, -0.86], [-1.5, 0.7], [-2.05, 0.36], [-2.75, -0.44], [-3.6, 0.5], [1.3, -0.6], [2.2, 0.5], [2.6, -0.4]].flatMap(([a, side]) => tree(on(a, side, -0.02, rnd() * 6, 0.85 + rnd() * 0.4))),
        ...Array.from({ length: 46 }, () => flower(on(rnd() * TAU, (rnd() > 0.5 ? 1 : -1) * (0.24 + rnd() * 0.7), 0, rnd() * 6, 0.8 + rnd() * 0.6), ['#FFFFFF', '#FF7FB0', '#FFB02E', '#E1202B'][Math.floor(rnd() * 4)])).flat()
    ];
    globe.add(new THREE.Mesh(fuse(parts), vinyl()));

    const box = (paint, glyph) => drawn(w, 128, 128, c => {
        c.fillStyle = paint[0]; c.fillRect(0, 0, 128, 128);
        if (glyph) {
            c.strokeStyle = paint[1]; c.lineWidth = 10; c.strokeRect(5, 5, 118, 118);
            c.fillStyle = paint[1]; for (const [x, y] of [[20, 20], [108, 20], [20, 108], [108, 108]]) { c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); }
            c.font = '900 92px "Arial Black", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.lineJoin = 'round'; c.strokeText(glyph, 64, 70); c.fillStyle = '#fff'; c.fillText(glyph, 64, 70);
        } else {
            c.strokeStyle = paint[1]; c.lineWidth = 7;
            for (let y = 0; y <= 128; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x <= 128; x += 64) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 32); c.stroke(); } }
        }
    });
    const cube = new THREE.BoxGeometry(0.46, 0.46, 0.46);
    const rows = [[0.12, [-1, 0, 1]], [-1.75, [0, 1, 2, 3]], [-2.9, [-2, -1, 0, 1]], [1.2, [-1, 0]]];
    const spots = rows.flatMap(([a, list]) => list.map(i => ({ a, i })));
    const lift = (list, map) => { const m = instanced(w, cube, new THREE.MeshStandardMaterial({ map, roughness: 0.38 }), list.length, (o, i) => { on(list[i].a, list[i].i * 0.105, 1.35).decompose(o.position, o.quaternion, o.scale); }); globe.add(m); return m; };
    lift(spots.filter(({ i }) => i % 2), box(['#C4602A', '#6E2C10']));
    const prizes = spots.filter(({ i }) => !(i % 2)), prize = lift(prizes, box(['#FFB916', '#A8620A'], '?'));

    // ── Pièces le long du chemin ──
    const gold = new THREE.MeshStandardMaterial({ color: '#FFC21A', metalness: 0.75, roughness: 0.24, emissive: '#7A4300', emissiveIntensity: 0.5 });
    const coinShape = fuse([[new THREE.CylinderGeometry(0.17, 0.17, 0.05, 26), place(0, 0, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.17, 0.028, 8, 28)], [new THREE.BoxGeometry(0.05, 0.17, 0.075)]]);
    const COINS = 34, coins = instanced(w, coinShape, gold, COINS, () => {});
    globe.add(coins);

    // ── Autour ──
    const clouds = Array.from({ length: 7 }, (_, i) => {
        const cloud = new THREE.Mesh(puff(0.5 + rnd() * 0.45), new THREE.MeshStandardMaterial({ roughness: 1, color: '#ffffff', emissive: '#9FD0F0', emissiveIntensity: 0.28 }));
        cloud.orbit = [(i / 7) * TAU, 4.9 + rnd() * 1.2, (rnd() - 0.3) * 4.4, 0.05 + rnd() * 0.04];
        w.add(cloud);
        return cloud;
    });
    const moon = (r, paint, at, extra) => { const m = new THREE.Mesh(fuse([[new THREE.SphereGeometry(r, 48, 32), null, paint], ...extra(r)]), vinyl()); m.position.set(...at); w.add(m); return m; };
    const surface = (r, a, side) => new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeRotationZ(-side)).multiply(place(0, r, 0));
    const moons = [
        moon(1.15, '#FF9C3A', [-7.4, 4.6, -11], r => [[new THREE.TorusGeometry(r * 1.55, 0.1, 10, 60), place(0, 0, 0, 1.2, 0.3), '#FFE27A'], ...[0.3, 1.4, 2.6, 4].map((a, i) => [new THREE.SphereGeometry(0.28, 16, 10), surface(r - 0.2, a, (i % 2 ? 0.6 : -0.3)), '#F2792B'])]),
        moon(0.8, '#B57BE8', [6.2, 5.4, -10], r => [[new THREE.CylinderGeometry(0.17, 0.17, 0.5, 18), surface(r + 0.2, 0.2, 0.3), '#1E9E3E'], [new THREE.CylinderGeometry(0.22, 0.22, 0.13, 18), surface(r + 0.44, 0.2, 0.3), '#2BC04F'], ...[1, 2.4, 3.9].map(a => [new THREE.SphereGeometry(0.2, 14, 8), surface(r - 0.13, a, 0.2), '#9A5BD6'])])
    ];
    dust(w, { count: 90, box: [17, 10, 10], center: [0, 1.5, 1], size: 0.12, colors: ['#FFFFFF', '#FFE27A'], fall: -0.12, drift: 0.4, twinkle: 1, focus: 11, blur: 0.05, opacity: 0.95, seed: 9 });

    const dummy = new THREE.Object3D(), m4 = new THREE.Matrix4();
    w.frame = ({ t, s, px, enter }) => {
        const k = ease(s), land = 1 - Math.pow(1 - enter, 3);
        globe.rotation.set(t * 0.1 + k * 2.5, 0, -0.1 + px * 0.05);
        globe.scale.setScalar(0.35 + land * 0.65 + Math.sin(Math.min(1, enter * 1.4) * Math.PI) * 0.07);
        for (let i = 0; i < COINS; i++) {
            const a = (i / COINS) * TAU;
            m4.copy(on(a, Math.sin(a * 5) * 0.06, 0.42 + Math.sin(t * 2.4 + i * 0.7) * 0.05, t * 3 + i * 0.4));
            coins.setMatrixAt(i, m4);
        }
        coins.instanceMatrix.needsUpdate = true;
        prizes.forEach(({ a, i }, n) => {
            const hop = Math.max(0, Math.sin(t * 1.3 + n * 1.9)) ** 14 * 0.22;
            on(a, i * 0.105, 1.35 + hop).decompose(dummy.position, dummy.quaternion, dummy.scale);
            dummy.updateMatrix();
            prize.setMatrixAt(n, dummy.matrix);
        });
        prize.instanceMatrix.needsUpdate = true;
        clouds.forEach(c => { const [a, r, y, v] = c.orbit; c.position.set(Math.cos(a + t * v) * r, y, Math.sin(a + t * v) * r - 3); });
        moons.forEach((m, i) => { m.rotation.y = t * (i ? -0.2 : 0.16); m.position.y = (i ? 5.4 : 4.6) + Math.sin(t * 0.8 + i * 2) * 0.11; });
        w.aim(lerp(-0.4, 0.2, k), lerp(1.7, 5.7, k), lerp(w.tall ? 17 : 14.4, 6.6, k), lerp(0, 0.1, k), lerp(0.35, 2.6, k), lerp(0, -3, k), 0.6);
    };
}
