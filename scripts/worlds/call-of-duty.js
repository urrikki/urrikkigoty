// Call of Duty : des hélicoptères sortent de la poussière, au-dessus d'une ville en ruine.
// Au défilement, l'appareil de tête nous passe au-dessus.
import { THREE, TAU, NOISE, seeded, ease, lerp, smoothstep, fbm2, backdrop, chopper, dust, facets, fuse, glow, instanced, limb, mist, patch, place, spray, terrain } from './kit.js';

const strut = (a, b, r, color) => [facets(limb([a, b], [r, r], 4)), null, color];

// Pylône radio en treillis
function mast(tall, wide) {
    const parts = [], corner = (i, k) => { const r = wide * (1 - k * 0.8), a = (i / 4) * TAU + Math.PI / 4; return [Math.cos(a) * r, k * tall, Math.sin(a) * r]; };
    for (let i = 0; i < 4; i++) {
        parts.push(strut(corner(i, 0), corner(i, 1), 0.05, '#4A4A35'));
        for (let n = 0; n < 9; n++) { const [k, j] = [n / 9, (n + 1) / 9]; parts.push(strut(corner(i, j), corner(i + 1, j), 0.03, '#4A4A35'), strut(corner(i, k), corner(i + 1, j), 0.025, '#4A4A35')); }
    }
    parts.push([new THREE.CylinderGeometry(0.03, 0.03, tall * 0.22, 4), place(0, tall * 1.1, 0), '#4A4A35']);
    return fuse(parts);
}

// Colonne de fumée : s'élève et s'élargit
function plume(w, at, size, seed) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size).translate(0, size[1] / 2, 0), new THREE.ShaderMaterial({
        uniforms: w.uniforms, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
            void main(){
                float lean = vUv.y * vUv.y * .28, wide = .05 + vUv.y * .26, t = uTime * .05;
                vec2 q = vec2((vUv.x - .22 - lean) / wide, vUv.y * 3.4);
                float f = fbm(vec2(q.x * .8 + ${seed}., q.y - t * 3.)); f = fbm(vec2(q.x + f * 1.4, q.y * 1.5 - t * 4. + ${seed}.));
                float a = smoothstep(1.05, .1, abs(q.x) + (f - .5) * 1.5) * smoothstep(0., .05, vUv.y) * smoothstep(1., .45, vUv.y);
                gl_FragColor = vec4(mix(vec3(.05, .047, .032), vec3(.29, .265, .16), clamp(f * .9 + vUv.y * .55 - .15, 0., 1.)), a * .86);
            }`
    }));
    mesh.position.set(...at);
    mesh.renderOrder = 1;
    w.add(mesh);
}

export default function warzone(w) {
    w.fov = 38;
    w.focus = [0.28, -0.04];
    w.focusTall = [0, 0.26];
    w.mask = 'eclats';
    w.look = { film: 0.3, exposure: 1.02, bloom: 0.3, grain: 0.075, vignette: 0.24, fringe: 0.003, scan: 0 };
    w.veil = 0.9;
    const haze = new THREE.Color('#C2BA91');
    w.scene.fog = new THREE.Fog(haze, 9, 82);

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5; col = mix(uHaze * 1.12, uHaze * vec3(.42, .46, .5), smoothstep(.2, 1.15, h));
        float c = fbm(p * vec2(.8, 1.6) + vec2(uTime * .02, 0.)); c = fbm(p * vec2(1.2, 2.2) + c * 1.8 + vec2(uTime * .03, 0.));
        col = mix(col, uHaze * vec3(1.22, 1.16, 1.02), smoothstep(.35, .75, c) * .55);
        float d = length(p - vec2(-.02, .4 + uScroll * .3)); col = mix(col, vec3(1., .87, .58), exp(-2.3 * d) * .75); col = mix(col, vec3(1.25, 1.12, .82), smoothstep(.15, .143, d));`, { uHaze: { value: haze } });
    w.add(new THREE.HemisphereLight('#FFF6DA', '#6B6444', 1.5));
    const sun = new THREE.DirectionalLight('#FFE9BC', 2.3); sun.position.set(-4, 9, -7);
    const fill = new THREE.DirectionalLight('#C9C49C', 0.9); fill.position.set(-3, 2, 8);
    w.add(sun, fill);

    const rnd = seeded(29);
    const sand = patch(new THREE.MeshLambertMaterial({ color: '#A39A6C' }), w, { color: 'diffuseColor.rgb *= .62 + .6 * fbm(vAt.xz * .7) + .16 * noise(vAt.xz * 8.);' });
    w.add(new THREE.Mesh(terrain([170, 110], [150, 100], (x, z) => fbm2(x * 0.1 + 9, (z - 40) * 0.1) * 2.6 - 2.5).translate(0, 0, -40), sand));

    // ── La ville ──
    const homes = [];
    for (let i = 0; i < 120; i++) { const z = -9 - rnd() ** 0.8 * 62, x = (rnd() - 0.5) * (34 + -z * 1.5); if (z > -20 && Math.abs(x - 1) < 6) continue; homes.push([x, z, 3 + rnd() * 5, 3 + rnd() * 4, 2.5 + rnd() ** 2 * (7 + -z * 0.16)]); }
    instanced(w, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), patch(new THREE.MeshLambertMaterial({ color: '#8D8460', side: THREE.DoubleSide }), w, {
        head: 'varying vec3 vRaw; varying float vTop;', vertex: '#ifdef USE_INSTANCING\nvRaw = (instanceMatrix * vec4(position, 1.)).xyz; vTop = length(instanceMatrix[1].xyz) - 1.5;\n#endif',
        color: `vec2 c = (abs(vFace.x) > .5 ? vRaw.zy : vRaw.xy) * vec2(.8, .72); vec2 q = fract(c); vec2 id = floor(c);
            if (vTop - vRaw.y < noise(vec2(vRaw.x * .8 + vRaw.z * .7, 3.)) * 4. - 2.2) discard;
            float pane = step(.26, q.x) * step(q.x, .74) * step(.24, q.y) * step(q.y, .72) * step(abs(vFace.y), .5) * step(.12, hash(id));
            diffuseColor.rgb *= .7 + .5 * fbm(vRaw.xy * .6 + vRaw.z) + .18 * hash(floor(vRaw.xz * .2)); diffuseColor.rgb *= 1. - pane * .8; diffuseColor.rgb *= 1. - .22 * step(.95, q.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .028, .018), smoothstep(.66, .8, fbm(vRaw.xy * .34 + 40.)) * .8);`
    }), homes.length, (o, i) => { const [x, z, wide, deep, tall] = homes[i]; o.position.set(x, -1.5, z); o.rotation.y = 0; o.scale.set(wide, tall, deep); });
    const iron = new THREE.MeshLambertMaterial({ vertexColors: true });
    const towers = [[-8.5, -17, 15, 1.1], [15, -26, 22, 1.5], [-22, -40, 26, 1.7]].map(([x, z, tall, wide]) => { const m = new THREE.Mesh(mast(tall, wide), iron); m.position.set(x, -1.6, z); w.add(m); return glow(w, { color: '#FF3A1C', size: 1.6, at: [x, tall * 1.2 - 1.6, z], power: 1.4 }); });
    plume(w, [-9, -1.8, -30], [26, 34], 3); plume(w, [17, -1.8, -38], [30, 40], 11); plume(w, [2.5, -1.8, -52], [34, 36], 23);

    // ── Premier plan : mur éventré, sacs de sable ──
    const rubble = [[new THREE.BoxGeometry(3.4, 1.5, 0.35), place(6.6, -0.9, 4.6, 0, -0.25), '#5B563A'], [new THREE.BoxGeometry(1.2, 1.1, 0.35), place(5.6, 0.3, 4.4, 0, -0.25, 0.1), '#5B563A'], [new THREE.BoxGeometry(0.7, 0.7, 0.34), place(7.8, 0.1, 4.9, 0, -0.25, -0.3), '#5B563A']];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r; i++) rubble.push([new THREE.IcosahedronGeometry(0.33, 1), place(2 + i * 0.52 + (r % 2) * 0.26, -1.5 + r * 0.27, 6.1 + Math.sin(i * 0.5) * 0.3, 0, rnd(), 0, 1, 0.48, 0.72), ['#756D49', '#8A8159', '#676041'][Math.floor(rnd() * 3)]]);
    for (let i = 0; i < 7; i++) rubble.push(strut([5 + i * 0.5, 0.2, 4.5], [5 + i * 0.5 + (rnd() - 0.5) * 0.5, 0.9 + rnd() * 0.9, 4.4], 0.02, '#3A3421'));
    w.add(new THREE.Mesh(fuse(rubble), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

    // ── L'escadrille ──
    const paint = { hull: '#4C503A', dark: '#1D2015', glass: '#A9B79A' }, metal = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.25 });
    const [body, blades, small] = chopper(paint);
    const blur = new THREE.MeshBasicMaterial({ color: '#2C2F1F', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
    const squad = [[2.7, 4.5, -2, 1, 0], [9.6, 7.6, -17, 1, 1.3], [-5.6, 7.4, -22, 1, 2.1], [17, 9.5, -36, 1, 3.4]].map(([x, y, z, k, phase]) => {
        const ship = new THREE.Group(), rotor = new THREE.Mesh(blades, metal), tail = new THREE.Mesh(small, metal), disc = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), blur);
        tail.position.set(0.14, 1.25, -5.25);
        disc.position.y = 1.66;
        ship.add(new THREE.Mesh(body, metal), rotor, tail, disc);
        ship.scale.setScalar(k);
        w.add(ship);
        return { ship, rotor, tail, at: [x, y, z], phase };
    });
    const rope = new THREE.Mesh(fuse([-1, 1].map(i => strut([i * 0.95, -0.2, 0.1], [i * 1.05, -4.6, -0.5], 0.022, '#1D2015'))), metal);
    squad[0].ship.add(rope);
    const flares = spray(w, { count: 46, speed: [0, -1.2, -1.5], spread: [5.5, 1.8, 3], gravity: 2.4, life: 3.2, size: 0.17, streak: 0.22, colors: ['#FFD9A0', '#FF8A3A', '#FFFFFF'], glow: 3.4, seed: 21 });

    // Balles traçantes, au loin
    const tracer = instanced(w, new THREE.BoxGeometry(1, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFB24A').multiplyScalar(2.4), fog: false }), 16, () => {});
    const shots = Array.from({ length: 16 }, (_, i) => ({ from: [(i % 2 ? 1 : -1) * (12 + rnd() * 14), -0.5 + rnd() * 2, -18 - rnd() * 26], up: 0.16 + rnd() * 0.4, beat: rnd() * 9, side: i % 2 ? -1 : 1 }));
    [[-0.9, 3.5, 34, 3.4, 0.5], [0.2, -8, 60, 7, 0.7], [1.5, -24, 100, 11, 0.75]].forEach(([y, z, wide, tall, opacity], i) => mist(w, { color: '#D3CAA0', at: [0, y, z], size: [wide, tall], opacity, speed: 0.06, seed: i * 7 }));
    const grit = dust(w, { count: 620, box: [24, 11, 18], center: [0, 2.6, 2], size: 0.055, colors: ['#6F6847', '#EFE6BC', '#8F875E'], fall: 0.12, drift: 1.2, focus: 10, blur: 0.09, opacity: 0.75, seed: 33 });

    const o = new THREE.Object3D();
    w.frame = ({ t, dt, s, enter }) => {
        const k = ease(Math.min(1, s * 1.1)), come = 1 - ease(enter);
        squad.forEach(({ ship, rotor, tail, at: [x, y, z], phase }, i) => {
            const lead = i === 0, sway = Math.sin(t * 0.7 + phase);
            ship.position.set(x + sway * 0.35 + (lead ? -1.7 * k : -3 * k), y + Math.sin(t * 1.1 + phase) * 0.22 + come * (4 + i * 2) + (lead ? 2.3 * k : 0), z - come * 16 + (lead ? 15 * k : 7 * k));
            ship.rotation.set(0.16 + Math.sin(t * 0.8 + phase) * 0.04 - (lead ? k * 0.1 : 0), -0.62 + (lead ? k * 0.5 : 0) + i * 0.09, sway * -0.09 + 0.06, 'YXZ');
            rotor.rotation.y = t * (27 + i);
            tail.rotation.x = t * 36;
        });
        rope.rotation.z = Math.sin(t * 1.6) * 0.05;
        flares.material.uniforms.uFrom.value.copy(squad[0].ship.position);
        flares.material.uniforms.uAmount.value = smoothstep(Math.sin(t * 0.55 + 0.6), 0.15, 0.6);
        towers.forEach((g, i) => { g.material.uniforms.uPower.value = Math.max(0, Math.sin(t * 2.2 + i * 2)) * 1.6; });
        shots.forEach(({ from: [x, y, z], up, beat, side }, i) => {
            const k2 = (t * 1.9 + beat) % 9, on = k2 < 1.2;
            o.position.set(x + side * k2 * 26, y + k2 * up * 26, on ? z : -999);
            o.rotation.z = side * Math.atan(up);
            o.scale.set(2.4, 1, 1);
            o.updateMatrix();
            tracer.setMatrixAt(i, o.matrix);
        });
        tracer.instanceMatrix.needsUpdate = true;
        grit.material.uniforms.uShift.value.x += dt * (1.6 + k * 7);
        const shake = smoothstep(s, 0.25, 0.6) * (1 - smoothstep(s, 0.75, 1)) * 0.05;
        w.aim(lerp(-0.5, 0.4, k) + Math.sin(t * 47) * shake, lerp(0.7, 0.2, k) + Math.cos(t * 53) * shake, lerp(w.tall ? 14 : 11.6, 11, k), lerp(1.7, 1.1, k), lerp(3.3, 5.4, k), -6, 0.5);
    };
}
