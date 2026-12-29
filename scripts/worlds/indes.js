// Indés : un fanzine en risographie. Trois encres, des trames, des calages imparfaits, animé image par image.
// Un petit marcheur à l'écharpe va vers la montagne qui brille. Au défilement, les encres se décalent.
import { backdrop, dust } from './kit.js';

export default function fanzine(w) {
    w.focus = [0.36, 0];
    w.focusTall = [0, 0.24];
    w.mask = 'encre';
    w.look = { film: 0, exposure: 1, bloom: 0, grain: 0.045, vignette: 0, fringe: 0, scan: 0 };
    w.veil = 0.9;

    backdrop(w, /* glsl */`
        float t = floor(uTime * 9.) / 9., beat = floor(uTime * 9.);
        vec2 shake = (vec2(hash(beat), hash(beat + 5.)) - .5) * .0035; float slip = .0045 + uScroll * .05;
        float grow = 1. / (1. + uScroll * .7);
        // Une passe par encre, chacune un peu à côté des autres
        vec3 cover = vec3(plate(p * grow + vec2(slip, slip * .6) + shake, t, 0), plate(p * grow - vec2(slip * .8, -slip * .4) - shake.yx, t, 1), plate(p * grow + vec2(-slip * .2, -slip), t, 2));
        vec3 ink = vec3(screen(p, .26, cover.x), screen(p, 1.31, cover.y), screen(p, .02, cover.z));
        ink *= .9 + .1 * vec3(noise(p * 260.), noise(p * 240. + 9.), noise(p * 250. + 4.)); ink *= 1. - .85 * step(.9965, vec3(hash(floor(p * 330.)), hash(floor(p * 330.) + 3.), hash(floor(p * 330.) + 8.)));
        vec3 sheet = pow(uPage, vec3(1. / 2.2)) * (.965 + .05 * fbm(p * 9.) + .02 * noise(p * vec2(300., 40.)));
        sheet *= mix(vec3(1.), vec3(1., .82, .12), ink.z); sheet *= mix(vec3(1.), vec3(1., .3, .42), ink.y); sheet *= mix(vec3(1.), vec3(.13, .19, .66), ink.x);
        col = pow(sheet, vec3(2.2));`, { uPage: { value: w.colors.bg } }, /* glsl */`
        float screen(vec2 p, float a, float c){ if (c > .97) return 1.; if (c < .03) return 0.; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p * 330.; float v = (cos(p.x) + cos(p.y)) * .25 + .5; return smoothstep(-.09, .09, c - v); }
        float dune(float x, float i){ x += i * 4.7; return -.36 - i * .185 + sin(x * (1.5 - i * .1) + i) * (.085 + i * .012) + sin(x * 3.1 + i * 2.) * .03 + abs(sin(x * .8 + i * 1.4)) * .1; }
        float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 u = p - a, v = b - a; float h = clamp(dot(u, v) / dot(v, v), 0., 1.); return length(u - v * h) - r; }
        void lay(inout vec3 c, float mask, vec3 ink){ c = mix(c, ink, clamp(mask, 0., 1.)); }
        float cut(float d){ return smoothstep(.0022, -.0022, d); }
        // Banderoles volantes
        float cloth(vec2 p, vec2 o, float t, float seed){ vec2 q = p - o; float x = q.x; if (x < -.02 || x > .5) return 0.; float k = x / .5; float wave = sin(x * 15. - t * 5. + seed) * .035 * (k + .25) + k * k * .1; return cut(abs(q.y - wave) - .017 * (1. - k * .55)) * step(.12, fract(k * 5.) + step(k, .5)); }
        // Couverture des trois encres (bleu, rose, jaune) en un point
        float plate(vec2 p, float t, int which){
            vec3 c = vec3(0.);
            float rise = uScroll * .24;
            // Ciel, soleil, rayons
            lay(c, 1., vec3(0., .1 + .32 * smoothstep(.1, 1.15, p.y), .16 * smoothstep(.9, -.3, p.y)));
            vec2 s = p - vec2(.02, .3 + rise); float r = length(s), a = atan(s.y, s.x);
            lay(c, step(.5, fract(a * 12. / 6.2832 + t * .012)) * smoothstep(1.5, .5, r) * .8, vec3(0., .22, .5));
            lay(c, cut(r - .47), vec3(0., .16 + .75 * smoothstep(.25, -.45, s.y), 1.));
            // Montagne et son faisceau
            float side = abs(p.x - .02), peak = .47 - side * 1.18 - .05 * noise(vec2(p.x * 17., 2.)) - .12 * smoothstep(.028, .0, side);
            lay(c, cut(side - .014 - max(0., p.y - .4) * .035) * step(.3, p.y) , vec3(0., 0., .18));
            float m = cut(p.y - peak); lay(c, m, vec3(.3 + .32 * step(p.x, .02 + sin(p.y * 21.) * .02), .5, 0.));
            lay(c, m * step(.22, p.y) * step(fract(p.y * 9. + p.x * 5.), .5), vec3(.12, .2, .1));
            // Nuages
            for (float i = 0.; i < 3.; i++){ vec2 q = p - vec2(mod(i * .93 + t * .013 * (1. + i * .4), 3.4) - 1.7, .5 - i * .21 + rise * .5); float d = min(min(length(q * vec2(.42, 1.)) - .045, length((q - vec2(.09, .028)) * vec2(.7, 1.)) - .05), length((q + vec2(.1, -.018)) * vec2(.6, 1.)) - .04); lay(c, cut(max(d, -q.y - .016)), vec3(0., .05, 0.)); }
            // Dunes
            for (float i = 0.; i < 4.; i++){
                float move = p.x + t * .006 * i + uScroll * .12 * i, h = dune(move, i) + rise * (i * .3 - .2), d = h - p.y;
                vec3 ink = i < .5 ? vec3(0., .34, .52) : i < 1.5 ? vec3(0., .66, .4) : i < 2.5 ? vec3(.24, .96, .1) : vec3(.86, .92, 0.);
                float slope = dune(move + .02, i) - dune(move - .02, i); ink += vec3(.16, .12, 0.) * smoothstep(.0, .016, slope) * smoothstep(.42, .0, d);
                ink *= 1. - .3 * step(.62, fract(d * (17. - i * 2.) + sin(move * 4. + d * 9.) * .22)) * smoothstep(.0, .07, d);
                lay(c, cut(-d), ink); lay(c, cut(abs(d - .006) - .0032), vec3(0., .06, .28));
                if (i > .5 && i < 1.5){
                    // Le marcheur
                    float x = .1 + uScroll * .1, foot = dune(x + t * .006 + uScroll * .12, 1.) + rise * .1; float bob = abs(sin(t * 4.4)) * .006; vec2 q = (p - vec2(x, foot + bob)) / .92;
                    float step_ = sin(t * 4.4) * .016; lay(c, cut(min(seg(q, vec2(-.008, .05), vec2(-.012 + step_, -.004), .0055), seg(q, vec2(.01, .05), vec2(.012 - step_, -.004), .0055))), vec3(1., .4, 0.));
                    float body = max(abs(q.x + (q.y - .05) * .06) - mix(.05, .012, smoothstep(.03, .165, q.y)), max(.03 - q.y, q.y - .165)); float hood = max(length((q - vec2(-.002, .172)) * vec2(1.05, .8)) - .03, -.0); hood = min(hood, seg(q, vec2(.0, .19), vec2(.02, .226), .009));
                    lay(c, cut(min(body, hood)), vec3(.1, 1., .85)); lay(c, cut(length((q - vec2(-.013, .17)) * vec2(1., .82)) - .015), vec3(1., 1., 0.)); lay(c, cut(abs(q.y - .062) - .004) * cut(body), vec3(0., .1, 1.));
                    vec2 last = vec2(.012, .148); float scarf = 9.; for (float k = 1.; k < 13.; k++){ vec2 next = vec2(.012 + k * .0215, .148 + sin(k * .62 - t * 5.2) * .0035 * k + k * .0042); scarf = min(scarf, seg(q, last, next, .0085 + k * .0002)); last = next; }
                    lay(c, cut(scarf), vec3(0., 1., 1.));
                }
            }
            lay(c, cloth(p, vec2(-.72 + sin(t * .3) * .04, .16 + rise), t, 0.), vec3(0., 1., .9)); lay(c, cloth(p, vec2(.34, .44 + rise + sin(t * .4) * .03), t, 2.), vec3(0., 1., .9)); lay(c, cloth(p * 1.5, vec2(-.4, 1.05 + rise), t, 4.), vec3(.1, 1., .7));
            return which == 0 ? c.x : which == 1 ? c.y : c.z;
        }`);

    dust(w, { count: 70, box: [9, 6, 5], center: [0, 0, -6], size: 0.085, colors: ['#FF4D6B', '#2436C9', '#FFD21F'], fall: 0.22, drift: 0.3, shape: 'eclat', focus: 6, blur: 0.01, opacity: 1, seed: 7 });
    w.frame = () => { w.camera.position.set(0, 0, 0); };
}
