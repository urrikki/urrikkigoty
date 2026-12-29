// Halo : debout sur la face intérieure de l'anneau, qui se referme au-dessus de nos têtes.
// Au défilement, on quitte le sol jusqu'à le voir en entier.
import { THREE, TAU, seeded, ease, lerp, smoothstep, noise2, backdrop, beam, dust, glow, instanced, fuse, patch, place, terrain } from './kit.js';

const R = 100, WIDE = 15;

export default function halo(w) {
    w.fov = 46;
    w.focus = [0.26, 0.02];
    w.focusTall = [0, 0.26];
    w.mask = 'balayage';
    w.look = { film: 1, exposure: 1.1, bloom: 0.55, grain: 0.045, vignette: 0.35, fringe: 0, scan: 0 };

    backdrop(w, /* glsl */`
        float h = clamp(p.y * .5 + .5, 0., 1.2), space = smoothstep(.15, .85, uScroll);
        vec3 day = mix(vec3(.13, .3, .38), vec3(.012, .045, .095), smoothstep(.12, .95, h));
        day += vec3(.36, .38, .3) * exp(-6. * abs(p.y + .42)) * .5;
        vec3 night = vec3(.0025, .006, .014) + vec3(.012, .035, .06) * fbm(p * 1.4 + 5.) * smoothstep(-.6, .8, p.x);
        col = mix(day, night, space);
        // Étoiles
        vec2 g = p * 26.; vec2 id = floor(g); float star = smoothstep(.09, 0., length(fract(g) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .7)) * step(.72, hash(id + 3.));
        col += star * hash(id + 11.) * mix(smoothstep(.45, 1., h) * .7, 1.3, space);
        // Géante gazeuse
        vec2 q = p - vec2(-1.05, .52 - uScroll * .25); float r = length(q), R = .42;
        if (r < R){
            vec3 n = vec3(q / R, sqrt(1. - r * r / (R * R)));
            float lat = n.y * 6. + n.x * 1.6; float band = fbm(vec2(lat * 1.4, n.x * .6 + uTime * .004)) + .3 * fbm(vec2(lat * 5., n.x * 2.4));
            vec3 body = mix(vec3(.36, .3, .4), vec3(.72, .56, .46), band); float light = max(0., dot(n, normalize(vec3(.75, .45, .3))));
            col = mix(col, body * light * 1.15 + vec3(.05, .12, .16) * pow(1. - n.z, 2.), smoothstep(R, R - .008, r) * mix(.72, 1., space));
        }
        col += vec3(.18, .3, .36) * exp(-abs(r - R) * 16.) * step(R, r) * .35;`);

    w.add(new THREE.HemisphereLight('#BFE3F0', '#2F4A3E', 1.4));
    const sun = new THREE.DirectionalLight('#FFF1D6', 2.6); sun.position.set(-30, 50, 40);
    w.add(sun);

    // ── L'anneau : terre et mer à l'intérieur, métal à l'extérieur ──
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WIDE, 360, 6, true), new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms }, side: THREE.DoubleSide, transparent: true,
        vertexShader: 'varying vec2 vUv; varying float vDepth; varying vec3 vP; void main(){ vUv = uv; vP = (modelMatrix * vec4(position, 1.)).xyz; vec4 mv = modelViewMatrix * vec4(position, 1.); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: `varying vec2 vUv; varying float vDepth; varying vec3 vP; uniform float uTime, uScroll;
            float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
            float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
            void main(){
                vec2 m = vUv * vec2(42., 1.);
                vec3 col;
                float day = .5 + .5 * smoothstep(-40., 120., vP.y);
                if (!gl_FrontFacing){
                    float land = fbm(m * vec2(1.5, 2.6)), fine = fbm(m * vec2(7., 9.));
                    float shore = smoothstep(.47, .5, land + (fine - .5) * .16);
                    vec3 sea = mix(vec3(.015, .11, .17), vec3(.03, .26, .3), smoothstep(.38, .49, land));
                    vec3 green = mix(vec3(.05, .13, .045), vec3(.2, .21, .1), fine); green = mix(green, vec3(.62, .66, .68), smoothstep(.63, .7, land + fine * .12));
                    col = mix(sea, green, shore);
                    float cloud = smoothstep(.52, .74, fbm(m * vec2(2.2, 4.) + vec2(uTime * .02, 4.)));
                    col = mix(col, vec3(.86, .92, .95), cloud * .8) * day;
                } else {
                    vec2 c = vUv * vec2(300., 8.); vec2 q = fract(c); float seam = step(.94, q.x) + step(.92, q.y);
                    col = mix(vec3(.05, .07, .09), vec3(.12, .15, .18), hash(floor(c))) * (1. - seam * .6) + vec3(.12, .7, .62) * step(.985, hash(floor(c) + 4.)) * .9;
                }
                float rim = smoothstep(.035, .02, min(vUv.y, 1. - vUv.y));
                col = mix(col, vec3(.2, .24, .27) + vec3(.1, .35, .32) * step(.8, fract(vUv.x * 520.)), rim);
                float space = smoothstep(.1, .8, uScroll);
                col = mix(col, vec3(.09, .22, .3), (.5 - .3 * smoothstep(20., 150., vP.y)) * (1. - space));
                gl_FragColor = vec4(col, mix(smoothstep(2., 34., vP.y), 1., space));
            }`
    }));
    // Vu de biais : physiquement faux depuis le sol, mais c'est l'arche dont tout le monde se souvient
    ring.rotation.set(0, 0.62, Math.PI / 2, 'YXZ');
    ring.position.set(12, -10, -160);
    ring.frustumCulled = false;
    w.add(ring);

    // ── Le sol proche ──
    const height = (x, z) => (noise2(x * 0.09 + 4, z * 0.09) * 5.2 + noise2(x * 0.3, z * 0.3) * 1.1) * Math.min(1, Math.max(0, (Math.abs(x + 1) - 2.2) / 7)) - 1.5 + (z * z) / 420;
    const soil = patch(new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true }), w, {
        color: `diffuseColor.rgb = mix(vec3(.05, .12, .05), vec3(.17, .2, .09), noise(vAt.xz * .8)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .19, .18), smoothstep(.93, .78, vFace.y)); diffuseColor.a = smoothstep(.72, .3, uScroll) * smoothstep(74., 48., abs(vAt.x)) * smoothstep(-79., -52., vAt.z);`
    });
    const day = new THREE.Color('#5E92A4'), night = new THREE.Color('#0A1622');
    w.scene.fog = new THREE.Fog(day.clone(), 14, 95);
    const near = new THREE.Mesh(terrain([150, 96], [190, 130], (x, z) => height(x, z - 32)).translate(0, 0, -32), soil);
    near.renderOrder = 1;
    w.add(near);
    const rnd = seeded(41);
    const pine = fuse([0, 1, 2, 3].map(i => [new THREE.ConeGeometry(0.5 - i * 0.1, 0.8, 6), place(0, 0.55 + i * 0.45, 0, 0, i), i % 2 ? '#2F5A3B' : '#264B33']));
    const forest = instanced(w, pine, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 420, o => {
        const x = (rnd() - 0.5) * 60, z = 5 - rnd() * 62;
        o.position.set(x, Math.abs(x + 1) < 3 || Math.hypot(x - 3.4, z + 7) < 4 ? -90 : height(x, z) - 0.15, z);
        o.scale.setScalar(0.6 + rnd() * 0.9);
    });

    // ── La tour et son faisceau ──
    const metal = '#8FA3AB', dark = '#54656E';
    const spire = new THREE.Mesh(fuse([
        [new THREE.CylinderGeometry(2.2, 2.8, 0.6, 6), place(0, 0.1, 0), dark], [new THREE.CylinderGeometry(1.5, 1.9, 0.6, 6), place(0, 0.6, 0), metal],
        ...[0, 1, 2].flatMap(i => {
            const a = (i / 3) * TAU + 0.5;
            return [[new THREE.BoxGeometry(0.55, 5.2, 1.1), place(Math.sin(a) * 1.15, 3, Math.cos(a) * 1.15, 0, a).multiply(place(0, 0, 0, 0.17)), metal], [new THREE.BoxGeometry(0.3, 6.6, 0.4), place(Math.sin(a) * 0.86, 4.2, Math.cos(a) * 0.86, 0, a).multiply(place(0, 0, 0, 0.1)), dark]];
        })
    ]), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    spire.position.set(3.4, height(3.4, -7) + 0.1, -7);
    w.add(spire);
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 150, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9FFFE8').multiplyScalar(2.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    ray.position.set(3.4, 77, -7);
    w.add(ray);
    const aura = beam(w, { color: '#7FD6C2', power: 0.8, length: 60, radius: 1.5, tip: 0.8 });
    aura.position.set(3.4, 61, -7);
    const flare = glow(w, { color: '#8FF5DE', size: 8, at: [3.4, 3.5, -7], power: 0.8 });
    dust(w, { count: 150, box: [18, 9, 20], center: [2, 3.5, -2], size: 0.07, colors: ['#BFFFF0', '#FFF3D0'], fall: -0.15, drift: 0.5, additive: true, glow: 1.6, twinkle: 1, focus: 10, blur: 0.08 });

    w.frame = ({ t, s, enter }) => {
        const k = ease(s), out = ease(Math.max(0, (s - 0.22) / 0.78));
        flare.material.uniforms.uPower.value = (0.7 + Math.sin(t * 2.2) * 0.1) * (1 - k);
        w.scene.fog.color.lerpColors(day, night, smoothstep(s, 0.12, 0.5));
        near.visible = s < 0.73;
        forest.visible = s < 0.5;
        spire.visible = s < 0.6;
        const arrive = (1 - ease(enter)) * 6;
        w.aim(lerp(-0.6, -30, out), lerp(1.7, 22, k) + out * 52 + arrive, lerp(w.tall ? 11 : 8.6, 20, k) + out * (w.tall ? 170 : 86), lerp(1.4, 12, out), lerp(5.6, -4, out) + arrive * 0.5, lerp(-14, -160, out), 0.5);
        w.camera.rotateZ(out * 0.2);
    };
}
