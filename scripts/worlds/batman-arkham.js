// Batman Arkham : une gargouille veille sur la ville gothique, sous la lune et la pluie.
// Au défilement, on plane entre les tours.
import { THREE, seeded, ease, lerp, backdrop, dust, flock, mist, drawn, instanced, fuse, facets, loft, limb, patch, place } from './kit.js';

const spire = (x, y, z, r, h) => [new THREE.ConeGeometry(r, h, 4), place(x, y + h / 2, z, 0, Math.PI / 4, 0)];
const slab = (x, y, z, sx, sy, sz) => [new THREE.BoxGeometry(sx, sy, sz), place(x, y + sy / 2, z)];

// Tours : volume unitaire (base 1 × 1, hauteur 1), étiré par chaque instance
const TOWERS = [
    () => fuse([slab(0, 0, 0, 1, 0.7, 1), slab(0, 0.7, 0, 1.08, 0.015, 1.08), slab(0, 0.7, 0, 0.72, 0.16, 0.72), slab(0, 0.86, 0, 0.44, 0.06, 0.44),
        spire(0, 0.92, 0, 0.3, 0.3), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([i, j]) => [slab(i * 0.46, 0, j * 0.46, 0.14, 0.75, 0.14), spire(i * 0.46, 0.75, j * 0.46, 0.1, 0.13), spire(i * 0.3, 0.86, j * 0.3, 0.06, 0.1)])]),
    () => fuse([slab(0, 0, 0, 1, 0.82, 1), slab(0, 0.8, 0, 1.1, 0.02, 1.1), slab(-0.2, 0.82, 0.1, 0.5, 0.08, 0.5), slab(0.28, 0.82, -0.2, 0.2, 0.13, 0.2), spire(0.28, 0.95, -0.2, 0.15, 0.08),
        ...[-0.5, -0.17, 0.17, 0.5].flatMap(x => [slab(x, 0, 0.5, 0.05, 0.86, 0.06), spire(x, 0.86, 0.5, 0.045, 0.06)])]),
    () => fuse([slab(0, 0, 0, 0.62, 0.5, 1.5), [new THREE.ConeGeometry(0.46, 0.26, 4), place(0, 0.63, 0, 0, Math.PI / 4, 0, 1, 1, 2.4)],
        ...[-1, 1].flatMap(i => [slab(i * 0.38, 0, 0.72, 0.3, 0.68, 0.3), spire(i * 0.38, 0.68, 0.72, 0.22, 0.34), ...[-0.5, -0.1, 0.3].map(z => slab(i * 0.46, 0, z, 0.1, 0.4, 0.08))])])
];

function gargoyle() {
    const dark = '#0c1316';
    const wing = side => {
        const at = ([x, y, z]) => [side * x, y, z];
        const [root, wrist, tip, notch, tip2, notch2, tip3, base] = [[0.12, 0.98, -0.12], [0.5, 1.98, -0.42], [1.24, 1.42, -0.8], [0.76, 1.16, -0.6], [1.0, 0.56, -0.74], [0.58, 0.62, -0.54], [0.52, 0.06, -0.5], [0.14, 0.36, -0.24]].map(at);
        const front = [[root, wrist, notch], [wrist, tip, notch], [root, notch, notch2], [notch, tip2, notch2], [root, notch2, base], [notch2, tip3, base]];
        return [...front, ...front.map(([a, b, c]) => [c, b, a])];
    };
    return fuse([
        [facets(loft([[0, 0.42, 0.36, 0.42], [0.3, 0.46, 0.34, 0.46], [0.65, 0.4, 0.36, 0.36, 0, 0.08], [0.98, 0.42, 0.34, 0.28, 0, 0.18], [1.16, 0.22, 0.2, 0.18, 0, 0.28], [1.24, 0.02, 0.02, 0.02, 0, 0.3]], 8)), null, dark],
        [facets(loft([[0, 0.05, 0.05, 0.05, 0, 0.1], [0.08, 0.17, 0.2, 0.16, 0, 0.06], [0.24, 0.19, 0.17, 0.18], [0.38, 0.13, 0.1, 0.13], [0.42, 0.01, 0.01, 0.01]], 7)), place(0, 1.08, 0.36, 0.5), dark],
        ...[-1, 1].flatMap(s => [
            [facets(wing(s)), null, dark],
            [facets(limb([[s * 0.1, 1.4, 0.34], [s * 0.17, 1.62, 0.24], [s * 0.13, 1.84, 0.2]], [0.06, 0.045, 0.004], 5)), null, dark],
            [facets(limb([[s * 0.36, 1.0, 0.16], [s * 0.5, 0.6, 0.42], [s * 0.34, 0.1, 0.6]], [0.13, 0.1, 0.09], 6)), null, dark],
            [facets(limb([[s * 0.34, 0.3, 0.0], [s * 0.62, 0.62, 0.34], [s * 0.5, 0.02, 0.36]], [0.2, 0.17, 0.1], 6)), null, dark]
        ]),
        [new THREE.BoxGeometry(1.7, 0.18, 1.9), place(0, -0.09, 0), dark], [new THREE.BoxGeometry(1.35, 0.3, 1.6), place(0, -0.33, -0.1), dark], [new THREE.BoxGeometry(1.1, 9, 1.35), place(0, -4.9, -0.2), dark]
    ]);
}

export default function batman(w) {
    w.fov = 36;
    w.focus = [0.36, 0.0];
    w.focusTall = [0.1, 0.2];
    w.mask = 'eclats';
    w.look = { film: 1, exposure: 1.1, bloom: 0.6, grain: 0.06, vignette: 0.5, fringe: 0, scan: 0 };
    const fog = '#12242A';
    w.scene.fog = new THREE.FogExp2(fog, 0.021);

    // Silhouette projetée sur les nuages
    const signal = drawn(w, 256, 256, (c, W) => {
        c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); c.fillStyle = '#000'; c.translate(W / 2, W / 2);
        for (const s of [1, -1]) {
            c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(0, -20); c.lineTo(7, -36); c.lineTo(12, -22); c.quadraticCurveTo(28, -14, 34, -40); c.quadraticCurveTo(84, -44, 112, 12);
            c.quadraticCurveTo(84, -4, 70, 20); c.quadraticCurveTo(50, 2, 34, 28); c.quadraticCurveTo(16, 16, 0, 46); c.closePath(); c.fill(); c.restore();
        }
    }, { mip: false });

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5;
        col = mix(vec3(.016, .05, .056), vec3(.004, .011, .016), smoothstep(-.1, 1.1, h));
        float clouds = fbm(p * vec2(1.1, 2.2) + vec2(uTime * .018, 0.));
        clouds = fbm(p * vec2(1.3, 2.6) + clouds * 1.5 + vec2(uTime * .03, uTime * .006));
        vec2 m = p - vec2(.1, .34 + uScroll * .16);
        float d = length(m), disc = smoothstep(.40, .394, d);
        // Mers sombres, puis cratères
        float seas = smoothstep(.4, .62, fbm(m * 4.2 + 4.)), pits = fbm(m * 15. + 2.);
        vec3 moon = vec3(.86, .93, .7) * (1.02 - seas * .42 - smoothstep(.5, .7, pits) * .16) * (1. - d * .55);
        float veil = smoothstep(.36, .72, clouds);
        col = mix(col, moon * .92, disc * (1. - veil * .82));
        col += vec3(.3, .4, .22) * exp(-d * 2.7) * (.26 + clouds * .5);
        col += vec3(.02, .05, .05) * clouds * smoothstep(-.6, .5, p.y);
        // Projecteur
        vec2 s = p - vec2(-1.18, .5 + uScroll * .2); s.x += sin(uTime * .21) * .05;
        float r = length(s * vec2(1., 1.25));
        float lit = smoothstep(.2, .165, r) * texture2D(uSignal, s * vec2(2.5, 3.1) + .5).r;
        col += vec3(.42, .5, .3) * lit * (.35 + clouds * .9) + vec3(.1, .13, .07) * exp(-r * 6.);
        vec2 a = vec2(.55, -1.35), q = s - a; vec2 dir = normalize(-a); float along = dot(q, dir), off = abs(dot(q, vec2(-dir.y, dir.x)));
        col += vec3(.1, .13, .075) * smoothstep(.02 + along * .115, 0., off) * step(0., along) * smoothstep(length(a) + .02, .3, along) * .55;
        // Éclair rare et diffus
        float beat = fract(uTime / 11.), flash = smoothstep(.0, .012, beat) * exp(-beat * 26.);
        col += vec3(.16, .24, .24) * flash * clouds;`, { uSignal: { value: signal } });

    w.add(new THREE.HemisphereLight('#4f7a80', '#0a1012', 0.7));
    const moonlight = new THREE.DirectionalLight('#CFE3B4', 2.1); moonlight.position.set(9, 15, -26);
    w.add(moonlight);

    // ── La ville ──
    const stone = () => patch(new THREE.MeshLambertMaterial({ color: '#2A3B41' }), w, {
        tools: `float pane(vec2 c){ vec2 q = fract(c) - .5; float body = step(abs(q.x), .19) * step(-.34, q.y) * step(q.y, .1); float arch = step(length(vec2(max(abs(q.x) + .12, 0.), max(q.y - .1, 0.))), .31) * step(.1, q.y); return max(body, arch) * step(.03, abs(q.x)) * smoothstep(.8, .3, fwidth(c.x) + fwidth(c.y)); }`,
        color: 'diffuseColor.rgb *= .5 + .7 * noise(vAt.xy * vec2(1.3, .5) + vAt.z);',
        light: `if (abs(vFace.y) < .02){
            vec2 c = vec2((abs(vFace.x) > .5 ? vAt.z : vAt.x) * .95, vAt.y * .62);
            float on = step(.78, hash(floor(c) + floor(vFace.x * 3.) * 7.));
            vec3 tone = mix(vec3(1., .55, .2), vec3(.55, .85, .3), step(.82, hash(floor(c) * 1.7 + 3.)));
            totalEmissiveRadiance += tone * pane(c) * on * (.5 + hash(floor(c) + 5.) * .9);
        }`
    });
    const rnd = seeded(21);
    TOWERS.forEach((make, type) => instanced(w, make(), stone(), [54, 60, 16][type], (o, i) => {
        const side = i % 2 ? 1 : -1;
        const near = rnd() ** 1.4;
        const width = lerp(3.4, 6.4, rnd());
        o.position.set(side * (5.6 + near * 32 + width / 2), -22, 8 - rnd() * 96);
        o.scale.set(width, lerp(15, 34, rnd()) + (1 - near) * 4, width * lerp(0.8, 1.3, rnd()));
        if (type === 2) o.scale.set(width * 1.7, lerp(24, 36, rnd()), width);
    }));
    for (let i = 0; i < 5; i++) mist(w, { color: '#31555A', at: [0, -7 + i * 1.6, -14 - i * 15], size: [120, 17], opacity: 0.5, scale: 1.2, speed: 0.03, seed: i * 7 });

    // ── La gargouille ──
    const watcher = new THREE.Mesh(gargoyle(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }));
    watcher.position.set(1.15, 10.35, 9);
    watcher.rotation.y = -0.85;
    watcher.scale.setScalar(1.45);
    w.add(watcher);

    flock(w, { count: 54, color: '#05090b', fog, size: 0.42, center: [1.5, 14.5, -9], radius: [2.5, 13], height: 8, speed: 0.42, flap: 15, lift: 0.75, near: 20, far: 70 });
    dust(w, { count: 1500, box: [34, 24, 30], center: [0, 11, 8], size: 0.85, vary: 0.5, colors: ['#B9D2CF'], fall: 17, drift: 0.02, shape: 'trait', focus: 12, blur: 0.01, opacity: 0.32, slant: 0.05 });

    w.frame = ({ t, s, enter }) => {
        const k = ease(s), start = (1 - ease(enter)) * 5;
        w.aim(0, lerp(12.6, 4.5, k) + start, lerp(20, -24, k), lerp(0, -1.5, k), lerp(12.1, 3.5, k) + start * 0.6, lerp(0, -60, k), 0.7);
        w.camera.rotateZ(Math.sin(s * Math.PI) * -0.14 + Math.sin(t * 0.3) * 0.006);
    };
}
