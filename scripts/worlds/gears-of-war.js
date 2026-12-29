// Gears of War : un engrenage de béton colossal, fendu de braises. Il cède au défilement.
import { THREE, TAU, seeded, ease, lerp, smoothstep, clamp, fbm2, backdrop, dust, mist, glow, shardGeometry, shardMaterial, terrain, instanced, fuse, patch, place } from './kit.js';

// L'engrenage, découpé en blocs aux arêtes partagées : assemblé, on ne voit que les fissures
function gear() {
    const rnd = seeded(14);
    const teeth = 9, per = 6, slices = teeth * per, radii = [1.75, 2.2, 2.72, 3.2], depths = [-0.62, 0, 0.62];
    const jitter = Array.from({ length: slices }, () => radii.map(() => depths.map(() => [(rnd() - 0.5) * 0.075, (rnd() - 0.5) * 0.24, (rnd() - 0.5) * 0.26])));
    const corner = (i, r, d, out = 0) => {
        const [ja, jr, jd] = jitter[(i + slices) % slices][r][d];
        const edge = r === 0 || r === radii.length - 1;
        const a = ((i + (r % radii.length === 3 ? 0 : 1) * 0) / slices) * TAU + ja * (edge && out ? 0.3 : 1);
        const radius = radii[r] + (edge ? jr * 0.25 : jr) + out;
        return [Math.cos(a) * radius, Math.sin(a) * radius, depths[d] + (d === 1 ? jd : jd * 0.12)];
    };
    const block = c => {
        const f = (a, b, d, e) => [...c[a], ...c[b], ...c[d], ...c[a], ...c[d], ...c[e]];
        return [...f(0, 1, 2, 3), ...f(5, 4, 7, 6), ...f(4, 0, 3, 7), ...f(1, 5, 6, 2), ...f(3, 2, 6, 7), ...f(4, 5, 1, 0)];
    };
    const parts = [];
    const add = (corners, delay, kind = 0) => {
        const center = [0, 1, 2].map(k => corners.reduce((n, p) => n + p[k], 0) / corners.length);
        // Un léger retrait ouvre les fissures
        const shrunk = corners.map(p => p.map((v, k) => lerp(v, center[k], 0.035)));
        parts.push({ position: block(shrunk), center, delay, kind });
    };
    for (let i = 0; i < slices; i++) for (let d = 0; d < 2; d++) {
        for (let r = 0; r < 3; r++) add([corner(i, r, d), corner(i, r + 1, d), corner(i, r + 1, d + 1), corner(i, r, d + 1), corner(i + 1, r, d), corner(i + 1, r + 1, d), corner(i + 1, r + 1, d + 1), corner(i + 1, r, d + 1)], rnd());
        const tooth = i % per;
        if (tooth < 3) { const high = [0.82, 0.9, 0.82][tooth]; add([corner(i, 3, d), corner(i, 3, d, tooth ? high : high * 0.86), corner(i, 3, d + 1, tooth ? high : high * 0.86), corner(i, 3, d + 1), corner(i + 1, 3, d), corner(i + 1, 3, d, tooth < 2 ? high : high * 0.86), corner(i + 1, 3, d + 1, tooth < 2 ? high : high * 0.86), corner(i + 1, 3, d + 1)], rnd(), 1); }
    }
    return shardGeometry(parts, 5);
}

export default function gears(w) {
    w.fov = 36;
    w.focus = [0.38, 0.08];
    w.focusTall = [0, 0.32];
    w.mask = 'eclats';
    w.look = { film: 0.4, exposure: 1.02, bloom: 0.5, grain: 0.07, vignette: 0.3, fringe: 0.004, scan: 0 };
    w.veil = 0.9;
    w.scene.fog = new THREE.Fog('#8C8A85', 12, 52);

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5;
        col = mix(vec3(.32, .3, .285), vec3(.17, .165, .16), smoothstep(-.1, 1.1, h));
        float c = fbm(p * vec2(.9, 1.7) + vec2(uTime * .015, 0.)); c = fbm(p * vec2(1.3, 2.3) + c * 1.7 - vec2(uTime * .02, uTime * .008));
        col = mix(col, vec3(.43, .41, .385), smoothstep(.38, .75, c) * .7);
        col = mix(col, vec3(.3, .055, .035), exp(-1.7 * length((p - vec2(0., -.1)) * vec2(1., 1.2))) * (.55 + c * .7));`);
    w.add(new THREE.HemisphereLight('#D8D4CC', '#3A322E', 1.5));
    const sun = new THREE.DirectionalLight('#FFF0DC', 2.2); sun.position.set(-7, 8, 6);
    const forge = new THREE.PointLight('#FF4A1C', 90, 20, 1.5);
    w.add(sun, forge);

    const burst = { value: 1 };
    const concrete = shardMaterial(new THREE.MeshStandardMaterial({ color: '#9A958D', roughness: 0.93, metalness: 0.04 }), w, {
        burst, edge: 0,
        path: `vec3 dir = normalize(vec3(aCenter.xy * .55, 1.1) + (aSeed.xyz - .5) * 1.3);
            away = dir * k * (2. + aSeed.y * 9.) + vec3(0., -6.5 * k * k * (.4 + aSeed.x), 0.);
            away += normalize(aCenter + .001) * .035 * (1. + sin(uTime * 1.3 + aSeed.w * 20.)) * (1. - k);`,
        fragment: `float grit = fbm(vRest.xy * 2.6 + vRest.z * 1.7) * .7 + noise(vRest.xy * 19. + vRest.z * 13.) * .3;
            diffuseColor.rgb *= .42 + grit * .95;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .03, .025), smoothstep(.56, .68, fbm(vRest.xy * 1.15 + 21.)) * step(.55, vRest.z) * .85);`
    });
    const wheel = new THREE.Group();
    const stone = new THREE.Mesh(gear(), concrete);
    stone.frustumCulled = false;
    wheel.add(stone);
    // La braise qu'on voit par les fissures
    const ember = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.52, 12, 90), new THREE.ShaderMaterial({
        uniforms: w.uniforms, transparent: true,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 vP; uniform float uTime, uScroll; float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
            void main(){ float n = noise(vP.xy * 2.2 + uTime * .3) * .6 + noise(vP.xy * 6. - uTime * .5) * .4; gl_FragColor = vec4(mix(vec3(1.1, .08, .01), vec3(3.4, 1.15, .22), n) * (.7 + n), 1. - smoothstep(.35, .8, uScroll)); }`
    }));
    wheel.add(ember);
    wheel.position.set(0, 0.5, 0);
    w.add(wheel);
    const halo = glow(w, { color: '#FF3A12', size: 11, at: [0, 0.4, -1.4], power: 0.4, order: 1 });

    // ── Ruines ──
    const rnd = seeded(72);
    const dirt = patch(new THREE.MeshLambertMaterial({ color: '#807A72' }), w, { color: 'diffuseColor.rgb *= .45 + .8 * fbm(vAt.xz * .9) + .2 * noise(vAt.xz * 9.); diffuseColor.rgb += vec3(.5, .08, .02) * exp(-dot(vAt.xz, vAt.xz) * .09) * .5;' });
    w.add(new THREE.Mesh(terrain([90, 60], [110, 80], (x, z) => fbm2(x * 0.16 + 3, z * 0.16) * 3.2 - 5 + Math.exp(-(x * x + (z + 12) ** 2) * 0.04) * 1.1).translate(0, 0, -12), dirt));
    instanced(w, new THREE.DodecahedronGeometry(1, 0), patch(new THREE.MeshLambertMaterial({ color: '#8F8980', flatShading: true }), w, { color: 'diffuseColor.rgb *= .5 + .75 * noise(vAt.xy * 2.);' }), 130, o => {
        const a = rnd() * TAU, r = 2.6 + rnd() ** 1.6 * 15;
        o.position.set(Math.cos(a) * r, -3.7 + rnd() * 0.35, Math.sin(a) * r - 1.5);
        o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        const k = 0.12 + rnd() ** 3 * 0.95; o.scale.set(k * 1.5, k, k * 1.2);
    });
    const ruin = (x, z, wide, tall) => {
        const parts = [];
        for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
            if (j / 7 > 0.45 + rnd() * 0.6 || rnd() < 0.08) continue;
            const [px, py] = [x + (i / 4 - 0.5) * wide, -4 + (j + 0.5) * (tall / 7)];
            parts.push([new THREE.BoxGeometry(wide / 22, tall / 7, 0.8), place(px, py, z), '#5B5752'], [new THREE.BoxGeometry(wide / 4.2, tall / 36, 0.9), place(px + wide / 8, py + tall / 15, z), '#68635D']);
        }
        return parts;
    };
    w.add(new THREE.Mesh(fuse([...ruin(-13, -15, 9, 15), ...ruin(-3, -26, 11, 21), ...ruin(12, -19, 10, 18), ...ruin(23, -27, 12, 24), ...ruin(-25, -27, 12, 19)]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    [[-1.6, -9, 60, 8, 0.75], [-0.5, -19, 90, 13, 0.8], [-3.3, 3.2, 30, 3.4, 0.5]].forEach(([y, z, wide, tall, opacity], i) => mist(w, { color: '#A9A49B', at: [0, y, z], size: [wide, tall], opacity, speed: 0.035, seed: i * 8 }));
    const sparks = dust(w, { count: 420, box: [13, 11, 9], center: [0, 0.8, 0.8], size: 0.06, vary: 0.8, colors: ['#FF5A1A', '#FF8A2B', '#FF3010'], fall: -0.95, drift: 0.55, glow: 3, twinkle: 0.6, focus: 11, blur: 0.09, seed: 3 });
    dust(w, { count: 360, box: [22, 13, 15], center: [0, 1, 1], size: 0.07, colors: ['#3A3531', '#6B655E'], fall: 0.28, drift: 0.6, shape: 'eclat', focus: 11, blur: 0.09, opacity: 0.75, seed: 13 });

    w.frame = ({ t, s, px, enter }) => {
        burst.value = Math.max((1 - ease(Math.min(1, enter * 1.1))) * 0.9, smoothstep(s, 0.18, 1) * 1.02);
        wheel.rotation.set(Math.sin(t * 0.3) * 0.03 - s * 0.35, -0.5 + px * 0.2 + s * 0.5, t * 0.07 + s * 1.1);
        const pulse = 0.8 + Math.sin(t * 1.7) * 0.2;
        forge.intensity = 80 * pulse + s * 150;
        halo.material.uniforms.uPower.value = 0.3 * pulse + clamp(s * 2, 0, 1) * 0.5;
        halo.material.uniforms.uSize.value = 11 + s * 8;
        sparks.material.uniforms.uFall.value = -0.95 - s * 0.5;
        w.aim(-0.5 + s * 1.4, lerp(-0.7, 0.1, s), lerp(w.tall ? 15.4 : 12.8, 9.4, ease(s)), 0, 0.3, 0, 0.6);
    };
}
