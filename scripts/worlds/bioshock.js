// BioShock : une bathysphère descend vers la cité engloutie, tours art déco et fenêtres dorées.
import { THREE, TAU, seeded, ease, lerp, backdrop, studio, dust, flock, beam, glow, fuse, facets, loft, patch, place } from './kit.js';

const box = (x, y, z, sx, sy, sz) => [new THREE.BoxGeometry(sx, sy, sz), place(x, y + sy / 2, z)];

// Une tour : des étages en retrait, des nervures verticales, une couronne
function tower(x, z, width, height, base, crown) {
    const parts = [];
    let y = base, size = width;
    const steps = [0.46, 0.26, 0.16, 0.12];
    steps.forEach((share, i) => {
        const h = height * share;
        parts.push(box(x, y, z, size, h, size), box(x, y + h - 0.12, z, size * 1.05, 0.24, size * 1.05));
        const ribs = Math.max(2, Math.round(size / 0.75));
        for (let r = 0; r <= ribs; r++) {
            const at = (r / ribs - 0.5) * size;
            parts.push(box(x + at, y, z, 0.13, h + 0.35, size + 0.24), box(x, y, z + at, size + 0.24, h + 0.35, 0.13));
        }
        y += h;
        size *= [0.76, 0.72, 0.6][i] ?? 1;
    });
    if (crown === 0) for (let i = 0; i < 6; i++) parts.push(box(x, y + i * 0.5, z, size * (1 - i / 6), 0.55, size * (1 - i / 6)));
    if (crown === 0) parts.push([new THREE.CylinderGeometry(0.03, 0.09, 4, 6), place(x, y + 5, z)]);
    if (crown === 1) for (let i = 0; i < 4; i++) parts.push([new THREE.CylinderGeometry(size * 0.6 - i * 0.18, size * 0.6 - i * 0.18, 0.6, 16), place(x, y + 0.3 + i * 0.6, z)]);
    if (crown === 2) parts.push([new THREE.SphereGeometry(size * 0.62, 14, 8, 0, TAU, 0, Math.PI / 2), place(x, y, z)], [new THREE.CylinderGeometry(0.03, 0.08, 3, 6), place(x, y + 2, z)]);
    return parts;
}

function whale() {
    const body = loft([[-5.4, 0.12, 0.1, 0.1], [-4.4, 0.3, 0.34, 0.3], [-2.8, 0.7, 0.72, 0.66], [-0.6, 1.25, 1.15, 1.2], [1.6, 1.42, 1.2, 1.35], [3.2, 1.2, 0.86, 1.2], [4.5, 0.62, 0.42, 0.8], [5, 0.12, 0.1, 0.2]], 10);
    const flat = (points, y = 0) => { const [a, b, c, d] = points.map(([px, pz]) => [px, y, pz]); return [[a, b, c], [a, c, d], [c, b, a], [d, c, a]]; };
    return fuse([
        [facets(body), place(0, 0, 0, Math.PI / 2)],
        ...[-1, 1].flatMap(s => [
            [facets(flat([[0, -5], [s * 1.5, -6.3], [s * 1.7, -6], [s * 0.3, -4.7]]))],
            [facets(flat([[s * 1.1, 1.9], [s * 3.2, 0.1], [s * 2.9, -0.2], [s * 1.1, 0.9]], -0.5))]
        ])
    ]);
}

export default function bioshock(w) {
    w.fov = 38;
    w.focus = [0.36, 0.06];
    w.focusTall = [0, 0.3];
    w.mask = 'encre';
    w.look = { film: 1, exposure: 1.15, bloom: 0.65, grain: 0.05, vignette: 0.45, fringe: 0.004, scan: 0 };
    w.scene.fog = new THREE.FogExp2('#06343B', 0.026);

    backdrop(w, /* glsl */`
        float h = clamp(p.y * .5 + .5 - uScroll * .55, -.4, 1.2);
        col = mix(vec3(.0018, .034, .044), vec3(.006, .095, .108), smoothstep(.3, .8, h));
        col = mix(col, vec3(.03, .3, .31), smoothstep(.55, 1.3, h) * .8);
        float a = atan(p.x + .25, 2.3 - p.y);
        float rays = fbm(vec2(a * 11., uTime * .06)) * fbm(vec2(a * 27. + 4., -uTime * .09)) * 3.4;
        col += vec3(.03, .19, .19) * rays * smoothstep(-.6, 1.1, p.y) * (1. - uScroll * .75);
        col += vec3(.16, .08, .02) * exp(-3. * length(p - vec2(-.5, -1. + uScroll * .5))) * (.5 + uScroll * .8);`);
    studio(w, [
        { color: '#5CD6D0', power: 5, at: [0, 9, 2], size: [8, 8] }, { color: '#FFB45C', power: 7, at: [-6, 0, 4], size: [2, 5] },
        { color: '#ffffff', power: 6, at: [4, 4, 6], size: [0.8, 3] }, { color: '#0B4A50', power: 1.4, at: [6, -2, -3], size: [8, 8] }
    ], '#031A1E');
    w.add(new THREE.HemisphereLight('#4FC7C4', '#04181B', 1.25));
    const sun = new THREE.DirectionalLight('#8FF0E4', 1.5); sun.position.set(-3, 12, 5);
    w.add(sun);

    // ── La cité ──
    const rnd = seeded(5);
    const parts = [];
    const spots = [[-9, -9], [-16, -17], [-4.5, -22], [7.5, -13], [14, -20], [4, -31], [-12, -33], [20, -34], [-24, -30], [-28, -14], [23, -10], [10, -44], [-6, -48], [-20, -50], [30, -48]];
    spots.forEach(([x, z], i) => parts.push(...tower(x, z, lerp(3.4, 5.6, rnd()), lerp(20, 34, rnd()) + (i > 4 ? 6 : 0), -27, i % 3)));
    for (let i = 0; i < 26; i++) parts.push([new THREE.IcosahedronGeometry(1, 0), place((rnd() - 0.5) * 60, -27, 6 - rnd() * 50, rnd() * 3, rnd() * 3, 0, 2 + rnd() * 4, 1 + rnd() * 2, 2 + rnd() * 4)]);
    parts.push([new THREE.PlaneGeometry(200, 160), place(0, -27, -40, -Math.PI / 2)]);
    const city = new THREE.Mesh(fuse(parts), patch(new THREE.MeshLambertMaterial({ color: '#2B6066' }), w, {
        head: 'float ripple(vec2 p){ p += vec2(noise(p + uTime * .35), noise(p * 1.1 - uTime * .3)) * 1.6; return pow(1. - abs(noise(p) * 2. - 1.), 7.); }',
        color: 'diffuseColor.rgb *= .55 + .6 * noise(vAt.xz * .9 + vAt.y * .7);',
        light: `
            totalEmissiveRadiance += vec3(.1, .46, .43) * ripple(vAt.xz * .55 + vAt.y * .2) * smoothstep(-24., 8., vAt.y) * (.25 + max(vFace.y, 0.)) * .8;
            if (abs(vFace.y) < .02){
                vec2 c = vec2((abs(vFace.x) > .5 ? vAt.z : vAt.x) * 2.3, vAt.y * 1.15), i = floor(c), q = fract(c) - .5;
                float on = step(.5, hash(vec2(i.x * 3.1, floor(i.y / 5.)))) * step(.3, hash(i + 2.));
                float shape = step(abs(q.x), .27) * step(abs(q.y), .36) * smoothstep(1., .35, fwidth(c.x) + fwidth(c.y));
                totalEmissiveRadiance += mix(vec3(1., .5, .13), vec3(1., .8, .42), hash(i)) * shape * on * (.45 + .8 * hash(i + 9.)) * step(-26., vAt.y);
            }`
    }));
    w.add(city);

    // ── La bathysphère ──
    const sphere = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: '#C79A4C', metalness: 1, roughness: 0.32, vertexColors: true });
    const ring = (rx, ry, r, tube) => [new THREE.TorusGeometry(r, tube, 8, 28), place(0, 0, 0, 0, 0, 0).premultiply(place(0, 0, 0, rx, ry, 0)).multiply(place(0, 0, 1.02)), '#e8c67a'];
    const rivets = Array.from({ length: 26 }, (_, i) => [new THREE.SphereGeometry(0.045, 6, 5), place(Math.sin((i / 26) * TAU) * 0.97, 0.66, Math.cos((i / 26) * TAU) * 0.97), '#f0d089']);
    sphere.add(new THREE.Mesh(fuse([
        [new THREE.IcosahedronGeometry(1.1, 4), null, '#8d6a33'], ...rivets,
        ...[-0.66, 0.66].map(y => [new THREE.TorusGeometry(0.9, 0.07, 8, 48), place(0, y, 0, Math.PI / 2), '#b98d44']),
        ring(0, 0, 0.5, 0.1), ring(0, 1.35, 0.34, 0.08), ring(0, -1.35, 0.34, 0.08), ring(0, Math.PI, 0.4, 0.08),
        [new THREE.CylinderGeometry(0.42, 0.62, 0.34, 20), place(0, 1.12, 0), '#a37b3b'], [new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), place(0, 1.45, 0), '#d3a75a'],
        [new THREE.TorusGeometry(0.2, 0.05, 6, 16), place(0, 1.8, 0), '#d3a75a'], [new THREE.CylinderGeometry(0.035, 0.035, 60, 6), place(0, 31.9, 0), '#51422a'],
        [new THREE.CylinderGeometry(0.7, 0.9, 0.3, 20), place(0, -1.05, 0), '#6b4f27'],
        ...[0, 1, 2].map(i => [new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), place(Math.sin(i * TAU / 3) * 0.75, -1.35, Math.cos(i * TAU / 3) * 0.75), '#a37b3b'])
    ]), brass));
    const pane = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFC46B').multiplyScalar(2.1) });
    for (const [ry, r] of [[0, 0.46], [1.35, 0.3], [-1.35, 0.3]]) {
        const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 24), pane);
        glass.position.set(Math.sin(ry) * 1.06, 0, Math.cos(ry) * 1.06);
        glass.rotation.y = ry;
        sphere.add(glass);
    }
    glow(w, { color: '#FFB24A', size: 5.5, at: [0, 0, 0.6], power: 0.5, parent: sphere });
    const lamp = new THREE.PointLight('#FFB45C', 26, 18, 1.6); lamp.position.set(0, 0, 2.6);
    sphere.add(lamp);
    w.add(sphere);

    // ── La vie autour ──
    const giant = new THREE.Mesh(whale(), new THREE.MeshLambertMaterial({ color: '#0E4147' }));
    giant.scale.setScalar(1.5);
    w.add(giant);
    flock(w, { count: 16, color: '#0B4148', fog: '#06343B', size: 1.15, center: [-6, -4, -10], radius: [4, 13], height: 11, speed: 0.13, flap: 1.9, lift: 0.5, near: 8, far: 46 });
    [[-7, 0.5], [-2, 0.34], [4, 0.42], [10, 0.3]].forEach(([x, power], i) => {
        const b = beam(w, { color: '#59D8D0', power: power * 0.4, length: 34, radius: 4.4, tip: 1.1 });
        b.position.set(x, 19, -9 - i * 3);
        b.rotation.z = 0.24 - i * 0.05;
    });
    const bubbles = [
        dust(w, { count: 240, box: [20, 24, 12], center: [0, 0, 1], size: 0.15, vary: 0.85, colors: ['#C9FFF6', '#7FE0D8'], fall: -1.1, drift: 0.25, shape: 'anneau', focus: 10, blur: 0.06, opacity: 0.75, glow: 1.2, seed: 6 }),
        dust(w, { count: 520, box: [30, 26, 24], center: [0, 0, -2], size: 0.06, colors: ['#A8E8DE', '#FFE0A6'], fall: 0.12, drift: 0.4, focus: 11, blur: 0.1, opacity: 0.6, seed: 11 })
    ];

    w.frame = ({ t, s, enter }) => {
        const depth = lerp(5 + (1 - ease(enter)) * 5, -17, s);
        sphere.position.set(Math.sin(t * 0.35) * 0.18, depth + Math.sin(t * 0.6) * 0.12, 0);
        sphere.rotation.set(Math.sin(t * 0.5) * 0.04, 0.5 + Math.sin(t * 0.23) * 0.5, Math.sin(t * 0.42) * 0.05);
        bubbles.forEach(b => { b.material.uniforms.uCenter.value.y = depth; });
        giant.position.set(34 - ((t * 0.9 + 14) % 78), -1 + depth * 0.45 + Math.sin(t * 0.3) * 0.6, -25);
        giant.rotation.set(Math.sin(t * 0.8) * 0.05, -Math.PI / 2, 0);
        w.aim(0.4, depth + 0.7 + s * 0.8, w.tall ? 12.5 : lerp(10.4, 8.2, ease(s)), 0, depth + lerp(-0.1, -0.7, s), 0, 0.6);
    };
}
