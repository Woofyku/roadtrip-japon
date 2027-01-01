# Roadtrip moto Japon

Carnet de route pour un voyage à moto en solo de Tokyo à Osaka : carte du Japon en relief ou à plat, une image par étape, chaque journée heure par heure, profil d'altitude et route rejouée derrière la moto.

`site/` est la page complète, sans étape de build :

```bash
npm start
```

puis ouvrir http://localhost:8123. Ouverte ainsi, la page garde les modifications dans le navigateur. Dans Claude, elle les partage par la base de l'artefact.

## Fichiers

- `core.js` : calculs sans interface (distances, programme, horaire de chaque jour, tracés, échelle)
- `route.js` : pleins conseillés, tronçons sans station, fichiers GPS
- `budget.js`, `prix.js` : budget du voyage, et les prix avec leur source
- `pluie.js`, `abris.js` : plan B quand il pleut, et les lieux à l'abri avec leur source
- `detour.js`, `virages.js` : routes à virages, leurs tracés, péages et dates d'ouverture
- `carnet.js` : carnet de voyage, notes et photos de chaque jour
- `store.js` : programme, sauvegarde, annulation, modifications reçues
- `estampe.js` : dessin de la carte (relief, eaux, forêts, villes, route, ciel), avec ses couleurs de jour, du soir et de nuit
- `objets.js` : moto, pagodes, torii, châteaux, arbres et maisons, modélisés en code
- `map.js` : caméra, repères, mini-carte, moto
- `app.js`, `index.html`, `style.css` : interface
- `data.js`, `legs.js` : lieux, monuments, modèles, durées des visites, horaires d'ouverture avec leur source, routes
- `essence.js` : stations-service au bord des routes
- `terrain.js`, `mi.webp`, `pays.jpg`, `tuiles/` : relief et sols, du pays entier au détail le long des routes (voir `tools/`)
- `photos/`, `photos.js` : une vraie photo par lieu, en grand et en vignette, avec son auteur, sa licence et sa page d'origine

## Horaire d'une journée

L'horaire se calcule à l'affichage, rien n'est ajouté aux voyages déjà enregistrés.

- Route : temps d'OSRM plus un tiers, 50 km/h de moyenne au mieux. Le ferry garde sa durée.
- Visites : une durée proposée par lieu, et parfois une heure fixe (un coucher de soleil, une allée à l'aube). Départ, durées et heures fixes se règlent dans « Modifier ».
- Déjeuner entre 11:00 et 14:30, une fois par jour. Coucher et lever du soleil calculés pour la date et l'étape.
- Horaires d'ouverture relevés en décembre 2026, source notée à côté de chacun dans `data.js` (`INFOS`). À revérifier avant de partir.

## Essence et GPS

- La moto part avec le plein et le réservoir se suit d'un jour à l'autre. Chaque plein est placé à la dernière station avant d'entamer le dernier cinquième du réservoir. L'autonomie se règle dans le menu (250 km par défaut).
- Un tronçon de 45 km ou plus sans station est signalé dans la journée, avec la dernière station avant lui.
- Stations relevées sur OpenStreetMap en décembre 2026, à moins de 300 m de la route. Une station fermée depuis, ou jamais cartographiée, est possible ; peu d'entre elles ont leurs heures d'ouverture.
- Un fichier GPX par jour contient le tracé exact, les étapes, les visites et les pleins. Un tronçon encore à vol d'oiseau y devient un itinéraire que le GPS recalcule. Dans Claude, qui n'enregistre pas de `.gpx`, le fichier arrive dans un `.zip`.

## Budget

- `prix.js` tient tous les prix en yens, relevés en décembre 2026. `src` donne la page d'où vient le prix ; sans `src`, c'est une estimation. Les nuits et les repas sont des ordres de grandeur en trois niveaux : malin, équilibré, confort.
- Location : jours entre « Récupérer la moto » et « Rendre la moto », remise à la semaine, supplément pour un retour dans une autre ville. Un loueur qui refuse l'aller simple ajoute un jour et le retour par l'autoroute.
- Essence d'après la consommation de la moto choisie, péages d'après les kilomètres d'autoroute de chaque tronçon (`tools/peages.py`), 10 % d'imprévus.
- Le prix réel d'une nuit ou d'une visite se saisit dans « Modifier » et remplace l'estimation. Le vol et le taux de change se règlent dans la fenêtre Budget.

## Plan B pluie

- L'interrupteur « S'il pleut » de chaque jour remplace les activités exposées par un lieu à l'abri sur le trajet. L'horaire, la carte, le budget et le fichier GPS suivent. Seul `pluie: true` est enregistré : le programme d'origine ne change pas.
- `abris.js` tient les lieux (horaires et prix relevés en décembre 2026, positions OpenStreetMap), ce qu'ils remplacent, et un conseil de route par jour. Un lieu fermé ce jour-là de la semaine n'est pas proposé.
- La route est comptée 20 % plus longue sous la pluie : c'est une estimation.

## Routes à virages

- Certains jours proposent une route plus sinueuse à la place du tronçon habituel. L'horaire, la carte, le budget, les pleins, le lien Google Maps et le fichier GPS suivent. Seul son nom (`virage`) est enregistré : le programme d'origine ne change pas. Sous la pluie, la route normale reprend la main.
- Un virage compte à partir de 35 degrés de changement de cap dans le même sens, mesuré tous les 40 m sur le tracé. C'est une mesure pour comparer les routes entre elles, pas un relevé officiel.
- Une route fermée à la date du jour, ou interdite aux motos ce jour de la semaine, ne se choisit pas. Les jours fériés ne sont pas calculés : la page le rappelle.
- Les dates d'ouverture changent chaque année avec la neige et les éboulements. Relevé de décembre 2026, source dans `tools/virages.json`. Pour ajouter une route : compléter ce fichier, puis `cd tools && python3 virages.py`, `essence.py` et `planches.py tuiles`.

## Carnet de voyage

- En bas de chaque jour : des notes et tes photos. Le bouton du livre, à côté du budget, les donne à lire à la suite. La première photo d'un jour devient sa vignette.
- Les photos sont réduites sur l'appareil (2 048 px et une vignette de 480 px) puis gardées avec la page Claude. Cette réduction retire les données de l'appareil photo, position GPS comprise.
- Ajouter ou effacer une photo demande d'ouvrir la page dans Claude avec le droit de la modifier. Ouverte ailleurs, la page garde seulement les notes, dans le navigateur.
- Effacer une photo est définitif. Supprimer un jour du programme ne supprime pas ses notes : elles restent à la fin du carnet.
- Aucune photo ni note personnelle n'est dans ce dépôt.

## Photos

Les photos viennent de [Wikimedia Commons](https://commons.wikimedia.org). Chacune garde la licence choisie par son auteur (CC0, domaine public, CC BY ou CC BY-SA), différente de celle du code. `photos.js` donne pour chaque fichier l'auteur, la licence et le lien vers l'original, et la page les affiche sous chaque journée et sous la photo agrandie. Elles ont été recadrées et réduites.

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
| Gestes au doigt | `npm run test:tactile` | `tests/browser` |
| Essence et GPS | `npx playwright test route` | `tests/unit/route.test.js`, `tests/browser` |
| Budget | `npx playwright test budget` | `tests/unit/budget.test.js`, `tests/browser` |
| Plan B pluie | `npx playwright test pluie` | `tests/unit/pluie.test.js`, `tests/browser` |
| Routes à virages | `npx playwright test virages` | `tests/unit/virages.test.js`, `tests/browser` |
| Carnet de voyage | `npx playwright test browser/carnet` | `tests/unit/carnet.test.js`, `tests/browser` |
| Tout | `npm test` | |

La première fois : `npm ci`, puis `npx playwright install chromium`.

## Crédits

Relief : Terrain Tiles (AWS Open Data). Eaux, forêts et villes : d'après les tuiles de l'Autorité d'information géospatiale du Japon (国土地理院, GSI), modifiées. Polices : Instrument Sans et Zen Kaku Gothic New (OFL). Routes : OSRM, © contributeurs OpenStreetMap. Stations-service : © contributeurs OpenStreetMap (ODbL). 3D : three.js (MIT). Icônes : Lucide (ISC). Interface reprise avec [unslop](https://x.com/heydamir) de Damir Sokolovsky (CC BY 4.0).
