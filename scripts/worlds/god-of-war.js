// God of War : colonnes grecques dans la brume, une lame enflammée fouette l'air au bout de sa chaîne.
// Au défilement, les colonnes tombent et la caméra traverse.
import { THREE, TAU, seeded, ease, lerp, smoothstep, clamp, noise2, backdrop, dust, mist, glow, instanced, facets, fuse, loft, patch, place } from './kit.js';

function column() {
    const flutes = 20, seg = flutes * 4, g = new THREE.CylinderGeometry(0.82, 1, 9, seg, 14, true).translate(0, 5.4, 0);
    for (let p = g.attributes.position, i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], a = Math.atan2(x, z);
        const cut = 1 - 0.085 * Math.abs(Math.sin((a * flutes) / 2)) ** 0.7 - (noise2(a * 6 + 20, y * 1.3) > 0.72 ? 0.05 : 0);
        p.setXYZ(i, x * cut, y, z * cut);
    }
    g.computeVertexNormals();
    return fuse([[g], [new THREE.CylinderGeometry(1.12, 1.2, 0.34, 32), place(0, 0.75, 0)], [new THREE.CylinderGeometry(1.26, 1.3, 0.28, 32), place(0, 0.46, 0)], [new THREE.BoxGeometry(2.8, 0.36, 2.8), place(0, 0.18, 0)],
        [new THREE.CylinderGeometry(1.24, 0.84, 0.5, 32), place(0, 10.1, 0)], [new THREE.BoxGeometry(2.7, 0.36, 2.7), place(0, 10.5, 0)]]);
}

function blade() {
    const s = new THREE.Shape();
    s.moveTo(-0.1, 0.05); s.lineTo(-0.26, 0.5); s.quadraticCurveTo(-0.62, 0.95, -0.34, 1.5); s.lineTo(-0.52, 1.62); s.quadraticCurveTo(-0.2, 2.5, 0.62, 3.05);
    s.quadraticCurveTo(0.42, 2.3, 0.5, 1.85); s.lineTo(0.3, 1.72); s.quadraticCurveTo(0.52, 1.1, 0.24, 0.5); s.lineTo(0.1, 0.05);
    const steel = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.07, bevelSegments: 1, curveSegments: 7 }).translate(0, 0, -0.035);
    return fuse([[steel, null, '#7A6E66'], [new THREE.CylinderGeometry(0.075, 0.09, 0.95, 8), place(0, -0.42, 0), '#3B1D16'], [new THREE.BoxGeometry(0.56, 0.15, 0.24), place(0, 0.06, 0), '#A98A4B'],
        [new THREE.OctahedronGeometry(0.13), place(0, 0.32, 0.08), '#A3140F'], [new THREE.TorusGeometry(0.11, 0.035, 6, 14), place(0, -1.0, 0), '#A98A4B']]);
}

export default function sparta(w) {
    w.fov = 38;
    w.focus = [0.36, 0.05];
    w.focusTall = [0, 0.32];
    w.mask = 'encre';
    w.look = { film: 0.15, exposure: 1.02, bloom: 0.35, grain: 0.05, vignette: 0.2, fringe: 0, scan: 0 };
    w.veil = 0.9;
    const haze = new THREE.Color('#D6CFC4');
    w.scene.fog = new THREE.Fog(haze, 9, 46);

    backdrop(w, /* glsl */`
        float h = p.y * .5 + .5;
        col = mix(vec3(.68, .62, .54), vec3(.42, .4, .38), smoothstep(.2, 1.2, h));
        float c = fbm(p * vec2(1., 2.) + vec2(uTime * .012, 0.)); c = fbm(p * vec2(1.4, 2.6) + c * 1.6);
        col = mix(col, vec3(.82, .77, .69), smoothstep(.4, .75, c) * .6);
        float d = length(p - vec2(0., .1));
        col = mix(col, vec3(.72, .13, .05), exp(-2.1 * d) * (.35 + uScroll * .5) * (.6 + c));
        col += vec3(.4, .3, .16) * smoothstep(.33, .3, d) * (.8 - uScroll * .3);`);
    w.add(new THREE.HemisphereLight('#FFFDF6', '#8F7F72', 1.7));
    const sun = new THREE.DirectionalLight('#FFF0DA', 2.1); sun.position.set(-6, 10, 4);
    const fire = new THREE.PointLight('#FF5A1F', 60, 16, 1.6);
    w.add(sun, fire);

    // ── Temple ──
    const marble = () => patch(new THREE.MeshLambertMaterial({ color: '#D8CFC2' }), w, {
        color: 'float v = fbm(vAt.xy * .9 + vAt.z * .7); diffuseColor.rgb *= .72 + v * .5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .27, .22), smoothstep(.62, .78, fbm(vec2(vAt.x * 2.3 + vAt.z, vAt.y * .5) + 5.)) * .6);'
    });
    const rows = [];
    for (let i = 0; i < 8; i++) for (const side of [-1, 1]) rows.push([side * 4.3, 1.5 - i * 5.2, side]);
    const shafts = instanced(w, column(), marble(), rows.length, () => {});
    const lean = new THREE.Object3D();
    const setColumns = s => {
        rows.forEach(([x, z, side], i) => {
            const start = 0.18 + (i >> 1) * 0.075 + (side > 0 ? 0.03 : 0);
            const fall = clamp((s - start) / 0.26, 0, 1);
            const k = fall * fall * (3 - 2 * fall) * fall;
            lean.position.set(x, -3.4, z);
            lean.rotation.set(k * (i % 3 - 1) * 0.3, i * 0.7, -side * k * -1.42);
            lean.updateMatrix();
            shafts.setMatrixAt(i, lean.matrix);
        });
        shafts.instanceMatrix.needsUpdate = true;
    };
    setColumns(0);
    const pediment = new THREE.Shape([[-7.5, 0], [7.5, 0], [0, 3.1]].map(p => new THREE.Vector2(...p)));
    const rnd = seeded(66);
    w.add(new THREE.Mesh(fuse([
        ...Array.from({ length: 5 }, (_, i) => [new THREE.BoxGeometry(18 + i * 2.2, 0.36, 62 + i * 2.2), place(0, -3.58 - i * 0.36, -22)]),
        [new THREE.BoxGeometry(12.4, 1.2, 2.4), place(0, 7.85, -34.6)], [new THREE.ExtrudeGeometry(pediment, { depth: 2, bevelEnabled: false }), place(0, 8.45, -35.6)],
        ...Array.from({ length: 34 }, () => { const k = 0.2 + rnd() ** 2 * 0.8; return [new THREE.DodecahedronGeometry(1, 0), place((rnd() - 0.5) * 15, -3.3, 5 - rnd() * 30, rnd() * 3, rnd() * 3, 0, k * 1.4, k, k)]; })
    ]), marble()));

    // ── La lame et sa chaîne ──
    const weapon = new THREE.Mesh(blade(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.42 }), w, {
        head: 'varying vec3 vRaw;', vertex: 'vRaw = position;',
        light: 'float heat = smoothstep(.2, 3., vRaw.y) * (.55 + .6 * noise(vRaw.xy * 4. - vec2(0., uTime * 3.))); totalEmissiveRadiance += mix(vec3(.9, .06, .01), vec3(1.7, .55, .1), heat) * heat * step(.3, vRaw.y);'
    }));
    weapon.frustumCulled = false;
    weapon.scale.setScalar(0.86);
    w.add(weapon);
    const LINKS = 46;
    const chain = instanced(w, new THREE.TorusGeometry(0.095, 0.03, 5, 10).scale(1, 1.5, 1), new THREE.MeshStandardMaterial({ color: '#4A3F39', metalness: 0.55, roughness: 0.5 }), LINKS, () => {});
    // Traînée de feu : un ruban qui suit la pointe
    const TRAIL = 56;
    const ribbon = new THREE.PlaneGeometry(1, 1, TRAIL - 1, 1);
    const flame = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({
        uniforms: w.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vUv; uniform float uTime; float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
            void main(){ float n = noise(vec2(vUv.x * 9. - uTime * 2.4, vUv.y * 3.)) * .65 + noise(vec2(vUv.x * 22. - uTime * 4., vUv.y * 7.)) * .35; float life = 1. - vUv.x;
                float a = smoothstep(.0, .42, life * life * 1.25 + (n - .62) * .9) * smoothstep(0., .22, vUv.y) * smoothstep(1., .7, vUv.y);
                gl_FragColor = vec4(mix(vec3(.78, .06, .015), vec3(2.6, 1.15, .25), smoothstep(.35, 1., life * .75 + n * .4)), a * .95); }`
    }));
    flame.frustumCulled = false;
    w.add(flame);
    const heat = glow(w, { color: '#FF6A24', size: 3.2, power: 0.4 });
    dust(w, { count: 360, box: [15, 11, 12], center: [0, 1, 0], size: 0.065, colors: ['#E8340C', '#FF7A1F', '#B31B0A'], fall: -0.7, drift: 0.6, glow: 1.6, twinkle: 0.4, focus: 10, blur: 0.09, seed: 15 });
    dust(w, { count: 420, box: [22, 13, 16], center: [0, 1, 0], size: 0.075, colors: ['#6B5E55', '#8F8176', '#4A3F39'], fall: 0.35, drift: 0.7, shape: 'eclat', focus: 11, blur: 0.09, opacity: 0.7, seed: 25 });
    [[-1.4, -8, 44, 6, 0.7], [0, -20, 60, 11, 0.8], [-2.6, 4, 26, 3, 0.45]].forEach(([y, z, wide, tall, opacity], i) => mist(w, { color: '#E9E3D9', at: [0, y, z], size: [wide, tall], opacity, speed: 0.03, seed: i * 9 }));

    // Au défilement, la chaîne rappelle la lame vers le haut : la caméra a le champ libre
    let lift = 0;
    const swing = t => {
        const a = t * 1.15 + Math.sin(t * 0.55) * 0.9;
        return new THREE.Vector3(Math.cos(a) * 1.75 - 0.2, 0.9 + Math.sin(a * 2) * 0.85 + Math.sin(t * 0.5) * 0.25 + lift, Math.sin(a) * 1.7 + 0.4);
    };
    const hand = new THREE.Vector3(0.2, 9.5, -3), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), link = new THREE.Object3D(), mid = new THREE.Vector3(), at = new THREE.Vector3();
    w.frame = ({ t, s, enter }) => {
        lift = smoothstep(s, 0.06, 0.46) * 8;
        const now = swing(t), before = swing(t - 0.05);
        dir.copy(now).sub(before).normalize().addScaledVector(up, 0.25).normalize();
        weapon.position.copy(now);
        weapon.quaternion.setFromUnitVectors(up, dir);
        weapon.rotateY(t * 2.2);
        const tail = at.copy(now).addScaledVector(dir, -1.05).clone();
        mid.copy(hand).lerp(tail, 0.5).add(before.sub(now).multiplyScalar(7));
        for (let i = 0; i < LINKS; i++) {
            const k = i / (LINKS - 1), q = 1 - k;
            link.position.set(0, 0, 0).addScaledVector(tail, q * q).addScaledVector(mid, 2 * q * k).addScaledVector(hand, k * k);
            at.set(0, 0, 0).addScaledVector(tail, -2 * q).addScaledVector(mid, 2 * (q - k)).addScaledVector(hand, 2 * k).normalize();
            link.quaternion.setFromUnitVectors(up, at);
            link.rotateY((i % 2) * Math.PI / 2);
            link.updateMatrix();
            chain.setMatrixAt(i, link.matrix);
        }
        chain.instanceMatrix.needsUpdate = true;
        const p = ribbon.attributes.position;
        for (let i = 0; i < TRAIL; i++) {
            const past = t - i * 0.021, c = swing(past), d = swing(past - 0.05), wide = 0.12 + (1 - i / TRAIL) * 0.72;
            d.sub(c).normalize();
            const tipX = c.x - d.x * 2.1, tipY = c.y - d.y * 2.1, tipZ = c.z - d.z * 2.1;
            p.setXYZ(i, tipX - d.y * wide, tipY + d.x * wide + i * 0.012, tipZ);
            p.setXYZ(i + TRAIL, tipX + d.y * wide, tipY - d.x * wide + i * 0.012, tipZ);
        }
        p.needsUpdate = true;
        fire.position.copy(now);
        heat.position.copy(now).addScaledVector(dir, 1.6);
        if (Math.abs(s - (w.fallen ?? 0)) > 0.0005) { setColumns(s); w.fallen = s; }
        const k = ease(s);
        w.aim(lerp(-1.3, 0, k), lerp(-0.7, 0.6, k) + (1 - ease(enter)) * -1.4, lerp(w.tall ? 13.5 : 11.4, -6, k), lerp(0, 0, k), lerp(0.9, 1.6, k), lerp(-2, -30, k), 0.55);
        w.camera.rotateZ(Math.sin(t * 31) * 0.0025 * smoothstep(s, 0.2, 0.4) * (1 - smoothstep(s, 0.8, 1)));
    };
}
