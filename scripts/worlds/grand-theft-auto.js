// Grand Theft Auto : une planche de BD vivante. La même poursuite au coucher du soleil, filmée par quatre caméras.
// Au défilement, la grande case avale la page.
import { THREE, TAU, NOISE, seeded, ease, lerp, clamp, chopper, facets, fuse, instanced, limb, patch, place } from './kit.js';

// Coins des cases, dans le sens des aiguilles d'une montre (0 à 1, origine en bas à gauche)
const WIDE = {
    sky: [[0.4, 1.02], [0.595, 1.02], [0.655, 0.389], [0.4444, 0.36]],
    above: [[0.4444, 0.36], [0.72, 0.398], [0.67, -0.02], [0.47, -0.02]],
    wheel: [[0.72, 0.398], [1.02, 0.44], [1.02, -0.02], [0.67, -0.02]],
    chase: [[0.595, 1.02], [1.02, 1.02], [1.02, 0.44], [0.655, 0.389]]
};
const TALL = {
    sky: [[-0.02, 0.6], [0.44, 0.574], [0.38, 0.35], [-0.02, 0.37]],
    above: [[1.2, 0.3], [1.3, 0.3], [1.3, 0.2], [1.2, 0.2]],
    wheel: [[0.44, 0.574], [1.02, 0.542], [1.02, 0.318], [0.38, 0.35]],
    chase: [[-0.02, 0.915], [1.02, 0.9], [1.02, 0.542], [-0.02, 0.6]]
};
const FULL = [[-0.1, 1.1], [1.1, 1.1], [1.1, -0.1], [-0.1, -0.1]];
const PANELS = ['sky', 'above', 'wheel', 'chase'];

function car({ paint, trim, police }) {
    const s = new THREE.Shape();
    s.moveTo(-2.28, 0.3); s.lineTo(-2.38, 0.56); s.lineTo(-2.2, 0.78); s.lineTo(-0.8, 0.95); s.lineTo(1.05, 0.96); s.lineTo(2.22, 0.92); s.lineTo(2.38, 0.64); s.lineTo(2.28, 0.32);
    s.lineTo(1.93, 0.34); s.absarc(1.48, 0.34, 0.45, 0, Math.PI, false); s.lineTo(-1, 0.3); s.absarc(-1.45, 0.34, 0.45, 0, Math.PI, false);
    const across = x => place(x, 0, 0, 0, -Math.PI / 2);
    const chrome = '#F4E6EE', dark = '#2B1B2C';
    const parts = [
        [new THREE.ExtrudeGeometry(s, { depth: 1.64, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2, curveSegments: 10 }), across(0.82), paint],
        [new THREE.BoxGeometry(1.86, 0.15, 0.18), place(0, 0.42, -2.38), chrome], [new THREE.BoxGeometry(1.86, 0.15, 0.18), place(0, 0.44, 2.4), chrome],
        [new THREE.BoxGeometry(1.3, 0.2, 0.08), place(0, 0.64, -2.36), dark], [new THREE.BoxGeometry(1.84, 0.08, 3.9), place(0, 0.62, 0), trim],
        ...[-1, 1].flatMap(i => [
            [new THREE.BoxGeometry(0.34, 0.2, 0.1), place(i * 0.64, 0.66, -2.38), '#FFF6C8'], [new THREE.BoxGeometry(0.42, 0.17, 0.1), place(i * 0.62, 0.7, 2.4), '#FF2A3C'],
            ...[-1.45, 1.48].flatMap(z => [[new THREE.CylinderGeometry(0.39, 0.39, 0.28, 18), place(i * 0.78, 0.39, z, 0, 0, Math.PI / 2), '#221726'], [new THREE.CylinderGeometry(0.22, 0.22, 0.31, 7), place(i * 0.78, 0.39, z, 0, 0, Math.PI / 2), chrome]])
        ])
    ];
    if (police) {
        const roof = new THREE.Shape([[-0.95, 0.94], [-0.42, 1.46], [0.75, 1.46], [1.3, 0.94]].map(p => new THREE.Vector2(...p)));
        parts.push([new THREE.ExtrudeGeometry(roof, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1 }), across(0.65), '#F4EEF2'],
            [new THREE.BoxGeometry(1.5, 0.3, 1.25), place(0, 1.17, 0.2), '#3B4668'], [new THREE.BoxGeometry(1.3, 0.4, 0.05), place(0, 1.2, -0.76, -0.78), '#7FA7C4'], [new THREE.BoxGeometry(1.84, 0.34, 1.7), place(0, 0.7, 0.1), '#F4EEF2']);
    } else {
        parts.push([new THREE.BoxGeometry(1.4, 0.12, 1.75), place(0, 0.98, 0.16), dark], [new THREE.BoxGeometry(1.46, 0.52, 0.04), place(0, 1.2, -0.62, -0.5), '#BFE9F0'], [new THREE.BoxGeometry(1.6, 0.06, 0.07), place(0, 1.44, -0.49), chrome],
            ...[-0.36, 0.36].map(x => [new THREE.BoxGeometry(0.52, 0.52, 0.18), place(x, 1.14, 0.72, -0.16), trim]), [new THREE.BoxGeometry(1.5, 0.12, 0.7), place(0, 1.02, 1.35), trim],
            // Conducteur
            [new THREE.CylinderGeometry(0.2, 0.24, 0.5, 8), place(-0.36, 1.24, 0.42), '#F7F0F2'], [new THREE.SphereGeometry(0.17, 12, 9), place(-0.36, 1.65, 0.38), '#D98C66'],
            [new THREE.SphereGeometry(0.185, 12, 8, 0, TAU, 0, 1.5), place(-0.36, 1.68, 0.41, 0.25), '#2B1B2C'], [new THREE.BoxGeometry(0.3, 0.07, 0.06), place(-0.36, 1.66, 0.22), '#1C1420'],
            [facets(limb([[-0.56, 1.38, 0.4], [-0.72, 1.14, 0.1], [-0.5, 1.14, -0.28]], [0.08, 0.07, 0.05], 6)), null, '#D98C66']);
    }
    return fuse(parts);
}

function palm(rnd) {
    const top = [0.75, 4.9, 0], both = list => list.flatMap(([a, b, c]) => [[a, b, c], [c, b, a]]);
    const leaves = [];
    for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + rnd() * 0.3, reach = 1.7 + rnd() * 0.7, u = [Math.cos(a), Math.sin(a)];
        const rib = Array.from({ length: 6 }, (_, n) => { const k = n / 5; return [top[0] + u[0] * reach * k, top[1] + 0.75 * Math.sin(k * 2.2) - k * k * 1.6, top[2] + u[1] * reach * k, 0.42 * Math.sin(Math.min(1, k + 0.16) * Math.PI) * (n % 2 ? 1.1 : 0.7)]; });
        for (let n = 0; n < 5; n++) for (const side of [-1, 1]) {
            const [p, q] = [rib[n], rib[n + 1]], out = r => [r[0] - u[1] * side * r[3], r[1] - 0.2, r[2] + u[0] * side * r[3]];
            leaves.push([p, q, out(q)], [p, out(q), out(p)]);
        }
    }
    return fuse([[facets(limb([[0, 0, 0], [0.1, 1.6, 0], [0.34, 3.3, 0], top], [0.2, 0.14, 0.12, 0.13], 7)), null, '#7A4458'], [facets(both(leaves.map(t => t.map(v => v.slice(0, 3))))), null, '#1E7A6B']]);
}

export default function comic(w) {
    w.fov = 40;
    w.focus = [0, 0];
    w.focusTall = [0, 0];
    w.mask = 'cases';
    w.enterTime = 1.9;
    w.look = { film: 0, exposure: 1, bloom: 0.1, grain: 0.05, vignette: 0, fringe: 0, scan: 0 };
    w.veil = 0.9;
    w.scene.fog = new THREE.Fog('#F58C78', 26, 120);

    // Aplats à trois tons, comme une encre de BD
    const steps = new THREE.DataTexture(new Uint8Array([105, 180, 255]), 3, 1, THREE.RedFormat);
    steps.needsUpdate = true;
    w.garbage.push(steps);
    const toon = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
    w.add(new THREE.HemisphereLight('#FFE2D2', '#8A4A7C', 1.75));
    const key = new THREE.DirectionalLight('#FFF3E0', 2.1); key.position.set(-6, 8, -5);
    w.add(key);

    const run = { value: 0 };
    w.add(new THREE.Mesh(new THREE.SphereGeometry(180, 40, 24), new THREE.ShaderMaterial({
        uniforms: w.uniforms, side: THREE.BackSide, depthWrite: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 vP; uniform float uTime; ${NOISE}
            void main(){
                vec3 d = normalize(vP); float h = floor(clamp(d.y * 1.5, 0., 1.) * 9. + .5) / 9.;
                vec3 col = mix(vec3(1., .5, .16), vec3(1., .2, .22), smoothstep(0., .3, h)); col = mix(col, vec3(.55, .09, .32), smoothstep(.25, .62, h)); col = mix(col, vec3(.16, .04, .28), smoothstep(.55, 1., h));
                vec2 q = vec2(d.x, d.y - .17); float r = length(q);
                float cut = step(q.y, .02) * step(.5 + q.y * 1.6, fract(q.y * 26.));
                col = mix(col, vec3(1., .86, .42), step(r, .215) * (1. - cut));
                float cloud = step(.6, fbm(vec2(atan(d.x, d.z) * 3.2 + uTime * .006, d.y * 17.)) * smoothstep(.02, .16, d.y) * smoothstep(.62, .3, d.y) + .12);
                col = mix(col, mix(vec3(1., .62, .42), vec3(.86, .24, .42), smoothstep(.1, .5, d.y)), cloud * .85);
                gl_FragColor = vec4(col, 1.);
            }`
    })));
    w.scene.children.at(-1).renderOrder = -100;

    // ── Le boulevard ──
    w.add(new THREE.Mesh(new THREE.PlaneGeometry(150, 320).rotateX(-Math.PI / 2), patch(new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: steps }), w, {
        uniforms: { uRun: run },
        color: `float x = abs(vAt.x), z = vAt.z - uRun;
            vec3 road = mix(vec3(.16, .1, .19), vec3(.2, .125, .225), step(.5, fract(z * .05 + floor(vAt.x) * .31)));
            road = mix(road, vec3(1., .8, .45), step(abs(x - 2.1), .07) * step(.45, fract(z * .14))); road = mix(road, vec3(1., .92, .85), step(abs(x - 5.7), .09));
            vec3 walk = mix(vec3(.93, .55, .45), vec3(.8, .42, .4), step(.93, fract(z * .5)) + step(.96, fract(x * .5))); walk = mix(walk, vec3(1., .82, .66), step(x, 6.45));
            diffuseColor.rgb = mix(mix(road, walk, step(6.1, x)), vec3(.9, .5, .4), step(13., x));`
    })));
    const LOOP = 96, street = new THREE.Group();
    w.add(street);
    const rnd = seeded(23);
    const move = mesh => { street.add(mesh); return mesh; };
    const palms = Array.from({ length: 24 }, (_, i) => [(i % 2 ? 1 : -1) * 7.4, (i >> 1) * 8, rnd() * TAU, 0.86 + rnd() * 0.35]);
    move(instanced(w, palm(rnd), toon(), 72, (o, i) => { const [x, z, a, k] = palms[i % 24]; o.position.set(x, 0, z + (Math.floor(i / 24) - 2) * LOOP + LOOP / 2); o.rotation.y = a; o.scale.setScalar(k); }));
    const tints = ['#FF9E8C', '#F7C6B2', '#C65A86', '#8E4A8C', '#FFD0A0', '#5F3A7A', '#E8788A'].map(c => new THREE.Color(c));
    const blocks = Array.from({ length: 60 }, (_, i) => {
        const near = i < 34, side = i % 2 ? 1 : -1;
        return near ? { x: side * (15 + rnd() * 2), z: (i >> 1) * (LOOP / 17), w: 5 + rnd() * 3, d: 4.6 + rnd(), h: 3.4 + rnd() ** 2 * 9, c: tints[Math.floor(rnd() * 7)] }
            : { x: side * (26 + rnd() * 26), z: rnd() * LOOP, w: 7 + rnd() * 5, d: 7 + rnd() * 5, h: 12 + rnd() ** 1.5 * 30, c: tints[2 + Math.floor(rnd() * 4)] };
    });
    move(instanced(w, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), patch(new THREE.MeshToonMaterial({ gradientMap: steps }), w, {
        head: 'varying vec3 vRaw;', vertex: '#ifdef USE_INSTANCING\nvRaw = (instanceMatrix * vec4(position, 1.)).xyz;\n#endif',
        color: `vec2 c = (abs(vFace.x) > .5 ? vRaw.zy : vRaw.xy) * vec2(.82, .74); vec2 q = fract(c); float wall = step(abs(vFace.y), .5) * step(1.1, vRaw.y);
            float pane = step(.2, q.x) * step(q.x, .78) * step(.26, q.y) * step(q.y, .76) * wall;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .42, vec3(1., .78, .32), step(.52, hash(floor(c)))), pane); diffuseColor.rgb *= 1. - .3 * step(.94, q.y) * wall;`
    }), 180, (o, i) => { const b = blocks[i % 60]; o.position.set(b.x, 0, b.z + (Math.floor(i / 60) - 2) * LOOP + LOOP / 2); o.scale.set(b.w, b.h, b.d); return b.c; }));

    // ── La poursuite ──
    const ride = options => { const mesh = new THREE.Mesh(car(options), toon()); w.add(mesh); return mesh; };
    const hero = ride({ paint: '#12B5AC', trim: '#FFF2E4' });
    const cops = [0, 1].map(() => {
        const mesh = ride({ paint: '#2A2140', trim: '#F4EEF2', police: true });
        mesh.lamps = ['#FF2147', '#2E6BFF'].map((c, i) => {
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.17, 0.3), new THREE.MeshBasicMaterial({ color: c, fog: false }));
            lamp.position.set(i ? 0.32 : -0.32, 1.62, 0.15);
            lamp.tint = new THREE.Color(c);
            mesh.add(lamp);
            return lamp;
        });
        return mesh;
    });
    const [hull, blades, tail] = chopper({ hull: '#3A2A5C', dark: '#1C1420', glass: '#8FD8E6' });
    const heli = new THREE.Group(), rotor = new THREE.Mesh(blades, toon()), little = new THREE.Mesh(tail, toon());
    little.position.set(0.12, 1.2, -5.2);
    heli.add(new THREE.Mesh(hull, toon()), rotor, little);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 2.6, 15, 24, 1, true).translate(0, -7.5, 0), new THREE.MeshBasicMaterial({ color: '#FFF0B8', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    cone.position.set(0, -0.6, 1.2);
    heli.add(cone);
    w.add(heli);

    // ── La planche ──
    const shots = PANELS.map(name => ({ name, camera: new THREE.PerspectiveCamera(38, 1, 0.1, 400), target: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }) }));
    const value = v => ({ value: v }), four = make => Array.from({ length: 4 }, make);
    const u = {
        ...w.uniforms, uA: value(shots[0].target.texture), uB: value(shots[1].target.texture), uC: value(shots[2].target.texture), uD: value(shots[3].target.texture),
        uQ: value(Array.from({ length: 16 }, () => new THREE.Vector2())), uBox: value(four(() => new THREE.Vector4())), uUse: value(four(() => new THREE.Vector4())),
        uPage: value(w.colors.bg), uInk: value(w.colors.ink), uLine: value(0.008), uRush: value(0)
    };
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: u, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `varying vec2 vUv; uniform sampler2D uA, uB, uC, uD; uniform vec2 uQ[16]; uniform vec4 uBox[4], uUse[4]; uniform vec3 uPage, uInk; uniform float uLine, uAspect, uTime, uScroll, uPixel, uRush; ${NOISE}
            vec3 shot(int i, vec2 uv){ return i == 0 ? texture2D(uA, uv).rgb : i == 1 ? texture2D(uB, uv).rgb : i == 2 ? texture2D(uC, uv).rgb : texture2D(uD, uv).rgb; }
            float inside(vec2 p, int i){ float d = 9.; for (int k = 0; k < 4; k++){ vec2 a = uQ[i * 4 + k], b = uQ[i * 4 + (k + 1) % 4]; vec2 e = normalize((b - a) * vec2(uAspect, 1.)); d = min(d, dot((p - a) * vec2(uAspect, 1.), vec2(e.y, -e.x))); } return d; }
            float dots(vec2 p, float size, float amount){ p = mat2(.866, -.5, .5, .866) * p / size; return smoothstep(amount + .09, amount - .09, length(fract(p) - .5)); }
            void main(){
                vec2 s = vUv * vec2(uAspect, 1.);
                float fade = clamp((vUv.y - .38) * .9 + (vUv.x - .2) * .5, 0., 1.);
                vec3 col = mix(uPage, vec3(1., .29, .2), dots(s, .021, fade * .5) * .75);
                for (int i = 0; i < 4; i++){
                    if (uBox[i].z == 0.) continue;
                    float d = inside(vUv, i);
                    if (d < -uLine) continue;
                    vec2 uv = (vUv - uBox[i].xy) * uBox[i].zw * uUse[i].xy, o = uUse[i].zw * uPixel / 760.;
                    vec3 c = shot(i, uv);
                    vec3 x = sqrt(shot(i, uv + vec2(o.x, 0.))) - sqrt(shot(i, uv - vec2(o.x, 0.))), y = sqrt(shot(i, uv + vec2(0., o.y))) - sqrt(shot(i, uv - vec2(0., o.y)));
                    float light = dot(c, vec3(.3, .55, .15));
                    c = mix(c, c * vec3(.62, .5, .68), dots(s, .0085, .5 - light * 1.5) * .8);
                    c = mix(c, uInk, smoothstep(.3, .62, length(x) + length(y)) * .92);
                    // Traits de vitesse
                    vec2 q = (uv / uUse[i].xy - vec2(.5, .45)) * vec2(1.3, 1.); float a = atan(q.y, q.x) * 22.;
                    float ray = step(.74, noise(vec2(a, floor(uTime * 12.) * 3.))) * smoothstep(.42, .72, length(q)) * (i == 2 ? .9 : i == 3 ? uRush : 0.);
                    c = mix(c, vec3(1., .96, .88), ray);
                    col = mix(uInk, c, smoothstep(uLine * .82, uLine, d));
                }
                gl_FragColor = vec4(col, 1.);
            }`
    }));
    const page = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    sheet.frustumCulled = false;
    page.add(sheet);
    w.garbage.push(sheet.geometry, sheet.material, ...shots.map(p => p.target));

    let W = 4, H = 4;
    const resize = w.resize.bind(w);
    w.resize = (width, height) => {
        resize(width, height);
        [W, H] = [width, height];
        const layout = w.tall ? TALL : WIDE;
        shots.forEach(p => {
            p.rest = layout[p.name];
            p.middle = [0, 1].map(k => p.rest.reduce((n, c) => n + c[k], 0) / 4);
            const [wide, high] = p.name === 'chase' ? [1, 1] : [0, 1].map(k => Math.max(...p.rest.map(c => c[k])) - Math.min(...p.rest.map(c => c[k])));
            p.target.setSize(Math.max(4, Math.ceil(wide * W)), Math.max(4, Math.ceil(high * H)));
        });
        u.uLine.value = w.tall ? 0.005 : 0.0085;
    };

    const eye = { sky: [40, [0.4, 1.3, 1], [2.4, 7.2, 15]], above: [36, [0.8, 15, 3.4], [0.6, 0, 3.2]], wheel: [40, [-2.5, 0.42, -3.4], [-0.55, 0.62, 0.1]] };
    w.frame = ({ t, s, px, py, v, enter }) => {
        const grow = ease(clamp((s - 0.06) / 0.62, 0, 1)), sway = Math.sin(t * 0.75) * 0.55 + Math.sin(t * 1.9) * 0.12;
        run.value = t * 24;
        street.position.z = (t * 24) % LOOP;
        hero.position.set(sway, Math.abs(Math.sin(t * 9)) * 0.02, 0);
        hero.rotation.set(0, Math.cos(t * 0.75) * -0.1, Math.cos(t * 0.75) * 0.03);
        cops.forEach((c, i) => {
            const lag = t - 0.7 - i * 0.5;
            c.position.set(Math.sin(lag * 0.75) * 0.7 + (i ? -2.3 : 2.1), Math.abs(Math.sin(t * 8 + i)) * 0.02, 5.4 + i * 3 + Math.sin(t * 0.6 + i * 2) * 0.8);
            c.rotation.y = Math.cos(lag * 0.75) * -0.11;
            c.lamps.forEach((lamp, k) => lamp.material.color.copy(lamp.tint).multiplyScalar(Math.floor(t * 7 + i * 0.5) % 2 === k ? 2.4 : 0.35));
        });
        heli.position.set(3.4 + Math.sin(t * 0.5) * 1.4, 7.6 + Math.sin(t * 0.9) * 0.4, 14);
        heli.rotation.set(0.16, Math.PI - 0.5 + Math.sin(t * 0.4) * 0.2, Math.sin(t * 0.5) * 0.12, 'YXZ');
        rotor.rotation.y = t * 26;
        little.rotation.x = t * 30;

        shots.forEach((p, i) => {
            // Chaque case arrive à son tour ; la dernière finit par prendre toute la page
            const come = ease(clamp(enter * 2.6 - 0.35 * i, 0, 1)), last = p.name === 'chase';
            p.rest.forEach((c, k) => {
                let x = lerp(p.middle[0] + (w.tall ? 0 : 0.5), c[0], come), y = lerp(p.middle[1] + (i % 2 ? 0.7 : -0.7), c[1], come);
                if (last) { x = lerp(x, FULL[k][0], grow); y = lerp(y, FULL[k][1], grow); }
                u.uQ.value[i * 4 + k].set(x, y);
            });
            const xs = u.uQ.value.slice(i * 4, i * 4 + 4).map(q => q.x), ys = u.uQ.value.slice(i * 4, i * 4 + 4).map(q => q.y);
            const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
            p.shown = x1 > 0 && x0 < 1 && y1 > 0 && y0 < 1 && x1 - x0 > 0.01 && (last || grow < 0.98);
            const [vw, vh] = [Math.min(p.target.width, Math.max(2, Math.ceil((x1 - x0) * W))), Math.min(p.target.height, Math.max(2, Math.ceil((y1 - y0) * H)))];
            p.target.viewport.set(0, 0, vw, vh);
            u.uBox.value[i].set(x0, y0, p.shown ? 1 / (x1 - x0) : 0, 1 / Math.max(1e-3, y1 - y0));
            u.uUse.value[i].set(vw / p.target.width, vh / p.target.height, 1 / p.target.width, 1 / p.target.height);
            p.camera.aspect = Math.max(0.05, ((x1 - x0) * W) / Math.max(1, (y1 - y0) * H));
            if (last) {
                p.camera.fov = lerp(38, 46, grow);
                p.camera.position.set(lerp(-2.7, 1.6, grow) + px * 0.5, lerp(0.95, 3.5, grow) + py * 0.25, lerp(-6.2, -8.6, grow));
                p.camera.lookAt(lerp(0.5, 0, grow), lerp(1.05, 1.7, grow), 2);
            } else {
                const [fov, at, to] = eye[p.name];
                p.camera.fov = fov;
                p.camera.position.set(at[0] + px * 0.3, at[1] + py * 0.2, at[2]);
                p.camera.lookAt(...to);
                if (p.name === 'above') p.camera.rotateZ(0.35);
                if (p.name === 'wheel') p.camera.position.x += sway;
            }
            p.camera.updateProjectionMatrix();
        });
        u.uRush.value = clamp(Math.abs(v) * 0.5 + grow * 0.35, 0, 0.9);
    };
    w.render = (renderer, target) => {
        for (const p of shots) {
            if (!p.shown) continue;
            renderer.setRenderTarget(p.target);
            renderer.render(w.scene, p.camera);
        }
        renderer.setRenderTarget(target);
        renderer.render(page, flat);
    };
}
