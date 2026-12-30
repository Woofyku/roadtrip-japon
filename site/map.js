// Carte : caméra, déplacements, repères en HTML, mini-carte et moto. Le dessin du relief est dans estampe.js.
// Ne connaît rien du programme : app.js lui passe tracés et repères. Expose window.makeMap().
window.makeMap = (() => {
  const $ = i => document.getElementById(i), T = window.TERRAIN, C = window.CORE;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const TOP = 3.8, FOV = 30;   // plus haut sommet en km, champ de l'objectif
  const stage = $("stage"), pins = $("pins"), over = $("over"), puck = $("puck"), cible = $("cible"), mini = $("mini"), mtx = mini.getContext("2d");
  const stats = { frames: 0, last: 0 };
  let nuit = false, dirty = true, vw = 1, vh = 1, plat = 0, flat = false, prete = false, fini = false;
  const E = makeEstampe($("gl"), { salir: () => dirty = true }), { W, D, KM, monde: world, alt } = E;
  let lines = [], total = 0, prog = 1, hover = null, marks = [], tween = null, rider = null, clickCb = null, viewCb = null, wheel = 0, aim = null, ancre = null, base = null, blocks = [], roule = 0, serre = false, arbre = 1;
  const pad = { l: 0, t: 0, r: 0, b: 0 }; let padTo = { ...pad }, padT = null;

  // ---------- Projection ----------
  const geo = (x, z) => { const mx = (x / W + .5) * (T.x1 - T.x0) + T.x0, my = (z / D + .5) * (T.y1 - T.y0) + T.y0; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI, mx * 360 - 180]; };
  const mix = (a, b, k) => a + (b - a) * k, sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const relief = r => { r /= KM; return 1.25 + .5 * sst(1.5, 40, r) + 3.6 * sst(60, 520, r); };   // le relief s'exagère quand on prend du recul
  const yOf = m => m / 1000 * KM; let ex = 5;

  // ---------- Caméra ----------
  const cam = new THREE.PerspectiveCamera(FOV, 1, .05, 900); cam.position.set(0, 160, 90);
  over.addEventListener("wheel", onWheel, { passive: false });   // avant OrbitControls : le zoom vise le curseur
  const ctl = new THREE.OrbitControls(cam, over);
  Object.assign(ctl, { screenSpacePanning: false, enableDamping: !calm, dampingFactor: .14, minDistance: .16, maxDistance: 430, maxPolarAngle: 1.2, enableKeys: false, rotateSpeed: .6 });
  ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; ctl.touches = { ONE: -1, TWO: -1 };   // au doigt : voir « Gestes » plus bas
  let main = false; ctl.addEventListener("change", () => dirty = true); ctl.addEventListener("start", () => { main = true; elan = null; wheel = 0; if (!suivie()) tween = null; }); ctl.addEventListener("end", () => { main = false; dirty = true; });
  // Point central : la moto quand on roule, sinon le lieu choisi. Tant qu'il y en a un, glisser tourne autour au lieu de déplacer la carte.
  let autour = null, autourCb = null, elan = null; const suivie = () => !!rider && !rider.free, fixe = () => suivie() || !!autour;
  stage.addEventListener("pointerdown", () => { const f = fixe(); ctl.mouseButtons.LEFT = f ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; ctl.enablePan = !f; }, true);
  const v3 = new THREE.Vector3(), sph = new THREE.Spherical(), ray = new THREE.Raycaster();
  const orbit = () => sph.setFromVector3(v3.copy(cam.position).sub(ctl.target));
  const setCam = (x, y, z, r, p, a) => { ctl.target.set(x, y, z); cam.position.setFromSphericalCoords(r, Math.max(.001, p), a).add(ctl.target); dirty = true; };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const seat = (x, z, r) => flat ? 0 : yOf(alt(x, z)) * relief(r) * (r < 6 || autour ? 1 : .6), penche = r => mix(1.47, 1.2, sst(8, 60, r));
  // to : {x, z, dist, pol, az} ; along : route à survoler en chemin [[x,z]...]
  function fly(to, ms = 1100, along = null) {
    const s = orbit(), a = to.az ?? s.theta, turn = Math.atan2(Math.sin(a - s.theta), Math.cos(a - s.theta)), r = Math.min(425, Math.max(.17, to.dist));
    const from = { x: ctl.target.x, y: ctl.target.y, z: ctl.target.z, r: s.radius, p: s.phi, a: s.theta, f: plat }, end = { x: to.x, y: to.y ?? seat(to.x, to.z, r), z: to.z, r, p: flat ? .001 : Math.min(penche(r), to.pol ?? .75), a: s.theta + turn, f: flat ? 1 : 0 };
    // long saut : on prend de la hauteur au milieu pour garder ses repères
    const jump = Math.hypot(end.x - from.x, end.z - from.z), lift = Math.max(0, Math.min(2.2, jump / Math.max(from.r, end.r) - .7));
    wheel = 0; tween = { from, end, lift: along ? 0 : lift, along, t0: performance.now(), ms: calm ? 1 : Math.max(1, ms) }; dirty = true;
  }
  function step(now) {
    const t = Math.max(0, Math.min(1, (now - tween.t0) / tween.ms)), k = ease(t), { from: a, end: b } = tween; plat = mix(a.f, b.f, k);
    let x = mix(a.x, b.x, k), z = mix(a.z, b.z, k);
    if (tween.along) { const L = tween.along, i = Math.min(L.length - 1.001, k * (L.length - 1)), j = i | 0, rx = mix(L[j][0], L[j + 1][0], i - j), rz = mix(L[j][1], L[j + 1][1], i - j), w = Math.sin(Math.PI * k) ** .8; x = mix(x, rx, w); z = mix(z, rz, w); }
    setCam(x, mix(a.y, b.y, k), z, Math.exp(mix(Math.log(a.r), Math.log(b.r), k) + tween.lift * Math.sin(Math.PI * k) * .5), mix(a.p, b.p, k), mix(a.a, b.a, k)); if (t >= 1) tween = null;
  }
  // Cadre une liste de [lat,lon] dans la zone laissée libre par les panneaux : on essaie, on mesure, on corrige
  const essai = new THREE.PerspectiveCamera(FOV, 1, .05, 900);
  function poseEssai(x, y, z, r, p, a) { essai.position.setFromSphericalCoords(r, Math.max(.001, p), a); essai.position.x += x; essai.position.y += y; essai.position.z += z; essai.lookAt(x, y, z); essai.updateMatrixWorld(); }
  function cadrer(w, zoom, pol, az, zone) {
    let r = 30; const X = w.map(q => q[0]), Z = w.map(q => q[2]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), co = Math.cos(az), si = Math.sin(az), f = C.frame(vw, vh, padTo), g = zone || f, tan = Math.tan(FOV * Math.PI / 360); let x = (x0 + x1) / 2, z = (z0 + z1) / 2, y = 0, p = pol; r = Math.max(2, x1 - x0, z1 - z0) * 2;
    essai.aspect = vw / vh; essai.setViewOffset(vw, vh, vw / 2 - f.cx, vh / 2 - f.cy, vw, vh);
    for (let i = 0; i < 16; i++) {
      const e = flat ? .02 : relief(r); y = seat(x, z, r); p = Math.min(pol, penche(r)); poseEssai(x, y, z, r, p, az);
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, dos = false; for (const q of w) { v3.set(q[0], yOf(q[1]) * e, q[2]).applyMatrix4(essai.matrixWorldInverse); if (v3.z > -.02 * r) { dos = true; break; } v3.applyMatrix4(essai.projectionMatrix); const a = (v3.x + 1) / 2 * vw, b = (1 - v3.y) / 2 * vh; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
      if (dos) { r *= 1.6; continue; } const k = Math.max((a1 - a0) / g.w, (b1 - b0) / g.h, .001) * zoom, u = 2 * r * tan / vh, dx = ((a0 + a1) / 2 - g.cx) * u * .9, dz = ((b0 + b1) / 2 - g.cy) * u / Math.max(.35, Math.cos(p)) * .8; x += dx * co + dz * si; z += -dx * si + dz * co; r = Math.min(425, Math.max(1.4, r * Math.max(.4, Math.min(2.2, k)) ** .85));
    }
    return { x, y, z, r, p, az };
  }
  // Un point tombe-t-il sous une commande de la carte ? Si oui, zones plus petites à essayer : un peu plus haut, un peu à côté, puis davantage
  function masque(v, w) { poseEssai(v.x, v.y, v.z, v.r, v.p, v.az); const e = flat ? .02 : relief(v.r); return w.some(q => { v3.set(q[0], yOf(q[1]) * e, q[2]).applyMatrix4(essai.matrixWorldInverse).applyMatrix4(essai.projectionMatrix); const x = (v3.x + 1) / 2 * vw, y = (1 - v3.y) / 2 * vh; return blocks.some(b => x > b[0] - 14 && x < b[2] + 14 && y > b[1] - 14 && y < b[3] + 14); }); }
  function ailleurs() { const p = padTo, l = blocks.filter(b => b[2] > p.l + 1 && b[0] < vw - p.r - 1 && b[3] > p.t + 1 && b[1] < vh - p.b + 1); if (!l.length) return []; const a = Math.min(...l.map(b => b[0])), c = Math.max(...l.map(b => b[2])), h = Math.min(...l.map(b => b[1])); const m = (x, y, k) => x + Math.max(0, y - x) * k; return [.25, .5, .75, 1].flatMap(k => [{ ...p, b: m(p.b, vh - h + 16, k) }, a + c > vw - p.r + p.l ? { ...p, r: m(p.r, vw - a + 16, k) } : { ...p, l: m(p.l, c + 16, k) }]).map(q => C.frame(vw, vh, q)); }
  const echantillon = (pts, n, cles = 1) => { const pas = Math.max(1, Math.floor(pts.length / n)); return pts.filter((_, i) => !(i % pas) || i >= pts.length - cles).map(p => { const [x, z] = world(p[0], p[1]); return [x, alt(x, z), z]; }); };
  function fit(pts, { zoom = 1.25, pol = .98, az = 0, tour = null, cles, ms } = {}) {
    if (!pts.length) return; lacher(); if (flat) { pol = .001; az = 0; } const w = echantillon(pts, az === "beau" ? 44 : 160, cles), v0 = az === "beau" ? beau(w, zoom) : cadrer(w, zoom, pol, az); let v = v0;
    if (masque(v0, w)) for (const z of ailleurs()) { const u = cadrer(w, zoom, v0.p, v0.az, z); if (!masque(u, w)) { v = u; break; } }   // même angle, décalé du strict nécessaire
    let along = null; if (tour?.length > 1 && !calm) { const t = C.track(tour); if (t) along = Array.from({ length: 24 }, (_, i) => { const q = t.at(i / 23); return world(q.lat, q.lon); }); }
    fly({ x: v.x, z: v.z, dist: v.r, pol: v.p, az: v.az }, ms ?? (along ? 2000 : 1100), along);
  }
  // Point de vue d'une journée : bas sur l'horizon, une montagne au fond, et la route la moins cachée possible
  function beau(w, zoom) {
    let top = null;
    for (const pol of [1.36, 1.26, 1.14]) { for (let i = 0; i < 12; i++) {
      const az = i * Math.PI / 6, v = cadrer(w, zoom, pol, az), e = relief(v.r); poseEssai(v.x, v.y, v.z, v.r, v.p, az); const c = essai.position; if (c.y < yOf(alt(c.x, c.z)) * e + .06 * v.r) continue;
      let vis = 0; for (const q of w) if (!cache(c, q[0], q[1], q[2], e)) vis++; vis /= w.length; let mont = 0; for (let a = -.32; a < .33; a += .08) for (let d = v.r * .75; d < v.r + 24; d += 1.1) { const x = c.x - Math.sin(az + a) * d, z = c.z - Math.cos(az + a) * d; if (Math.abs(x) > W / 2 || Math.abs(z) > D / 2) break; const h = alt(x, z) / 1000; mont = Math.max(mont, (h * KM * e - c.y * .35) / d * 9 + Math.max(0, h - 2.6) * .25); }
      const bord = Math.abs(v.x - Math.sin(az) * 26) > W / 2 || Math.abs(v.z - Math.cos(az) * 26) > D / 2 ? .5 : 0, note = Math.min(vis, .92) * 2.2 + Math.min(1.1, mont) * .7 + Math.cos(az) * .08 - Math.log(v.r) * .35 - bord; if (!top || note > top.note + .12) top = { ...v, note, vis };
    } if (top?.vis > .7) break; }
    return top || cadrer(w, zoom, .98, 0);
  }
  // Vole vers un lieu ; avec un nom, il devient le point central
  const goTo = (lat, lon, dist = 6, nom = "") => { const [x, z] = world(lat, lon), s = orbit(); if (rider) rider.free = true; nom && !flat ? tenir(x, z, nom) : lacher(); fly({ x, z, dist: dist || s.radius, pol: dist ? 1.2 : s.phi, az: s.theta }, 1300); };
  const zoom = f => { const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius * f, pol: s.phi, az: s.theta }, 300); };
  const turn = d => { const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: s.phi, az: s.theta + d }, 350); };
  const north = () => { const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: Math.min(s.phi, .98), az: 0 }, 600); };
  const pan = (dx, dy) => { const s = orbit(); if (autour) return fly({ x: autour.x, z: autour.z, dist: s.radius, pol: Math.max(.2, s.phi - dy * .2), az: s.theta + dx * .35 }, 260); const k = s.radius * .2, c = Math.cos(s.theta), n = Math.sin(s.theta); fly({ x: ctl.target.x + (dx * c + dy * n) * k, z: ctl.target.z + (-dx * n + dy * c) * k, dist: s.radius, pol: s.phi, az: s.theta }, 260); };
  function setFlat(f) { lacher(); flat = f; ctl.enableRotate = !f; const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: .98, az: 0 }, 700); }

  function ground(px, py) {   // point du sol sous un pixel, relief compris
    ray.setFromCamera({ x: px / vw * 2 - 1, y: 1 - py / vh * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.02) return null;
    let t = Math.max(0, (yOf(TOP * 1000) * ex - o.y) / d.y), end = -o.y / d.y; const n = Math.max(.02 * Math.min(1, orbit().radius / 4), (end - t) / 260);
    for (; t < end; t += n) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= yOf(alt(x, z)) * ex) break; } t = Math.min(t, end); return [o.x + d.x * t, o.z + d.z * t];
  }
  function onWheel(e) {
    e.preventDefault(); e.stopImmediatePropagation(); const r = stage.getBoundingClientRect(); elan = null; if (suivie() && tween) return; tween = null;
    const vise = [e.clientX - r.left, e.clientY - r.top]; if (!wheel || !aim || Math.hypot(vise[0] - aim[0], vise[1] - aim[1]) > 2) ancre = null; aim = vise; wheel += Math.max(-1.2, Math.min(1.2, e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? .01 : .0016))); wheel = Math.max(-2, Math.min(2, wheel)); if (calm) wheelStep(1e4); dirty = true;
  }
  function wheelStep(dt) {
    const k = wheel * (1 - Math.exp(-dt / 70)); wheel -= k; if (Math.abs(wheel) < .002) wheel = 0;
    const s = orbit(), r = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, s.radius * Math.exp(k))), f = r / s.radius, p = f !== 1 && !fixe() && (ancre ||= ground(...aim)), phi = Math.min(s.phi, penche(r)); let { x, y, z } = ctl.target; if (p) [x, z] = C.zoomAt([x, z], p, f);
    if (!suivie()) y = mix(y, seat(x, z, r), autour ? 1 : .12); setCam(x, y, z, r, phi, s.theta); if (!p) return;
    // le relief change de hauteur avec le recul : on recale pour garder sous le curseur l'endroit visé
    ex = mix(relief(r), .02, plat);
    for (let i = 0; i < 2; i++) { cam.updateMatrixWorld(); const q = ground(...aim); if (!q) break; const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz), k = Math.min(1, .25 * r / (d || 1)); x += dx * k; z += dz * k; setCam(x, y, z, r, phi, s.theta); }
  }
  const approcher = (px, py) => { if (suivie()) return; const p = autour ? [autour.x, autour.z] : ground(px, py); if (p) { const s = orbit(); fly({ x: p[0], z: p[1], dist: s.radius * .45, pol: s.phi, az: s.theta }, 500); } };
  over.addEventListener("dblclick", e => { const r = stage.getBoundingClientRect(); approcher(e.clientX - r.left, e.clientY - r.top); });

  // ---------- Gestes : un doigt déplace (ou tourne autour du point central), deux doigts zooment, pivotent et inclinent ----------
  const tenir = (x, z, nom) => { autour = { x, z, nom }; elan = null; autourCb?.(autour); dirty = true; }, lacher = () => { if (!autour) return; autour = null; elan = null; autourCb?.(null); dirty = true; };
  const borne = (p, r) => flat ? .001 : Math.max(.12, Math.min(penche(r), p)), portee = r => Math.min(ctl.maxDistance, Math.max(ctl.minDistance, r));
  function pose(x, y, z, r, p, a) { setCam(x, y, z, r, p, a); cam.lookAt(ctl.target); cam.updateMatrixWorld(); }
  // Le milieu de l'écran, ou un point touché, devient le point central. Au milieu, la vue ne bouge pas.
  function tournerIci(px, py, nom = "Ce point") {
    if (flat || suivie()) return; const f = C.frame(vw, vh, pad), milieu = px == null; tween = null; elan = null; cam.updateMatrixWorld(); const p = milieu ? ground(f.cx, f.cy) : ground(px, py); if (!p && !milieu) return; const [x, z] = p || [ctl.target.x, ctl.target.z]; tenir(x, z, nom); const s = orbit();
    if (!milieu) return fly({ x, z, dist: s.radius, pol: s.phi, az: s.theta }, 500);
    const { phi, theta } = s, y = yOf(alt(x, z)) * ex, r = portee(Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z)); pose(x, y, z, r, borne(phi, r), theta);
  }
  // Zoome, tourne et incline sans quitter le point central ; pendant un vol, corrige le départ et l'arrivée
  function manier(k, da, dp) {
    if (flat) da = dp = 0; if (suivie()) { const v = VUES[vueM]; rider.da += da; rider.dp = borne(v.pol + rider.dp + dp, v.dist) - v.pol; }
    if (tween) { for (const q of [tween.from, tween.end]) { q.r = portee(q.r * k); q.a += da; q.p = borne(q.p + dp, q.r); } dirty = true; return; }
    const s = orbit(), r = portee(s.radius * k), a = s.theta + da, p = borne(s.phi + dp, r), { x, y, z } = ctl.target; pose(x, autour ? seat(x, z, r) : y, z, r, p, a);
  }
  const saisir = (px, py) => { const p = ground(px, py), c = cam.position; return p && Math.hypot(p[0] - c.x, p[1] - c.z) < 4 * orbit().radius ? p : null; };
  // Ramène sous le doigt le sol saisi au départ ; près de l'horizon, avance à la vitesse du centre de l'image
  function trainer(sol, px, py, dx, dy) {
    const s = orbit(), { radius: r, phi, theta } = s, lim = r * .35; let mx = 0, mz = 0;
    if (sol) { ray.setFromCamera({ x: px / vw * 2 - 1, y: 1 - py / vh * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction, t = (yOf(alt(...sol)) * ex - o.y) / d.y; if (d.y > -.015 || t < 0) return; mx = sol[0] - o.x - d.x * t; mz = sol[1] - o.z - d.z * t; }
    else { const u = 2 * r * Math.tan(FOV * Math.PI / 360) / vh, a = -dx * u, b = -dy * u / Math.max(.35, Math.cos(phi)), c = Math.cos(theta), n = Math.sin(theta); mx = a * c + b * n; mz = -a * n + b * c; }
    const L = Math.hypot(mx, mz), k = L > lim ? lim / L : 1, x = ctl.target.x + mx * k, z = ctl.target.z + mz * k; pose(x, mix(ctl.target.y, seat(x, z, r), .08), z, r, phi, theta);
  }
  function pincer(sol, m, k, da, dx, dy) {
    const s = orbit(), r = portee(s.radius * k), a = s.theta + (flat ? 0 : da), p = borne(s.phi, r), { x, y, z } = ctl.target; pose(x, mix(y, seat(x, z, r), .12), z, r, p, a); ex = mix(relief(r), .02, plat); for (let i = 0; i < (sol ? 2 : 1); i++) trainer(sol, ...m, dx, dy);
  }
  let g = null, tape = null;   // geste en cours, dernière touche brève
  const doigts = e => { const r = stage.getBoundingClientRect(); return [...e.touches].filter(t => stage.contains(t.target)).slice(0, 2).map(t => [t.clientX - r.left, t.clientY - r.top]); };
  const TOUR = () => 3.6 / Math.min(vw, 700), PENTE = .0055;
  function debut(l, neuf) {
    clearTimeout(g?.long); const [a, b] = l, m = b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a; g = { n: l.length, l, m, m0: m, t0: neuf ? performance.now() : 0, trace: [], actif: false, sol: fixe() ? null : saisir(...m) };
    if (b) Object.assign(g, { d: Math.hypot(b[0] - a[0], b[1] - a[1]), w: Math.atan2(b[1] - a[1], b[0] - a[0]), l0: l, genre: "", tourne: 0 });
  }
  stage.addEventListener("touchstart", e => {
    const l = doigts(e); if (!l.length) return; if (e.target === over) { e.preventDefault(); stage.focus({ preventScroll: true }); } main = true; elan = null; wheel = 0; if (!fixe()) tween = null; cam.updateMatrixWorld(); debut(l, l.length === 1);
    if (l.length === 1 && e.target === over && !fixe() && !flat && !stage.classList.contains("pick")) { const mien = g; g.long = setTimeout(() => { if (g !== mien || g.actif) return; navigator.vibrate?.(12); tournerIci(...g.m, "Ce point"); g.t0 = 0; }, 480); }
  }, { passive: false, capture: true });
  stage.addEventListener("touchmove", e => {
    if (!g) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); const l = doigts(e); if (l.length !== g.n) return l.length ? debut(l) : undefined; const now = performance.now(); cam.updateMatrixWorld();
    if (g.n === 1) {
      const [p] = l; if (!g.actif) { if (Math.hypot(p[0] - g.m0[0], p[1] - g.m0[1]) < 6) return; clearTimeout(g.long); g.actif = true; if (!fixe()) tween = null; }
      const dx = p[0] - g.m[0], dy = p[1] - g.m[1]; if (fixe()) manier(1, -dx * TOUR(), -dy * PENTE); else trainer(g.sol, ...p, dx, dy); g.m = p;
      const s = orbit(); g.trace.push({ t: now, x: ctl.target.x, z: ctl.target.z, dx, dy, r: s.radius }); while (g.trace.length > 1 && now - g.trace[0].t > 90) g.trace.shift(); return;
    }
    const [a, b] = l, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.max(20, Math.hypot(b[0] - a[0], b[1] - a[1])), w = Math.atan2(b[1] - a[1], b[0] - a[0]), da = Math.atan2(Math.sin(w - g.w), Math.cos(w - g.w)), dx = m[0] - g.m[0], dy = m[1] - g.m[1];
    if (!g.genre) {   // on attend de savoir : deux doigts qui montent ou descendent ensemble inclinent, le reste zoome et pivote
      const va = [a[0] - g.l0[0][0], a[1] - g.l0[0][1]], vb = [b[0] - g.l0[1][0], b[1] - g.l0[1][1]], droit = v => Math.abs(v[1]) > 8 && Math.abs(v[1]) > 1.3 * Math.abs(v[0]), k = Math.abs(Math.log(d / g.d));
      if (droit(va) && droit(vb) && va[1] * vb[1] > 0 && k < .16 && Math.abs(da) < .2 && !flat) g.genre = "incline"; else if (k > .05 || Math.abs(da) > .09 || Math.hypot(m[0] - g.m0[0], m[1] - g.m0[1]) > 18) g.genre = "pince"; else return;
      Object.assign(g, { m, d, w, actif: true, vire: Math.abs(da) > .09 }); return;
    }
    if (g.genre === "incline") manier2(dy); else {
      if (!g.vire && Math.abs(da) > .12) { g.vire = true; g.w = w; } const tour = g.vire ? Math.atan2(Math.sin(w - g.w), Math.cos(w - g.w)) : 0, k = g.d / d; if (g.vire) g.w = w;
      if (fixe()) manier(k, tour, 0); else pincer(g.sol, m, k, tour, dx, dy); g.d = d;
    }
    g.m = m;
  }, { passive: false, capture: true });
  function manier2(dy) { const s = orbit(), { radius: r, phi, theta } = s; if (fixe()) return manier(1, 0, -dy * PENTE); const { x, y, z } = ctl.target; pose(x, y, z, r, borne(phi - dy * PENTE, r), theta); }
  const lever = e => {
    if (!g) return; const l = doigts(e); if (l.length) return debut(l); const now = performance.now(), T = g.trace, bref = !g.actif && g.t0 && now - g.t0 < 280 && e.target === over; clearTimeout(g.long); main = false; dirty = true;
    if (bref) { const [x, y] = g.m; if (tape && now - tape.t < 340 && Math.hypot(x - tape.x, y - tape.y) < 36) { tape = null; approcher(x, y); } else tape = { t: now, x, y }; }
    else if (!calm && T.length > 2 && now - T[T.length - 1].t < 60) { const a = T[0], b = T[T.length - 1], dt = Math.max(16, b.t - a.t); elan = fixe() ? { a: -T.slice(1).reduce((s, q) => s + q.dx, 0) / dt * TOUR(), p: -T.slice(1).reduce((s, q) => s + q.dy, 0) / dt * PENTE } : { x: (b.x - a.x) / dt, z: (b.z - a.z) / dt }; }
    g = null;
  };
  stage.addEventListener("touchend", lever, true); stage.addEventListener("touchcancel", lever, true);
  function elanStep(dt) {
    const k = Math.exp(-dt / 230), s = orbit(), { radius: r, phi, theta } = s; if ("a" in elan) { manier(1, elan.a * dt, elan.p * dt); elan.a *= k; elan.p *= k; if (Math.hypot(elan.a, elan.p) < 6e-5) elan = null; }
    else { const x = ctl.target.x + elan.x * dt, z = ctl.target.z + elan.z * dt; pose(x, mix(ctl.target.y, seat(x, z, r), .08), z, r, phi, theta); elan.x *= k; elan.z *= k; if (Math.hypot(elan.x, elan.z) < r * 2e-5) elan = null; }
  }

  // Les panneaux masquent une partie de l'écran : le centre optique se décale vers la zone libre
  function setPad(p, now, rects = []) { blocks = rects; padTo = { ...pad, ...p }; if (now || calm) { Object.assign(pad, padTo); offset(); } else padT = { from: { ...pad }, t0: performance.now() }; dirty = true; }
  // Derrière la moto, elle se tient au tiers bas de l'image pour laisser la place au ciel
  function offset() { const f = C.frame(vw, vh, pad), bas = roule * Math.min(vh * .17, f.h * .2); cam.setViewOffset(vw, vh, vw / 2 - f.cx + roule * f.w * .10, vh / 2 - f.cy - bas, vw, vh); dirty = true; }

  // ---------- Routes ----------
  let prog0 = 0;   // {pts, day, on (jour ouvert), ferry, crow}
  function setLines(a, reveal) {
    lines = a; total = 0; const long = l => { let d = 0; for (let i = 1; i < l.pts.length; i++) { const p = world(...l.pts[i - 1]), q = world(...l.pts[i]); d += Math.hypot(q[0] - p[0], q[1] - p[1]); } return d; }; for (const l of lines) if (l.on) { l.o = total; l.lon = long(l); total += l.lon; }
    E.setLignes(lines); if (rider) E.setPiste(rider.t); prog = reveal && !calm && total ? 0 : 1; if (!prog) prog0 = performance.now(); dirty = true;
  }
  const m4 = new THREE.Matrix4(); let P = m4.elements;
  const proj = (x, m, z) => { const y = yOf(m) * ex, w = P[3] * x + P[7] * y + P[11] * z + P[15]; return [(P[0] * x + P[4] * y + P[8] * z + P[12]) / w * vw / 2 + vw / 2, vh / 2 - (P[1] * x + P[5] * y + P[9] * z + P[13]) / w * vh / 2, w]; };
  function behind(x, m, z) {   // une montagne cache-t-elle ce point ?
    return !(flat || plat > .5) && cache(cam.position, x, m, z, ex);
  }
  function cache(c, x, m, z, ex) {
    const y = yOf(m) * ex + .03, dx = c.x - x, dy = c.y - y, dz = c.z - z, L = Math.hypot(dx, dy, dz), cap = yOf(TOP * 1000) * ex;
    for (let s = Math.min(.22, L * .05); s < L; s *= 1.35) { const k = s / L, Y = y + dy * k; if (Y > cap) return false; if (Y < yOf(alt(x + dx * k, z + dz * k)) * ex) return true; } return false;
  }

  // ---------- Repères : {el, lat, lon, pr (priorité), must, geo, tige (nom planté au-dessus du lieu), objet, max} ----------
  function mesurer() { for (const m of marks) { const b = m.el.querySelector("b"); m.y = alt(m.x, m.z); m.lw = b.offsetWidth; m.lh = b.offsetHeight; } dirty = true; }
  function setMarks(a) { pins.replaceChildren(...a.map(m => m.el)); marks = a.map(m => { const [x, z] = world(m.lat, m.lon); return { ...m, x, z }; }).sort((p, q) => q.pr - p.pr); mesurer(); }
  const setReperes = a => E.setReperes(a.map(o => { const [x, z] = world(o.lat, o.lon); return { ...o, x, z }; }));
  function place() {
    const used = [...blocks], hit = (a, b, c, d) => used.some(r => a < r[2] && c > r[0] && b < r[3] && d > r[1]), s = orbit().radius, u = vh / (2 * Math.tan(FOV * Math.PI / 360)), suivi = roule > .5;
    for (const m of marks) {
      const [px, py, w] = proj(m.x, m.y, m.z), out = w <= .01 || px < -20 || px > vw + 20 || py < -20 || py > vh + 80 || (m.max && s > m.max) || (suivi && w > 9 && !m.must); let show = !out, side = "", etat = "bas"; const q = m.el.dataset, R = m.geo ? 0 : m.el.classList.contains("spot") ? 11 : 7;
      if (show && m.tige) {   // le nom en drapeau au-dessus du lieu, sinon rangé à côté de son point
        const h = Math.min(suivi ? 220 : 110, m.objet ? E.hautRepere(m.objet, arbre) * KM / Math.max(.01, w) * u * Math.sin(Math.max(.3, sph.phi)) + 8 : m.el.classList.contains("mont") ? 12 : 18), gauche = c => c === "r" ? px : px - m.lw;
        for (const k of [h, h + 32]) { const t = py - k - m.lh, c = t > 4 && py - k < vh - 4 && [m.side, "r", "l"].find(c => (c === "r" || c === "l") && gauche(c) > 4 && gauche(c) + m.lw < vw - 4 && !hit(gauche(c), t, gauche(c) + m.lw, t + m.lh)); if (c) { etat = "haut"; side = m.side = c; m.el.style.setProperty("--h", k.toFixed(0) + "px"); used.push([gauche(c), t, gauche(c) + m.lw, t + m.lh]); break; } }
      }
      if (show && !m.geo && etat === "bas") { show = m.must || !hit(px - R + 3, py - R + 3, px + R - 3, py + R - 3); if (show) used.push([px - R, py - R, px + R, py + R]); }
      if (show && etat === "bas") { const box = { r: [px + 10, py - m.lh / 2], l: [px - 10 - m.lw, py - m.lh / 2], b: [px - m.lw / 2, py + 10], t: [px - m.lw / 2, py - 10 - m.lh], c: [px - m.lw / 2, py - m.lh / 2] }; for (const k of m.geo ? "c" : ("rlbt".includes(m.side) ? m.side || "" : "") + "rlbt") { const [a, b] = box[k]; if (a > 4 && a + m.lw < vw - 4 && b > 4 && b + m.lh < vh - 4 && !hit(a, b, a + m.lw, b + m.lh)) { side = m.side = k; used.push([a, b, a + m.lw, b + m.lh]); break; } } }
      if (m.geo || m.el.classList.contains("mont")) show &&= !!side; m.el.classList.toggle("off", !show); q.side = side || "none"; q.etat = etat;
      if (show) { m.el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; if (!m.geo) m.el.classList.toggle("hid", !m.must && behind(m.x, m.y, m.z)); }
    }
    { const c = autour && !suivie(), q = c && proj(autour.x, alt(autour.x, autour.z), autour.z); cible.hidden = !c || q[2] <= .01; if (c) cible.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) scaleY(${Math.max(.34, Math.cos(sph.phi)).toFixed(3)})`; }
    if (rider?.pos) { const a = proj(...rider.pos), b = proj(...ahead(1.5)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1) rider.rot = Math.atan2(b[0] - a[0], a[1] - b[1]); puck.style.transform = `translate(${(a[0] - 18).toFixed(1)}px,${(a[1] - 18).toFixed(1)}px) rotate(${(rider.rot || 0).toFixed(3)}rad)`; puck.classList.toggle("off", !actif() || a[2] <= .01 || (s < 16 && !flat && !behind(...rider.pos))); }
  }

  // ---------- Mini-carte ----------
  const MW = 160, MH = 122;
  function drawMini() {
    if (!mini.offsetParent) return; if (mini.width !== MW * 2) { mini.width = MW * 2; mini.height = MH * 2; } if (!base) base = E.vignette(MW * 2, MH * 2);
    const X = x => (x / W + .5) * MW, Y = z => (z / D + .5) * MH; mtx.setTransform(2, 0, 0, 2, 0, 0); mtx.drawImage(base, 0, 0, MW, MH); mtx.lineJoin = mtx.lineCap = "round"; const any = lines.some(l => l.on);
    for (const l of lines) { mtx.beginPath(); l.pts.forEach((q, i) => { if (i % 6 && i < l.pts.length - 1) return; const [x, z] = world(q[0], q[1]); i ? mtx.lineTo(X(x), Y(z)) : mtx.moveTo(X(x), Y(z)); }); mtx.strokeStyle = E.teinte(l.ferry ? "iSnow" : "iRoute"); mtx.globalAlpha = any && !l.on ? .45 : 1; mtx.lineWidth = l.on ? 2.4 : 1.4; mtx.stroke(); } mtx.globalAlpha = 1;
    const f = C.frame(vw, vh, pad), max = orbit().radius * 3, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { ray.setFromCamera({ x: (f.cx + i * f.w / 2) / vw * 2 - 1, y: 1 - (f.cy + j * f.h / 2) / vh * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction, t = d.y < -.01 ? Math.min(max, -o.y / d.y) : max; return [X(o.x + d.x * t), Y(o.z + d.z * t)]; });
    mtx.beginPath(); c.forEach((p, i) => i ? mtx.lineTo(...p) : mtx.moveTo(...p)); mtx.closePath(); mtx.fillStyle = E.teinte("iSnow"); mtx.globalAlpha = nuit ? .16 : .35; mtx.fill(); mtx.globalAlpha = 1; mtx.strokeStyle = E.teinte(nuit ? "iSnow" : "iInk"); mtx.lineWidth = 1.25; mtx.stroke();
    if (rider?.pos && actif()) { mtx.beginPath(); mtx.arc(X(rider.pos[0]), Y(rider.pos[2]), 3.5, 0, 7); mtx.fillStyle = E.teinte("iRoute"); mtx.fill(); mtx.strokeStyle = E.teinte("iSnow"); mtx.lineWidth = 1.5; mtx.stroke(); }
  }
  mini.addEventListener("pointerdown", e => { lacher(); if (rider) rider.free = true; const r = mini.getBoundingClientRect(), s = orbit(); fly({ x: ((e.clientX - r.left) / r.width - .5) * W, z: ((e.clientY - r.top) / r.height - .5) * D, dist: Math.max(4, s.radius), pol: s.phi, az: s.theta }, 500); });

  // ---------- Moto ----------
  const VUES = { moto: { dist: .205, pol: 1.455, ms: 520 }, large: { dist: 4.6, pol: 1.2, ms: 150 }, carte: { dist: 15, pol: .5, ms: 130 } }; let vueM = "large";
  function setRider(t) { if (rider?.t === t) return; rider = t && { t, f: 0, play: false, free: true, da: 0, dp: 0 }; E.setPiste(t); if (t && prete) seek(0); if (!t) quitter(); puck.toggleAttribute("hidden", !t); dirty = true; }
  function seek(f) { rider.f = Math.max(0, Math.min(1, f)); const q = lines.length ? E.surPiste(rider.f) : [0, 0, 0]; rider.pos = [q[0], q[1] * 1000, q[2]]; if (!rider.free && tween?.suit) return viser(); if (!rider.play && !rider.free && !tween) { const s = orbit(); setCam(q[0], yOf(rider.pos[1]) * relief(s.radius) + leve(), q[2], s.radius, s.phi, flat || vueM === "carte" ? s.theta : look() + rider.da); } dirty = true; }
  const actif = () => rider.f > 0 || rider.play || !rider.free;   // la moto ne se montre que si on roule ou si on lit le profil
  const ahead = km => { const q = E.surPiste(Math.min(1, rider.f + km / rider.t.len)); return [q[0], q[1] * 1000, q[2]]; };
  const look = () => { const k = vueM === "moto" ? 1.1 : 5, a = rider.f > 1 - k / rider.t.len ? E.surPiste(Math.max(0, 1 - k / rider.t.len)) : E.surPiste(rider.f), b = E.surPiste(Math.min(1, Math.max(rider.f, 0) + k / rider.t.len)); return Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])) + (vueM === "moto" ? .16 : 0); };
  const leve = () => vueM === "moto" ? .055 * KM : 0;
  // Hauteur de vue qui passe au-dessus des collines entre la caméra et la moto
  function degage(r, p, a, y) { const [x, , z] = rider.pos; for (let q = p; q > .5; q -= .05) { let ok = true; for (let k = .35; k <= 1.02; k += .13) { const X = x + r * k * Math.sin(q) * Math.sin(a), Z = z + r * k * Math.sin(q) * Math.cos(a); if (yOf(alt(X, Z)) * ex > y + r * k * Math.cos(q) - .05 * r * k) { ok = false; break; } } if (ok) return q; } return .5; }
  function vue(v) { vueM = v; if (rider && !rider.free) follow(); }
  const follow = () => { lacher(); elan = null; rider.da = rider.dp = 0; rider.free = false; serre = vueM === "moto"; rider.hold = performance.now() + (calm ? 0 : 1000); tween = null; viser(); };
  // Vole vers la moto ; si elle change de place pendant le vol, l'arrivée se déplace avec elle
  function viser() {
    const t = tween, v = VUES[vueM], e = relief(v.dist), a = (flat || vueM === "carte" ? 0 : look()) + rider.da, old = ex; ex = e; const y = yOf(rider.pos[1]) * e, p = flat ? .001 : degage(v.dist, v.pol + rider.dp, a, y); ex = old;
    fly({ x: rider.pos[0], y: flat ? 0 : y + leve(), z: rider.pos[2], dist: v.dist, pol: p, az: a }, 1300); tween.suit = true; if (t) Object.assign(tween, { from: t.from, t0: t.t0, lift: t.lift });
  }
  function quitter() { serre = false; if (rider) rider.free = true; }
  function play(ms, cb, end) { if (rider.f >= 1) seek(0); const deja = !rider.free; Object.assign(rider, { play: true, ms, cb, end }); if (!deja) follow(); }
  const pause = () => { if (rider) rider.play = false; dirty = true; };
  function ride(now, dt) {
    if (now < rider.hold) return; seek(rider.f + dt / rider.ms); rider.cb?.(rider.f);
    if (!rider.free && !tween) { const s = orbit(), v = VUES[vueM]; let a = s.theta; if (!flat && vueM !== "carte") { const w = look() + rider.da, d = Math.atan2(Math.sin(w - a), Math.cos(w - a)); a += d * (1 - Math.exp(-dt / (vueM === "moto" ? 420 : 900))); } const y = yOf(rider.pos[1]) * ex, p = flat ? .001 : mix(s.phi, Math.min(v.pol + rider.dp, degage(s.radius, v.pol + rider.dp, a, y)), 1 - Math.exp(-dt / 380)); setCam(rider.pos[0], flat ? 0 : mix(ctl.target.y, y + leve(), 1 - Math.exp(-dt / 160)), rider.pos[2], s.radius, p, a); }
    if (rider.f >= 1) { rider.play = false; rider.end?.(); }
  }

  // ---------- Boucle : ne dessine que si quelque chose a bougé, puis affine l'image à l'arrêt ----------
  let prev = 0, encore = 0, attend = false, bougeait = false, tirage = false, essaiSoir = 0;
  function loop(now) {
    requestAnimationFrame(loop); const brut = now - prev, dt = Math.min(80, brut); prev = now;
    if (tween) step(now); if (elan) elanStep(dt); if (wheel) wheelStep(dt); if (rider?.play) ride(now, Math.min(600, brut));   // en temps réel, même à quelques images par seconde
    if (padT) { const k = ease(Math.min(1, (now - padT.t0) / 380)); for (const i in pad) pad[i] = mix(padT.from[i], padTo[i], k); if (k >= 1) padT = null; offset(); }
    { const w = serre && rider && !rider.free ? 1 : 0; if (roule !== w) { roule = calm ? w : Math.abs(w - roule) < .01 ? w : mix(roule, w, 1 - Math.exp(-dt / 260)); offset(); } }
    if (prog < 1) { prog = Math.min(1, (now - prog0) / 1700); prog = prog >= 1 ? 1 : ease(prog); dirty = true; }
    ctl.maxPolarAngle = flat ? .001 : Math.max(penche(orbit().radius), tween || tirage ? 1.5 : 0);
    { const s = orbit(), a = s.theta, p = s.phi; ctl.update(); if (suivie() && main) { const q = orbit(); rider.da += Math.atan2(Math.sin(q.theta - a), Math.cos(q.theta - a)); rider.dp = Math.max(-1.3, rider.dp + q.phi - p); } } const g = ctl.target, lx = Math.max(-W / 2, Math.min(W / 2, g.x)), lz = Math.max(-D / 2, Math.min(D / 2, g.z)); if (lx !== g.x || lz !== g.z) { cam.position.x += lx - g.x; cam.position.z += lz - g.z; g.x = lx; g.z = lz; }
    const s = orbit(), r = s.radius; ex = mix(relief(r), .02, plat); const floor = yOf(alt(cam.position.x, cam.position.z)) * ex + Math.min(.25, r * .09); if (!flat && cam.position.y < floor) { cam.position.y = floor; cam.lookAt(g); dirty = true; }
    const bouge = !!(tween || wheel || elan || padT || prog < 1 || main || rider?.play || (roule > 0 && roule < 1)); if (bougeait && !bouge) dirty = true; bougeait = bouge;
    if (!prete || (!dirty && !encore && fini)) return; const neuf = dirty || encore; dirty = false; const t0 = performance.now(); if (neuf) fini = false;
    cam.near = Math.min(4, r * .045); if (neuf) cam.updateProjectionMatrix(); cam.updateMatrixWorld(); m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); P = m4.elements;
    const o = E.image({ cam, cible: g, r, ex, flat: plat > .5, f: rider && actif() ? rider.f : null, roule, soir: tirage ? essaiSoir : rider && !flat ? sst(.72, .99, rider.f) * (1 - sst(14, 40, r)) : 0, lim: prog * total, hover, bouge, neuf, dt: brut }); encore = o.encore; attend = o.attend; fini = o.fini && !encore; arbre = o.s;
    if (neuf) { place(); drawMini(); viewCb?.({ az: s.theta, flat, kmPerPx: 2 * r * Math.tan(FOV * Math.PI / 360) / vh / KM }); } stats.frames++; stats.last = performance.now() - t0;
  }
  function size() { const r = stage.getBoundingClientRect(); vw = Math.round(r.width) || 1; vh = Math.round(r.height) || 1; E.dim(vw, vh); cam.aspect = vw / vh; offset(); }
  new ResizeObserver(size).observe(stage); size();
  function theme() { const t = document.documentElement.dataset.theme; E.sombre(nuit = t ? t === "dark" : matchMedia("(prefers-color-scheme:dark)").matches); base = null; dirty = true; }
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", theme); theme();
  const load = async onp => { await E.charger(onp); prete = true; base = null; mesurer(); if (rider) seek(rider.f); dirty = true; };

  let down = null; over.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  addEventListener("pointerup", e => { if (!clickCb || !prete || e.target !== over || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const r = stage.getBoundingClientRect(), p = ground(e.clientX - r.left, e.clientY - r.top); if (p && Math.abs(p[0]) < W / 2 && Math.abs(p[1]) < D / 2) clickCb(...geo(...p)); });
  requestAnimationFrame(loop);
  return {
    load, fit, goTo, tournerIci, lacher, onAutour: f => autourCb = f, zoom, turn, north, pan, setFlat, setPad, setLines, setMarks, setReperes, mesurer, setRider, seek, play, follow, vue, quitter, pause, stats, moteur: E, allure: () => VUES[vueM].ms, altAt: (a, b) => alt(...world(a, b)), onClick: f => clickCb = f, onView: f => { viewCb = f; dirty = true; }, hover: d => { if (hover !== d) { hover = d; dirty = true; } },
    // Tirage des images de lieux (tools/estampes.js) : vue basse d'un lieu, tournée vers la plus belle montagne
    tirage: o => { essaiSoir = 0; tirage = o; dirty = true; },
    portrait: (lat, lon, { km, pol = null, az = null, soir = 0, repere = false, grand = repere }) => { const [x, z] = world(lat, lon), r = km * KM; essaiSoir = soir; tween = null; E.loupe(grand ? km * .2 / (3.1 * E.taille(km, 0)) : 1); let best = null; for (let i = 0; i < 24; i++) { const a = az ?? i * Math.PI / 12, p = pol ?? 1.42, e = relief(r), y = yOf(alt(x, z)) * e + (repere ? .17 : .08) * km * KM; poseEssai(x, y, z, r, p, a); const c = essai.position, libre = !cache(c, x, alt(x, z), z, e) && c.y > yOf(alt(c.x, c.z)) * e + .03 * r; let m = 0; for (let k = -.18; k < .19; k += .06) for (let d = r * 1.4; d < 14; d += .3) { const X = c.x - Math.sin(a + k) * d, Z = c.z - Math.cos(a + k) * d; if (Math.abs(X) > W / 2 || Math.abs(Z) > D / 2) break; m = Math.max(m, (yOf(alt(X, Z)) * e - c.y) / d); } const n = Math.min(m, .22) * 8 + (libre ? 2 : 0); if (!best || n > best.n) best = { n, a, y, p }; if (az != null) break; } setCam(x, best.y, z, r, best.p, best.a); },
    poser: (lat, lon, dist, pol, az) => { const [x, z] = world(lat, lon); tween = null; setCam(x, yOf(alt(x, z)) * relief(dist), z, dist, pol, az); },
    screen: (a, b) => { const [x, z] = world(a, b); return proj(x, alt(x, z), z).slice(0, 2); }, at: (px, py) => { const p = ground(px, py); return p && geo(...p); }, get view() { const s = orbit(), g = geo(ctl.target.x, ctl.target.z); return { lat: g[0], lon: g[1], dist: s.radius, az: s.theta, pol: s.phi, flat, pret: prete && fini && !dirty && !attend, autour: autour?.nom || "", moving: !!(tween || elan || wheel || padT || prog < 1), riding: !!rider?.play, free: !!rider?.free, vue: vueM }; }
  };
});
