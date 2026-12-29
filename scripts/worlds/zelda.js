// The Legend of Zelda : une clairière, une épée dans la pierre, trois triangles d'or.
// Au défilement, on marche vers la lumière.
import { THREE, TAU, seeded, ease, lerp, noise2, backdrop, studio, dust, beam, glow, mist, instanced, fuse, patch, place } from './kit.js';

const ground = (x, z) => noise2(x * 0.18 + 9, z * 0.18) * 1.3 + noise2(x * 0.6, z * 0.6 + 3) * 0.22 - 0.75 - Math.exp(-(x * x + z * z) * 0.06) * 0.35;

function trunk(rnd) {
    const g = new THREE.CylinderGeometry(0.62, 1, 1, 12, 16, true).translate(0, 0.5, 0);
    const p = g.attributes.position, off = rnd() * 50;
    for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const a = Math.atan2(x, z);
        const root = Math.exp(-y * 15) * (0.75 + 0.75 * Math.cos(a * 5 + off));
        const r = 1 + root + (noise2(Math.cos(a) * 2.4 + off, Math.sin(a) * 2.4 + y * 9) - 0.5) * 0.4;
        p.setXYZ(i, x * r + Math.sin(y * 4 + off) * 0.18, y, z * r + Math.cos(y * 3 + off) * 0.18);
    }
    g.computeVertexNormals();
    return g;
}

const prism = (points, depth) => {
    const s = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 1 }).translate(0, 0, -depth / 2);
};

export default function zelda(w) {
    w.fov = 34;
    w.focus = [0.36, 0.05];
    w.focusTall = [0, 0.3];
    w.mask = 'plongee';
    w.look = { film: 1, exposure: 1.1, bloom: 0.75, grain: 0.045, vignette: 0.5, fringe: 0, scan: 0 };
    w.scene.fog = new THREE.FogExp2('#14452F', 0.052);

    backdrop(w, /* glsl */`
        col = mix(vec3(.004, .03, .018), vec3(.016, .1, .05), smoothstep(-.9, .5, p.y));
        float leaves = fbm(p * 5. + vec2(uTime * .02, 0.)) * fbm(p * 11. + 3.);
        col += vec3(.34, .5, .16) * exp(-1.5 * length(p - vec2(.05, .5))) * (.55 + leaves * 2.2) * (.8 + uScroll * .9);
        col *= mix(1., .45 + leaves * 2.2, smoothstep(.45, 1., p.y));
        float a = atan(p.x - .5, 1.7 - p.y);
        col += vec3(.2, .26, .08) * pow(fbm(vec2(a * 9., uTime * .04)), 2.4) * smoothstep(-1., .9, p.y);`);
    studio(w, [
        { color: '#FFF0B4', power: 9, at: [3, 8, 4], size: [3, 3] }, { color: '#6FBF6A', power: 2.4, at: [-7, 2, 2], size: [4, 7] },
        { color: '#F0C64A', power: 5, at: [0, 5, -5], size: [4, 2] }, { color: '#0E3A26', power: 1.4, at: [0, -6, 0], size: [16, 16] }
    ], '#07210F');
    w.add(new THREE.HemisphereLight('#8FCB80', '#0B2A18', 1.15));
    const sun = new THREE.DirectionalLight('#FFEFB0', 3.4); sun.position.set(3, 9, -2.5);
    const relic = new THREE.PointLight('#FFC94D', 12, 14, 1.5); relic.position.set(0, 3.6, 0.8);
    w.add(sun, relic);

    // ── Sol, herbe, arbres ──
    const soil = new THREE.PlaneGeometry(70, 60, 70, 60).rotateX(-Math.PI / 2).translate(0, 0, -10);
    for (let p = soil.attributes.position, i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
    soil.computeVertexNormals();
    w.add(new THREE.Mesh(soil, new THREE.MeshLambertMaterial({ color: '#10301A' })));

    const rnd = seeded(77);
    const blade = new THREE.PlaneGeometry(0.075, 1, 1, 4).translate(0, 0.5, 0);
    for (let p = blade.attributes.position, i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) ** 1.6));
    const meadow = patch(new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), w, {
        head: 'varying float vTip;',
        vertex: `vTip = position.y; vec2 root = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
            float gust = noise(root * .35 + vec2(uTime * .55, uTime * .2)) - .35 + sin(uTime * 2.1 + root.x * 2.) * .06;
            transformed.x += gust * 1.15 * position.y * position.y; transformed.z += gust * .5 * position.y * position.y; transformed.y -= gust * gust * .5 * position.y;`,
        color: 'diffuseColor.rgb = mix(vec3(.012, .06, .018), vec3(.3, .52, .1), vTip * vTip) * (.7 + .5 * noise(vAt.xz * .8)); diffuseColor.rgb += vec3(.3, .24, .05) * vTip * exp(-dot(vAt.xz, vAt.xz) * .06);'
    });
    instanced(w, blade, meadow, 11000, o => {
        const r = 1.1 + Math.sqrt(rnd()) * 16.5, a = rnd() * TAU;
        const x = Math.sin(a) * r, z = Math.cos(a) * r - 1.5;
        o.position.set(x, ground(x, z) - 0.05, z);
        o.rotation.set((rnd() - 0.5) * 0.4, rnd() * TAU, 0);
        o.scale.set(1 + rnd(), 0.22 + rnd() * 0.5 + (r > 6 ? rnd() * 0.35 : 0), 1);
    });
    const bark = patch(new THREE.MeshLambertMaterial({ color: '#4A4630' }), w, {
        color: `float ridge = noise(vec2(atan(vFace.x, vFace.z) * 7., vAt.y * .9)) * .6 + noise(vAt.xy * vec2(5., 1.6)) * .5;
            diffuseColor.rgb *= .35 + ridge; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .2, .04), smoothstep(.45, .8, noise(vAt.xz * 1.3 + vAt.y * .5)) * .75);`
    });
    const spots = [[-3.6, 6.2, 0.62], [5.4, 7.2, 0.7], [-6.2, 1.6, 0.85], [5.2, 0.4, 0.75], [-4.4, -4.5, 0.7], [3.9, -5, 0.62], [-9, -2, 1], [8.6, -3, 0.95], [-1.4, -8.5, 0.6], [7, -9, 0.9], [-7.5, -9, 0.9], [2.4, -11.5, 0.7]];
    for (let i = 0; i < 26; i++) spots.push([(rnd() - 0.5) * 46, -9 - rnd() * 22, 0.6 + rnd() * 0.6]);
    for (let v = 0; v < 2; v++) {
        const own = spots.filter((_, i) => i % 2 === v);
        instanced(w, trunk(rnd), bark, own.length, (o, i) => {
            const [x, z, r] = own[i];
            o.position.set(x, ground(x, z) - 0.35, z);
            o.rotation.y = rnd() * TAU;
            o.scale.set(r, 19, r);
        });
    }
    const leaf = new THREE.IcosahedronGeometry(1, 1);
    instanced(w, leaf, new THREE.MeshLambertMaterial({ color: '#1C5527', flatShading: true }), 70, o => {
        o.position.set((rnd() - 0.5) * 34, 8.2 + rnd() * 5, 7 - rnd() * 30);
        o.rotation.set(rnd() * 3, rnd() * 3, 0);
        o.scale.set(1.4 + rnd() * 2.4, 0.7 + rnd(), 1.4 + rnd() * 2);
    });

    // ── L'épée dans la pierre ──
    const altar = new THREE.Group();
    const stone = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), w, { color: 'diffuseColor.rgb *= .55 + .7 * noise(vAt.xz * 3. + vAt.y * 4.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .24, .06), smoothstep(.5, .75, noise(vAt.xz * 1.8 + 7.)) * max(vFace.y, .15));' });
    altar.add(new THREE.Mesh(fuse([
        [new THREE.CylinderGeometry(1.55, 1.75, 0.3, 6), place(0, 0.1, 0), '#7C8570'], [new THREE.CylinderGeometry(1.12, 1.25, 0.28, 6), place(0, 0.38, 0, 0, 0.5), '#8D967F'],
        [new THREE.CylinderGeometry(0.5, 0.72, 0.42, 6), place(0, 0.72, 0), '#9CA48B'],
        ...[0, 1, 2, 3, 4].map(i => [new THREE.BoxGeometry(0.42, 0.7 + (i % 3) * 0.5, 0.42), place(Math.sin(i * 1.25 + 0.6) * 2.5, 0.2, Math.cos(i * 1.25 + 0.6) * 2.5, 0.08 * i, i, 0.1), '#717A66'])
    ]), stone));
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.2 });
    const steel = '#DDE8F2', royal = '#4654C4', gold = '#F0C64A';
    const sword = new THREE.Mesh(fuse([
        [prism([[0, -0.75], [0.12, -0.55], [0.13, 0.95], [-0.13, 0.95], [-0.12, -0.55]], 0.045), null, steel], [prism([[0, -0.6], [0.025, 0.9], [-0.025, 0.9]], 0.07), null, '#9FB6CC'],
        [prism([[0, 0.9], [0.16, 0.94], [0.5, 0.84], [0.62, 1.12], [0.42, 1.05], [0.12, 1.16], [-0.12, 1.16], [-0.42, 1.05], [-0.62, 1.12], [-0.5, 0.84], [-0.16, 0.94]], 0.1), null, royal],
        [new THREE.OctahedronGeometry(0.085), place(0, 1.03, 0.09, 0, 0, 0, 1, 1.4, 0.7), gold], [new THREE.CylinderGeometry(0.05, 0.06, 0.52, 8), place(0, 1.4, 0), '#2E8A56'],
        ...[0, 1, 2].map(i => [new THREE.TorusGeometry(0.058, 0.013, 5, 12), place(0, 1.27 + i * 0.13, 0, Math.PI / 2), gold]), [new THREE.OctahedronGeometry(0.12), place(0, 1.74, 0), royal]
    ]), metal);
    sword.position.y = 1.15;
    sword.scale.setScalar(1.25);
    altar.add(sword);
    altar.position.y = ground(0, 0);
    w.add(altar);

    // ── Les triangles d'or ──
    const triad = new THREE.Group();
    const golden = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 0.18, emissive: '#8A5A08', emissiveIntensity: 0.9 });
    const wedge = prism([[0, 0.5], [0.5, -0.366], [-0.5, -0.366]].map(([x, y]) => [x * 0.92, y * 0.92]), 0.12);
    [[0, 0.43], [-0.5, -0.436], [0.5, -0.436]].forEach(([x, y], i) => {
        const piece = new THREE.Mesh(wedge, golden);
        piece.userData = { x, y, i };
        triad.add(piece);
    });
    w.add(triad);
    const halo = glow(w, { color: '#FFCB52', size: 5.2, power: 0.55 });

    [[1.5, 0.75, -0.24, 1.5], [3.6, 0.42, -0.34, 1.1], [-1.4, 0.36, -0.12, 1.2], [6, 0.3, -0.42, 1.5]].forEach(([x, power, tilt, radius], i) => {
        const b = beam(w, { color: '#F6E58A', power: power * 0.5, length: 15, radius: radius * 1.5, tip: radius * 0.5 });
        b.position.set(x + 1.4, 12.2, -1 - i * 1.3);
        b.rotation.z = tilt;
    });
    mist(w, { color: '#C4DB8C', at: [1, 4.6, -10], size: [46, 17], opacity: 0.6, speed: 0.012, scale: 1.1, seed: 11 });
    mist(w, { color: '#7FC07A', at: [0, 0.9, -5], size: [40, 5], opacity: 0.4, speed: 0.03 });
    mist(w, { color: '#5E9E62', at: [0, 0.4, 3.5], size: [26, 2.6], opacity: 0.3, speed: 0.04, seed: 5 });
    dust(w, { count: 170, box: [17, 6, 15], center: [0, 2.4, 0], size: 0.13, colors: ['#FFE27A', '#D7FF8A', '#FFC24A'], fall: -0.1, drift: 0.8, additive: true, glow: 2.4, twinkle: 1, focus: 10, blur: 0.12, seed: 9 });
    dust(w, { count: 260, box: [14, 9, 12], center: [1, 3.5, 0], size: 0.035, colors: ['#FFF3BC'], fall: 0.08, drift: 0.4, additive: true, glow: 1.4, focus: 9, blur: 0.08, seed: 14 });

    w.frame = ({ t, s, px, enter }) => {
        const k = ease(s), born = ease(Math.min(1, enter * 1.2));
        triad.position.set(0, altar.position.y + 4.45 + Math.sin(t * 0.8) * 0.09 - k * 0.5, 0);
        triad.rotation.y = t * 0.45 + px * 0.6;
        triad.scale.setScalar(0.62 * (1 + k * 0.5));
        triad.children.forEach(({ position, rotation, userData: u }) => {
            const apart = (1 - born) * 6 + 1.03;
            position.set(u.x * apart, u.y * apart, 0);
            rotation.y = (1 - born) * (3 + u.i * 2);
        });
        halo.position.copy(triad.position);
        halo.material.uniforms.uPower.value = born * (0.5 + 0.12 * Math.sin(t * 1.3)) + k * 1.5;
        halo.material.uniforms.uSize.value = 5.2 + k * 9;
        relic.intensity = 10 * born + k * 40;
        w.aim(lerp(-0.5, 0, k), lerp(2.7, 2.3, k), lerp(w.tall ? 14.5 : 12.4, 5.4, k), 0, lerp(2.15, 3, k), 0, 0.45);
    };
}
