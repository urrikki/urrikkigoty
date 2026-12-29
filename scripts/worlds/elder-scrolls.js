// The Elder Scrolls : cimes du Nord, mer de nuages, pierres levées. Un dragon tourne au-dessus.
// Au défilement, il plonge vers nous.
import { THREE, TAU, seeded, ease, lerp, noise2, backdrop, dust, mist, terrain, instanced, facets, fuse, loft, limb, patch, place } from './kit.js';

const ridge = (x, z) => {
    let sum = 0, amp = 1, f = 0.035;
    for (let i = 0; i < 6; i++) {
        const n = 1 - Math.abs(noise2(x * f + 31 + i * 9, z * f + 7) * 2 - 1);
        sum += n * n * amp;
        amp *= 0.47;
        f *= 2.07;
    }
    return sum;
};
const land = (x, z) => {
    const far = Math.min(1, Math.max(0, (-z - 6) / 46));
    const peak = 22 * Math.exp(-((x - 9) ** 2) / 210 - ((z + 62) ** 2) / 260);
    return ridge(x, z) * (2.2 + far * 13) - 5.4 - far * 9 + peak + Math.min(3, Math.abs(x) * 0.02);
};

function dragon() {
    const dark = '#2B3138', wing = '#3C444D';
    const spine = [[0, 0.25, -4.6], [0, 0.05, -3.4], [0, -0.05, -2.2], [0, 0, -1], [0, 0.12, 0.2], [0, 0.3, 1.2], [0, 0.72, 2.0], [0, 0.92, 2.7]];
    const parts = [
        [facets(limb(spine, [0.02, 0.09, 0.19, 0.42, 0.5, 0.36, 0.2, 0.17], 8)), null, dark],
        [facets(loft([[0, 0.1, 0.1, 0.1], [0.24, 0.2, 0.17, 0.17], [0.6, 0.16, 0.12, 0.12], [1.0, 0.07, 0.06, 0.06]], 7)), place(0, 0.86, 2.6, Math.PI / 2 + 0.15), dark],
        ...[-1, 1].flatMap(s => [[facets(limb([[s * 0.1, 1.0, 2.75], [s * 0.2, 1.24, 2.4], [s * 0.24, 1.32, 2.05]], [0.06, 0.04, 0.004], 5)), null, dark],
            [facets(limb([[s * 0.28, -0.2, -0.6], [s * 0.42, -0.66, -0.8], [s * 0.4, -0.86, -0.5]], [0.15, 0.09, 0.05], 5)), null, dark]])
    ];
    for (let i = 0; i < 12; i++) { const [, y, z] = spine[Math.min(7, Math.floor(i * 0.62))]; parts.push([new THREE.ConeGeometry(0.06, 0.34, 4), place(0, y + 0.36 - i * 0.002, z + (i % 2) * 0.55, -0.6), dark]); }
    // Ailes : x de 0 à 1 sert au battement
    const bone = s => [[s * 0.3, 0.25, 0.5], [s * 1.9, 0.75, 0.95], [s * 3.1, 0.4, 0.5], [s * 5.4, 0.1, -0.7]];
    const wings = [-1, 1].flatMap(s => {
        const [a, b, c, d] = bone(s);
        const [e, f, g, h] = [[s * 4.1, 0.1, -1.7], [s * 2.8, 0.1, -1.9], [s * 1.5, 0.1, -1.7], [s * 0.3, 0.05, -1.1]];
        const [n1, n2, n3] = [[s * 4.0, 0.15, -1.0], [s * 2.9, 0.15, -1.25], [s * 1.8, 0.15, -1.25]];
        const skin = [[a, b, h], [b, c, n1], [c, d, n1], [n1, d, e], [c, n1, n2], [n1, e, f], [b, c, n2], [b, n2, n3], [n2, f, n3], [b, n3, h], [n3, g, h]];
        return [[facets(limb([a, b, c, d], [0.12, 0.1, 0.07, 0.01], 5)), null, dark], [facets([...skin, ...skin.map(([p, q, r]) => [r, q, p])]), null, wing]];
    });
    return [fuse(parts), fuse(wings)];
}

export default function north(w) {
    w.fov = 40;
    w.focus = [0.24, 0.0];
    w.focusTall = [0, 0.3];
    w.mask = 'encre';
    w.look = { film: 0.35, exposure: 1.05, bloom: 0.12, grain: 0.045, vignette: 0.2, fringe: 0, scan: 0 };
    w.veil = 0.9;
    const haze = new THREE.Color('#C3CCD1');
    w.scene.fog = new THREE.Fog(haze, 14, 112);

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5;
        col = mix(vec3(.62, .67, .68), vec3(.13, .2, .26), smoothstep(.22, 1.1, h));
        float c = fbm(p * vec2(1., 2.8) + vec2(uTime * .012, 0.)); c = fbm(p * vec2(1.4, 3.4) + c * 1.4 + vec2(uTime * .02, 0.));
        col = mix(col, mix(vec3(.8, .84, .85), vec3(.34, .42, .48), smoothstep(.4, 1.1, h)), smoothstep(.36, .74, c) * .8);
        col += vec3(.62, .46, .26) * exp(-3.2 * length(p - vec2(-.55, .3))) * (.7 + c * .6);`);

    w.add(new THREE.HemisphereLight('#E3EDF3', '#5B6770', 1.7));
    const sun = new THREE.DirectionalLight('#FFEBCB', 2.5); sun.position.set(-14, 9, -6);
    w.add(sun);

    const rock = patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), w, {
        color: `float flat_ = normalize(cross(dFdx(vAt), dFdy(vAt))).y; float steep = smoothstep(.5, .82, abs(vFace.y) + (noise(vAt.xz * 1.1) - .5) * .32 + (noise(vAt.xz * 5.) - .5) * .12);
            vec3 stone = mix(vec3(.045, .058, .072), vec3(.13, .15, .17), noise(vAt.xy * vec2(.7, 2.6)) * .7 + noise(vAt.xz * 7.) * .3);
            diffuseColor.rgb = mix(stone, vec3(.8, .86, .9), steep);`
    });
    w.add(new THREE.Mesh(terrain([170, 120], [230, 170], (x, z) => land(x, z - 46)).translate(0, 0, -46), rock));

    // ── Le cercle de pierres ──
    const rnd = seeded(18);
    const slab = facets(loft([[0, 0.5, 0.3, 0.3], [0.9, 0.46, 0.26, 0.27], [2.1, 0.4, 0.22, 0.24, 0.04], [2.9, 0.3, 0.17, 0.18, 0.08], [3.2, 0.02, 0.02, 0.02, 0.1]], 7));
    const carved = patch(new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), w, {
        color: `diffuseColor.rgb = mix(vec3(.05, .06, .072), vec3(.17, .19, .21), noise(vAt.xy * 2.4 + vAt.z)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .9, .94), smoothstep(.1, .55, vFace.y + noise(vAt.xz * 4.) * .5 - .25));`
    });
    const center = [3.1, 3.2];
    instanced(w, slab, carved, 9, (o, i) => {
        const a = (i / 9) * TAU + 0.4, x = center[0] + Math.sin(a) * 3.1, z = center[1] + Math.cos(a) * 3.1;
        o.position.set(x, land(x, z) - 0.25, z);
        o.rotation.set((rnd() - 0.5) * 0.16, a, (rnd() - 0.5) * 0.2);
        o.scale.setScalar(0.95 + rnd() * 0.5);
    });
    const tree = fuse([0, 1, 2, 3].map(i => [new THREE.ConeGeometry(0.62 - i * 0.13, 0.9, 6), place(0, 0.7 + i * 0.52, 0, 0, i), i % 2 ? '#2E3E3D' : '#24312F']));
    instanced(w, tree, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 170, o => {
        const x = (rnd() - 0.5) * 78, z = 2 - rnd() * 44;
        o.position.set(x, Math.hypot(x - center[0], z - center[1]) < 5.4 || (x < 3 && z > -15) || z > -3 ? -60 : land(x, z) - 0.2, z);
        o.scale.setScalar(0.7 + rnd() * 1.1);
    });

    const [body, wings] = dragon();
    const beast = new THREE.Group();
    const hide = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const flap = { value: 0 };
    beast.add(new THREE.Mesh(body, hide), new THREE.Mesh(wings, patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), w, {
        uniforms: { uFlap: flap },
        vertex: 'float far = abs(position.x); transformed.y += uFlap * far * .5 + uFlap * max(0., far - 2.6) * .32; transformed.x *= 1. - abs(uFlap) * .16;'
    })));
    beast.traverse(o => { o.frustumCulled = false; });
    w.add(beast);

    [[-3, -14, 70, 11, 0.85], [-6, -30, 130, 14, 0.9], [-4, -52, 170, 18, 0.8]].forEach(([y, z, wide, tall, opacity], i) => mist(w, { color: '#DDE4E8', at: [0, y, z], size: [wide, tall], opacity, scale: 1.1, speed: 0.022, seed: i * 6 }));
    dust(w, { count: 900, box: [28, 15, 24], center: [0, 3, 3], size: 0.075, vary: 0.8, colors: ['#ffffff', '#EAF1F5'], fall: 0.75, drift: 0.7, focus: 9, blur: 0.09, opacity: 0.95, seed: 4 });

    const look = new THREE.Vector3(), before = new THREE.Vector3();
    const path = (t, s) => {
        const a = t * 0.27, dive = ease(Math.min(1, s * 1.25));
        const free = [4 + Math.cos(a) * 7, 7.2 + Math.sin(t * 0.4) * 0.6, -17 + Math.sin(a) * 6];
        const swoop = [lerp(9, -5, s), lerp(9.5, 5.4, Math.sin(s * Math.PI) ** 0.7), lerp(-26, 13, s)];
        return free.map((v, i) => lerp(v, swoop[i], dive));
    };
    w.frame = ({ t, s, enter }) => {
        beast.position.set(...path(t, s));
        before.set(...path(t - 0.12, Math.max(0, s - 0.012)));
        look.copy(beast.position).multiplyScalar(2).sub(before);
        beast.up.set(Math.sin(t * 0.27) * 0.4 * (1 - s), 1, 0);
        beast.lookAt(look);
        beast.scale.setScalar(1.25);
        flap.value = Math.sin(t * 3.1) * (0.75 - s * 0.35);
        const k = ease(s);
        w.aim(lerp(0.2, -1, k), lerp(1.7, 5.2, k) + (1 - ease(enter)) * 5, lerp(w.tall ? 15 : 12.6, 7, k), lerp(1.4, 1, k), lerp(3.5, 4.8, k), -10, 0.6);
    };
}
