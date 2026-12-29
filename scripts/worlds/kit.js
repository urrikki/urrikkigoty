// ===== BOÎTE À OUTILS DES MONDES 3D =====
// Un monde est une fonction (w) => { ... } qui remplit w.scene et définit w.frame.
// Pour en ajouter un : un fichier ici, du même nom que l'univers dans scripts/themes.js.
import * as THREE from '../../vendor/three.js';

export { THREE };
export const { lerp, clamp, smoothstep } = THREE.MathUtils;
export const TAU = Math.PI * 2;
export const damp = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));
export const ease = x => x * x * (3 - 2 * x);

// Hasard reproductible : un monde garde le même visage d'une visite à l'autre.
export function seeded(seed = 7) {
    let s = seed;
    return () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
}

// ── Bruit, côté GPU et côté CPU ──
export const NOISE = /* glsl */`
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){
    float s = 0., a = .5;
    for (int i = 0; i < 5; i++){ s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
    return s;
}
vec3 spin(vec3 v, vec3 axis, float a){ return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1. - cos(a)); }
`;

const hash2 = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
};
export function noise2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = ease(x - ix), fy = ease(y - iy);
    return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), fx), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), fx), fy);
}
export function fbm2(x, y, octaves = 5) {
    let sum = 0, amp = 0.5;
    for (let i = 0; i < octaves; i++) {
        sum += amp * noise2(x, y);
        [x, y] = [x * 1.6 - y * 1.2 + 17, x * 1.2 + y * 1.6 + 5];
        amp *= 0.5;
    }
    return sum;
}

// ── Monde ──
export class World {
    constructor(stage, id, palette) {
        this.stage = stage;
        this.id = id;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
        this.colors = Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, new THREE.Color(v)]));
        this.uniforms = {
            uTime: { value: 0 }, uScroll: { value: 0 }, uEnter: { value: 0 }, uAspect: { value: 1 },
            uPointer: { value: new THREE.Vector2() }, uFocus: { value: new THREE.Vector2() }, uPixel: { value: 1 }
        };
        // Réglages d'image, surchargés par chaque monde
        this.fov = 35;
        this.focus = [0.34, 0.02];      // où se place le sujet, écran large (0 = centre, 1 = bord)
        this.focusTall = [0, 0.36];     // idem, écran étroit
        this.look = { film: 1, exposure: 1, bloom: 0.5, grain: 0.05, vignette: 0.35, fringe: 0.0, scan: 0 };
        this.mask = 'encre';            // forme de la transition vers ce monde
        this.veil = 0.86;               // part de la scène cachée derrière le classement, pour la lisibilité
        this.enterTime = 2.2;
        this.frame = () => {};
        this.garbage = [];
    }

    add(...objects) { this.scene.add(...objects); return objects[0]; }

    resize(width, height) {
        const tall = width / height < 0.85;
        const { camera } = this;
        camera.aspect = width / height;
        camera.fov = tall ? Math.min(this.fov * 1.5, 80) : this.fov;
        camera.setViewOffset(width, height, 0, 0, width, height);
        this.uniforms.uAspect.value = width / height;
        this.uniforms.uPixel.value = height;
        this.tall = tall;
        this.center();
    }

    // Amène le sujet à sa place habituelle, ou vers un autre point en le grossissant (k : 0 à 1)
    center(spot = [0, 0], k = 0) {
        const [x, y] = (this.tall ? this.focusTall : this.focus).map((v, i) => v + (spot[i] - v) * k);
        const { view } = this.camera;
        const part = 1 / (1 + 0.6 * k); // part de l'image gardée
        view.width = view.fullWidth * part;
        view.height = view.fullHeight * part;
        view.offsetX = (view.fullWidth - (1 + x) * view.width) / 2;
        view.offsetY = (view.fullHeight - (1 - y) * view.height) / 2;
        this.uniforms.uFocus.value.set(x, y);
    }

    // Place la caméra avec une légère parallaxe sous le pointeur
    aim(x, y, z, tx, ty, tz, drift = 0.35) {
        const p = this.uniforms.uPointer.value;
        this.camera.position.set(x + p.x * drift, y + p.y * drift * 0.6, z);
        this.camera.lookAt(tx, ty, tz);
    }

    dispose() {
        this.scene.traverse(o => {
            o.geometry?.dispose();
            for (const m of [o.material].flat()) {
                if (!m) continue;
                for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
                m.dispose();
            }
            o.dispose?.();
        });
        this.garbage.forEach(g => g.dispose());
    }
}

// Déclare en GLSL les réglages passés en plus par un monde
const glslType = v => (v?.isTexture ? 'sampler2D' : v?.isColor || v?.isVector3 ? 'vec3' : v?.isVector2 ? 'vec2' : v?.isVector4 ? 'vec4' : 'float');
const declare = uniforms => Object.entries(uniforms).map(([name, { value }]) =>
    (Array.isArray(value) ? `uniform ${glslType(value[0])} ${name}[${value.length}];` : `uniform ${glslType(value)} ${name};`)).join(' ');

// Fond plein écran, dessiné derrière tout le reste
export function backdrop(w, fragment, uniforms = {}, tools = '') {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, ...uniforms },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
        fragmentShader: `varying vec2 vUv; uniform float uTime, uScroll, uEnter, uAspect; uniform vec2 uPointer, uFocus; ${declare(uniforms)}
            ${NOISE}
            ${tools}
            void main(){ vec2 uv = vUv; vec2 p = (vUv * 2. - 1. - uFocus) * vec2(uAspect, 1.); vec3 col = vec3(0.); ${fragment} gl_FragColor = vec4(col, 1.); }`,
        depthTest: false, depthWrite: false
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1000;
    w.add(mesh);
    return mesh;
}

// Lumière de studio : des panneaux lumineux qui se reflètent dans le métal
export function studio(w, panels, ambient = '#000000') {
    w.shine = () => {
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(ambient);
        for (const { color, power = 1, at, size, look = [0, 0, 0] } of panels) {
            const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size),
                new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
            panel.position.set(...at);
            panel.lookAt(...look);
            scene.add(panel);
        }
        const target = w.stage.pmrem.fromScene(scene, 0.02, 0.1, 100);
        scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
        w.garbage.push(target);
        w.scene.environment = target.texture;
    };
    w.shine();
}

export function instanced(w, geometry, material, count, place) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
        dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        const color = place(dummy, i);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (color) mesh.setColorAt(i, color);
    }
    mesh.frustumCulled = false;
    w.add(mesh);
    return mesh;
}

// ── Poussières, éclats, lucioles : floues selon leur distance au point net ──
const SHAPES = {
    disque: 'float d = length(q) - .5;',
    eclat: 'q = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * q; vec2 b = abs(q) - vec2(.46 * vSlim, .46); float d = max(b.x, b.y);',
    anneau: 'float d = abs(length(q) - .4) - .05;',
    trait: 'q.x += q.y * uSlant; vec2 b = abs(q) - vec2(.004, .5); float d = max(b.x * 8., b.y);'
};
export function dust(w, { count, box, center = [0, 0, 0], size = 0.1, vary = 0.7, colors, fall = 0, drift = 0.3, shape = 'disque', focus = 8, blur = 0.05, opacity = 1, glow = 1, additive = false, slant = 0, twinkle = 0, seed = 5, order = 5 }) {
    const rnd = seeded(seed);
    const at = new Float32Array(count * 3), misc = new Float32Array(count * 4), tint = new Float32Array(count * 3);
    const palette = colors.map(c => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
        at.set([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], i * 3);
        misc.set([rnd(), rnd(), rnd(), 1 - rnd() * vary], i * 4);
        palette[Math.floor(rnd() * palette.length)].toArray(tint, i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    geometry.setAttribute('aMisc', new THREE.BufferAttribute(misc, 4));
    geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
    const uniforms = {
        ...w.uniforms, uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3(...center) },
        uSize: { value: size }, uFall: { value: fall }, uDrift: { value: drift }, uSharp: { value: focus }, uBlur: { value: blur },
        uOpacity: { value: opacity }, uGlow: { value: glow }, uSlant: { value: slant }, uTwinkle: { value: twinkle }, uShift: { value: new THREE.Vector3() }
    };
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: `attribute vec4 aMisc; attribute vec3 aTint; varying vec3 vTint; varying float vTurn, vSlim, vSoft, vAlpha;
            uniform float uTime, uSize, uFall, uDrift, uPixel, uSharp, uBlur, uTwinkle; uniform vec3 uBox, uCenter, uShift;
            void main(){
                vec3 p = position * uBox + uShift;
                float t = uTime;
                p.y -= t * uFall * (.5 + aMisc.x);
                p.x += sin(t * (.3 + aMisc.y) + aMisc.z * 40.) * uDrift;
                p.z += cos(t * (.25 + aMisc.x) + aMisc.y * 40.) * uDrift;
                p = mod(p + uBox * .5, uBox) - uBox * .5 + uCenter;
                vec4 mv = modelViewMatrix * vec4(p, 1.);
                float depth = max(-mv.z, .05);
                vSoft = clamp(abs(depth - uSharp) * uBlur, .02, .5);
                gl_PointSize = min(uSize * aMisc.w * (1. + vSoft * 2.) * uPixel * projectionMatrix[1][1] / depth * .5, 420.);
                gl_Position = projectionMatrix * mv;
                vTint = aTint; vTurn = t * (.4 + aMisc.y * 1.6) + aMisc.z * 30.; vSlim = .25 + .6 * abs(sin(t * (.5 + aMisc.x) + aMisc.y * 20.));
                vec3 edge = smoothstep(vec3(.5), vec3(.42), abs(p - uCenter) / uBox);
                vAlpha = edge.y * edge.z * smoothstep(.1, 1.2, depth) * mix(1., .35 + .65 * sin(t * (1. + aMisc.x * 2.) + aMisc.y * 50.), uTwinkle);
            }`,
        fragmentShader: `varying vec3 vTint; varying float vTurn, vSlim, vSoft, vAlpha; uniform float uOpacity, uGlow, uSlant;
            void main(){
                vec2 q = (gl_PointCoord - .5) * (1. + vSoft * 2.);
                ${SHAPES[shape]}
                float a = smoothstep(vSoft, -vSoft, d) / (1. + vSoft * 5.);
                a *= vAlpha * uOpacity * smoothstep(.5, .46, max(abs(gl_PointCoord.x - .5), abs(gl_PointCoord.y - .5)));
                if (a < .003) discard;
                gl_FragColor = vec4(vTint * uGlow, a);
            }`
    }));
    points.frustumCulled = false;
    points.renderOrder = order;
    w.add(points);
    return points;
}

// ── Objets qui volent en éclats ──
// parts : [{ position: nombres (triangles), center, group }]. uBurst va de 0 (assemblé) à 1 (dispersé).
export function shardGeometry(parts, seed = 3) {
    const rnd = seeded(seed);
    const total = parts.reduce((n, p) => n + p.position.length, 0);
    const position = new Float32Array(total), center = new Float32Array(total), bary = new Float32Array(total);
    const chance = new Float32Array((total / 3) * 4), kind = new Float32Array(total / 3);
    let at = 0;
    for (const part of parts) {
        const s = [rnd(), rnd(), rnd(), part.delay ?? rnd()];
        position.set(part.position, at);
        for (let v = 0; v < part.position.length / 3; v++) {
            center.set(part.center, at + v * 3);
            bary.set([v % 3 === 0 ? 1 : 0, v % 3 === 1 ? 1 : 0, v % 3 === 2 ? 1 : 0], at + v * 3);
            chance.set(s, (at / 3 + v) * 4);
            kind[at / 3 + v] = part.kind ?? 0;
        }
        at += part.position.length;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('aCenter', new THREE.BufferAttribute(center, 3));
    geometry.setAttribute('aBary', new THREE.BufferAttribute(bary, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(chance, 4));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
    geometry.computeVertexNormals();
    return geometry;
}

let serial = 0;
const ownProgram = material => { const key = `monde-${++serial}`; material.customProgramCacheKey = () => key; };

export function shardMaterial(material, w, { burst, path, edge = 0.0, edgeColor = '#ffffff', fragment = '' }) {
    material.flatShading = true;
    material.side = THREE.DoubleSide;
    ownProgram(material); // sans clé à lui, Three.js réutiliserait le programme d'un autre monde
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { uBurst: burst, uTime: w.uniforms.uTime, uEdge: { value: edge }, uEdgeColor: { value: new THREE.Color(edgeColor) } });
        shader.vertexShader = `attribute vec3 aCenter, aBary; attribute vec4 aSeed; attribute float aKind;
            uniform float uBurst, uTime; varying vec3 vBary; varying float vKind, vK; varying vec3 vRest; ${NOISE}
            ${shader.vertexShader.replace('#include <begin_vertex>', `
                vBary = aBary; vKind = aKind; vRest = position;
                float k = clamp(uBurst * 1.7 - aSeed.w * .7, 0., 1.);
                vK = k;
                vec3 axis = normalize(aSeed.xyz * 2. - 1. + .001);
                vec3 local = spin(position - aCenter, axis, k * (3. + aSeed.x * 9.));
                vec3 away = vec3(0.);
                ${path}
                vec3 transformed = aCenter + local * (1. - k * .35) + away;`)}`;
        shader.fragmentShader = `varying vec3 vBary; varying float vKind, vK; varying vec3 vRest; uniform float uEdge, uTime; uniform vec3 uEdgeColor; ${NOISE}
            ${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
                vec3 wd = fwidth(vBary);
                vec3 near = smoothstep(vec3(0.), wd * 1.4, vBary);
                float line = 1. - min(near.x, min(near.y, near.z));
                diffuseColor.rgb = mix(diffuseColor.rgb, uEdgeColor, line * uEdge);
                ${fragment}`)}`;
    };
    return material;
}

// Retouche un matériau éclairé. vertex déplace `transformed` ; color modifie `diffuseColor` ;
// light ajoute à `totalEmissiveRadiance`. vAt et vFace : position et normale dans le monde.
// head : déclarations communes ; tools : fonctions du seul fragment shader (fwidth y est permis).
export function patch(material, w, { uniforms = {}, head = '', tools = '', vertex = '', color = '', light = '' }) {
    ownProgram(material);
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, w.uniforms, uniforms);
        const shared = `uniform float uTime, uScroll, uEnter; uniform vec2 uPointer; varying vec3 vAt, vFace; ${declare(uniforms)} ${NOISE}\n${head}\n`;
        shader.vertexShader = shared + shader.vertexShader
            .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
            .replace('#include <project_vertex>', `#include <project_vertex>
                vec4 place4 = vec4(transformed, 1.); vec3 face3 = objectNormal;
                #ifdef USE_INSTANCING
                place4 = instanceMatrix * place4; face3 = mat3(instanceMatrix) * face3;
                #endif
                vAt = (modelMatrix * place4).xyz; vFace = normalize(mat3(modelMatrix) * face3);`);
        shader.fragmentShader = `${shared}${tools}\n` + shader.fragmentShader
            .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${light}`);
    };
    return material;
}

// Volume à facettes : une pile d'anneaux [y, largeur, avant, arrière, décalage x, décalage z].
// Un anneau sur deux est tourné d'un demi-pas : les facettes forment des losanges.
export function loft(rings, sides = 8) {
    const rows = rings.map(([y, wide, front, back, dx = 0, dz = 0], r) => Array.from({ length: sides }, (_, i) => {
        const a = ((i + (r % 2) / 2) / sides) * TAU;
        const z = Math.cos(a);
        return [Math.sin(a) * wide + dx, y, z * (z > 0 ? front : back) + dz];
    }));
    const triangles = [];
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) {
        const [low, high] = [rows[r], rows[r + 1]];
        const next = (i + 1) % sides, prev = (i + sides - 1) % sides;
        if (r % 2) triangles.push([low[prev], low[i], high[i]], [high[i], low[i], high[next]]);
        else triangles.push([low[i], low[next], high[i]], [high[prev], low[i], high[i]]);
    }
    return triangles;
}

// Membre à facettes entre deux points
export function limb(points, radii, sides = 6) {
    const rows = points.map((p, i) => {
        const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
        const axis = new THREE.Vector3(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
        const u = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
        const v = axis.clone().cross(u);
        return Array.from({ length: sides }, (_, k) => {
            const a = (k / sides) * TAU;
            return new THREE.Vector3(...p).addScaledVector(u, Math.cos(a) * radii[i]).addScaledVector(v, Math.sin(a) * radii[i]).toArray();
        });
    });
    const out = [];
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < sides; k++) {
        const j = (k + 1) % sides;
        const [a, b, c, d] = [rows[r][k], rows[r][j], rows[r + 1][j], rows[r + 1][k]];
        if ((k + r) % 2) out.push([a, b, c], [a, c, d]);
        else out.push([a, b, d], [b, c, d]);
    }
    return out;
}

// Géométrie simple à partir de triangles
export function facets(triangles) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(triangles.flat(2)), 3));
    geometry.computeVertexNormals();
    return geometry;
}

// Plusieurs volumes en un seul objet : [géométrie, matrice, couleur]
export function fuse(parts) {
    const merged = THREE.mergeGeometries(parts.map(([geometry, matrix, color = '#ffffff']) => {
        const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        if (matrix) g.applyMatrix4(matrix);
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        const c = new THREE.Color(color), n = g.attributes.position.count, tint = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) c.toArray(tint, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
        return g;
    }));
    parts.forEach(([g]) => g.dispose());
    return merged;
}

export const trianglePart = (triangle, extra) => ({
    position: triangle.flat(),
    center: [0, 1, 2].map(k => (triangle[0][k] + triangle[1][k] + triangle[2][k]) / 3),
    ...extra
});

export function geometryPart(geometry, matrix, extra) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    g.computeBoundingBox();
    return { position: Array.from(g.attributes.position.array), center: g.boundingBox.getCenter(new THREE.Vector3()).toArray(), ...extra };
}

export const place = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// Relief : une grille plane déplacée par une fonction hauteur(x, z)
export function terrain(size, cells, height) {
    const geometry = new THREE.PlaneGeometry(size[0], size[1], cells[0], cells[1]).rotateX(-Math.PI / 2);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    geometry.computeVertexNormals();
    return geometry;
}

// Texture dessinée au canvas 2D
export function drawn(w, width, height, draw, { mip = true } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.generateMipmaps = mip;
    if (!mip) texture.minFilter = THREE.LinearFilter;
    w.garbage.push(texture);
    return texture;
}

// Faisceau de lumière : un cône dont les bords s'effacent
export function beam(w, { color, power = 1, length, radius, tip = 0.05, order = 3 }) {
    const geometry = new THREE.CylinderGeometry(tip, radius, length, 48, 1, true).translate(0, -length / 2, 0);
    const material = new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, uColor: { value: new THREE.Color(color) }, uPower: { value: power } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uColor; uniform float uPower, uTime; ${NOISE}
            void main(){
                float rim = pow(abs(dot(normalize(vN), normalize(vV))), 2.4);
                float fade = smoothstep(0., .9, vUv.y) * smoothstep(1., .94, vUv.y);
                float smoke = .65 + .5 * fbm(vec2(vUv.x * 7., vUv.y * 2.2 + uTime * .06));
                gl_FragColor = vec4(uColor * uPower, rim * fade * smoke);
            }`
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    w.add(mesh);
    return mesh;
}

// Halo lumineux toujours face à la caméra
export function glow(w, { color, size, at = [0, 0, 0], power = 1, order = 6, parent = w.scene }) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uSize: { value: size } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; uniform float uSize; void main(){ vUv = uv * 2. - 1.; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying vec2 vUv; uniform vec3 uColor; uniform float uPower; void main(){ float a = max(0., 1. - length(vUv)); gl_FragColor = vec4(uColor * uPower, a * a * a); }'
    }));
    mesh.position.set(...at);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
}

// Nappe de brume ou de fumée
export function mist(w, { color, at, size, opacity = 0.6, scale = 1.6, speed = 0.02, order = 4, seed = 0, edge = 0.3 }) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.ShaderMaterial({
        uniforms: { ...w.uniforms, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity, uTime; ${NOISE}
            void main(){
                vec2 p = vUv * vec2(${(size[0] / size[1]).toFixed(3)}, 1.) * ${scale.toFixed(3)} + ${seed.toFixed(3)};
                float drift = uTime * ${speed.toFixed(4)};
                float f = fbm(p + vec2(drift, 0.));
                f = fbm(p + f * 1.3 - vec2(drift * .6, drift * .2));
                vec2 e = smoothstep(vec2(0.), vec2(${edge.toFixed(3)}), vUv) * smoothstep(vec2(1.), vec2(${(1 - edge).toFixed(3)}), vUv);
                gl_FragColor = vec4(uColor, smoothstep(.22, .72, f) * e.x * e.y * uOpacity);
            }`
    }));
    mesh.position.set(...at);
    mesh.renderOrder = order;
    w.add(mesh);
    return mesh;
}

// Nuée : oiseaux, chauves-souris, poissons qui tournent autour d'un centre
export function flock(w, { count, color, size = 1, center = [0, 0, 0], radius = [4, 9], height = 3, speed = 0.3, flap = 9, lift = 0.6, fog = color, near = 10, far = 60, seed = 4, order = 2 }) {
    const half = [[0.06, 0, 0.18], [0.55, 0, 0.12], [0.44, 0, -0.2], [0.06, 0, 0.18], [0.44, 0, -0.2], [0.05, 0, -0.16], [0.55, 0, 0.12], [1, 0, -0.24], [0.44, 0, -0.2], [0, 0.02, 0.42], [0.07, 0, 0.1], [0, 0, -0.5]];
    const points = [...half, ...half.map(([x, y, z]) => [-x, y, z])];
    const rnd = seeded(seed);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.flat()), 3));
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, rnd)), 4));
    geometry.instanceCount = count;
    const uniforms = {
        ...w.uniforms, uColor: { value: new THREE.Color(color) }, uFog: { value: new THREE.Color(fog) }, uRange: { value: new THREE.Vector2(near, far) },
        uCenter: { value: new THREE.Vector3(...center) }, uRadius: { value: new THREE.Vector2(...radius) }, uShape: { value: new THREE.Vector4(size, height, speed, flap) }, uLift: { value: lift }
    };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 aSeed; uniform float uTime, uLift; uniform vec3 uCenter; uniform vec2 uRadius; uniform vec4 uShape; varying float vDepth;
            void main(){
                float a = uTime * uShape.z * (.6 + aSeed.x * .8) + aSeed.y * 6.283;
                float r = mix(uRadius.x, uRadius.y, aSeed.z);
                vec3 c = uCenter + vec3(cos(a) * r, (aSeed.w - .5) * uShape.y + sin(uTime * .8 + aSeed.x * 20.) * .3, sin(a) * r);
                vec3 ahead = vec3(-sin(a), 0., cos(a)); vec3 inward = vec3(-cos(a), 0., -sin(a));
                vec3 up = normalize(vec3(0., 1., 0.) + inward * .45); vec3 side = cross(up, ahead);
                float wing = abs(position.x), beat = sin(uTime * uShape.w * (.8 + aSeed.y * .4) + aSeed.z * 20.);
                float y = position.y + (beat * wing + beat * max(0., wing - .5) * .7) * uLift;
                vec3 at = c + (side * position.x + up * y + ahead * position.z) * uShape.x * (.6 + aSeed.w * .8);
                vec4 mv = modelViewMatrix * vec4(at, 1.); vDepth = -mv.z; gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: 'uniform vec3 uColor, uFog; uniform vec2 uRange; varying float vDepth; void main(){ gl_FragColor = vec4(mix(uColor, uFog, smoothstep(uRange.x, uRange.y, vDepth)), 1.); }'
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    w.add(mesh);
    return mesh;
}

// Gerbe d'étincelles ou de fusées : chaque trait part de uFrom, suit sa course, retombe et recommence
export function spray(w, { count, from = [0, 0, 0], speed, spread, gravity = 4, life = 1, size = 0.05, streak = 0.05, colors, glow: power = 3, order = 7, seed = 6 }) {
    const rnd = seeded(seed), palette = colors.map(c => new THREE.Color(c));
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    const scatter = (size, make) => new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, make).flat()), size);
    geometry.setAttribute('aDir', scatter(3, () => [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]));
    geometry.setAttribute('aSeed', scatter(2, () => [rnd(), rnd()]));
    geometry.setAttribute('aTint', scatter(3, () => palette[Math.floor(rnd() * palette.length)].toArray()));
    geometry.instanceCount = count;
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: {
            ...w.uniforms, uFrom: { value: new THREE.Vector3(...from) }, uSpeed: { value: new THREE.Vector3(...speed) }, uSpread: { value: new THREE.Vector3(...spread) },
            uGravity: { value: gravity }, uLife: { value: life }, uSize: { value: size }, uStreak: { value: streak }, uAmount: { value: 1 }, uGlow: { value: power }
        },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `attribute vec3 aDir, aTint; attribute vec2 aSeed; varying vec3 vTint; varying vec2 vQ; varying float vA;
            uniform vec3 uFrom, uSpeed, uSpread; uniform float uTime, uGravity, uLife, uSize, uStreak, uAmount;
            vec3 at(float a){ return uFrom + (uSpeed + aDir * uSpread) * a - vec3(0., .5 * uGravity * a * a, 0.); }
            void main(){
                float age = fract(uTime / uLife * (.7 + aSeed.x * .6) + aSeed.y), a = age * uLife;
                vec4 head = modelViewMatrix * vec4(at(a), 1.), tail = modelViewMatrix * vec4(at(max(0., a - uStreak)), 1.);
                vec2 d = head.xy - tail.xy; d = length(d) > 1e-4 ? normalize(d) : vec2(0., 1.);
                vec4 mv = mix(tail, head, position.y); mv.xy += (vec2(-d.y, d.x) * position.x + d * (position.y - .5)) * uSize * (.4 + aSeed.x);
                vTint = aTint; vQ = position.xy; vA = (1. - age) * smoothstep(0., .06, age) * step(aSeed.y, uAmount);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: 'varying vec3 vTint; varying vec2 vQ; varying float vA; uniform float uGlow; void main(){ float a = (1. - abs(vQ.x) * 2.) * smoothstep(0., .8, vQ.y) * smoothstep(1., .92, vQ.y); gl_FragColor = vec4(vTint * uGlow, a * vA); }'
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    w.add(mesh);
    return mesh;
}

// Hélicoptère à facettes, nez vers +z : [corps, rotor, rotor de queue]
export function chopper({ hull, dark, glass }) {
    const lie = place(0, 0, 0, Math.PI / 2);
    const fin = [[0, 0.4, -4.5], [0, 1.75, -5.5], [0, 1.75, -5.1], [0, 0.6, -5.3]];
    const sheet = ([a, b, c, d]) => [[a, b, c], [a, d, b], [c, b, a], [b, d, a]];
    const body = fuse([
        [facets(loft([[-1.8, 0.3, 0.2, 0.5], [-1.2, 0.76, 0.62, 0.74], [0, 0.92, 0.74, 0.88], [1.1, 0.88, 0.72, 0.82], [1.8, 0.68, 0.62, 0.46], [2.25, 0.38, 0.44, 0.12], [2.42, 0.05, 0.2, 0]], 10)), lie, hull],
        [facets(limb([[0, 0.4, -1.4], [0, 0.46, -3.2], [0, 0.56, -5.1]], [0.44, 0.24, 0.13], 8)), null, hull],
        [facets(sheet(fin)), null, hull], [new THREE.BoxGeometry(2, 0.06, 0.42), place(0, 0.56, -4.6), hull],
        ...[-1, 1].flatMap(i => [
            [new THREE.CylinderGeometry(0.24, 0.28, 2, 8), place(i * 0.4, 1.02, -0.2, Math.PI / 2), hull], [new THREE.BoxGeometry(0.05, 0.86, 1.15), place(i * 0.9, 0.02, 0.05), dark],
            [new THREE.BoxGeometry(0.06, 0.4, 0.6), place(i * 0.72, 0.3, 1.35, 0, i * -0.32), glass], [new THREE.BoxGeometry(0.46, 0.42, 0.05), place(i * 0.26, 0.3, 1.86, -0.62, i * 0.2), glass],
            [new THREE.CylinderGeometry(0.05, 0.05, 0.75, 5), place(i * 0.72, -0.72, 0.95, 0, 0, i * 0.5), dark], [new THREE.CylinderGeometry(0.2, 0.2, 0.14, 10), place(i * 0.88, -0.98, 0.95, 0, 0, Math.PI / 2), dark]
        ]),
        [new THREE.CylinderGeometry(0.08, 0.13, 0.6, 6), place(0, 1.35, 0), dark]
    ]);
    const rotor = fuse([[new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8), place(0, 1.62, 0), dark], ...[0, 1, 2, 3].map(i => [new THREE.BoxGeometry(4.6, 0.04, 0.26), place(Math.cos(i * TAU / 4) * 2.3, 1.64, -Math.sin(i * TAU / 4) * 2.3, 0, i * TAU / 4), dark])]);
    const tail = fuse([0, 1].map(i => [new THREE.BoxGeometry(0.04, 1.5, 0.13), place(0, 0, 0, i * Math.PI / 2), dark]));
    return [body, rotor, tail];
}
