# Outils

`site/` est la page complète, sans étape de build. Ces scripts régénèrent ses données. À lancer depuis `tools/` (Python avec `numpy`, `scipy`, `pillow`) :

- `python3 tiles.py` puis `python3 tex.py` : grille d'altitude du pays (`terrain.js`)
- `python3 planches.py pays` puis `python3 planches.py tuiles` : lumière, sols, rivages et relief fin (`pays.jpg`, `mi.webp`, `tuiles/`)
- `node estampes.js` : l'image de chaque lieu (`estampes/`, `estampes.js`), avec `NODE_PATH=../node_modules`. `node estampes.js "" 0/3`, `1/3` et `2/3` en parallèle, puis `node estampes.js fin`, va plus vite. À relancer quand les couleurs de jour ou du soir changent dans `estampe.js`
- `python3 legs.py` : tracés routiers (`legs.js`) par OSRM, à partir des lieux et points de passage de `legs_src.py`
- `python3 check_legs.py` : repère les allers-retours suspects dans les tracés

Les tests sont décrits dans le `README.md` à la racine.
