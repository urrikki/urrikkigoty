// Course : un circuit sans fin au crépuscule, piste mouillée. Plus on défile vite, plus la voiture accélère.
import { THREE, TAU, NOISE, seeded, ease, lerp, clamp, damp, backdrop, dust, fuse, glow, instanced, patch, place, spray, studio } from './kit.js';

// La piste ondule : la même courbe sert au shader et aux objets posés dessus
const BEND = 'uniform vec2 uBend; vec3 bend(vec3 p){ float k = max(0., -p.z); p.x += uBend.x * k * k * .0011; p.y += uBend.y * k * k * .00042; return p; }';

function racer() {
    const yellow = '#FFC90E', black = '#14161A', across = (wide) => place(wide / 2, 0, 0, 0, -Math.PI / 2);
    const outline = points => new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
    const lower = outline([[-2.4, 0.16], [-2.46, 0.32], [-1.85, 0.6], [-0.9, 0.74], [1.2, 0.8], [2.15, 0.86], [2.34, 0.72], [2.3, 0.3], [2.1, 0.17], [1.9, 0.17]]);
    lower.absarc(1.42, 0.34, 0.46, -0.3, Math.PI + 0.3, false);
    lower.lineTo(-1, 0.17);
    lower.absarc(-1.44, 0.34, 0.45, -0.3, Math.PI + 0.3, false);
    const cabin = outline([[-1.05, 0.7], [-0.32, 1.12], [0.5, 1.16], [1.75, 0.8]]);
    const wheel = (x, z) => [[new THREE.CylinderGeometry(0.37, 0.37, 0.36, 28), place(x, 0.37, z, 0, 0, Math.PI / 2), '#0C0D10'], [new THREE.CylinderGeometry(0.24, 0.24, 0.38, 10), place(x, 0.37, z, 0, 0, Math.PI / 2), '#3A3F47']];
    const wheels = fuse([...wheel(-0.86, -1.44), ...wheel(0.86, -1.44), ...wheel(-0.84, 1.42), ...wheel(0.84, 1.42)]);
    const body = fuse([
        [new THREE.ExtrudeGeometry(lower, { depth: 1.8, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 3, curveSegments: 14 }), across(1.8), yellow],
        [new THREE.ExtrudeGeometry(cabin, { depth: 1.22, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.05, bevelSegments: 3 }), across(1.22), black],
        [new THREE.BoxGeometry(0.92, 0.05, 1), place(0, 1.2, 0.1), yellow], [new THREE.BoxGeometry(0.34, 0.03, 1.5), place(0, 0.76, -1.55, 0.17), black],
        // Aileron, diffuseur, sorties d'échappement
        [new THREE.BoxGeometry(1.98, 0.05, 0.46), place(0, 1.34, 2.16, -0.12), black], [new THREE.BoxGeometry(0.05, 0.3, 0.6), place(-1, 1.3, 2.14), yellow], [new THREE.BoxGeometry(0.05, 0.3, 0.6), place(1, 1.3, 2.14), yellow],
        [new THREE.BoxGeometry(0.06, 0.5, 0.16), place(-0.5, 1.08, 2.1), black], [new THREE.BoxGeometry(0.06, 0.5, 0.16), place(0.5, 1.08, 2.1), black],
        [new THREE.BoxGeometry(1.72, 0.22, 0.14), place(0, 0.27, 2.32), black], ...[-0.6, -0.3, 0, 0.3, 0.6].map(x => [new THREE.BoxGeometry(0.03, 0.24, 0.42), place(x, 0.2, 2.3), black]),
        [new THREE.BoxGeometry(1.66, 0.3, 0.05), place(0, 0.6, 2.4), black], ...[-0.2, 0.2].map(x => [new THREE.CylinderGeometry(0.08, 0.08, 0.16, 16), place(x, 0.42, 2.42, Math.PI / 2), '#9AA2AC'])
    ]);
    return [body, wheels];
}

export default function circuit(w) {
    w.fov = 40;
    w.focus = [0.3, -0.06];
    w.focusTall = [0, 0.24];
    w.mask = 'plongee';
    w.look = { film: 1, exposure: 1.15, bloom: 0.7, grain: 0.05, vignette: 0.32, fringe: 0.006, scan: 0 };
    const bend = { value: new THREE.Vector2() }, run = { value: 0 }, rush = { value: 0 };
    const HAZE = 'vec3(.105, .085, .083)';

    backdrop(w, /* glsl */`
        float h = p.y + .02 - uBend.y * .04; vec2 q = vec2(p.x - uBend.x * .35, h);
        col = mix(vec3(.5, .17, .05), vec3(.055, .07, .095), smoothstep(.0, .36, h)); col = mix(col, vec3(.022, .03, .044), smoothstep(.2, 1.1, h));
        float c = fbm(vec2(q.x * 1.1 + uTime * .008, h * 4.6)); c = fbm(vec2(q.x * 1.4 + c * 1.3, h * 6.)); col = mix(col, mix(vec3(.62, .19, .06), vec3(.035, .042, .058), smoothstep(.0, .42, h)), smoothstep(.42, .72, c) * .85);
        col += vec3(1.2, .42, .1) * exp(-9. * abs(h - .015)) * exp(-1.1 * abs(q.x)) * .5;
        float hills = .035 + .07 * fbm(vec2(q.x * 1.7 + 4., 2.)) + .02 * noise(vec2(q.x * 9., 1.)); col = mix(col, vec3(.028, .027, .032), smoothstep(.003, -.003, h - hills));`, { uBend: bend });
    studio(w, [{ color: '#FF9A4A', power: 5, at: [0, 0.6, -9], size: [18, 1.4] }, { color: '#AFC4DC', power: 2.2, at: [0, 9, 0], size: [7, 14] }, { color: '#FFFFFF', power: 7, at: [-5, 5, 4], size: [0.5, 9] }, { color: '#FFD9A0', power: 5, at: [6, 4, 1], size: [0.5, 9] }, { color: '#1B2026', power: 1, at: [0, -5, 0], size: [18, 18] }], '#0B0F14');
    w.add(new THREE.HemisphereLight('#8FA6C0', '#2A2420', 1));
    const sun = new THREE.DirectionalLight('#FF9A55', 2.2); sun.position.set(-3, 3, -9);
    const key = new THREE.DirectionalLight('#DCE6F2', 1.3); key.position.set(-4, 7, 7);
    w.add(sun, key);

    // ── Piste, vibreurs, murets ──
    const strip = (geometry, fragment) => {
        const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            uniforms: { ...w.uniforms, uBend: bend, uRun: run, uRush: rush }, side: THREE.DoubleSide,
            vertexShader: `varying vec3 vP; varying float vDepth; ${BEND} void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(bend(position), 1.); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
            fragmentShader: `varying vec3 vP; varying float vDepth; uniform float uTime, uRun, uRush; ${NOISE} void main(){ float x = vP.x, l = vP.z - uRun; vec3 col = vec3(0.); ${fragment} gl_FragColor = vec4(mix(col, ${HAZE}, 1. - exp(-vDepth * vDepth * .00016)), 1.); }`
        }));
        mesh.frustumCulled = false;
        w.add(mesh);
        return mesh;
    };
    strip(new THREE.PlaneGeometry(90, 190, 24, 190).rotateX(-Math.PI / 2).translate(0, 0, -80), `
        float a = abs(x), grain = mix(.5, .07, uRush);
        vec3 tar = vec3(.03, .033, .038) * (.7 + .55 * noise(vec2(x * 5., l * grain)) + .3 * noise(vec2(x * 24., l * grain * 2.)));
        tar *= 1. - .45 * exp(-pow((x - .6 + sin(l * .02) * 1.5) * .75, 2.)) * .8;
        // Flaques : le ciel et les lampes s'y reflètent
        float wet = smoothstep(.42, .66, fbm(vec2(x * .34, l * .06))), graze = pow(clamp(vDepth * .045, 0., 1.), 1.3);
        tar = mix(tar, vec3(.44, .17, .06) * (.55 + .6 * noise(vec2(x * 3., l * .4))), wet * graze * .85);
        float lamp = pow(max(0., cos((l + 4.) * 6.2832 / 24.)), 6.); tar += vec3(.62, .72, .85) * lamp * exp(-abs(a - 7.) * .34) * (.06 + wet * .34);
        col = mix(tar, vec3(.62, .64, .66), smoothstep(.09, .07, abs(a - 5.35)) * .8);
        float kerb = step(5.55, a) * step(a, 6.75); vec3 paint = mix(vec3(.62, .02, .015), vec3(.72), step(.5, fract(l * .22))); col = mix(col, paint * (.45 + .4 * noise(vec2(x * 9., l))), kerb);
        vec3 grass = mix(vec3(.012, .02, .012), vec3(.03, .042, .02), noise(vec2(x * 3., l * .8))); col = mix(col, grass, smoothstep(6.75, 6.85, a)); col = mix(col, vec3(.055, .05, .042) * (.7 + .5 * noise(vec2(x * 6., l * 2.))), smoothstep(6.75, 6.85, a) * smoothstep(8.3, 8., a));`);
    for (const side of [-1, 1]) strip(new THREE.PlaneGeometry(190, 1, 190, 1).rotateY(Math.PI / 2).translate(side * 8.7, 0.5, -80), `
        float y = vP.y, block = floor(l / 7.); float chevron = step(.5, fract(l * .22 + abs(y - .5) * ${side > 0 ? '1.1' : '-1.1'})); vec3 one = mix(vec3(.02), vec3(.95, .62, .02), chevron);
        vec3 two = mix(vec3(.34, .36, .39), vec3(.05, .06, .075), step(.7, y)); col = mix(two, one, step(.6, hash(block + ${side > 0 ? '3.' : '8.'}))); col *= .5 + .5 * smoothstep(0., .5, y); col *= 1. - .5 * step(.97, fract(l / 7.));
        float lamp = pow(max(0., cos((l + 4.) * 6.2832 / 24.)), 4.); col *= .65 + lamp * 1.1;`);

    // ── Lampadaires, portiques, tribune ──
    const LOOP = 192, rnd = seeded(19), dark = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
    const pole = fuse([[new THREE.CylinderGeometry(0.06, 0.1, 7, 8), place(0, 3.5, 0), '#23272D'], [new THREE.BoxGeometry(1.7, 0.08, 0.1), place(-0.8, 7, 0), '#23272D'], [new THREE.BoxGeometry(0.7, 0.1, 0.26), place(-1.5, 6.95, 0), '#23272D']]);
    const lamps = Array.from({ length: 16 }, (_, i) => ({ side: i % 2 ? 1 : -1, z: -(i >> 1) * 24 }));
    const poles = instanced(w, pole, dark, 16, () => {}), halos = lamps.map(() => glow(w, { color: '#CFE2FF', size: 3.6, power: 1.3 }));
    const arch = new THREE.Group();
    arch.add(new THREE.Mesh(fuse([[new THREE.BoxGeometry(0.5, 7, 0.5), place(-8.2, 3.5, 0), '#1D2126'], [new THREE.BoxGeometry(0.5, 7, 0.5), place(8.2, 3.5, 0), '#1D2126'], [new THREE.BoxGeometry(17, 1.5, 0.7), place(0, 6.6, 0), '#14171B'], ...Array.from({ length: 12 }, (_, i) => [new THREE.BoxGeometry(0.08, 1.5, 0.08), place(-7.6 + i * 1.38, 6.6, 0.4), '#2C3138'])]), dark));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 1), new THREE.ShaderMaterial({
        uniforms: w.uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec2 vUv; uniform float uTime; void main(){ vec2 g = vUv * vec2(96., 8.); float dot_ = smoothstep(.45, .3, length(fract(g) - .5)); vec2 c = floor(g); float on = step(.5, fract((c.x + abs(c.y - 3.5) * 1.) / 12. - uTime * .9)); gl_FragColor = vec4(vec3(2.6, 1.7, .12) * dot_ * (on + .06), 1.); }'
    }));
    board.position.set(0, 6.6, 0.42);
    arch.add(board);
    w.add(arch);
    const stands = new THREE.Group(), seats = [];
    for (let i = 0; i < 7; i++) seats.push([new THREE.BoxGeometry(1.5, 0.9, 46), place(12.5 + i * 1.5, 0.5 + i * 0.85, 0), '#22262C']);
    seats.push([new THREE.BoxGeometry(12, 0.3, 48), place(17.5, 9.6, 0, 0, 0, 0.12), '#15181C']);
    for (let i = 0; i < 6; i++) seats.push([new THREE.CylinderGeometry(0.14, 0.14, 9.5, 8), place(22, 4.7, -22 + i * 8.8), '#15181C']);
    for (let i = 0; i < 620; i++) { const r = Math.floor(rnd() * 7); seats.push([new THREE.BoxGeometry(0.26, 0.5, 0.26), place(12.4 + r * 1.5 + rnd() * 0.5, 1.2 + r * 0.85, (rnd() - 0.5) * 45), ['#8A8F96', '#C9A21C', '#A33A2C', '#4A6A8C', '#D9DBDE'][Math.floor(rnd() * 5)]]); }
    stands.add(new THREE.Mesh(fuse(seats), dark));
    w.add(stands);

    // ── La voiture ──
    const car = new THREE.Group();
    // Peinture brillante, plastiques mats, pneus sans aucun reflet
    const [body, wheels] = racer();
    car.add(new THREE.Mesh(wheels, dark), new THREE.Mesh(body, patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.3 }), w, {
        light: 'float matte = 1. - smoothstep(.015, .07, max(diffuseColor.r, diffuseColor.g)); roughnessFactor = mix(roughnessFactor, .92, matte); metalnessFactor *= 1. - matte;'
    })));
    const red = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF1C14').multiplyScalar(3) });
    car.add(...[-0.62, 0.62].map(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.03), red); m.position.set(x, 0.66, 2.43); return m; }), (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.03), red); m.position.set(0, 0.24, 2.42); return m; })());
    // Posés à plat sur la piste : l'ombre de la voiture, et le reflet de ses feux sur le bitume mouillé
    const decal = (wide, long, y, z, paint, blending = THREE.NormalBlending) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
            uniforms: w.uniforms, transparent: true, depthWrite: false, blending,
            vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE} void main(){ ${paint} }`
        }));
        mesh.position.set(0, y, z);
        car.add(mesh);
    };
    decal(2.7, 5.6, 0.015, 0, 'vec2 q = max(abs(vUv) - .55, 0.) / .45; gl_FragColor = vec4(0., 0., 0., smoothstep(1., 0., length(q)) * .88);');
    decal(4.4, 5.2, 0.03, 4.1, `float side = exp(-pow((abs(vUv.x) - .28) * 5., 2.)), far = smoothstep(-1., .75, vUv.y) * smoothstep(1., .8, vUv.y);
        gl_FragColor = vec4(vec3(1.5, .07, .03) * (.55 + .7 * noise(vec2(vUv.x * 14., vUv.y * 5. + uTime * 9.))), side * far * far * .6);`, THREE.AdditiveBlending);
    w.add(car);
    const tail = [-0.62, 0.62].map(x => glow(w, { color: '#FF2A18', size: 1.5, at: [x, 0.66, 2.5], power: 1, parent: car }));
    const burn = [-0.2, 0.2].map(x => glow(w, { color: '#FFB24A', size: 0.8, at: [x, 0.42, 2.6], power: 0, parent: car }));
    const sparks = spray(w, { count: 90, speed: [0, 1.4, 13], spread: [1.6, 1.5, 6], gravity: 7, life: 0.55, size: 0.03, streak: 0.035, colors: ['#FFB24A', '#FFE3A8', '#FF7A2A'], glow: 4, seed: 41 });
    const mistTail = spray(w, { count: 130, speed: [0, 0.9, 7], spread: [1.5, 0.8, 3], gravity: 0.6, life: 0.9, size: 0.42, streak: 0.02, colors: ['#8C7A70', '#6B7482'], glow: 0.13, order: 6, seed: 51 });
    dust(w, { count: 260, box: [18, 8, 26], center: [0, 3, -4], size: 0.5, colors: ['#AEBBCB'], fall: 9, drift: 0, shape: 'trait', slant: 0.1, focus: 12, blur: 0.03, opacity: 0.22, seed: 3 });

    const o = new THREE.Object3D(), bent = (x, y, z) => { const k = Math.max(0, -z); return [x + bend.value.x * k * k * 0.0011, y + bend.value.y * k * k * 0.00042, z]; };
    let speed = 0;
    w.frame = ({ t, dt, s, v, px, enter }) => {
        speed = damp(speed, 26 + Math.min(3, Math.abs(v)) * 26 + s * 26, 2.4, dt);
        run.value += dt * speed;
        rush.value = clamp((speed - 24) / 50, 0, 1);
        bend.value.set(Math.sin(t * 0.21) * 1.5 + Math.sin(t * 0.13 + 1) * 0.9, Math.sin(t * 0.17 + 2) * 1.5);
        lamps.forEach(({ side, z }, i) => {
            const at = ((z + run.value) % LOOP + LOOP) % LOOP - LOOP + 12, [x, y, zz] = bent(side * 9.4, 0, at);
            o.position.set(x, y, zz); o.rotation.y = side > 0 ? 0 : Math.PI; o.updateMatrix(); poles.setMatrixAt(i, o.matrix);
            halos[i].position.set(x - side * 1.5, y + 6.85, zz);
        });
        poles.instanceMatrix.needsUpdate = true;
        const gate = ((run.value * 1 + 60) % LOOP) - LOOP + 12;
        arch.position.set(...bent(0, 0, gate));
        const row = ((run.value + 150) % (LOOP * 1.5)) - LOOP * 1.5 + 60;
        stands.position.set(...bent(0, 0, row));
        stands.visible = row > -170;
        const lean = -bend.value.x * 0.05, wobble = Math.sin(t * 21) * 0.006 * (0.4 + rush.value);
        const x = Math.sin(t * 0.43) * 0.7 + bend.value.x * 0.35;
        car.position.set(x, wobble, (1 - ease(enter)) * 16 - rush.value * 0.7);
        car.rotation.set(0, lean + Math.cos(t * 0.43) * -0.05, lean * 0.5);
        for (const spot of [sparks, mistTail]) spot.material.uniforms.uFrom.value.set(x, 0.12, car.position.z + 2.3);
        sparks.material.uniforms.uAmount.value = clamp(Math.max(0, Math.sin(t * 1.7)) ** 5 + rush.value * 0.9 - 0.12, 0, 1);
        tail.forEach(g => { g.material.uniforms.uPower.value = 0.9 + Math.sin(t * 30) * 0.05; });
        burn.forEach(g => { g.material.uniforms.uPower.value = Math.max(0, Math.sin(t * 2.3)) ** 24 * 2.2; });
        const k = ease(s);
        w.camera.fov = (w.tall ? 60 : w.fov) + rush.value * 9;
        w.aim(lerp(-2.3, -3.5, k) + x * 0.6, lerp(1.75, 0.55, k), lerp(w.tall ? 9.6 : 7.9, 2.6, k), x * 0.75 + lerp(0.4, 0.6, k), lerp(0.95, 0.75, k), lerp(-3, -1.2, k), 0.35);
        w.camera.rotateZ(bend.value.x * -0.012 + Math.sin(t * 37) * 0.0012 * rush.value);
    };
}
