# Bibliothèques embarquées

Le site n'a pas d'étape de build : ces deux fichiers sont prêts à l'emploi et chargés tels quels.

| Fichier | Contenu | Version | Licence |
|---|---|---|---|
| `three.js` | [Three.js](https://threejs.org) et `mergeGeometries` | 0.188.0 | MIT |
| `motion.js` | [GSAP](https://gsap.com), ScrollTrigger, SplitText | 3.15.1 | Standard « no charge » de GSAP |
| `motion.js` | [Lenis](https://github.com/darkroomengineering/lenis) | 1.3.32 | MIT |

`three.js` contient toute la bibliothèque : un nouveau monde peut se servir de n'importe quel objet `THREE`.

## Mettre à jour

Dans un dossier vide, avec Node.js :

```
npm install three gsap lenis esbuild
```

`three-entree.js` :

```js
export * from 'three';
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
```

`motion-entree.js` :

```js
export { gsap } from 'gsap';
export { ScrollTrigger } from 'gsap/ScrollTrigger';
export { SplitText } from 'gsap/SplitText';
export { default as Lenis } from 'lenis';
```

```
npx esbuild three-entree.js --bundle --minify --format=esm --target=es2022 --legal-comments=inline --outfile=three.js
npx esbuild motion-entree.js --bundle --minify --format=esm --target=es2022 --legal-comments=inline --outfile=motion.js
```
