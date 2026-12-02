# Rennes en Voix — site web

Site officiel du festival Rennes en Voix, construit avec Vite, React et TypeScript.

- Site publié : https://rennesenvoix.github.io/
- Dépôt : https://github.com/rennesenvoix/rennesenvoix.github.io
- Hébergement et déploiement : GitHub Pages via GitHub Actions.

## Développement local

Node.js 20 est utilisé par le workflow de déploiement. Depuis la racine du dépôt :

```sh
npm ci
npm run dev
```

## Vérifications et build

```sh
npm run lint
npm run build
npm run preview
```

`npm run build` produit le site statique dans `dist/`. `npm run preview` sert ce build localement.

## Pages principales

Les pages et leurs routes sont déclarées dans `src/App.tsx`. La navigation se trouve dans `src/lib/navigation.ts`; les contenus d’édition sont principalement dans `src/data/programmation.ts`.

Le site utilise un `HashRouter`, les liens internes ont donc la forme `/#/programmation`.

## Publication

Le workflow `.github/workflows/jekyll-gh-pages.yml` construit le projet et publie `dist/` sur GitHub Pages lors d’un push sur `main`. Il peut aussi être lancé manuellement depuis l’onglet Actions du dépôt.
