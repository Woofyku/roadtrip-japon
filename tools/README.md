# Outils

`site/` est la page complète, sans étape de build. Ces scripts régénèrent ses données. À lancer depuis `tools/` (Python avec `numpy`, `scipy`, `pillow`) :

- `python3 tiles.py` puis `python3 tex.py` : relief (`relief.jpg`, `terrain.js`)
- `python3 legs.py` : tracés routiers (`legs.js`) par OSRM, à partir des lieux et points de passage de `legs_src.py`
- `python3 check_legs.py` : repère les allers-retours suspects dans les tracés

Tests (Playwright) : `python3 -m http.server 8123 -d site` depuis la racine, puis `node tests/edition.js` et `node tests/captures.js`.
