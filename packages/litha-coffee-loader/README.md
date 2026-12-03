# ☕ litha-coffee-loader

> **Faites couler le café, pas les performances !**
> Un indicateur de chargement en forme de machine à café Litha Espresso : la tasse se remplit à mesure que votre application charge. Web Component autonome, accessible, sans dépendance, compatible avec tous les frameworks.

Réalisé pour le défi **« Litha Coffee Loading »** de la Nuit de l'Info 2026 (Lycée Fulbert / Litha Espresso Chartres).

- 🫖 **0 dépendance**, ~7 Ko gzip, pur JavaScript (ES modules + bundle IIFE)
- 🧩 **Web Component** `<litha-coffee-loader>` : React, Vue, Angular, Svelte ou HTML pur
- 📈 Progression **déterminée** (0 → 100 %) ou **indéterminée** (durée inconnue)
- ☕ 3 boissons : **espresso**, **café long**, **cappuccino** (mousse de lait)
- 🎨 Couleurs, messages, marque et textes personnalisables
- 💨 Vapeur quand le café est prêt, fenêtre qui disparaît toute seule
- 🔊 Ambiance sonore générée (Web Audio), **désactivée par défaut**
- ♿ Accessible : `role="dialog"`, focus piégé et restauré, `Échap`, `role="progressbar"`, annonces vocales limitées, `prefers-reduced-motion`, `forced-colors`

## Installation

```bash
npm install litha-coffee-loader
```

Ou sans outil de build :

```html
<script src="https://unpkg.com/litha-coffee-loader/dist/litha-coffee-loader.iife.js"></script>
<script>
  const loader = LithaCoffee.createCoffeeLoader();
</script>
```

## Utilisation en 3 lignes

```js
import { createCoffeeLoader } from 'litha-coffee-loader';

const loader = createCoffeeLoader({ drink: 'cappuccino' });
loader.start();          // durée inconnue : la tasse se remplit doucement jusqu'à 90 %
loader.setProgress(42);  // ou progression réelle : passe en mode déterminé
loader.done();           // tasse pleine, vapeur, puis la fenêtre disparaît
```

### Envelopper une promesse

```js
import { withCoffee } from 'litha-coffee-loader';

const data = await withCoffee(fetch('/api/data').then((r) => r.json()), { drink: 'lungo' });

// avec progression réelle
await withCoffee(async (setProgress) => {
  for (let i = 1; i <= 10; i++) { await step(i); setProgress(i * 10); }
});
```

### En HTML pur (mode intégré, sans popup)

```html
<litha-coffee-loader id="coffee" inline drink="espresso" title="Chargement des données"></litha-coffee-loader>
<script type="module">
  import 'litha-coffee-loader';
  const el = document.getElementById('coffee');
  el.start();
  setTimeout(() => el.done(), 3000);
</script>
```

## Options

| Option | Type | Défaut | Description |
|---|---|---|---|
| `drink` | `'espresso' \| 'lungo' \| 'cappuccino'` | `'espresso'` | Forme de la tasse, mousse de lait pour le cappuccino |
| `title` / `doneTitle` | `string` | `Préparation de votre café` / `Votre café est prêt !` | Titres de la fenêtre |
| `closeLabel` | `string` | `Déguster ☕` | Texte du bouton final |
| `brand` | `string` | `LITHA` | Texte de l'écran de la machine |
| `messages` | `string[]` | messages café | Messages qui défilent pendant le chargement |
| `messageInterval` | `number` (ms) | `2600` | Rythme des messages |
| `autoClose` | `number \| false` | `1800` | Fermeture automatique après `done()` |
| `dismissible` | `boolean` | `true` | Fermeture avec `Échap` |
| `inline` | `boolean` | `false` | Rendu dans la page au lieu d'une popup |
| `sound` | `boolean` | `false` | Ambiance sonore (bouton pour l'activer dans la fenêtre) |
| `colors` | `object` | palette Litha | `machine`, `accent`, `coffee`, `crema`, `cup`, `background`, `text` |

Attributs HTML équivalents : `drink`, `title`, `brand`, `inline`, `progress`.

## API

| Méthode | Effet |
|---|---|
| `start(options?)` | Ouvre la fenêtre et commence à verser. `start({ progress: 0 })` = mode déterminé |
| `setProgress(n)` | Fixe la progression (0-100). À 100, appelle `done()` |
| `done()` | Tasse pleine, vapeur, bouton « Déguster », fermeture automatique |
| `stop()` | Ferme immédiatement et rend le focus |
| `configure(options)` | Change les options à chaud |
| `on(event, cb)` | `'start' \| 'progress' \| 'ready' \| 'close'`, renvoie une fonction de désabonnement |
| `progress`, `state` | Lecture seule : `0-100`, `'idle' \| 'pouring' \| 'done'` |

Événements DOM émis (bubbles, composed) : `coffee-start`, `coffee-progress`, `coffee-ready`, `coffee-close`.

## Avec les frameworks

**React**
```jsx
import { useEffect, useRef } from 'react';
import 'litha-coffee-loader';

export function CoffeeLoader({ loading, progress }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (loading && el.state === 'idle') el.start();
    if (!loading && el.state === 'pouring') el.done();
  }, [loading]);
  useEffect(() => { if (progress != null) ref.current.setProgress(progress); }, [progress]);
  return <litha-coffee-loader ref={ref} drink="cappuccino" />;
}
```

**Vue 3** (déclarer l'élément personnalisé : `compilerOptions.isCustomElement = (tag) => tag.startsWith('litha-')`)
```vue
<template><litha-coffee-loader ref="coffee" drink="lungo" /></template>
<script setup>
import 'litha-coffee-loader';
import { ref, watch } from 'vue';
const props = defineProps({ loading: Boolean });
const coffee = ref();
watch(() => props.loading, (on) => (on ? coffee.value.start() : coffee.value.done()));
</script>
```

**Angular** : ajouter `CUSTOM_ELEMENTS_SCHEMA` au module/composant, importer `'litha-coffee-loader'` dans `main.ts`, puis utiliser `<litha-coffee-loader #coffee>` et `coffee.start()` via `@ViewChild`.

## Accessibilité

- Popup modale `role="dialog"` + `aria-modal`, titre et description reliés, focus déplacé dans la fenêtre puis **restauré** à la fermeture, **piège du focus** avec Tab / Maj+Tab, fermeture avec `Échap`.
- Barre `role="progressbar"` avec `aria-valuenow` en mode déterminé et `aria-valuetext` sinon.
- Région `aria-live="polite"` qui n'annonce que les étapes importantes (début, 25/50/75 %, fin) pour ne pas saturer les lecteurs d'écran.
- `prefers-reduced-motion` : plus de jet animé ni de vapeur animée, remplissage sans transition.
- `forced-colors` (contraste élevé Windows) pris en charge, boutons ≥ 40 px, focus visible.
- Son coupé par défaut, bouton `aria-pressed`.

## Performance & sobriété

Aucune image, aucune police, aucun fichier audio : le dessin est un SVG inline, le son est synthétisé à la demande. Les timers sont arrêtés dès que la fenêtre se ferme. Le module est importable côté serveur (SSR) sans erreur.

## Développement

```bash
npm run build   # dist/ (ESM + IIFE), sans dépendance
npm test        # tests unitaires node:test
```

Démo : `demo/index.html` (servie dans le Musée 2046 à l'adresse `/litha/demo/`).

## Publication

```bash
npm login
npm publish --access public
```
ou pousser un tag `litha-v1.0.0` : le workflow GitHub `npm-publish.yml` publie avec le secret `NPM_TOKEN`.

## Licence

MIT
