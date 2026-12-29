// Mass Effect : un relais, ses anneaux gyroscopiques et son cœur bleu.
// Au défilement, il nous propulse : les étoiles deviennent des traits.
import { THREE, TAU, seeded, ease, lerp, smoothstep, backdrop, studio, dust, glow, fuse, instanced, patch, place } from './kit.js';

// Un des deux bras du relais
function arm(side) {
    const hull = '#7C8799', dark = '#3D4658', parts = [];
    const outline = new THREE.Shape([[-7.4, 0.5], [-5.2, 0.62], [-2.2, 1.35], [1.4, 1.62], [3.6, 1.2], [6.2, 0.55], [8.4, 0.4], [8.2, 0.24], [5.4, 0.3], [3.0, 0.72], [1.0, 0.98], [-1.8, 0.86], [-4.6, 0.36], [-7.2, 0.34]].map(([x, y]) => new THREE.Vector2(x, y * side)));
    parts.push([new THREE.ExtrudeGeometry(outline, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 1 }), place(0, 0, -0.3), hull]);
    for (let i = 0; i < 11; i++) parts.push([new THREE.BoxGeometry(0.5, 0.12, 0.95), place(-5 + i * 1.05, side * (0.86 + Math.sin((i / 10) * Math.PI) * 0.62), 0, 0, 0, side * Math.cos((i / 10) * Math.PI) * 0.35), dark]);
    for (let i = 0; i < 4; i++) parts.push([new THREE.BoxGeometry(0.9, 0.3, 0.3), place(-2.4 + i * 1.5, side * 1.52, 0.34), '#A9B4C6']);
    return parts;
}

export default function massEffect(w) {
    w.fov = 40;
    w.focus = [0.36, 0.1];
    w.focusTall = [0, 0.34];
    w.mask = 'plongee';
    w.look = { film: 1, exposure: 1.1, bloom: 0.85, grain: 0.045, vignette: 0.45, fringe: 0.008, scan: 0 };

    backdrop(w, /* glsl */`
        col = vec3(.0022, .0045, .016);
        float a = fbm(p * .9 + vec2(2., uTime * .006)), b = fbm(p * 1.8 + a * 1.7 + 7.);
        col += vec3(.012, .045, .17) * smoothstep(.36, .85, b) * 1.5;
        col += vec3(.24, .03, .045) * pow(smoothstep(.42, .95, fbm(p * 1.2 - a * 1.1 + 13.)), 1.5) * smoothstep(1.7, -.2, length(p - vec2(-1.2, -.2))) * 1.6;
        col += vec3(.02, .1, .26) * exp(-1.9 * length(p)) * (.7 + uScroll * 1.4);
        for (float i = 0.; i < 3.; i++){
            vec2 g = p * (15. + i * 13.) * (1. - uScroll * .3) + i * 9.; vec2 id = floor(g);
            float star = smoothstep(.07, 0., length(fract(g) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .7)) * step(.76, hash(id + 3.));
            col += star * mix(vec3(.6, .75, 1.), vec3(1., .72, .6), hash(id + 5.)) * (.4 + 1.2 * hash(id + 11.)) * (.75 + .25 * sin(uTime * 2. + hash(id) * 30.)) * (1. - uScroll);
        }
        // Planète au premier plan
        vec2 q = p - vec2(-1.62, -1.55); float r = length(q);
        if (r < 1.12){ vec3 n = vec3(q / 1.12, sqrt(1. - r * r / 1.2544)); float land = fbm(n.xy * 2.6 + n.z); float light = pow(max(0., dot(n, normalize(vec3(.62, .72, -.18)))), 1.2);
            col = mix(vec3(.05, .09, .16), vec3(.24, .13, .11), smoothstep(.4, .62, land)) * light * 1.1 + vec3(.0015, .003, .009); }
        col += vec3(.05, .17, .42) * exp(-abs(r - 1.12) * 19.) * smoothstep(-.7, .5, dot(normalize(q), vec2(.62, .72))) * (1. - uScroll);`);

    studio(w, [
        { color: '#66B4FF', power: 7, at: [0, 0, 5], size: [3, 3] }, { color: '#4F8CFF', power: 4, at: [-7, 5, 2], size: [3, 6] },
        { color: '#FF6A55', power: 3.4, at: [7, -3, 2], size: [2, 7] }, { color: '#ffffff', power: 5, at: [2, 8, 4], size: [5, 1] }, { color: '#16244A', power: 1.6, at: [0, -7, 0], size: [16, 16] }
    ], '#04070F');
    w.add(new THREE.HemisphereLight('#7DA4E8', '#180A12', 0.6));
    const rim = new THREE.DirectionalLight('#FF7A62', 1.6); rim.position.set(6, -3, -4);
    const key = new THREE.DirectionalLight('#C5DCFF', 1.9); key.position.set(-4, 7, 6);
    const heart = new THREE.PointLight('#5AB2FF', 70, 22, 1.6);
    w.add(rim, key, heart);

    const relay = new THREE.Group();
    const plated = patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.4, flatShading: true }), w, {
        head: 'varying vec3 vRaw;', vertex: 'vRaw = position;',
        color: `vec2 c = vRaw.xy * vec2(2.6, 5.); diffuseColor.rgb *= .62 + .5 * hash(floor(c)); diffuseColor.rgb *= 1. - .5 * (step(.94, fract(c.x)) + step(.9, fract(c.y)));`,
        light: `totalEmissiveRadiance += vec3(.25, .62, 1.) * step(.955, hash(floor(vRaw.xy * vec2(7., 11.)) + 3.)) * step(.55, fract(vRaw.x * 7.)) * 1.4 * (.6 + .4 * sin(uTime * 2. + vRaw.x));`
    });
    relay.add(new THREE.Mesh(fuse([...arm(1), ...arm(-1)]), plated));
    const spindle = (r, tube, flat, color, teeth) => fuse([
        [new THREE.TorusGeometry(r, tube, 6, 72), place(0, 0, 0, 0, 0, 0, 1, 1, flat), color],
        ...Array.from({ length: teeth }, (_, i) => [new THREE.BoxGeometry(0.16, 0.3, tube * flat * 2.5), place(Math.cos((i / teeth) * TAU) * r, Math.sin((i / teeth) * TAU) * r, 0, 0, 0, (i / teeth) * TAU), '#4B5568'])
    ]);
    const rings = [[1.62, 0.1, 3.4, '#A4B0C4', 18], [1.2, 0.08, 3, '#C2CCDC', 12], [0.82, 0.06, 2.6, '#8995AA', 9]].map(args => {
        const mesh = new THREE.Mesh(spindle(...args), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.26 }));
        relay.add(mesh);
        return mesh;
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 4), new THREE.ShaderMaterial({
        uniforms: w.uniforms,
        vertexShader: 'varying vec3 vN, vP; uniform float uTime; void main(){ vN = normalMatrix * normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1. + .05 * sin(uTime * 5. + position.y * 12.)), 1.); }',
        fragmentShader: 'varying vec3 vN, vP; uniform float uTime; void main(){ float f = pow(1. - abs(normalize(vN).z), 1.6); float s = .5 + .5 * sin(vP.y * 24. + uTime * 7. + sin(vP.x * 18. - uTime * 4.) * 2.); gl_FragColor = vec4(mix(vec3(1.5, 2.4, 3.4), vec3(.15, .75, 2.6), f) * (1. + s * .5), 1.); }'
    }));
    relay.add(core);
    const halo = glow(w, { color: '#4FA8FF', size: 8, power: 1.1, parent: relay });
    const flare = glow(w, { color: '#9CD0FF', size: 2.6, power: 1.6, parent: relay });
    w.add(relay);

    // Étoiles étirées pendant le saut
    const rnd = seeded(61);
    const streak = { value: 0 };
    const lines = instanced(w, new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, uStreak: streak }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float uTime, uStreak; varying float vA, vK; void main(){
            vec3 o = instanceMatrix[3].xyz; o.z = mod(o.z + uStreak * 60. + uTime * .4, 60.) - 48.;
            vK = fract(o.x * 7.31); vA = smoothstep(-48., -30., o.z) * smoothstep(14., 6., o.z);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(o + position * vec3(1. + uStreak * 1.5, 1. + uStreak * 1.5, .06 + uStreak * 17.), 1.); }`,
        fragmentShader: 'varying float vA, vK; uniform float uStreak; void main(){ gl_FragColor = vec4(mix(vec3(.5, .75, 1.6), vec3(1.6, .7, .55), step(.82, vK)), vA * (.35 + uStreak)); }'
    }), 900, o => { const a = rnd() * TAU, r = 1.6 + rnd() ** 0.6 * 17; o.position.set(Math.cos(a) * r, Math.sin(a) * r, rnd() * 60); });
    lines.renderOrder = 7;
    dust(w, { count: 160, box: [16, 9, 12], size: 0.05, colors: ['#9CC8FF', '#FF9C8A'], drift: 0.25, additive: true, glow: 1.6, focus: 12, blur: 0.1, seed: 22 });

    w.frame = ({ t, s, px, py, enter }) => {
        const jump = smoothstep(s, 0.35, 1), wake = ease(enter);
        rings[0].rotation.set(t * 0.5 + jump * 9, t * 0.31, 0);
        rings[1].rotation.set(t * -0.62, t * 0.55 + jump * 12, 0.4);
        rings[2].rotation.set(t * 0.8 + 1, t * -0.7 - jump * 14, 0);
        relay.rotation.set(0.28 + py * 0.1, -0.62 + px * 0.18 + Math.sin(t * 0.15) * 0.06 + ease(s) * 0.62, -0.24 + ease(s) * 0.24);
        relay.scale.setScalar(0.4 + wake * 0.6);
        const pulse = 0.85 + Math.sin(t * 2.4) * 0.15;
        heart.intensity = 70 * pulse * wake + jump * 260;
        halo.material.uniforms.uSize.value = 7.5 + jump * 30;
        halo.material.uniforms.uPower.value = pulse * 0.9 + jump * 1.6;
        flare.material.uniforms.uSize.value = 2.6 + jump * 9;
        streak.value = jump ** 1.6;
        w.aim(0, 0.3 * (1 - s), lerp(w.tall ? 17 : 14.2, 1.4, ease(s) ** 1.3), 0, 0, -2, 0.7);
        w.camera.rotateZ(jump * 0.5);
    };
}
