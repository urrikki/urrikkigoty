// Assassin's Creed : l'Animus. Une ville blanche se construit triangle par triangle dans le vide.
// Au défilement, saut de l'ange depuis la poutre.
import { THREE, TAU, seeded, ease, lerp, smoothstep, backdrop, dust, flock, facets, fuse, loft, limb, trianglePart, shardGeometry, shardMaterial, patch, place } from './kit.js';

const toTriangles = (geometry, matrix) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    const a = g.attributes.position.array, out = [];
    for (let i = 0; i < a.length; i += 9) out.push([[a[i], a[i + 1], a[i + 2]], [a[i + 3], a[i + 4], a[i + 5]], [a[i + 6], a[i + 7], a[i + 8]]]);
    return out;
};

function city() {
    const rnd = seeded(33);
    const parts = [];
    const put = (geometry, matrix, delay) => toTriangles(geometry, matrix).forEach(t => parts.push(trianglePart(t, { delay: Math.min(1, delay + rnd() * 0.22) })));
    const house = (x, z, wide, deep, tall, kind) => {
        const delay = Math.min(0.78, Math.hypot(x, z) / 62);
        put(new THREE.BoxGeometry(wide, tall, deep, 1, Math.max(1, Math.round(tall / 3)), 1), place(x, tall / 2, z), delay);
        if (kind === 0) put(new THREE.ConeGeometry(Math.max(wide, deep) * 0.76, 1.5, 4), place(x, tall + 0.75, z, 0, Math.PI / 4), delay + 0.05);
        if (kind === 1) { put(new THREE.BoxGeometry(wide * 1.08, 0.3, deep * 1.08), place(x, tall + 0.15, z), delay + 0.05); put(new THREE.BoxGeometry(wide * 0.4, 1, deep * 0.4), place(x + wide * 0.2, tall + 0.8, z), delay + 0.08); }
        if (kind === 2) { put(new THREE.CylinderGeometry(wide * 0.36, wide * 0.36, 1.4, 8), place(x, tall + 0.7, z), delay + 0.05); put(new THREE.SphereGeometry(wide * 0.42, 8, 4, 0, TAU, 0, Math.PI / 2), place(x, tall + 1.4, z, 0, 0, 0, 1, 1.25, 1), delay + 0.08); }
        if (kind === 3) {
            put(new THREE.BoxGeometry(wide * 1.2, 0.35, deep * 1.2), place(x, tall, z), delay + 0.04);
            for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(new THREE.BoxGeometry(wide * 0.18, 2.4, deep * 0.18), place(x + i * wide * 0.4, tall + 1.3, z + j * deep * 0.4), delay + 0.06);
            put(new THREE.ConeGeometry(wide * 0.86, 4.6, 4), place(x, tall + 4.8, z, 0, Math.PI / 4), delay + 0.1);
        }
    };
    for (let i = -8; i <= 8; i++) for (let j = -11; j <= 3; j++) {
        const x = i * 4.6 + (rnd() - 0.5) * 1.4, z = j * 4.6 + (rnd() - 0.5) * 1.4;
        if (Math.hypot(x - 3.2, z - 3) < 5.2 || rnd() < 0.12) continue;
        const tower = rnd() > 0.93;
        house(x, z, tower ? 2.2 : 2.6 + rnd() * 1.6, tower ? 2.2 : 2.6 + rnd() * 1.6, tower ? 12 + rnd() * 7 : 2.4 + rnd() ** 2 * 6.5, tower ? 3 : Math.floor(rnd() * 3));
    }
    house(-10, -26, 8, 11, 10, 2);
    house(-10, -18.5, 2.4, 2.4, 19, 3);
    return shardGeometry(parts, 8);
}

// L'aigle : corps, tête blanche, ailes à grandes plumes
function eagle() {
    const both = list => list.flatMap(([a, b, c]) => [[a, b, c], [c, b, a]]);
    const wing = side => {
        const at = ([x, y, z]) => [side * x, y, z];
        const [front, wrist, back, elbow] = [[0.08, 0.04, 0.3], [0.8, 0.1, 0.36], [0.08, 0.02, -0.26], [0.86, 0.05, -0.32]].map(at);
        const plumes = [[[1.86, 0.06, 0.16], [1.34, 0.08, 0.04]], [[1.84, 0.05, -0.04], [1.26, 0.07, -0.1]], [[1.72, 0.05, -0.24], [1.12, 0.06, -0.22]], [[1.5, 0.04, -0.42], [0.86, 0.05, -0.32]]].map(pair => pair.map(at));
        return both([[front, wrist, elbow], [front, elbow, back], ...plumes.map(([tip, notch]) => [wrist, tip, notch])]);
    };
    return fuse([
        [facets(limb([[0, 0, -0.55], [0, 0.02, -0.1], [0, 0.05, 0.35], [0, 0.08, 0.6]], [0.05, 0.14, 0.12, 0.07], 6)), null, '#3A302A'],
        [facets(limb([[0, 0.08, 0.52], [0, 0.11, 0.72], [0, 0.06, 0.84]], [0.08, 0.075, 0.01], 6)), null, '#FFFFFF'],
        [facets(both([[[0.02, 0, -0.4], [-0.3, 0, -0.98], [0.3, 0, -0.98]]])), null, '#F4F6F7'],
        [facets([...wing(1), ...wing(-1)]), null, '#4A3D34']
    ]);
}

// La tour du saut, sa poutre, et la silhouette encapuchonnée
function perch() {
    const pale = '#E9EEF1', wood = '#6A5A4C', cloth = '#F7F8F8', red = '#B3121D', dark = '#2A2F35';
    const body = loft([[0, 0.3, 0.26, 0.36], [0.35, 0.27, 0.22, 0.3], [0.66, 0.2, 0.17, 0.18], [0.74, 0.2, 0.17, 0.17], [1.04, 0.29, 0.19, 0.18], [1.24, 0.3, 0.15, 0.17], [1.33, 0.12, 0.1, 0.12]], 10);
    // Capuche en pointe : le visage reste dans l'ombre
    const hood = loft([[1.26, 0.17, 0.13, 0.17], [1.38, 0.18, 0.12, 0.19], [1.5, 0.165, 0.13, 0.18], [1.61, 0.12, 0.17, 0.13], [1.68, 0.05, 0.23, 0.05], [1.7, 0.004, 0.25, 0.004]], 10);
    const cape = side => { const at = ([x, y, z]) => [side * x, y, z]; const [q, r, t, u] = [[0.04, 1.3, -0.16], [0.34, 1.22, -0.14], [0.5, 0.12, -0.42], [0.02, 0.02, -0.5]].map(at); return [[q, r, t], [q, t, u], [t, r, q], [u, t, q]]; };
    return fuse([
        [new THREE.BoxGeometry(2.7, 30, 2.7), place(0, -15.3, -2.2), pale], [new THREE.BoxGeometry(3.2, 0.4, 3.2), place(0, -0.4, -2.2), '#F6F8F9'],
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [new THREE.BoxGeometry(0.34, 2.6, 0.34), place(i * 1.25, 1.1, -2.2 + j * 1.25), pale]),
        [new THREE.ConeGeometry(2.5, 3.4, 4), place(0, 4.1, -2.2, 0, Math.PI / 4), '#D5DDE2'],
        [new THREE.BoxGeometry(0.3, 0.2, 4.4), place(0, -0.1, 1), wood],
        [facets(body), place(0, 0, 2.75), cloth], [facets(hood), place(0, 0, 2.75), cloth],
        [new THREE.SphereGeometry(0.1, 8, 6), place(0, 1.42, 2.83, 0, 0, 0, 1, 1.1, 0.7), dark], [facets([...cape(1), ...cape(-1)]), place(0, 0, 2.75), '#DDE3E7'],
        [new THREE.CylinderGeometry(0.245, 0.25, 0.11, 9), place(0, 0.66, 2.75), red], [new THREE.BoxGeometry(0.13, 0.62, 0.03), place(0.05, 0.35, 3.05, 0.08), red], [new THREE.BoxGeometry(0.1, 0.5, 0.03), place(-0.07, 0.4, 3.04, 0.1, 0, 0.08), red],
        [facets(limb([[-0.27, 1.17, 0], [-0.62, 1.12, 0.03], [-0.98, 1.24, 0.1]], [0.105, 0.085, 0.055])), place(0, 0, 2.75), cloth],
        [facets(limb([[0.27, 1.17, 0], [0.62, 1.12, 0.03], [0.98, 1.24, 0.1]], [0.105, 0.085, 0.055])), place(0, 0, 2.75), cloth]
    ]);
}

// La place, vue d'en haut pendant la chute : charrette de foin et étals
function market() {
    const rnd = seeded(5), wood = '#7A6652', straw = '#D9B45E', red = '#B3121D', pale = '#F2F5F7';
    const parts = [
        [new THREE.BoxGeometry(2.6, 0.5, 1.7), place(0, 0.7, 0), wood], [new THREE.BoxGeometry(0.14, 0.14, 2.2), place(0.6, 0.75, 1.8), wood], [new THREE.BoxGeometry(0.14, 0.14, 2.2), place(-0.6, 0.75, 1.8), wood],
        ...[-1, 1].map(i => [new THREE.CylinderGeometry(0.62, 0.62, 0.14, 12), place(i * 1.42, 0.62, 0, 0, 0, Math.PI / 2), wood]),
        [new THREE.IcosahedronGeometry(1, 1), place(0, 1.1, 0, 0, 0.4, 0, 1.35, 0.62, 0.95), straw], [new THREE.IcosahedronGeometry(0.7, 1), place(0.6, 1.4, 0.1, 0.4), straw], [new THREE.IcosahedronGeometry(0.6, 1), place(-0.6, 1.35, -0.1, 0.9), straw]
    ];
    [[-5.4, -1.6], [-4.6, 2.6], [4.8, 3.4], [3.6, -3.4], [-1.6, -4.4], [1.2, 5.2]].forEach(([x, z], i) => {
        const turn = rnd() * 3;
        parts.push([new THREE.BoxGeometry(2, 0.12, 1.5), place(x, 1.9, z, 0.2, turn), i % 2 ? pale : red], [new THREE.BoxGeometry(1.7, 0.7, 0.8), place(x, 0.4, z, 0, turn), wood]);
    });
    for (let i = 0; i < 26; i++) parts.push([new THREE.ConeGeometry(0.2, 1.1, 6), place((rnd() - 0.5) * 15, 0.55, (rnd() - 0.5) * 13), ['#9AA8B3', '#C6CFD6', '#7D8B96'][i % 3]]);
    return fuse(parts);
}

export default function animus(w) {
    w.fov = 40;
    w.focus = [0.44, 0.02];
    w.focusTall = [0, 0.3];
    w.mask = 'eclats';
    w.enterTime = 3.2;
    w.look = { film: 0, exposure: 1, bloom: 0, grain: 0.03, vignette: 0.12, fringe: 0.006, scan: 0 };
    w.veil = 0.9;
    const page = w.colors.bg;
    w.scene.fog = new THREE.Fog(page, 24, 78);

    backdrop(w, /* glsl */`
        col = mix(uPage * .93, uPage * 1.06, smoothstep(-1., .7, p.y));
        vec2 g = p * 7. + vec2(uTime * .05, uScroll * 5.); vec2 q = abs(fract(g) - .5);
        float cross = step(q.x, .012) * step(q.y, .1) + step(q.y, .012) * step(q.x, .1);
        col -= vec3(.1, .07, .05) * cross * smoothstep(.1, .9, noise(floor(g) * .37 + uTime * .1)) * .6;
        float bar = step(.86, noise(vec2(floor(p.y * 46.), floor(uTime * 2.5) + 3.))) * step(noise(vec2(floor(p.y * 46.) + 9., floor(uTime * 2.5))), fract(p.x * .5 + uTime * .1));
        col -= vec3(.05, .035, .025) * bar * smoothstep(.2, 1., p.y);`, { uPage: { value: page } });

    w.add(new THREE.HemisphereLight('#ffffff', '#B9C6D0', 2.2));
    const sun = new THREE.DirectionalLight('#FFF7EC', 1.7); sun.position.set(-9, 14, 8);
    w.add(sun);

    const burst = { value: 1 };
    const town = new THREE.Mesh(city(), shardMaterial(new THREE.MeshLambertMaterial({ color: '#E6EBEF' }), w, {
        burst, edge: 0.34, edgeColor: '#8FA3B2',
        path: `away = vec3((aSeed.x - .5) * 7., 9. + aSeed.y * 26., (aSeed.z - .5) * 7.) * k * k;`,
        fragment: `vec2 c = vec2(abs(normalize(cross(dFdx(vRest), dFdy(vRest))).x) > .5 ? vRest.z : vRest.x, vRest.y);
            vec2 q = fract(c * vec2(1.05, .62)) - .5; float hole = step(abs(q.x), .16) * step(abs(q.y), .24) * step(.35, hash(floor(c * vec2(1.05, .62)))) * smoothstep(.9, .3, fwidth(c.x * 1.05));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .57), hole * .55 * (1. - vK));`
    }));
    town.frustumCulled = false;
    town.position.y = -17;
    w.add(town);

    const tower = new THREE.Mesh(perch(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    tower.position.set(1.2, 0, 1);
    tower.rotation.y = -0.62;
    w.add(tower);

    const plaza = new THREE.Mesh(market(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    plaza.position.set(-1.4, -17, 5.2);
    w.add(plaza);

    const grid = new THREE.GridHelper(220, 90, '#B7C4CE', '#CBD5DC');
    grid.position.y = -17;
    w.add(grid);

    const hunter = new THREE.Mesh(eagle(), patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), w, { vertex: 'transformed.y += (sin(uTime * 2.6) * .13 + .05) * position.x * position.x;' }));
    hunter.scale.setScalar(1.15);
    w.add(hunter);
    flock(w, { count: 26, color: '#7D8B96', fog: page, size: 0.4, center: [-4, -5, -16], radius: [5, 18], height: 8, speed: 0.3, flap: 11, near: 14, far: 60, seed: 12 });
    dust(w, { count: 260, box: [34, 24, 26], center: [0, 0, 0], size: 0.13, colors: ['#9FB1BE', '#C3CFD8', '#B3121D'], fall: -0.35, drift: 0.2, shape: 'eclat', focus: 14, blur: 0.05, opacity: 0.8, seed: 17 });

    w.frame = ({ t, s, enter }) => {
        burst.value = Math.max(1 - ease(Math.min(1, enter * 1.08)), smoothstep(s, 0.8, 1) * 0.5);
        tower.rotation.x = Math.sin(t * 0.7) * 0.004;
        const around = t * 0.3 + 2.2;
        hunter.position.set(-1.2 + Math.cos(around) * 4.6, 4.5 + Math.sin(t * 0.5) * 0.4, -3 + Math.sin(around) * 5);
        hunter.rotation.set(0.1, -around, 0.42, 'YXZ');
        // Le regard bascule vers le vide, puis la chute vers la charrette
        const lean = ease(Math.min(1, s / 0.4)), fall = Math.max(0, (s - 0.26) / 0.74) ** 2;
        w.aim(lerp(-1.6, -1.5, lean), lerp(3.1, 5.2, lean) - fall * 17.4, lerp(w.tall ? 13.5 : 11.2, 8.2, lean) - fall * 0.6,
            lerp(0.2, -1.4, lean), lerp(0.5, -17, lean), lerp(0, 5, lean), 0.5);
        w.camera.rotateZ(fall * 0.5 * Math.sin(s * 3));
    };
}
