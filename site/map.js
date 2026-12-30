// Carte en relief : terrain Three.js, tracés dessinés sur un calque 2D, repères en HTML.
// Expose window.MAP. Ne connaît rien du programme : app.js lui passe tronçons et repères.
{
  const $ = i => document.getElementById(i), T = window.TERRAIN;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const W = 100, D = W * (T.y1 - T.y0) / (T.x1 - T.x0), KM = W / 541, EX = 2.8;   // unités par km, exagération du relief
  const stage = $("stage"), pins = $("pins"), over = $("over"), ctx = over.getContext("2d"), bike = $("bike");
  let H = null, ex = EX, flat = false, dirty = true, vw = 1, vh = 1, dpr = 1;
  let lines = [], marks = [], tween = null, rider = null, clickCb = null;

  const ren = new THREE.WebGLRenderer({ canvas: $("gl"), antialias: true });
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#34709a");
  const cam = new THREE.PerspectiveCamera(38, 1, .05, 600); cam.position.set(0, 90, 60);
  const ctl = new THREE.OrbitControls(cam, over);
  ctl.screenSpacePanning = false; ctl.enableDamping = !calm; ctl.dampingFactor = .12;
  ctl.minDistance = 2.2; ctl.maxDistance = 190; ctl.maxPolarAngle = 1.22; ctl.enableKeys = false;
  ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  ctl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  ctl.addEventListener("change", () => dirty = true);
  ctl.addEventListener("start", () => { tween = null; if (rider) rider.free = true; });

  const world = (lat, lon) => {
    const u = ((lon + 180) / 360 - T.x0) / (T.x1 - T.x0);
    const v = ((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 - T.y0) / (T.y1 - T.y0);
    return [(u - .5) * W, (v - .5) * D];
  };
  const geo = (x, z) => {
    const mx = (x / W + .5) * (T.x1 - T.x0) + T.x0, my = (z / D + .5) * (T.y1 - T.y0) + T.y0;
    return [Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI, mx * 360 - 180];
  };
  const alt = (x, z) => {   // mètres, interpolation bilinéaire
    if (!H) return 0;
    const gx = Math.min(T.w - 1.001, Math.max(0, (x / W + .5) * T.w - .5)), gy = Math.min(T.h - 1.001, Math.max(0, (z / D + .5) * T.h - .5));
    const i = gx | 0, j = gy | 0, a = gx - i, b = gy - j, o = j * T.w + i;
    return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + T.w] * (1 - a) + H[o + T.w + 1] * a) * b;
  };
  const yOf = m => m / 1000 * KM;
  const v3 = new THREE.Vector3();
  const proj = (x, m, z) => { v3.set(x, yOf(m) * ex, z).project(cam); return [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh, v3.z]; };

  let mesh;
  async function load(onp) {
    const img = new Image(); img.src = T.png; await img.decode();
    const c = document.createElement("canvas"); c.width = T.w; c.height = T.h;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, T.w, T.h).data; H = new Float32Array(T.w * T.h);
    for (let i = 0; i < H.length; i++) H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 10;
    let src = "relief.jpg";
    try {
      const r = await fetch(src), total = 1570000, parts = []; let n = 0; const rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onp(Math.min(1, n / total)); }
      if (r.ok) src = URL.createObjectURL(new Blob(parts, { type: "image/jpeg" }));
    } catch (e) { /* l'image se charge directement */ }
    const tex = await new Promise((ok, no) => new THREE.TextureLoader().load(src, ok, undefined, no));
    tex.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy());
    const geom = new THREE.PlaneGeometry(W, D, T.w - 1, T.h - 1); geom.rotateX(-Math.PI / 2);
    const p = geom.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, yOf(H[i]));
    mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ map: tex })); mesh.frustumCulled = false; mesh.scale.y = ex;
    scene.add(mesh); dirty = true;
  }

  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  // cible : {x,z,dist,pol,az}
  function fly(to, ms = 1300) {
    const o = cam.position.clone().sub(ctl.target), s = new THREE.Spherical().setFromVector3(o);
    let daz = (to.az ?? s.theta) - s.theta; daz = Math.atan2(Math.sin(daz), Math.cos(daz));
    const from = { x: ctl.target.x, y: ctl.target.y, z: ctl.target.z, r: s.radius, p: s.phi, a: s.theta, ex };
    const end = { x: to.x, y: yOf(alt(to.x, to.z)) * (flat ? 0 : EX) * .6, z: to.z, r: to.dist, p: flat ? .001 : (to.pol ?? .75), a: s.theta + daz, ex: flat ? .02 : EX };
    tween = { from, end, t0: performance.now(), ms: calm ? 1 : ms }; dirty = true;
  }
  function step(now) {
    const t = Math.min(1, (now - tween.t0) / tween.ms), k = ease(t), { from: a, end: b } = tween, m = q => a[q] + (b[q] - a[q]) * k;
    ex = m("ex"); if (mesh) mesh.scale.y = ex;
    ctl.target.set(m("x"), m("y"), m("z")); cam.position.setFromSphericalCoords(Math.exp(Math.log(a.r) + (Math.log(b.r) - Math.log(a.r)) * k), Math.max(.001, m("p")), m("a")).add(ctl.target);
    if (t >= 1) tween = null; dirty = true;
  }
  function fit(pts, pad = 1.25, pol = .78) {   // cadre une liste de [lat,lon]
    if (!pts.length) return;
    const w = pts.map(p => world(p[0], p[1])), xs = w.map(p => p[0]), zs = w.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), asp = vw / vh;
    const hh = Math.max((z1 - z0) * (flat ? 1 : .95), (x1 - x0) / asp, 1.6) * pad;
    const dist = hh / 2 / Math.tan(cam.fov * Math.PI / 360);
    fly({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 + (flat ? .06 : .04) * hh, dist: Math.max(4, dist), pol, az: 0 });
  }
  function zoom(f) { const o = cam.position.clone().sub(ctl.target), s = new THREE.Spherical().setFromVector3(o); fly({ x: ctl.target.x, z: ctl.target.z, dist: Math.min(185, Math.max(2.4, s.radius * f)), pol: s.phi, az: s.theta }, 350); }
  function turn(d) { const o = cam.position.clone().sub(ctl.target), s = new THREE.Spherical().setFromVector3(o); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: s.phi, az: s.theta + d }, 400); }
  function setFlat(f) { flat = f; ctl.enableRotate = !f; }

  // Tracés : {pts:[[lat,lon]], color, w, dash, dim}
  function setLines(a) {
    lines = a.map(l => {
      const p = []; let last = null;
      for (const q of l.pts) { const [x, z] = world(q[0], q[1]); if (last) { const n = Math.ceil(Math.hypot(x - last[0], z - last[1]) / .35); for (let i = 1; i < n; i++) { const X = last[0] + (x - last[0]) * i / n, Z = last[1] + (z - last[1]) * i / n; p.push([X, alt(X, Z), Z]); } } p.push([x, alt(x, z), z]); last = [x, z]; }
      return { ...l, p };
    }); dirty = true;
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); ctx.lineJoin = ctx.lineCap = "round";
    for (const pass of [0, 1]) for (const l of lines) {
      ctx.beginPath(); let pen = false;
      for (const q of l.p) { const s = proj(...q); if (s[2] > 1) { pen = false; continue; } pen ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); pen = true; }
      ctx.globalAlpha = l.dim ? .75 : 1; ctx.setLineDash(l.dash && pass ? [2, 9] : []);
      ctx.strokeStyle = pass ? l.color : "#fff"; ctx.lineWidth = pass ? l.w : l.w + (l.dim ? 2 : 4); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.setLineDash([]);
  }
  // Repères : {el, lat, lon, pr (priorité), lab (élément du texte)}
  function setMarks(a) { pins.replaceChildren(...a.map(m => m.el)); marks = a.map(m => { const [x, z] = world(m.lat, m.lon); return { ...m, x, z, y: alt(x, z) }; }).sort((p, q) => q.pr - p.pr); for (const m of marks) { m.w = m.el.offsetWidth; m.h = m.el.offsetHeight; m.iw = m.el.firstElementChild.offsetWidth; } dirty = true; }
  function place() {
    const used = []; const hit = (a, b, c, d) => used.some(r => a < r[2] && c > r[0] && b < r[3] && d > r[1]);
    for (const m of marks) {
      const s = proj(m.x, m.y, m.z), x = s[0] - m.iw / 2, y = s[1] - m.h / 2, out = s[2] > 1 || s[0] < -20 || s[0] > vw + 20 || s[1] < -20 || s[1] > vh + 20;
      let show = !out && !hit(x + 3, y + 3, x + m.iw - 3, y + m.h - 3), lab = show && !hit(x + m.iw, y, x + m.w, y + m.h) && x + m.w < vw + 6;
      if (m.must && !out) show = true;
      m.el.style.visibility = show ? "visible" : "hidden"; if (!show) m.lab.style.visibility = "hidden";
      if (show) { m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; m.lab.style.visibility = lab ? "visible" : "hidden"; used.push([x, y, x + (lab ? m.w : m.iw), y + m.h]); }
    }
    if (rider?.pos) { const s = proj(...rider.pos); bike.style.transform = `translate(${s[0] - 29}px,${s[1] - 55}px)`; }
  }

  // Trajet animé : pts [[lat,lon]], durée en ms, rappels (fraction) et fin
  function setRider(pts) {
    if (!pts) { rider = null; bike.toggleAttribute("hidden", true); dirty = true; return; }
    const w = pts.map(p => world(p[0], p[1])), cum = [0]; for (let i = 1; i < w.length; i++) cum.push(cum[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
    rider = { w, cum, len: cum[cum.length - 1] || 1, f: 0, play: false, free: false }; bike.toggleAttribute("hidden", false); seek(0);
  }
  const at = f => { const { w, cum, len } = rider, d = Math.max(0, Math.min(1, f)) * len; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const k = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k, w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k]; };
  function seek(f) { rider.f = f; const [x, z] = at(f); rider.pos = [x, alt(x, z), z]; dirty = true; }
  function play(ms, cb, end) {
    rider.play = true; rider.ms = ms; rider.cb = cb; rider.end = end; rider.free = false; if (rider.f >= 1) seek(0);
    const [x, z] = rider.pos ? [rider.pos[0], rider.pos[2]] : [0, 0]; rider.hold = performance.now() + (calm ? 0 : 1100);
    const [ax, az] = at(rider.f + .12); rider.az = Math.atan2(x - ax, z - az); fly({ x, z, dist: 11, pol: 1.02, az: rider.az }, 1100);
  }
  function pause() { if (rider) rider.play = false; }

  let prev = 0;
  function loop(now) {
    const dt = Math.min(60, now - prev); prev = now;
    if (tween) step(now);
    if (rider?.play && now > rider.hold) {
      seek(Math.min(1, rider.f + dt / rider.ms)); rider.cb?.(rider.f);
      if (!rider.free && !tween) {
        const [x, , z] = rider.pos, [ax, az] = at(Math.min(1, rider.f + .1)), o = cam.position.clone().sub(ctl.target), s = new THREE.Spherical().setFromVector3(o);
        if (!flat && rider.f < .92) { let d = Math.atan2(x - ax, z - az) - s.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); s.theta += d * Math.min(1, dt / 1500); }
        ctl.target.set(x, yOf(rider.pos[1]) * ex, z); cam.position.setFromSpherical(s).add(ctl.target);
      }
      if (rider.f >= 1) { rider.play = false; const e = rider.end; e?.(); }
    }
    ctl.update();
    ctl.target.x = Math.max(-W / 2, Math.min(W / 2, ctl.target.x)); ctl.target.z = Math.max(-D / 2, Math.min(D / 2, ctl.target.z));
    if (dirty) { dirty = false; cam.updateMatrixWorld(); ren.render(scene, cam); draw(); place(); }
    requestAnimationFrame(loop);
  }
  function size() { const r = stage.getBoundingClientRect(); vw = r.width || 1; vh = r.height || 1; dpr = Math.min(2, devicePixelRatio || 1); ren.setPixelRatio(dpr); ren.setSize(vw, vh, false); over.width = vw * dpr; over.height = vh * dpr; cam.aspect = vw / vh; cam.updateProjectionMatrix(); dirty = true; }
  const roStage = new ResizeObserver(size); roStage.observe(stage); size();

  // clic sur la carte (sans glisser) : position géographique
  let down = null; over.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  addEventListener("pointerup", e => {
    if (!clickCb || !mesh || e.target !== over || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = stage.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera({ x: (e.clientX - r.left) / vw * 2 - 1, y: 1 - (e.clientY - r.top) / vh * 2 }, cam);
    let x, z; const o = ray.ray.origin, d = ray.ray.direction;
    for (let t = 0; t < 400; t += .12) { x = o.x + d.x * t; z = o.z + d.z * t; if (o.y + d.y * t <= yOf(alt(x, z)) * ex) break; }
    if (Math.abs(x) < W / 2 && Math.abs(z) < D / 2) clickCb(...geo(x, z));
  });
  requestAnimationFrame(loop);
  window.MAP = { load, fit, fly, zoom, turn, setFlat, setLines, setMarks, setRider, seek, play, pause, altAt: (la, lo) => alt(...world(la, lo)), onClick: f => clickCb = f, get rider() { return rider; }, get flat() { return flat; } };
}
