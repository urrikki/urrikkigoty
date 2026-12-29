// Metal Gear Solid : mission en réalité virtuelle. Des gardes patrouillent, un carton avance quand personne ne regarde.
// Au défilement, la vue bascule en radar.
import { THREE, TAU, NOISE, seeded, ease, lerp, clamp, backdrop, drawn, dust, facets, fuse, instanced, limb, loft, patch } from './kit.js';

const MINT = '#5FE3A1';

// Ronde : avance d'un point à l'autre, marque l'arrêt et tourne la tête à chaque coin
function round(points, speed, pause = 1.1) {
    const legs = points.map((p, i) => {
        const q = points[(i + 1) % points.length], far = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return { p, q, walk: far / speed, face: Math.atan2(q[0] - p[0], q[1] - p[1]) };
    });
    const total = legs.reduce((n, l) => n + l.walk + pause, 0);
    return t => {
        let k = ((t % total) + total) % total, i = 0;
        while (k > legs[i].walk + pause) { k -= legs[i].walk + pause; i++; }
        const { p, q, walk, face } = legs[i], next = legs[(i + 1) % legs.length].face;
        const m = Math.min(1, k / walk), turn = ease(clamp((k - walk) / pause, 0, 1));
        const gap = Math.atan2(Math.sin(next - face), Math.cos(next - face));
        return { x: lerp(p[0], q[0], m), z: lerp(p[1], q[1], m), face: face + gap * turn + Math.sin(clamp((k - walk) / pause, 0, 1) * TAU) * 0.35, moving: m < 1 };
    };
}

const soldier = () => fuse([
    [facets(limb([[-0.14, 0.86, 0], [-0.15, 0.46, 0.03], [-0.15, 0.05, 0]], [0.13, 0.1, 0.08])), null, '#2D5A4C'], [facets(limb([[0.14, 0.86, 0], [0.15, 0.46, 0.03], [0.15, 0.05, 0]], [0.13, 0.1, 0.08])), null, '#2D5A4C'],
    [facets(loft([[0.8, 0.2, 0.14, 0.14], [1.05, 0.2, 0.14, 0.14], [1.34, 0.28, 0.17, 0.17], [1.5, 0.22, 0.13, 0.13], [1.58, 0.08, 0.07, 0.07]], 8)), null, '#3E7563'], [new THREE.BoxGeometry(0.34, 0.36, 0.13).translate(0, 1.24, -0.2), null, '#1E4238'],
    [new THREE.SphereGeometry(0.145, 10, 8).translate(0, 1.72, 0.01), null, '#8FC7AE'], [new THREE.SphereGeometry(0.175, 10, 6, 0, TAU, 0, 1.7).translate(0, 1.75, -0.01), null, '#2D5A4C'],
    [facets(limb([[-0.28, 1.42, 0], [-0.36, 1.14, 0.08], [-0.06, 1.1, 0.32]], [0.085, 0.07, 0.05])), null, '#3E7563'], [facets(limb([[0.28, 1.42, 0], [0.38, 1.12, 0.05], [0.16, 1.02, 0.28]], [0.085, 0.07, 0.05])), null, '#3E7563'],
    [new THREE.BoxGeometry(0.07, 0.12, 0.86).rotateY(-0.5).translate(0.02, 1.1, 0.34), null, '#122B24']
]);

export default function codec(w) {
    w.fov = 30;
    w.focus = [0.3, 0.04];
    w.focusTall = [0, 0.3];
    w.mask = 'balayage';
    w.look = { film: 1, exposure: 1.15, bloom: 0.5, grain: 0.06, vignette: 0.4, fringe: 0.01, scan: 0.3 };

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5; col = mix(vec3(.004, .024, .02), vec3(.012, .062, .05), smoothstep(1., -.2, h));
        float c = floor(uv.x * 170.); float fall = fract(uv.y * 1.3 + uTime * (.03 + hash(c) * .09) + hash(c + 3.));
        col += vec3(.06, .5, .32) * step(.82, hash(c + 9.)) * pow(fall, 14.) * step(.35, fract(uv.y * 90.)) * .5 * smoothstep(.45, 1., uv.y);`);
    w.add(new THREE.HemisphereLight('#BFFFE4', '#0B2A22', 1.7));
    const sun = new THREE.DirectionalLight('#EAFFF5', 1.6); sun.position.set(-5, 9, 4);
    w.add(sun);

    const spot = { value: new THREE.Vector2() }, alarm = { value: 0 };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, uSpot: spot, uAlarm: alarm }, transparent: true,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 vP; uniform vec2 uSpot; uniform float uTime, uAlarm, uScroll; ${NOISE}
            float grid(vec2 p, float w){ vec2 d = fwidth(p); vec2 g = abs(fract(p - .5) - .5); vec2 l = smoothstep(d * w + d, d * w, g); return max(l.x, l.y) * clamp(1.2 - max(d.x, d.y) * 2., 0., 1.); }
            void main(){
                vec2 p = vP.xz; float r = length(p - vec2(1., -1.));
                vec3 mint = mix(vec3(.1, .78, .45), vec3(1., .1, .08), uAlarm);
                float d = length(p - uSpot), wave = smoothstep(.55, 0., abs(d - mod(uTime * 3.4, 17.))) * exp(-d * .16);
                vec2 tile = floor(p); float lit = step(.965, hash(tile + floor(uTime * .5) * 7.)) * .08;
                vec3 col = vec3(.005, .03, .024) + mint * (grid(p, .6) * .2 + grid(p / 5., .5) * .75 + lit + wave * .55 + .035 * exp(-d * .5));
                gl_FragColor = vec4(col, smoothstep(30., 13., r));
            }`
    }));
    w.add(floor);

    // ── Obstacles filaires ──
    const rnd = seeded(47);
    const walls = [[-1, -2.5, 2, 1, 1.4], [3, -3.5, 1, 3, 1.1], [1.5, 1, 1, 1, 1], [2.5, 1, 1, 1, 2], [5.5, -0.5, 1, 2, 1.5], [-0.5, 3.5, 2, 1, 0.9], [6, 3, 2, 1, 1.2], [-3.5, 0.5, 1, 2, 1], [0.5, -6, 2, 1, 2.2], [4.5, -7, 3, 1, 1.4], [8.5, -3.5, 1, 3, 2.4], [-5, -5, 2, 2, 1.8]];
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = 10.5 + rnd() * 13; walls.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 1 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 3), 0.6 + rnd() ** 2 * 6]); }
    const cubes = instanced(w, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, uAlarm: alarm }, transparent: true,
        vertexShader: `varying vec3 vP, vS, vN; varying float vFar; uniform float uEnter;
            void main(){ vP = position - vec3(0., .5, 0.); vN = normal; vec4 o = instanceMatrix[3]; float wait = clamp(length(o.xz) * .035, 0., .6); float up = smoothstep(wait, wait + .35, uEnter);
                vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz) * up, length(instanceMatrix[2].xyz)); vec4 at = instanceMatrix * vec4(position * vec3(1., up, 1.), 1.); vFar = length(at.xz - vec2(1., -1.)); gl_Position = projectionMatrix * modelViewMatrix * at; }`,
        fragmentShader: `varying vec3 vP, vS, vN; varying float vFar; uniform float uTime, uAlarm; void main(){
            vec3 e = (.5 - abs(vP)) * vS + abs(vN) * 9.; float d = min(e.x, min(e.y, e.z)), px = fwidth(d);
            float line = smoothstep(.022 + px, .022, d) + .3 * smoothstep(.09, .02, d);
            vec3 mint = mix(vec3(.12, .82, .48), vec3(1.4, .16, .12), uAlarm);
            float face = vN.y > .5 ? .07 : abs(vN.x) > .5 ? .024 : .04; float scan = .75 + .25 * step(.5, fract((vP.y * vS.y) * 9. - uTime * .6));
            gl_FragColor = vec4(mint * (face * scan + line * 1.15), (.9 + line) * smoothstep(27., 15., vFar)); }`
    }), walls.length, (o, i) => { const [x, z, wide, deep, tall] = walls[i]; o.position.set(x, 0, z); o.scale.set(wide, tall, deep); });
    cubes.renderOrder = 1;

    // ── Les gardes et leur regard ──
    const wedge = new THREE.CircleGeometry(4.4, 28, Math.PI / 2 - 0.5, 1).rotateX(-Math.PI / 2).rotateY(Math.PI);
    const guards = [
        { path: round([[0.2, -0.9], [4.2, -0.9], [4.2, 2.4], [0.2, 2.4]], 1.05), shift: 0 },
        { path: round([[-2.4, -1.2], [-2.4, 2.4], [-2.4, -4.2]], 0.95), shift: 4 },
        { path: round([[7, 1.4], [7, -5.4], [2, -5.4], [7, -5.4]], 1.1), shift: 2 }
    ].map(g => {
        const step = { value: 0 }, heat = { value: 0 };
        const body = new THREE.Mesh(soldier(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), w, {
            uniforms: { uStep: step },
            vertex: 'float low = max(0., 1. - position.y / .86); transformed.z += sign(position.x) * sin(uStep) * low * .32; transformed.y += abs(cos(uStep)) * .03;',
            light: 'totalEmissiveRadiance += vec3(.1, .8, .48) * pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.5);'
        }));
        const sight = new THREE.Mesh(wedge, new THREE.ShaderMaterial({
            uniforms: { ...w.uniforms, uHeat: heat }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: `varying vec3 vP; uniform float uTime, uHeat, uScroll; void main(){ float r = length(vP.xz) / 4.4; float a = (1. - r) * .34 + .1 * step(.5, fract(r * 9. - uTime * .9)) + smoothstep(.97, .99, r) * .5; float side = abs(atan(vP.x, vP.z)); a += smoothstep(.475, .5, side) * .5;
                gl_FragColor = vec4(mix(vec3(.25, .85, 1.1), vec3(1.6, .12, .1), uHeat), a * (.75 + uScroll * .8)); }`
        }));
        sight.position.y = 0.03;
        sight.renderOrder = 3;
        const guard = new THREE.Group();
        guard.add(body, sight);
        w.add(guard);
        return { ...g, guard, step, heat };
    });

    // ── Le carton ──
    const face = drawn(w, 256, 256, (c, W, H) => {
        c.fillStyle = '#B98A55'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(70,40,15,${rnd() * 0.12})`; c.fillRect(0, rnd() * H, W, 1 + rnd() * 2); }
        c.fillStyle = '#D9B27A'; c.fillRect(0, 112, W, 30);
        c.fillStyle = '#5E3A1A';
        for (const x of [46, 84]) { c.beginPath(); c.moveTo(x, 34); c.lineTo(x + 16, 56); c.lineTo(x + 6, 56); c.lineTo(x + 6, 84); c.lineTo(x - 6, 84); c.lineTo(x - 6, 56); c.lineTo(x - 16, 56); c.fill(); }
        c.fillRect(30, 92, 70, 6); c.font = '700 34px Arial'; c.fillText('FRAGILE', 104, 214); c.strokeStyle = '#5E3A1A'; c.lineWidth = 4; c.strokeRect(94, 178, 152, 50);
    });
    const crate = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1, 0.78, 0.74).translate(0, 0.39, 0), new THREE.MeshLambertMaterial({ map: face, color: '#ffffff' }));
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.02).translate(0, 0.56, 0.375), new THREE.MeshBasicMaterial({ color: '#0A0705' }));
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.02).translate(0, 0.56, 0.383), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9CFFD2').multiplyScalar(1.6) }));
    shell.add(hole, eyes);
    const boots = [-0.2, 0.2].map(x => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.3), new THREE.MeshLambertMaterial({ color: '#1B2A26' })); b.position.set(x, 0.06, 0); crate.add(b); return b; });
    crate.add(shell);
    w.add(crate);
    const trail = round([[-2.2, 4.9], [-2.2, 1.7], [0.4, 0.1], [1.7, -1.4], [4.2, -1.4], [4, 2.4], [3.4, 4.8]], 0.8, 0.35);

    const bang = new THREE.Sprite(new THREE.SpriteMaterial({
        map: drawn(w, 128, 256, c => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(34, 12); c.lineTo(94, 12); c.lineTo(78, 168); c.lineTo(50, 168); c.fill(); c.beginPath(); c.arc(64, 212, 24, 0, TAU); c.fill(); }),
        color: new THREE.Color('#FF2A20').multiplyScalar(2.2), transparent: true, depthTest: false
    }));
    bang.renderOrder = 9;
    w.add(bang);
    dust(w, { count: 260, box: [26, 9, 22], center: [1, 4, 0], size: 0.05, colors: [MINT, '#BFFFE4'], fall: -0.25, drift: 0.1, shape: 'eclat', additive: true, glow: 1.3, twinkle: 0.8, focus: 17, blur: 0.04, opacity: 0.8, seed: 12 });

    let road = 0, pace = 0, calm = 0, shout = 0, who = 0;
    w.frame = ({ t, dt, s, enter }) => {
        const here = trail(road);
        let seen = -1;
        guards.forEach((g, i) => {
            const at = g.path(t + g.shift);
            g.guard.position.set(at.x, 0, at.z);
            g.guard.rotation.y = at.face;
            g.step.value += dt * (at.moving ? 7.5 : 0);
            const far = Math.hypot(here.x - at.x, here.z - at.z), off = Math.atan2(here.x - at.x, here.z - at.z) - at.face;
            if (far < 4.9 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.62) seen = i;
            g.heat.value = lerp(g.heat.value, shout > 0 && who === i ? 1 : 0, 1 - Math.exp(-9 * dt));
        });
        // Vu en plein mouvement : alerte. Puis le carton redevient un carton.
        if (seen >= 0 && pace > 0.55 && calm <= 0) { shout = 1.25; who = seen; calm = 9; }
        pace = lerp(pace, seen >= 0 ? 0 : 1, 1 - Math.exp(-(seen >= 0 ? 16 : 3) * dt));
        road += dt * pace;
        calm -= dt;
        shout -= dt;
        crate.position.set(here.x, 0, here.z);
        crate.rotation.y = here.face;
        shell.position.y = pace * 0.13 + Math.abs(Math.sin(road * 13)) * 0.035 * pace;
        shell.rotation.z = Math.sin(road * 13) * 0.045 * pace;
        boots.forEach((b, i) => { b.position.z = Math.sin(road * 13 + i * Math.PI) * 0.16 * pace; b.visible = pace > 0.08; });
        spot.value.set(here.x, here.z);
        const pop = clamp(shout / 0.16, 0, 1) * clamp((1.25 - shout) / 0.09, 0, 1);
        const g = guards[who].guard.position;
        bang.visible = shout > 0;
        bang.position.set(g.x, 2.75 + pop * 0.2, g.z);
        bang.scale.set(0.62 * pop, 1.24 * pop * (1 + Math.max(0, shout - 1.1) * 3), 1);
        alarm.value = lerp(alarm.value, shout > 0 ? 0.85 : 0, 1 - Math.exp(-7 * dt));
        const k = ease(s), wide = w.tall ? 1.24 : 1;
        w.aim(lerp(-8.4, 1.2, k) * wide, lerp(9.6, 21, k) * wide + (1 - ease(enter)) * 5, lerp(12.8, 0.4, k) * wide, lerp(1.3, 1.2, k), lerp(0.4, 0, k), lerp(-0.4, -0.6, k), 0.8);
        w.camera.rotateZ(k * -0.32);
    };
}
