// GOTY : la scène de la cérémonie. Une statuette ailée naît d'un champ de blocs,
// cuivre d'un côté, bleu pétrole de l'autre. Au défilement elle vole en éclats vers la salle.
import { THREE, TAU, seeded, lerp, clamp, smoothstep, ease, backdrop, studio, dust, beam, instanced, loft, limb, trianglePart, geometryPart, shardGeometry, shardMaterial, place } from './kit.js';

const FLOOR = -2.75;

function feather(length, width) {
    const s = new THREE.Shape();
    s.moveTo(0.1, -width * 0.2);
    s.lineTo(length * 0.88, -width * 0.62);
    s.lineTo(length, width * 0.5);
    s.lineTo(length * 0.5, width * 0.42);
    s.lineTo(0.1, width * 0.2);
    return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.022, bevelSegments: 1 });
}

export function statue() {
    const rnd = seeded(12);
    const parts = [];
    const skin = (triangles, delay) => triangles.forEach(t => parts.push(trianglePart(t, { kind: 0, delay: delay + rnd() * 0.25 })));

    // Buste, tête, bras levés le long des ailes
    skin(loft([
        [-0.6, 0.27, 0.22, 0.2], [-0.3, 0.33, 0.27, 0.25], [0.02, 0.335, 0.25, 0.25], [0.34, 0.235, 0.185, 0.17], [0.6, 0.225, 0.19, 0.16],
        [0.88, 0.33, 0.28, 0.2], [1.12, 0.41, 0.385, 0.235], [1.34, 0.475, 0.34, 0.25], [1.54, 0.5, 0.2, 0.22], [1.68, 0.3, 0.13, 0.16],
        [1.78, 0.125, 0.105, 0.12], [1.93, 0.105, 0.1, 0.105]
    ], 8), 0.45);
    skin(loft([
        [1.87, 0.05, 0.1, 0.06, 0, 0.04], [1.96, 0.11, 0.185, 0.1, 0, 0.02], [2.08, 0.145, 0.175, 0.14], [2.2, 0.165, 0.19, 0.16],
        [2.32, 0.16, 0.15, 0.17], [2.43, 0.12, 0.1, 0.14], [2.5, 0.05, 0.04, 0.07], [2.52, 0.001, 0.001, 0.001]
    ], 8), 0.7);
    for (const side of [-1, 1]) {
        skin(limb([[side * 0.3, 1.5, 0], [side * 0.55, 1.62, 0.02], [side * 0.98, 2.0, 0.02], [side * 1.42, 2.5, -0.04], [side * 1.6, 2.72, -0.06]],
            [0.13, 0.125, 0.085, 0.055, 0.01]), 0.6);
        // Sept lames par aile, de la plus haute à la plus courte
        for (let i = 0; i < 7; i++) {
            const k = i / 6;
            const angle = lerp(0.98, -0.42, k ** 0.9);
            const length = lerp(2.75, 1.05, k ** 0.8);
            const m = place(side * 0.2, lerp(1.5, 1.02, k), -0.16 - i * 0.045, 0, side * -lerp(0.2, 0.55, k), 0)
                .multiply(place(0, 0, 0, 0, side < 0 ? Math.PI : 0, angle))
                .multiply(place(0, 0, 0, lerp(-0.25, 0.3, k)));
            parts.push(geometryPart(feather(length, lerp(0.44, 0.3, k)), m, { kind: 1, delay: 0.25 + k * 0.4 }));
        }
    }

    // Le bas du corps se défait en blocs
    for (let y = -0.35; y > FLOOR - 0.2; y -= 0.15) {
        const k = clamp((-0.35 - y) / 2.4, 0, 1);
        const radius = 0.25 + k ** 1.6 * 0.72;
        const count = 6 + Math.round(k * 9);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * TAU + y * 2.3;
            const r = radius * (0.5 + rnd() * 0.6);
            const size = [0.12 + rnd() * 0.24, 0.1 + rnd() * 0.36, 0.12 + rnd() * 0.24];
            parts.push(geometryPart(new THREE.BoxGeometry(...size), place(Math.sin(a) * r, y + rnd() * 0.1, Math.cos(a) * r * 0.85, 0, 0.62, 0), { kind: 2, delay: 0.05 + (1 - k) * 0.4 }));
        }
    }
    skin(loft([[-3, 0.62, 0.55, 0.55], [-2.2, 0.42, 0.36, 0.36], [-1.3, 0.3, 0.26, 0.26], [-0.5, 0.24, 0.2, 0.19]], 6), 0.2);
    return shardGeometry(parts, 31);
}

export default function goty(w) {
    w.fov = 34;
    w.focus = [0, 0.12];
    w.focusTall = [0, 0.22];
    w.mask = 'eclats';
    w.enterTime = 2.6;
    w.look = { film: 1, exposure: 1.05, bloom: 0.55, grain: 0.05, vignette: 0.55, fringe: 0.006, scan: 0 };

    const copper = '#FF9A52', teal = '#3FC3CF';

    backdrop(w, /* glsl */`
        float drift = fbm(p * 1.1 + vec2(uTime * .02, -uTime * .015));
        vec3 night = vec3(.0016, .006, .0075);
        vec3 petrol = vec3(.008, .078, .098), ember = vec3(.3, .085, .02);
        col = night;
        col += petrol * (exp(-1.5 * length(p - vec2(.75, .45))) * 1.5 + drift * .55) * (.6 + uEnter * .4);
        col += ember * exp(-2.1 * length(p - vec2(-1.05, -.75))) * (.7 + .5 * drift);
        col += petrol * .5 * exp(-9. * abs(p.y + .5)) * exp(-abs(p.x) * .8);
        col *= 1. - uScroll * .35;`);

    studio(w, [
        { color: copper, power: 9, at: [-7, 3.5, 3.5], size: [3.4, 7] },
        { color: copper, power: 3.4, at: [-3, -4, 6], size: [6, 1.6] },
        { color: teal, power: 6, at: [7, 2, -1], size: [3, 8] },
        { color: teal, power: 2.6, at: [4, 6.5, 3], size: [5, 2] },
        { color: '#ffffff', power: 11, at: [-1.6, 6.5, 5.5], size: [0.7, 3.2] },
        { color: '#DDF6F4', power: 5, at: [3, 1, 7.5], size: [0.45, 5] },
        { color: '#1C5A64', power: 0.55, at: [2, 9, -3], size: [16, 12] },
        { color: copper, power: 0.7, at: [-9, 1, -5], size: [5, 6] },
        { color: '#0A2B30', power: 2, at: [0, -6, 0], size: [14, 14] }
    ], '#020708');

    const key = new THREE.DirectionalLight(copper, 2.6); key.position.set(-5, 4, 6);
    const rim = new THREE.DirectionalLight(teal, 3); rim.position.set(6, 3, -5);
    const hand = new THREE.PointLight('#FFE3C8', 14, 12, 1.6);
    const foot = new THREE.PointLight(copper, 34, 16, 1.5); foot.position.set(-4.6, -1.1, 2.4);
    w.add(key, rim, hand, foot);

    // ── Statuette ──
    const burst = { value: 1 };
    const figure = new THREE.Mesh(statue(), shardMaterial(
        new THREE.MeshStandardMaterial({ color: '#B9B4AE', metalness: 1, roughness: 0.24, envMapIntensity: 1.15 }), w, {
            burst, edge: 0.0,
            path: `vec3 dir = normalize(vec3(aCenter.x * 1.5 + aSeed.x - .5, aCenter.y * .55 + aSeed.y * 1.4 - .4, .35 + aSeed.z * 2.));
                away = dir * k * k * (5. + aSeed.y * 9.);
                away.y += sin(uTime * (.6 + aSeed.x) + aSeed.z * 20.) * .25 * k;`,
            fragment: `
                float shade = vKind > 1.5 ? .12 + .5 * hash(floor(vRest.xy * 3.) + floor(vRest.z * 3.) * 7.) : 1.;
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .5, .33), vKind > 1.5 ? .6 : vKind > .5 ? .25 : .1) * shade;`
        }));
    figure.frustumCulled = false;
    const turn = new THREE.Group();
    turn.add(figure);
    w.add(turn);

    // ── Champ de blocs : une houle lente, soulevée au pied de la statuette ──
    const field = new THREE.MeshStandardMaterial({ color: '#4B6A6E', metalness: 1, roughness: 0.34, envMapIntensity: 0.8 });
    field.onBeforeCompile = shader => {
        shader.uniforms.uTime = w.uniforms.uTime;
        shader.uniforms.uScroll = w.uniforms.uScroll;
        shader.vertexShader = `uniform float uTime, uScroll; varying float vLift;
            float wave(vec2 c){ return sin(c.x * .55 + uTime * .5) * cos(c.y * .48 - uTime * .38) * .28 + sin(c.x * 2.3 + c.y * 1.7) * .16; }
            ${shader.vertexShader.replace('#include <begin_vertex>', `
                vec2 cell = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
                vLift = wave(cell) + exp(-dot(cell, cell) * .34) * .85 - smoothstep(3., 9., length(cell)) * .4;
                vec3 transformed = position + vec3(0., vLift, 0.);`)}`;
        shader.fragmentShader = `varying float vLift;
            ${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            diffuseColor.rgb *= .55 + vLift * .9;`)}`;
    };
    const rnd = seeded(9);
    const N = 30, gap = 0.62;
    const block = new THREE.BoxGeometry(gap * 0.93, 4, gap * 0.93).translate(0, -2, 0);
    instanced(w, block, field, N * N, (o, i) => {
        o.position.set(((i % N) - N / 2 + 0.5) * gap, FLOOR + rnd() * 0.12, (Math.floor(i / N) - N / 2 - 3) * gap);
    }).rotation.y = 0.62;
    w.scene.fog = new THREE.FogExp2('#041317', 0.052);

    // ── Projecteurs et éclats ──
    const beams = [[-4.6, copper, 0.3], [-2.2, teal, 0.16], [2.4, teal, 0.17], [4.9, copper, 0.24]].map(([x, color, power], i) => {
        const b = beam(w, { color, power: power * 0.55, length: 13, radius: 1.5, tip: 0.12 });
        b.position.set(x, 7.4, -4.5);
        b.userData.base = -x * 0.075;
        b.userData.i = i;
        return b;
    });
    dust(w, { count: 620, box: [17, 12, 13], center: [0, 0.6, 1.5], size: 0.085, colors: ['#FF9A52', '#FFC79A', '#6FE0E6', '#2B8C98', '#F2FFFE'], fall: 0.42, drift: 0.35, shape: 'eclat', focus: 11.5, blur: 0.085, opacity: 0.95, glow: 1.5, seed: 3 });
    dust(w, { count: 22, box: [18, 11, 5], center: [0, 0.5, 5.5], size: 0.5, colors: ['#1B6E79', '#C66A33', '#0F4852'], fall: 0.12, drift: 0.5, shape: 'eclat', focus: 14, blur: 0.12, opacity: 0.55, glow: 1, seed: 8 });

    w.frame = ({ t, s, px, py, enter, v }) => {
        const arrive = 1 - Math.pow(2, -10 * enter) * (enter < 1 ? 1 : 0);
        const leave = smoothstep(s, 0.22, 0.98);
        burst.value = Math.max(1 - arrive, leave * 1.02);
        turn.rotation.y = Math.sin(t * 0.22) * 0.16 + px * 0.42 + (1 - ease(enter)) * -1.4 + s * 1.5;
        turn.position.y = Math.sin(t * 0.7) * 0.03;
        hand.position.set(px * 4.5, 0.8 + py * 2.6, 4.2);
        const pull = w.tall ? 14.8 : 14.4;
        w.aim(0, -0.35 + s * 0.5, pull - ease(s) * 3.2, 0, 0.12 + s * 0.35, 0, 0.5);
        beams.forEach(b => {
            b.rotation.z = b.userData.base + Math.sin(t * 0.33 + b.userData.i * 1.9) * 0.2;
            b.rotation.x = Math.sin(t * 0.21 + b.userData.i) * 0.12;
        });
    };
}
