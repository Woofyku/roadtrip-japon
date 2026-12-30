# Roadtrip moto Japon

Carnet de route pour un voyage à moto en solo de Tokyo à Osaka : carte du Japon en relief ou à plat, une image par étape, programme jour par jour, profil d'altitude et route rejouée derrière la moto.

`site/` est la page complète, sans étape de build :

```bash
npm start
```

puis ouvrir http://localhost:8123. Ouverte ainsi, la page garde les modifications dans le navigateur. Dans Claude, elle les partage par la base de l'artefact.

## Fichiers

- `core.js` : calculs sans interface (distances, programme, tracés, échelle)
- `store.js` : programme, sauvegarde, annulation, modifications reçues
- `estampe.js` : dessin de la carte (relief, eaux, forêts, villes, route, ciel), avec ses couleurs de jour, du soir et de nuit
- `objets.js` : moto, pagodes, torii, châteaux, arbres et maisons, modélisés en code
- `map.js` : caméra, repères, mini-carte, moto
- `app.js`, `index.html`, `style.css` : interface
- `data.js`, `legs.js` : lieux, monuments, modèles et routes
- `terrain.js`, `mi.webp`, `pays.jpg`, `tuiles/` : relief et sols, du pays entier au détail le long des routes (voir `tools/`)
- `estampes/`, `estampes.js` : l'image de chaque lieu, tirée par le moteur de la page (`tools/estampes.js`, à relancer si les couleurs de la carte changent)

## Façon de travailler

1. Une étape à la fois, sur une branche. Les vrais choix sont posés en question avant d'écrire du code.
2. Le test d'abord : il échoue, puis le code le fait passer. Un défaut corrigé laisse un test dans `regression.spec.js`.
3. GitHub Actions rejoue tout à chaque envoi.

| Tests | Commande | Où |
| --- | --- | --- |
| Unitaires | `npm run test:unit` | `tests/unit` |
| Intégration (sauvegarde, synchronisation) | `npm run test:integration` | `tests/integration` |
| Sécurité | `npm run test:security` | `tests/security`, `tests/browser/security.spec.js` |
| Fumée | `npm run test:smoke` | `tests/browser` |
| Bout en bout | `npm run test:e2e` | `tests/browser` |
| Régression | `npm run test:regression` | `tests/browser` |
| Performance | `npm run test:perf` | `tests/browser` |
| Tout | `npm test` | |

La première fois : `npm ci`, puis `npx playwright install chromium`.

## Crédits

Relief : Terrain Tiles (AWS Open Data). Eaux, forêts et villes : d'après les tuiles de l'Autorité d'information géospatiale du Japon (国土地理院, GSI), modifiées. Polices : Instrument Sans et Zen Kaku Gothic New (OFL). Routes : OSRM, © contributeurs OpenStreetMap. 3D : three.js (MIT). Icônes : Lucide (ISC). Interface reprise avec [unslop](https://x.com/heydamir) de Damir Sokolovsky (CC BY 4.0).
