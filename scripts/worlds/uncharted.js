// Uncharted : une vieille carte d'où sortent les montagnes, un trajet rouge et une boussole en laiton.
// Au défilement, on suit le trajet jusqu'à la croix.
import { THREE, TAU, seeded, ease, lerp, clamp, smoothstep, noise2, fbm2, damp, backdrop, drawn, dust, fuse, facets, glow, limb, patch, place, studio, terrain } from './kit.js';

const INK = '#2B1A0C';
const ground = (x, z) => {
    const isle = Math.exp(-((x - 2.4) ** 2 / 62 + (z + 3.6) ** 2 / 30)) * 0.34 + Math.exp(-((x + 9) ** 2 / 26 + (z + 7) ** 2 / 22)) * 0.26;
    const land = fbm2(x * 0.19 + 5.2, z * 0.19 + 9.4) - 0.63 + isle;
    return land > 0 ? land * 1.5 + Math.max(0, land - 0.07) ** 1.35 * 17 * (0.45 + noise2(x * 0.95 + 3, z * 0.95)) : land * 1.5;
};
const lift = (x, z) => Math.max(0, ground(x, z));

const stops = [[-6.4, 3.4], [-4.6, 1.9], [-3.4, 2.3], [-1.8, 0.9], [0.1, 1.1], [1.3, -0.6], [0.7, -2.2], [2.5, -3.4], [4.5, -3.1], [5.6, -4.8]];

function ribbon(points, wide) {
    const at = [], len = [], index = [];
    let sum = 0;
    points.forEach(([x, y, z], i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        if (i) sum += Math.hypot(x - points[i - 1][0], z - points[i - 1][2]);
        const [nx, nz] = [(-(b[2] - a[2]) / d) * wide, ((b[0] - a[0]) / d) * wide];
        at.push(x + nx, y, z + nz, x - nx, y, z - nz);
        len.push(sum, 0, sum, 1);
        if (i) { const n = i * 2; index.push(n - 2, n, n - 1, n - 1, n, n + 1); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(len), 2));
    g.setIndex(index);
    return [g, sum];
}

function dial(c, W) {
    const m = W / 2;
    c.fillStyle = '#EFE0BB'; c.beginPath(); c.arc(m, m, m, 0, TAU); c.fill();
    c.translate(m, m);
    c.strokeStyle = c.fillStyle = INK;
    for (let i = 0; i < 72; i++) { c.save(); c.rotate((i / 72) * TAU); c.lineWidth = i % 6 ? 3 : 7; c.beginPath(); c.moveTo(0, -m * 0.95); c.lineTo(0, -m * (i % 6 ? 0.89 : 0.84)); c.stroke(); c.restore(); }
    for (const [turn, long, wide] of [[Math.PI / 4, 0.42, 0.1], [0, 0.6, 0.14]]) for (let i = 0; i < 4; i++) {
        c.save(); c.rotate(turn + (i / 4) * TAU);
        c.beginPath(); c.moveTo(0, -m * long); c.lineTo(m * wide, -m * wide); c.lineTo(0, 0); c.fill();
        c.lineWidth = 3; c.beginPath(); c.moveTo(0, -m * long); c.lineTo(-m * wide, -m * wide); c.lineTo(0, 0); c.stroke(); c.restore();
    }
    c.font = `700 ${m * 0.2}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    ['N', 'E', 'S', 'O'].forEach((l, i) => { c.fillStyle = i ? INK : '#9A2410'; c.fillText(l, Math.sin((i / 4) * TAU) * m * 0.71, -Math.cos((i / 4) * TAU) * m * 0.71); });
}

export default function chart(w) {
    w.fov = 36;
    w.focus = [0.2, 0];
    w.focusTall = [0, 0.2];
    w.mask = 'encre';
    w.enterTime = 3;
    w.look = { film: 0.1, exposure: 1, bloom: 0.12, grain: 0.055, vignette: 0.42, fringe: 0, scan: 0 };
    w.veil = 0.9;
    w.scene.fog = new THREE.Fog(w.colors.bg, 17, 34);
    backdrop(w, 'col = uPage;', { uPage: { value: w.colors.bg } });
    studio(w, [{ color: '#FFE0A8', power: 9, at: [-6, 7, 3], size: [3, 3] }, { color: '#FFF6E0', power: 3, at: [5, 8, -4], size: [6, 2] }, { color: '#C98A45', power: 1.4, at: [0, -6, 0], size: [20, 20] }], '#4A3417');
    w.scene.environmentIntensity = 0.55;
    w.add(new THREE.HemisphereLight('#FFF1D2', '#9A7F52', 1.55));
    const lantern = new THREE.DirectionalLight('#FFD694', 2.2); lantern.position.set(-8, 7, 1);
    w.add(lantern);

    // ── La carte ──
    const rise = { value: 0 };
    const paper = patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), w, {
        uniforms: { uRise: rise }, head: 'varying vec3 vRaw;',
        vertex: `vRaw = position; float crease = min(abs(mod(position.x + 3.2, 6.4) - 3.2), abs(mod(position.z + 2.4, 4.8) - 2.4));
            transformed.y = max(position.y, 0.) * uRise - .1 * exp(-crease * 5.);`,
        color: `float h = vRaw.y; vec2 q = vRaw.xz;
            vec3 sheet = mix(vec3(.5, .36, .18), vec3(.69, .54, .31), smoothstep(.25, .75, fbm(q * .42 + 3.))); sheet *= .84 + .22 * noise(q * vec2(34., 5.)) * noise(q * 3.) + .1 * noise(q * 40.);
            sheet = mix(sheet, sheet * vec3(.66, .54, .4), smoothstep(.62, .8, fbm(q * .31 + 20.)));
            float fold = min(abs(mod(q.x + 3.2, 6.4) - 3.2), abs(mod(q.y + 2.4, 4.8) - 2.4)); sheet *= 1. - .3 * exp(-fold * 26.) + .08 * exp(-abs(fold - .09) * 22.);
            vec3 ink = vec3(.055, .026, .01); float px = fwidth(h);
            float level = h * 3.4, curve = 1. - smoothstep(.5, 1.5, abs(fract(level - .5) - .5) / fwidth(level)); curve *= step(.03, h) * .62 * clamp(1.6 - fwidth(level) * 2., 0., 1.);
            float coast = 1. - smoothstep(1., 2.4, abs(h) / px);
            float deep = pow(max(-h, 0.), .55) * 15., wave = (1. - smoothstep(.4, 1.4, abs(fract(deep) - .5) / fwidth(deep))) * step(h, 0.) * smoothstep(8., 1., deep) * .6;
            vec2 grid = abs(fract(q / 3.2) - .5) / fwidth(q / 3.2); float mesh_ = (1. - smoothstep(.3, 1.2, .5 / max(fwidth(q.x / 3.2), 1e-4) - max(grid.x, grid.y))) * .2;
            sheet = mix(sheet, sheet * vec3(.8, .85, .7), step(0., h) * .5); sheet = mix(sheet, vec3(.78, .7, .52), smoothstep(1.7, 2.7, h) * .6);
            diffuseColor.rgb = mix(sheet, ink, clamp(max(max(curve, coast), max(wave, mesh_)), 0., .9));`
    });
    w.add(new THREE.Mesh(terrain([44, 32], [260, 190], (x, z) => ground(x, z - 4)).translate(0, 0, -4), paper));

    // ── Le trajet ──
    const curve = new THREE.CatmullRomCurve3(stops.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const line = curve.getSpacedPoints(260).map(v => [v.x, lift(v.x, v.z) + 0.035, v.z]);
    const [track, total] = ribbon(line, 0.055), drawnTo = { value: 0 };
    const trail = new THREE.Mesh(track, new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, uRise: rise, uDraw: drawnTo }, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
        vertexShader: 'varying vec2 vUv; uniform float uRise; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y * uRise + .02, position.z, 1.); }',
        fragmentShader: 'varying vec2 vUv; uniform float uDraw; void main(){ float d = fract(vUv.x * 2.3); if (vUv.x > uDraw || d > .62) discard; gl_FragColor = vec4(.42, .028, .008, smoothstep(0., .12, vUv.y) * smoothstep(1., .88, vUv.y)); }'
    }));
    trail.renderOrder = 2;
    w.add(trail);
    const [ex, ez] = stops.at(-1), goal = new THREE.Vector3(ex, lift(ex, ez), ez);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, map: drawn(w, 256, 256, c => {
        const rnd = seeded(9);
        c.strokeStyle = '#A01E0C'; c.lineCap = 'round';
        for (const [a, b] of [[[40, 44], [214, 210]], [[212, 40], [46, 216]]]) for (let i = 0; i < 9; i++) { c.lineWidth = 8 + rnd() * 16; c.globalAlpha = 0.45; c.beginPath(); c.moveTo(a[0] + rnd() * 14, a[1] + rnd() * 14); c.quadraticCurveTo(128 + rnd() * 24 - 12, 128 + rnd() * 24 - 12, b[0] + rnd() * 14, b[1] + rnd() * 14); c.stroke(); }
    }) }));
    mark.renderOrder = 3;
    w.add(mark);

    // Noms de cités perdues, écrits à la main
    const names = [['Libertalia', -5.6, 0.4, 0.12, 2.2], ['Shambhala', 3.2, -6.4, -0.08, 2.4], ['Ubar', -1.8, -2.6, 0.2, 1.3], ['El Dorado', 7.6, 0.4, -0.2, 2.1]].map(([text, x, z, turn, wide]) => {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, map: drawn(w, 512, 128, (c, W, H) => { c.fillStyle = INK; c.font = 'italic 700 74px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2); }) }));
        plate.position.set(x, 0, z);
        plate.rotation.y = turn;
        plate.top = lift(x, z);
        plate.renderOrder = 2;
        w.add(plate);
        return plate;
    });

    // ── Objets posés sur la carte ──
    const shadow = (x, z, r, strength = 0.62) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv; void main(){ gl_FragColor = vec4(.06, .03, .01, smoothstep(1., .45, length(vUv)) * ${strength}); }` }));
        m.position.set(x, 0.05, z);
        m.renderOrder = 4;
        w.add(m);
        return m;
    };
    const compass = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.3 });
    compass.position.set(4.3, 0.34, 2.5);
    const gold = '#C8923C', old = '#8E5F22';
    compass.add(new THREE.Mesh(fuse([
        [new THREE.CylinderGeometry(1.5, 1.38, 0.42, 64, 1, true), place(0, 0, 0), gold], [new THREE.CylinderGeometry(1.38, 1.38, 0.04, 64), place(0, -0.2, 0), old], [new THREE.TorusGeometry(1.5, 0.075, 12, 80), place(0, 0.21, 0, Math.PI / 2), '#E3B25A'], [new THREE.TorusGeometry(1.46, 0.05, 10, 80), place(0, -0.2, 0, Math.PI / 2), old],
        ...Array.from({ length: 40 }, (_, i) => [new THREE.BoxGeometry(0.05, 0.2, 0.05), place(Math.sin((i / 40) * TAU) * 1.47, 0, Math.cos((i / 40) * TAU) * 1.47, 0, (i / 40) * TAU), old]),
        [new THREE.CylinderGeometry(0.15, 0.15, 0.34, 16), place(0, 0, -1.66, Math.PI / 2), gold], [new THREE.TorusGeometry(0.3, 0.05, 10, 32), place(0, 0, -2.08, Math.PI / 2 - 0.3), '#E3B25A']
    ]), brass));
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.42, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: drawn(w, 1024, 1024, dial) }));
    face.position.y = 0.05;
    const needle = new THREE.Mesh(fuse([[facets([[[0, 0.05, -1.02], [-0.12, 0, 0], [0.12, 0, 0]], [[0, 0.05, -1.02], [0, 0.07, 0], [-0.12, 0, 0]], [[0, 0.05, -1.02], [0.12, 0, 0], [0, 0.07, 0]]]), null, '#A3200F'], [facets([[[0, 0.05, 0.95], [0.12, 0, 0], [-0.12, 0, 0]], [[0, 0.05, 0.95], [-0.12, 0, 0], [0, 0.07, 0]], [[0, 0.05, 0.95], [0, 0.07, 0], [0.12, 0, 0]]]), null, '#26303A'], [new THREE.CylinderGeometry(0.1, 0.1, 0.12, 20), place(0, 0.04, 0), gold]]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.35, side: THREE.DoubleSide }));
    needle.position.y = 0.12;
    const glass = new THREE.Mesh(new THREE.SphereGeometry(3.6, 48, 12, 0, TAU, 0, 0.415).translate(0, -3.17, 0), new THREE.MeshStandardMaterial({ color: '#FFF4DA', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.9, depthWrite: false }));
    compass.add(face, needle, glass);
    const base = shadow(4.75, 2.85, 2.35);
    w.add(compass);
    // L'anneau et son cordon de cuir
    const keepsake = new THREE.Group();
    keepsake.position.set(-0.9, 0.08, 4.1);
    const cord = new THREE.CatmullRomCurve3([[0.3, 0, 0], [1.2, 0, 0.5], [2, 0, -0.2], [1.5, 0, -1], [0.4, 0, -1.2], [-0.7, 0, -0.8], [-1.6, 0, -1.3], [-2.7, 0, -0.7]].map(v => new THREE.Vector3(...v))).getPoints(60).map(v => v.toArray());
    keepsake.add(new THREE.Mesh(facets(limb(cord, cord.map(() => 0.035), 6)), new THREE.MeshLambertMaterial({ color: '#3A2210' })), new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 14, 48).rotateX(Math.PI / 2 - 0.12), new THREE.MeshStandardMaterial({ color: '#E0B050', metalness: 1, roughness: 0.24 })));
    w.add(keepsake);
    const flame = glow(w, { color: '#FFC46A', size: 17, at: [-10, 5, -2], power: 0.22 });
    dust(w, { count: 240, box: [18, 7, 14], center: [0, 3.2, 1.5], size: 0.045, colors: ['#FFF0C8', '#8C6A38'], fall: -0.04, drift: 0.4, focus: 8, blur: 0.12, opacity: 0.8, twinkle: 0.5, seed: 14 });

    let angle = 0, spin = 0;
    w.frame = ({ t, dt, s, px, py, enter }) => {
        rise.value = ease(clamp((enter - 0.25) / 0.75, 0, 1));
        const reach = clamp(0.6 * ease(clamp((enter - 0.4) / 0.6, 0, 1)) + smoothstep(s, 0.05, 0.6) * 0.42, 0, 1);
        drawnTo.value = reach * total;
        const hit = clamp((reach - 0.97) / 0.03, 0, 1);
        mark.visible = hit > 0;
        mark.scale.setScalar(1 + (1 - ease(hit)) * 1.2);
        mark.material.opacity = hit;
        mark.position.set(goal.x, goal.y * rise.value + 0.08, goal.z);
        names.forEach(n => { n.position.y = n.top * rise.value + 0.12; });
        // Aiguille : ressort amorti qui cherche le pointeur, puis la croix
        const want = Math.hypot(px, py) > 0.05 && s < 0.3 ? -Math.atan2(px - 0.5, py + 0.35) : -0.5;
        spin += (Math.atan2(Math.sin(want - angle), Math.cos(want - angle)) * 16 - spin * 2.4) * dt;
        angle += spin * dt + Math.sin(t * 9) * 0.0007;
        needle.rotation.y = angle;
        compass.position.x = 4.3 + s * 3;
        base.position.x = 4.75 + s * 3;
        lantern.intensity = 2.15 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.7) * 0.05;
        flame.material.uniforms.uPower.value = 0.2 + Math.sin(t * 7.3) * 0.012;
        const k = ease(s), far = w.tall ? 1.3 : 1;
        w.aim(lerp(0.6, goal.x - 2.2, k), lerp(9.2 * far, 3.1, k) + (1 - ease(enter)) * 3, lerp(9.3 * far, goal.z + 6.2, k), lerp(0.9, goal.x, k), lerp(0, 0.9, k), lerp(-0.6, goal.z, k), 0.45);
        w.camera.rotateZ(damp(0, 0.03, 1, 1) * (1 - k));
    };
}
