// Univers neutre : des rubans de soie teints dans la couleur choisie pour la liste.
import { THREE, NOISE, ease, lerp, backdrop, dust } from './kit.js';

export default function silk(w) {
    w.fov = 36;
    w.focus = [0.3, 0.02];
    w.focusTall = [0, 0.28];
    w.mask = 'encre';
    w.look = { film: 0, exposure: 1, bloom: 0.06, grain: 0.03, vignette: 0.06, fringe: 0, scan: 0 };
    w.veil = 0.9;
    const page = { value: w.colors.bg.clone() }, tint = { value: w.colors.accent.clone() };
    backdrop(w, 'col = mix(uPage * .95, uPage * 1.05, smoothstep(-1., .8, p.y)); col = mix(col, uTint, exp(-1.7 * length(p)) * .13);', { uPage: page, uTint: tint });

    const wave = /* glsl */`
        uniform float uTime, uSeed, uScroll, uEnter;
        vec3 sheet(vec2 q){
            float t = uTime * .22 + uSeed * 7., x = (q.x - .5) * 24., y = (q.y - .5) * mix(1.2, 3.4, .5 + .5 * sin(q.x * 3. + uSeed * 4. + t * .5));
            float open = smoothstep(0., .7, uEnter * 1.7 - abs(q.x - .7) - uSeed * .1); y *= open;
            float turn = sin(x * .24 + t * 1.1 + uSeed * 3.) * 1.25 + sin(x * .11 - t * .7) * .9 + uScroll * 2.2;
            vec3 c = vec3(x, sin(x * .3 + t + uSeed * 2.) * 1.35 + sin(x * .13 - t * .6 + uSeed) * 1.2 + (uSeed - 1.) * 1.1 + uScroll * (3. + uSeed), cos(x * .27 + t * .8 + uSeed) * 1.6 - uSeed * 1.4);
            float ripple = sin(x * 1.3 + y * 2.2 - t * 5.) * .07 + sin(x * .8 - y * 3.1 + t * 3.) * .06;
            return c + vec3(ripple * .4, cos(turn) * y - sin(turn) * ripple * 2., sin(turn) * y + cos(turn) * ripple * 2.);
        }`;
    for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 260, 26), new THREE.ShaderMaterial({
            uniforms: { ...w.uniforms, uSeed: { value: i }, uTint: tint, uPage: page }, side: THREE.DoubleSide,
            vertexShader: `varying vec3 vN, vV; varying vec2 vUv; ${wave}
                void main(){
                    vec2 q = uv; vec3 p = sheet(q), a = sheet(q + vec2(.002, 0.)), b = sheet(q + vec2(0., .02));
                    vN = normalize(normalMatrix * cross(a - p, b - p)); vec4 mv = modelViewMatrix * vec4(p, 1.); vV = normalize(-mv.xyz); vUv = uv; gl_Position = projectionMatrix * mv;
                }`,
            fragmentShader: `varying vec3 vN, vV; varying vec2 vUv; uniform vec3 uTint, uPage; uniform float uSeed; ${NOISE}
                void main(){
                    vec3 n = normalize(vN), v = normalize(vV); if (dot(n, v) < 0.) n = -n;
                    vec3 l = normalize(vec3(-.45, .8, .55)); float d = dot(n, l) * .5 + .5, s = pow(max(0., dot(n, normalize(l + v))), 26.), rim = pow(1. - max(0., dot(n, v)), 2.6);
                    float thread = .97 + .03 * sin(vUv.x * 2600.) * sin(vUv.y * 420.);
                    vec3 deep = uTint * vec3(.24, .22, .3), light = mix(uTint, uPage, .35);
                    vec3 col = mix(deep, uTint, smoothstep(.12, .62, d)); col = mix(col, light, smoothstep(.6, 1., d) * .75); col += mix(uTint, vec3(1.), .7) * s * .55; col = mix(col, light, rim * .4);
                    gl_FragColor = vec4(col * thread, 1.);
                }`
        }));
        mesh.frustumCulled = false;
        w.add(mesh);
    }
    dust(w, { count: 110, box: [16, 9, 9], center: [0, 0, 1], size: 0.06, colors: ['#FFFFFF', '#8A93A3'], fall: -0.08, drift: 0.4, focus: 11, blur: 0.09, opacity: 0.7, seed: 6 });

    w.tint = (color, background) => { tint.value.set(color); page.value.set(background); };
    w.frame = ({ s, enter }) => { const k = ease(s); w.aim(lerp(-1, 1.4, k), 0.4 + (1 - ease(enter)) * 0.8, lerp(w.tall ? 15 : 12.6, 9, k), 0, lerp(0.3, 1.6, k), 0, 0.6); };
}
