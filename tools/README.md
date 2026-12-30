# Outils

`site/` est la page complète, sans étape de build. Ces scripts régénèrent ses données. À lancer depuis `tools/` (Python avec `numpy`, `scipy`, `pillow`) :

- `python3 tiles.py` puis `python3 tex.py` : grille d'altitude du pays (`terrain.js`)
- `python3 planches.py pays` puis `python3 planches.py tuiles` : lumière, sols, rivages et relief fin (`pays.jpg`, `mi.webp`, `tuiles/`)
- `python3 photos.py <dossier>` : photos des lieux (`photos/`, `photos.js`), recadrées et réduites à partir d'originaux de Wikimedia Commons ; `photos.json` dit à quelles activités et étapes sert chacune
- `python3 legs.py` : tracés routiers (`legs.js`) par OSRM, à partir des lieux et points de passage de `legs_src.py`
- `python3 essence.py <fichier>` : stations-service au bord des routes (`essence.js`), à partir d'une réponse d'Overpass ; la requête est en tête du script. À relancer après `legs.py`
- `python3 peages.py` : kilomètres d'autoroute par tronçon, à recopier dans `site/prix.js` après `legs.py`
- `python3 check_legs.py` : repère les allers-retours suspects dans les tracés

Les tests sont décrits dans le `README.md` à la racine.
