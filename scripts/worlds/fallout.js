// Fallout : la porte de l'abri. Au défilement elle roule, et la lumière du dehors entre.
import { THREE, TAU, ease, lerp, smoothstep, backdrop, studio, dust, mist, glow, drawn, fuse, patch, place, seeded } from './kit.js';

const BLUE = '#1C5C96', YELLOW = '#FFD23B';

// Contour denté, avec un trou rond au centre si demandé
function cog(teeth, inner, outer, hole = 0) {
    const s = new THREE.Shape();
    const step = TAU / teeth;
    for (let i = 0; i < teeth; i++) {
        [[0, inner], [0.22, inner], [0.32, outer], [0.72, outer], [0.82, inner]].forEach(([k, r], n) => {
            const a = (i + k) * step;
            s[i || n ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        });
    }
    s.closePath();
    if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, TAU, true); s.holes.push(h); }
    return s;
}
const slab = (shape, depth, bevel = 0.08) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 40 });

export default function fallout(w) {
    w.fov = 36;
    w.focus = [0.38, 0.03];
    w.focusTall = [0, 0.34];
    w.mask = 'iris';
    w.look = { film: 1, exposure: 1.1, bloom: 0.6, grain: 0.055, vignette: 0.45, fringe: 0.004, scan: 0 };
    w.scene.fog = new THREE.Fog('#0B2D4C', 12, 46);

    backdrop(w, 'col = vec3(.004, .02, .045);');
    studio(w, [
        { color: '#FFE2A6', power: 7, at: [-5, 7, 5], size: [5, 2] }, { color: '#7FC2FF', power: 3.6, at: [7, 3, 4], size: [2, 7] },
        { color: '#ffffff', power: 6, at: [1, 2, 9], size: [0.6, 5] }, { color: '#FFB347', power: 2.4, at: [-8, -2, 3], size: [2, 5] }, { color: '#0D3558', power: 2, at: [0, -6, 0], size: [16, 16] }
    ], '#04111E');
    w.add(new THREE.HemisphereLight('#8FC4F2', '#141D26', 0.9));
    const key = new THREE.DirectionalLight('#FFE9C4', 1.7); key.position.set(-5, 7, 8);
    const outside = new THREE.PointLight('#FFB24A', 0, 46, 1.1); outside.position.set(0.5, 0.6, -5);
    const siren = new THREE.SpotLight('#FF9A1F', 160, 30, 0.7, 0.7, 1.3); siren.position.set(-4.1, 4.4, 1);
    siren.target.position.set(0, 0, 0);
    w.add(key, outside, siren, siren.target);

    const scuffed = (color, options = {}) => patch(new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.46, vertexColors: Boolean(options.vertexColors) }), w, {
        head: 'varying vec3 vRaw;', vertex: 'vRaw = position;',
        color: `float wear = fbm(vRaw.xy * 1.9 + vRaw.z) * .6 + noise(vRaw.xy * vec2(26., 3.)) * .3;
            diffuseColor.rgb *= .55 + wear * .75; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .1, .045), smoothstep(.62, .82, fbm(vRaw.xy * 2.7 + 9.)) * .8);`
    });

    // ── Le mur et son encadrement ──
    const opening = new THREE.Shape([[-26, -9], [26, -9], [26, 13], [-26, 13]].map(p => new THREE.Vector2(...p)));
    const hole = new THREE.Path(); hole.absarc(0, 0, 3.05, 0, TAU, true); opening.holes.push(hole);
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(opening, { depth: 1.6, bevelEnabled: false, curveSegments: 64 }).translate(0, 0, -2.2), patch(new THREE.MeshStandardMaterial({ color: '#3A6E9E', metalness: 0.4, roughness: 0.6 }), w, {
        color: `vec2 c = vAt.xy * vec2(.42, .56); vec2 q = fract(c); float seam = smoothstep(.965, .985, q.x) + smoothstep(.965, .985, q.y);
            float bolt = smoothstep(.052, .036, length(fract(c + .04) - .08));
            diffuseColor.rgb *= (.5 + .55 * fbm(vAt.xy * 1.3) + .16 * hash(floor(c))) * (1. - seam * .55) + bolt * .4;
            float drip = noise(vec2(vAt.x * 5., vAt.y * .35)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .07, .04), smoothstep(.66, .9, drip) * .6);
            float r = length(vAt.xy); float band = step(3.62, r) * step(r, 4.22);
            float stripe = step(.5, fract((atan(vAt.y, vAt.x) * 9.) + r * .8));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.02, .022, .026), vec3(.95, .6, .05), stripe) * (.6 + .5 * fbm(vAt.xy * 3.)), band * .94);`
    }));
    w.add(wall);
    const steel = '#A9B6C0', dark = '#56636E';
    const fixed = new THREE.Mesh(fuse([
        [new THREE.TorusGeometry(3.3, 0.24, 10, 80), place(0, 0, -0.55), steel],
        ...Array.from({ length: 24 }, (_, i) => [new THREE.CylinderGeometry(0.1, 0.1, 0.24, 6), place(Math.cos((i / 24) * TAU) * 3.34, Math.sin((i / 24) * TAU) * 3.34, -0.3, Math.PI / 2), dark]),
        ...[-1, 1].flatMap(i => [[new THREE.CylinderGeometry(0.17, 0.17, 24, 12), place(i * 5.6, 2, -0.3), steel], [new THREE.CylinderGeometry(0.09, 0.09, 24, 10), place(i * 6.1, 2, -0.35), '#B4622A'], [new THREE.BoxGeometry(0.8, 1.2, 0.5), place(i * 5.7, -1.2, -0.2), dark]]),
        [new THREE.BoxGeometry(26, 0.5, 0.5), place(0, -3.95, 1.2), dark], ...Array.from({ length: 34 }, (_, i) => [new THREE.BoxGeometry(0.2, 0.3, 0.34), place(-13 + i * 0.8, -3.62, 1.2), steel]),
        [new THREE.BoxGeometry(60, 0.4, 12), place(0, -4.6, 4), '#2A3B49'],
        ...[-1, 1].flatMap(i => [[new THREE.CylinderGeometry(0.2, 0.26, 0.2, 14), place(i * 4.1, 4.05, -0.2), dark]])
    ]), scuffed('#ffffff', { vertexColors: true }));
    w.add(fixed);

    // ── La porte ──
    const label = drawn(w, 1024, 512, (c, W, H) => {
        c.clearRect(0, 0, W, H);
        c.fillStyle = YELLOW; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 400px "Arial Black", Impact, sans-serif'; c.fillText('101', W / 2, H / 2 + 16);
        c.globalCompositeOperation = 'destination-out';
        const rnd = seeded(3);
        for (let i = 0; i < 900; i++) { c.globalAlpha = rnd(); c.beginPath(); c.ellipse(rnd() * W, rnd() * H, rnd() ** 3 * 22 + 1, rnd() ** 3 * 9 + 1, rnd() * 3, 0, TAU); c.fill(); }
    });
    const door = new THREE.Group();
    door.add(new THREE.Mesh(fuse([
        [slab(cog(12, 2.86, 3.36), 0.9), place(0, 0, -0.5), '#8996A0'], [slab(cog(48, 2.44, 2.54), 0.2, 0.04), place(0, 0, 0.42), '#6A7782'],
        [new THREE.CylinderGeometry(2.28, 2.4, 0.26, 56), place(0, 0, 0.62, Math.PI / 2), BLUE], [new THREE.TorusGeometry(2.3, 0.1, 10, 72), place(0, 0, 0.74), YELLOW],
        [new THREE.CylinderGeometry(1.62, 1.62, 0.1, 48), place(0, 0, 0.8, Math.PI / 2), '#184F82'], [new THREE.TorusGeometry(1.63, 0.05, 8, 60), place(0, 0, 0.84), steel],
        ...Array.from({ length: 12 }, (_, i) => [new THREE.CylinderGeometry(0.12, 0.12, 0.16, 6), place(Math.cos((i / 12) * TAU + 0.13) * 1.95, Math.sin((i / 12) * TAU + 0.13) * 1.95, 0.8, Math.PI / 2), steel]),
        ...Array.from({ length: 12 }, (_, i) => [new THREE.BoxGeometry(0.5, 0.16, 0.18), place(Math.cos((i / 12) * TAU) * 2.66, Math.sin((i / 12) * TAU) * 2.66, 0.5, 0, 0, (i / 12) * TAU), '#46525C'])
    ]), scuffed('#ffffff', { vertexColors: true })));
    const number = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.35), new THREE.MeshStandardMaterial({ map: label, transparent: true, roughness: 0.7, metalness: 0.1, emissive: '#5A3F00', emissiveIntensity: 0.4, depthWrite: false }));
    number.position.z = 0.87;
    door.add(number);
    w.add(door);

    // ── Dehors ──
    const wasteland = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.ShaderMaterial({
        uniforms: w.uniforms, fog: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vUv; uniform float uTime;
            float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
            float skyline(float x, float seed){ float i = floor(x), h = hash(i + seed); float broken = hash(floor(x * 7.) + seed) * .16; return h * h * step(.32, h) - broken * step(.5, h); }
            void main(){
                vec2 p = (vUv - .5) * vec2(26., 15.);
                float sun = exp(-.3 * length(p - vec2(1.1, .9)));
                vec3 col = mix(vec3(1.7, .72, .2), vec3(1.05, .5, .22), clamp(p.y * .16 + .4, 0., 1.)) + vec3(2., 1.25, .5) * sun * sun;
                for (float i = 0.; i < 3.; i++){ float y = -1.5 - i * .42 + skyline(p.x * (.75 + i * .22) + i * 13., i * 7.) * (3.4 - i * .7); col = mix(col, mix(vec3(1.05, .48, .16), vec3(.2, .085, .04), i / 2.), smoothstep(.03, -.03, p.y - y)); }
                gl_FragColor = vec4(col, 1.);
            }`
    }));
    wasteland.position.set(0.6, 0.5, -11);
    w.add(wasteland);
    const sunburst = glow(w, { color: '#FFC46A', size: 17, at: [0.6, 0.6, -2.4], power: 0, order: 8 });
    const shafts = mist(w, { color: '#FFD594', at: [0, 0, 1.4], size: [15, 9], opacity: 0, speed: 0.09, order: 9 });
    const lamps = [-1, 1].map(i => glow(w, { color: '#FF9A1F', size: 2.4, at: [i * 4.1, 4.3, 0.1], power: 1 }));
    dust(w, { count: 380, box: [16, 9, 9], center: [0, 0.4, 3], size: 0.05, colors: ['#FFE9B8', '#9FCBEF'], fall: 0.06, drift: 0.5, focus: 10, blur: 0.1, opacity: 0.7, glow: 1.3, seed: 31 });

    w.frame = ({ t, s, px, enter }) => {
        // La porte recule d'un cran, roule sur son rail, puis le jour entre
        const pull = smoothstep(s, 0.06, 0.24), roll = ease(smoothstep(s, 0.22, 0.8)), day = smoothstep(s, 0.24, 0.72);
        const x = roll * 7.1;
        door.position.set(x, 0, pull * 0.95 + Math.sin(t * 40) * 0.006 * (roll > 0 && roll < 1 ? 1 : 0));
        door.rotation.z = -x / 3.15 + (1 - ease(enter)) * 1.2;
        const beat = t * 2.1;
        siren.target.position.set(Math.sin(beat) * 9, -1 + Math.cos(beat) * 2, 2);
        siren.intensity = 170 * (1 - day * 0.7);
        lamps.forEach((l, i) => { l.material.uniforms.uPower.value = (0.55 + 0.75 * Math.max(0, Math.sin(beat + i * Math.PI))) * (1 - day * 0.5); });
        outside.intensity = day * 260;
        sunburst.material.uniforms.uPower.value = day * 0.6;
        shafts.material.uniforms.uOpacity.value = day * 0.24;
        w.aim(lerp(-1.1, 0.2, ease(s)), lerp(0.5, 0.1, s), lerp(w.tall ? 16 : 13.6, 6.4, ease(s)), lerp(0, 0.5, s), lerp(0, 0.35, s), -1, 0.6);
    };
}
