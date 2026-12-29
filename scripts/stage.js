// ===== LA SCÈNE : un seul canvas derrière la page, un monde 3D par liste =====
// Chaque monde vit dans scripts/worlds/. Ce fichier s'occupe du reste :
// chargement, passage d'un monde à l'autre, halo lumineux, grain, qualité adaptée à la machine.
import * as THREE from '../vendor/three.js';
import { gsap } from '../vendor/motion.js';
import { World, NOISE, damp } from './worlds/kit.js';
import { THEMES } from './themes.js';

const MASKS = ['encre', 'eclats', 'iris', 'cases', 'balayage', 'plongee'];
const KEEP = 4; // mondes gardés en mémoire
const LEVELS = 5;
const BUDGET = 2.4e6; // pixels calculés au plus : au-delà, un écran 4K coûterait trop cher pour un décor

const FULLSCREEN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// Passage d'un monde (A) à l'autre (B) : chaque masque donne à chaque point son heure d'arrivée
const MIX = /* glsl */`
varying vec2 vUv; uniform sampler2D uA, uB; uniform float uMix, uAspect, uTime; uniform int uMask; uniform vec3 uEdge;
${NOISE}
vec3 cell(vec2 p){
    vec2 i = floor(p), f = fract(p); float best = 9., second = 9.; vec2 id = i;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
        vec2 o = vec2(x, y); vec2 c = o + vec2(hash(i + o), hash(i + o + 9.7)) - f; float d = dot(c, c);
        if (d < best){ second = best; best = d; id = i + o; } else if (d < second) second = d;
    }
    return vec3(id, sqrt(second) - sqrt(best));
}
void main(){
    vec2 p = (vUv - .5) * vec2(uAspect, 1.);
    float t = 0., soft = .06; vec2 pull = vec2(0.);
    if (uMask == 1){ vec3 c = cell(p * 5.5); t = hash(c.xy) * .55 + (vUv.x * .5 + vUv.y * .5) * .45; pull = (vec2(hash(c.xy + 3.), hash(c.xy + 7.)) - .5) * .35; soft = .02; }
    else if (uMask == 2){ t = length(p) * .85; soft = .03; }
    else if (uMask == 3){ float s = floor((p.x + p.y * .28) * 4.); t = hash(s + 2.) * .45 + (mod(s, 2.) < 1. ? vUv.y : 1. - vUv.y) * .55; soft = .008; }
    else if (uMask == 4){ t = 1. - vUv.y + (hash(floor(vUv.y * 180.) + 4.) - .5) * .12; soft = .015; pull = vec2((hash(floor(vUv.y * 90.) + floor(uTime * 24.)) - .5) * .12, 0.); }
    else if (uMask == 5){ t = 1. - length(p) * .8 + fbm(p * 3.) * .2; soft = .25; pull = p * .9; }
    else { t = fbm(p * 2.4 + 3.) * .8 + length(p) * .22; soft = .08; }
    t = clamp(t, 0., 1.);
    float span = 1. + soft * 2.;
    float k = smoothstep(t - soft, t + soft, uMix * span - soft);
    float near = 1. - abs(k * 2. - 1.);
    vec3 a = texture2D(uA, vUv - pull * uMix * (1. - k)).rgb;
    vec3 b = texture2D(uB, vUv + pull * (1. - uMix) * k).rgb;
    gl_FragColor = vec4(mix(a, b, k) + uEdge * near * .55 * step(.001, uMix) * step(uMix, .999), 1.);
}`;

// Halo : on réduit l'image par étages, puis on la remonte en la floutant
const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uTexel; uniform float uFirst;
vec3 tap(float x, float y){ return min(texture2D(uMap, vUv + vec2(x, y) * uTexel).rgb, vec3(24.)); }
void main(){
    vec3 c = tap(0., 0.) * .25 + (tap(-1., -1.) + tap(1., -1.) + tap(-1., 1.) + tap(1., 1.)) * .125
        + (tap(-2., 0.) + tap(2., 0.) + tap(0., -2.) + tap(0., 2.)) * .0625;
    if (uFirst > 0.){ float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.9, l); }
    gl_FragColor = vec4(c, 1.);
}`;
const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uTexel;
vec3 tap(float x, float y){ return texture2D(uMap, vUv + vec2(x, y) * uTexel).rgb; }
void main(){
    gl_FragColor = vec4((tap(-1., -1.) + tap(1., -1.) + tap(-1., 1.) + tap(1., 1.)) * .0625
        + (tap(-1., 0.) + tap(1., 0.) + tap(0., -1.) + tap(0., 1.)) * .125 + tap(0., 0.) * .25, 1.);
}`;

const FINAL = /* glsl */`
varying vec2 vUv; uniform sampler2D uMap, uGlow; uniform vec3 uVeilColor;
uniform float uFilm, uExposure, uBloom, uGrain, uVignette, uFringe, uScan, uVeil, uTime, uAspect, uSpeed;
${NOISE}
vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float speck(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
    vec2 c = vUv - .5; float r = dot(c, c);
    vec2 shift = c * r * (uFringe + uSpeed * .018);
    vec3 col = vec3(texture2D(uMap, vUv + shift).r, texture2D(uMap, vUv).g, texture2D(uMap, vUv - shift).b);
    col = max(col, 0.) + texture2D(uGlow, vUv).rgb * uBloom;
    col *= uExposure;
    col = srgb(mix(clamp(col, 0., 1.), film(col), uFilm));
    if (uScan > 0.) col *= 1. - uScan * (.5 + .5 * sin(vUv.y * 900.)) * .5;
    col *= 1. - uVignette * smoothstep(.12, .75, r * 1.6);
    col += (speck(gl_FragCoord.xy + floor(fract(uTime) * 60.) * 17.) - .5) * uGrain;
    gl_FragColor = vec4(mix(col, uVeilColor, uVeil), 1.);
}`;

const quad = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending
});
const srgbColor = hex => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

export class Stage {
    constructor(canvas) {
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
        renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // la conversion se fait dans FINAL
        renderer.autoClear = true;
        renderer.shadowMap.enabled = true; // ne coûte rien aux mondes sans ombre portée
        this.renderer = renderer;
        this.canvas = canvas;
        this.pmrem = new THREE.PMREMGenerator(renderer);
        this.worlds = new Map();
        this.home = null; // monde de la page : il reste en mémoire même quand le menu en montre d'autres
        this.current = null;
        this.next = null;
        this.veil = 0;
        this.veilTo = 0;
        this.still = false;
        this.odd = false;
        this.scroll = 0;
        this.spot = [0, 0];  // où placer le sujet quand une fiche est ouverte (centre 0, bords -1 et 1)
        this.spotTo = 0;     // 1 : sujet à cette place, 0 : sujet à sa place habituelle
        this.spotted = 0;
        this.speed = 0;
        this.time = 0;
        this.quality = 1;
        this.slow = 0;
        this.paused = false;
        this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
        this.look = { film: 1, exposure: 1, bloom: 0.5, grain: 0.05, vignette: 0.35, fringe: 0, scan: 0 };

        const samples = matchMedia('(pointer: coarse)').matches ? 2 : 4;
        const target = (options = {}) => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, ...options });
        this.a = target({ samples });
        this.b = target({ samples });
        this.mixed = target({ depthBuffer: false });
        this.levels = Array.from({ length: LEVELS }, () => target({ depthBuffer: false }));

        const value = v => ({ value: v });
        this.mixPass = quad(MIX, { uA: value(this.a.texture), uB: value(this.b.texture), uMix: value(0), uAspect: value(1), uTime: value(0), uMask: value(0), uEdge: value(new THREE.Color()) });
        this.downPass = quad(DOWN, { uMap: value(null), uTexel: value(new THREE.Vector2()), uFirst: value(0) });
        this.upPass = quad(UP, { uMap: value(null), uTexel: value(new THREE.Vector2()) });
        this.upPass.blending = THREE.AdditiveBlending;
        this.finalPass = quad(FINAL, {
            uMap: value(null), uGlow: value(this.levels[0].texture), uVeilColor: value(new THREE.Color()), uFilm: value(1), uExposure: value(1), uBloom: value(0),
            uGrain: value(0), uVignette: value(0), uFringe: value(0), uScan: value(0), uVeil: value(0), uTime: value(0), uAspect: value(1), uSpeed: value(0)
        });
        this.passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.passMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.finalPass);
        this.passMesh.frustumCulled = false;

        addEventListener('resize', () => this.resize());
        addEventListener('pointermove', e => {
            if (e.pointerType === 'touch') return;
            this.pointer.tx = (e.clientX / innerWidth) * 2 - 1;
            this.pointer.ty = 1 - (e.clientY / innerHeight) * 2;
        }, { passive: true });
        canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.hidden = true; });
        canvas.addEventListener('webglcontextrestored', () => this.restore());
        this.resize();
    }

    resize() {
        const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(BUDGET / (innerWidth * innerHeight))) * this.quality;
        const w = Math.max(2, Math.round(innerWidth * ratio)), h = Math.max(2, Math.round(innerHeight * ratio));
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(w, h, false);
        for (const t of [this.a, this.b, this.mixed]) t.setSize(w, h);
        this.levels.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
        this.mixPass.uniforms.uAspect.value = this.finalPass.uniforms.uAspect.value = w / h;
        this.size = [w, h];
        for (const world of this.worlds.values()) world.resize(w, h);
        this.dirty = true;
    }

    // La carte graphique a tout oublié (veille, téléphone à court de mémoire) :
    // Three.js lui renvoie formes et images, les reflets sont à recalculer.
    restore() {
        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        for (const world of this.worlds.values()) world.shine?.();
        this.canvas.hidden = !this.current;
        this.dirty = true;
    }

    // Prépare un monde à l'avance : le passage est alors immédiat
    async load(id) {
        if (this.worlds.has(id)) return this.worlds.get(id);
        this.loading ??= new Map();
        if (!this.loading.has(id)) {
            this.loading.set(id, (async () => {
                const { default: build } = await import(`./worlds/${id}.js`);
                const world = new World(this, id, Object.fromEntries(['bg', 'surface', 'ink', 'muted', 'accent', 'on'].map(k => [k, THEMES[id][k]])));
                await build(world);
                world.resize(...this.size);
                world.frame({ t: 0, dt: 0.016, s: 0, px: 0, py: 0, v: 0, enter: 0 });
                this.renderer.setRenderTarget(this.b);
                await this.renderer.compileAsync(world.scene, world.camera);
                this.renderer.setRenderTarget(null);
                world.resize(...this.size); // la fenêtre a pu changer pendant la compilation
                this.worlds.set(id, world);
                this.trim(world);
                return world;
            })().finally(() => this.loading.delete(id)));
        }
        return this.loading.get(id);
    }

    // Va dans un autre monde. color : couleur de fond de la page, pour les listes à couleur libre.
    // tint : couleur choisie pour la liste, que les rubans du monde neutre reprennent.
    async go(id, { color = THEMES[id].bg, tint = THEMES[id].accent, instant = false } = {}) {
        this.wanted = id;
        const world = await this.load(id).catch(err => {
            console.warn(`[3D] Monde « ${id} » indisponible`, err);
            return id === 'libre' ? null : this.load('libre').catch(() => null);
        });
        if (this.wanted !== id) return;
        this.canvas.hidden = !world;
        if (!world) return;
        world.tint?.(tint, color);
        const veil = srgbColor(color);
        // Un passage à la fois : celui qui est en route se termine en accéléré
        if (this.next && this.next !== world) {
            await this.tween.timeScale(5);
            if (this.wanted !== id) return;
        }
        if (world === (this.next ?? this.current)) {
            if (this.next) this.veilNext.copy(veil);
            else this.veilColor = veil;
            this.dirty = true;
            return;
        }
        if (!this.current || instant) {
            this.current = world;
            Object.assign(this.look, world.look);
            this.veilColor = veil;
            this.arrive(world);
            return;
        }
        this.next = world;
        this.arrive(world);
        const u = this.mixPass.uniforms;
        u.uMask.value = MASKS.indexOf(world.mask);
        u.uEdge.value.copy(world.colors.accent);
        this.veilNext = veil;
        const from = { ...this.look }, veilFrom = this.veilColor.clone();
        const k = { v: 0 };
        this.tween = gsap.to(k, {
            v: 1, duration: 1.25, ease: 'power2.inOut',
            onUpdate: () => {
                u.uMix.value = k.v;
                for (const key in this.look) this.look[key] = from[key] + (world.look[key] - from[key]) * k.v;
                this.veilColor.copy(veilFrom).lerp(this.veilNext, k.v);
            },
            onComplete: () => {
                this.current = world;
                this.next = null;
                this.trim();
            }
        });
    }

    arrive(world) {
        this.dirty = true;
        world.enter = this.still ? 1 : 0;
        world.scroll = 0;
        world.onEnter?.();
    }

    trim(fresh) {
        const ids = [...this.worlds.keys()].filter(id => id !== this.home && id !== this.wanted && ![this.current, this.next, fresh].includes(this.worlds.get(id)));
        while (this.worlds.size > KEEP && ids.length) {
            const id = ids.shift();
            this.worlds.get(id).dispose();
            this.worlds.delete(id);
        }
    }

    draw(world, target, dt) {
        world.enter = Math.min(1, (world.enter ?? 0) + dt / world.enterTime);
        world.scroll = damp(world.scroll ?? 0, this.scroll, 7, dt);
        if (this.still && !world.posed) { world.uniforms.uTime.value = 6; world.posed = true; }
        const u = world.uniforms;
        u.uTime.value += dt;
        u.uScroll.value = world.scroll;
        u.uEnter.value = world.enter;
        u.uPointer.value.set(this.pointer.x, this.pointer.y);
        world.frame({ t: u.uTime.value, dt, s: world.scroll, px: this.pointer.x, py: this.pointer.y, v: this.speed, enter: world.enter });
        if (this.spotted || world.moved) { world.center(this.spot, this.spotted); world.moved = this.spotted > 0; }
        world.camera.updateProjectionMatrix();
        this.renderer.setRenderTarget(target);
        if (world.render) world.render(this.renderer, target);
        else this.renderer.render(world.scene, world.camera);
    }

    pass(material, target) {
        this.passMesh.material = material;
        this.renderer.setRenderTarget(target);
        this.renderer.render(this.passMesh, this.passCamera);
    }

    // Appelé à chaque image par motion.js
    tick(delta) {
        // Redimensionner efface le canvas : il faut redessiner, même en pause
        if ((this.paused && !this.dirty) || !this.current || document.hidden || this.canvas.hidden) return;
        if (this.still) {
            if (!this.dirty && this.veil === this.veilTo && this.spotted === this.spotTo) return;
            this.veil = this.veilTo;
            this.spotted = this.spotTo;
        } else if (!this.dirty && this.veil > 0.8 && !this.next && (this.odd = !this.odd)) {
            this.owed = delta; // scène presque couverte par la liste : une image sur deux
            return;
        }
        this.dirty = false;
        this.watch(delta);
        const dt = this.still ? 0 : Math.min(delta + (this.owed || 0), 0.05);
        this.owed = 0;
        this.veil = this.still ? this.veil : damp(this.veil, this.veilTo, 9, dt);
        this.spotted = this.still ? this.spotted : damp(this.spotted, this.spotTo, 4, dt);
        if (!this.spotTo && this.spotted < 0.001) this.spotted = 0;
        this.time += dt;
        const p = this.pointer;
        p.x = damp(p.x, p.tx, 3.2, dt);
        p.y = damp(p.y, p.ty, 3.2, dt);

        const { renderer } = this;
        renderer.autoClear = true;
        this.draw(this.current, this.a, dt);
        let source = this.a;
        if (this.next) {
            this.draw(this.next, this.b, dt);
            this.mixPass.uniforms.uA.value = this.a.texture;
            this.mixPass.uniforms.uB.value = this.b.texture;
            this.mixPass.uniforms.uTime.value = this.time;
            this.pass(this.mixPass, this.mixed);
            source = this.mixed;
        }

        const f = this.finalPass.uniforms;
        if (this.look.bloom > 0.01) {
            let map = source;
            this.levels.forEach((level, i) => {
                this.downPass.uniforms.uMap.value = map.texture;
                this.downPass.uniforms.uTexel.value.set(1 / map.width, 1 / map.height);
                this.downPass.uniforms.uFirst.value = i === 0 ? 1 : 0;
                this.pass(this.downPass, level);
                map = level;
            });
            renderer.autoClear = false;
            for (let i = LEVELS - 1; i > 0; i--) {
                const from = this.levels[i];
                this.upPass.uniforms.uMap.value = from.texture;
                this.upPass.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
                this.pass(this.upPass, this.levels[i - 1]);
            }
            renderer.autoClear = true;
        }

        f.uMap.value = source.texture;
        f.uFilm.value = this.look.film;
        f.uExposure.value = this.look.exposure;
        f.uBloom.value = this.look.bloom;
        f.uGrain.value = this.look.grain;
        f.uVignette.value = this.look.vignette;
        f.uFringe.value = this.look.fringe;
        f.uScan.value = this.look.scan;
        f.uVeilColor.value.copy(this.veilColor);
        f.uVeil.value = this.veil;
        f.uTime.value = this.time;
        f.uSpeed.value = Math.min(Math.abs(this.speed), 3);
        this.pass(this.finalPass, null);
    }

    // Machine trop lente : on baisse la définition plutôt que la fluidité
    watch(delta) {
        if (delta > 0.12 || this.settled) return;
        this.pace = this.slow ? this.pace * 0.94 + delta * 0.06 : delta; // durée moyenne d'une image
        this.slow = this.slow * 0.94 + (delta > 0.024 ? 0.06 : 0);
        if (this.slow <= 0.6) return;
        if (this.quality === 1) this.before = this.pace;
        if (this.quality > 0.5) this.quality = Math.max(0.5, this.quality - 0.17);
        else {
            // Quatre fois moins de pixels sans rien gagner : l'écran est bridé, autant rester net
            this.settled = true;
            if (this.pace > this.before * 0.9) this.quality = 1;
        }
        this.slow = 0;
        this.resize();
    }
}
