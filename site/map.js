// Carte en relief : terrain Three.js, routes sur un calque 2D, repères en HTML.
// Ne connaît rien du programme : app.js lui passe tracés et repères. Expose window.makeMap().
window.makeMap = (() => {
  const $ = i => document.getElementById(i), T = window.TERRAIN, C = window.CORE;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const W = 100, D = W * (T.y1 - T.y0) / (T.x1 - T.x0), KM = W / 541, EX = 2.8, TOP = 3.8;   // unités par km, exagération, plus haut sommet en km
  const stage = $("stage"), pins = $("pins"), over = $("over"), ctx = over.getContext("2d"), puck = $("puck"), mini = $("mini"), mtx = mini.getContext("2d");
  const stats = { frames: 0, last: 0 };
  let H = null, ex = EX, flat = false, dirty = true, vw = 1, vh = 1, dpr = 1, dead = false;
  let lines = [], total = 0, prog = 1, hover = null, marks = [], tween = null, rider = null, clickCb = null, viewCb = null, wheel = 0, aim = null, base = null, blocks = [];
  const pad = { l: 0, t: 0, r: 0, b: 0 }; let padTo = { ...pad }, padT = null;

  // ---------- Projection ----------
  const world = (lat, lon) => { const u = ((lon + 180) / 360 - T.x0) / (T.x1 - T.x0), v = ((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 - T.y0) / (T.y1 - T.y0); return [(u - .5) * W, (v - .5) * D]; };
  const geo = (x, z) => { const mx = (x / W + .5) * (T.x1 - T.x0) + T.x0, my = (z / D + .5) * (T.y1 - T.y0) + T.y0; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI, mx * 360 - 180]; };
  const alt = (x, z) => {   // mètres, interpolation bilinéaire
    if (!H) return 0; const gx = Math.min(T.w - 1.001, Math.max(0, (x / W + .5) * T.w - .5)), gy = Math.min(T.h - 1.001, Math.max(0, (z / D + .5) * T.h - .5));
    const i = gx | 0, j = gy | 0, a = gx - i, b = gy - j, o = j * T.w + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + T.w] * (1 - a) + H[o + T.w + 1] * a) * b;
  };
  const yOf = m => m / 1000 * KM;

  // ---------- Scène ----------
  const ren = new THREE.WebGLRenderer({ canvas: $("gl"), antialias: true, powerPreference: "high-performance" });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .05, 700); cam.position.set(0, 95, 55); scene.background = new THREE.Color();
  over.addEventListener("wheel", onWheel, { passive: false });   // avant OrbitControls : le zoom vise le curseur
  const ctl = new THREE.OrbitControls(cam, over);
  Object.assign(ctl, { screenSpacePanning: false, enableDamping: !calm, dampingFactor: .14, minDistance: 2.2, maxDistance: 340, maxPolarAngle: 1.2, enableKeys: false, rotateSpeed: .6 });
  ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; ctl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  ctl.addEventListener("change", () => dirty = true); ctl.addEventListener("start", release);
  function release() { tween = null; wheel = 0; if (rider) rider.free = true; }

  const uni = { map: { value: null }, bg: { value: scene.background }, tint: { value: new THREE.Color(1, 1, 1) }, step: { value: 500 }, far: { value: 100 }, ink: { value: .2 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, extensions: { derivatives: true },
    vertexShader: "attribute float h; varying float vH; varying vec2 vUv; varying float vD; void main(){ vH=h; vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }",
    fragmentShader: `uniform sampler2D map; uniform vec3 bg, tint; uniform float step, far, ink; varying float vH; varying vec2 vUv; varying float vD;
      void main(){ vec3 c=texture2D(map,vUv).rgb*tint; float e=vH/step, w=fwidth(e), l=abs(fract(e-.5)-.5)/max(w,1e-5);
      float k=(1.-smoothstep(.2,1.3,l))*(1.-smoothstep(.16,.4,w))*smoothstep(20.,60.,vH); c=mix(c,vec3(.33,.31,.27)*tint,k*ink);
      gl_FragColor=vec4(mix(c,bg,smoothstep(far*1.9,far*3.4,vD)),1.); }`
  });
  let mesh;
  function theme() {
    const t = document.documentElement.dataset.theme, dark = t ? t === "dark" : matchMedia("(prefers-color-scheme:dark)").matches, k = dark ? [.70, .73, .77] : [1, 1, 1];
    uni.tint.value.setRGB(...k); scene.background.setRGB(200 / 255 * k[0], 213 / 255 * k[1], 219 / 255 * k[2]); base = null; dirty = true;
  }
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", theme); theme();

  let pic = null;
  async function load(onp) {
    const img = new Image(); img.src = T.png; await img.decode();
    const c = document.createElement("canvas"); c.width = T.w; c.height = T.h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, T.w, T.h).data; H = new Float32Array(T.w * T.h); for (let i = 0; i < H.length; i++) H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 10;
    let src = "relief.jpg";
    try {
      const r = await fetch(src), all = +r.headers.get("content-length") || 1330000, parts = [], rd = r.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onp(Math.min(1, n / all)); }
      if (r.ok) src = URL.createObjectURL(new Blob(parts, { type: "image/jpeg" }));
    } catch (e) { /* l'image se charge directement */ }
    const tex = await new Promise((ok, no) => new THREE.TextureLoader().load(src, ok, undefined, no)); tex.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); uni.map.value = tex; pic = tex.image;
    const geom = new THREE.PlaneGeometry(W, D, T.w - 1, T.h - 1); geom.rotateX(-Math.PI / 2); geom.deleteAttribute("normal");
    const p = geom.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, yOf(H[i])); geom.setAttribute("h", new THREE.BufferAttribute(H, 1));
    mesh = new THREE.Mesh(geom, mat); mesh.frustumCulled = false; mesh.scale.y = ex; scene.add(mesh);
    for (const l of lines) l.p = sample(l.pts); measure(); base = null; dirty = true;
  }

  // ---------- Caméra ----------
  const v3 = new THREE.Vector3(), sph = new THREE.Spherical(), ray = new THREE.Raycaster();
  const orbit = () => sph.setFromVector3(v3.copy(cam.position).sub(ctl.target));
  const setCam = (x, y, z, r, p, a) => { ctl.target.set(x, y, z); cam.position.setFromSphericalCoords(r, Math.max(.001, p), a).add(ctl.target); dirty = true; };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, smooth = t => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k;
  const seatY = (x, z) => flat ? 0 : yOf(alt(x, z)) * EX * .6;
  // to : {x, z, dist, pol, az} ; along : route à survoler en chemin [[x,z]...]
  function fly(to, ms = 1100, along = null) {
    const s = orbit(), a = to.az ?? s.theta, turn = Math.atan2(Math.sin(a - s.theta), Math.cos(a - s.theta));
    const from = { x: ctl.target.x, y: ctl.target.y, z: ctl.target.z, r: s.radius, p: s.phi, a: s.theta, ex }, end = { x: to.x, y: seatY(to.x, to.z), z: to.z, r: Math.min(335, Math.max(2.3, to.dist)), p: flat ? .001 : (to.pol ?? .75), a: s.theta + turn, ex: flat ? .02 : EX };
    // long saut : on prend de la hauteur au milieu pour garder ses repères
    const jump = Math.hypot(end.x - from.x, end.z - from.z), lift = Math.max(0, Math.min(1.1, jump / Math.max(from.r, end.r) - .7));
    wheel = 0; tween = { from, end, lift: along ? 0 : lift, along, t0: performance.now(), ms: calm ? 1 : ms }; dirty = true;
  }
  function step(now) {
    const t = Math.min(1, (now - tween.t0) / tween.ms), k = ease(t), { from: a, end: b } = tween; ex = mix(a.ex, b.ex, k); if (mesh) mesh.scale.y = ex;
    let x = mix(a.x, b.x, k), z = mix(a.z, b.z, k);
    if (tween.along) { const L = tween.along, i = Math.min(L.length - 1.001, k * (L.length - 1)), j = i | 0, rx = mix(L[j][0], L[j + 1][0], i - j), rz = mix(L[j][1], L[j + 1][1], i - j), w = Math.sin(Math.PI * k) ** .8; x = mix(x, rx, w); z = mix(z, rz, w); }
    setCam(x, mix(a.y, b.y, k), z, Math.exp(mix(Math.log(a.r), Math.log(b.r), k) + tween.lift * Math.sin(Math.PI * k) * .5), mix(a.p, b.p, k), mix(a.a, b.a, k)); if (t >= 1) tween = null;
  }
  // Cadre une liste de [lat,lon] dans la zone laissée libre par les panneaux
  function fit(pts, { zoom = 1.25, pol = .72, tour = null, ms } = {}) {
    if (!pts.length) return; const w = pts.map(p => world(p[0], p[1])); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of w) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const f = C.frame(vw, vh, padTo), tall = Math.max((z1 - z0) * (flat ? 1 : .88), (x1 - x0) * f.h / f.w, 2) * zoom, dist = tall / f.h * vh / 2 / Math.tan(cam.fov * Math.PI / 360);
    let along = null; if (tour?.length > 1 && !calm) { const t = C.track(tour); if (t) along = Array.from({ length: 24 }, (_, i) => { const q = t.at(i / 23); return world(q.lat, q.lon); }); }
    fly({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 + (flat ? 0 : .03 * tall), dist, pol, az: 0 }, ms ?? (along ? 2000 : 1100), along);
  }
  const goTo = (lat, lon, dist = 6) => { const [x, z] = world(lat, lon), s = orbit(); fly({ x, z, dist: dist || s.radius, pol: dist ? .9 : s.phi, az: s.theta }, 1100); };
  const zoom = f => { const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius * f, pol: s.phi, az: s.theta }, 300); };
  const turn = d => { const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: s.phi, az: s.theta + d }, 350); };
  const north = () => { const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: Math.min(s.phi, .72), az: 0 }, 600); };
  const pan = (dx, dy) => { const s = orbit(), k = s.radius * .28, c = Math.cos(s.theta), n = Math.sin(s.theta); fly({ x: ctl.target.x + (dx * c + dy * n) * k, z: ctl.target.z + (-dx * n + dy * c) * k, dist: s.radius, pol: s.phi, az: s.theta }, 260); };
  function setFlat(f) { flat = f; ctl.enableRotate = !f; const s = orbit(); fly({ x: ctl.target.x, z: ctl.target.z, dist: s.radius, pol: .72, az: 0 }, 700); }

  function ground(px, py) {   // point du sol sous un pixel, relief compris
    ray.setFromCamera({ x: px / vw * 2 - 1, y: 1 - py / vh * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.02) return null;
    let t = Math.max(0, (yOf(TOP * 1000) * ex - o.y) / d.y), end = -o.y / d.y; const n = Math.max(.02, (end - t) / 160);
    for (; t < end; t += n) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= yOf(alt(x, z)) * ex) break; } t = Math.min(t, end); return [o.x + d.x * t, o.z + d.z * t];
  }
  function onWheel(e) {
    e.preventDefault(); e.stopImmediatePropagation(); const r = stage.getBoundingClientRect(); tween = null; if (rider) rider.free = true;
    aim = [e.clientX - r.left, e.clientY - r.top]; wheel += Math.max(-1.2, Math.min(1.2, e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? .01 : .0016))); wheel = Math.max(-2, Math.min(2, wheel)); if (calm) wheelStep(1e4); dirty = true;
  }
  function wheelStep(dt) {
    const k = wheel * (1 - Math.exp(-dt / 70)); wheel -= k; if (Math.abs(wheel) < .002) wheel = 0;
    const s = orbit(), r = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, s.radius * Math.exp(k))), f = r / s.radius, p = f !== 1 && ground(...aim); let { x, y, z } = ctl.target; if (p) [x, z] = C.zoomAt([x, z], p, f);
    setCam(x, mix(y, seatY(x, z), .1), z, r, s.phi, s.theta);
  }
  over.addEventListener("dblclick", e => { const r = stage.getBoundingClientRect(), p = ground(e.clientX - r.left, e.clientY - r.top); if (p && !clickCb?.armed) { const s = orbit(); fly({ x: p[0], z: p[1], dist: s.radius * .45, pol: s.phi, az: s.theta }, 500); } });

  // Les panneaux masquent une partie de l'écran : le centre optique se décale vers la zone libre
  function setPad(p, now, rects = []) { blocks = rects; padTo = { ...pad, ...p }; if (now || calm) { Object.assign(pad, padTo); offset(); } else padT = { from: { ...pad }, t0: performance.now() }; dirty = true; }
  function offset() { const f = C.frame(vw, vh, pad); cam.setViewOffset(vw, vh, vw / 2 - f.cx, vh / 2 - f.cy, vw, vh); dirty = true; }

  // ---------- Routes ----------
  function sample(pts) {   // [x, altitude, z, distance]
    const p = []; let last = null, d = 0; const push = (x, z) => { if (last) d += Math.hypot(x - last[0], z - last[1]); p.push([x, alt(x, z), z, d]); last = [x, z]; };
    for (const q of pts) { const [x, z] = world(q[0], q[1]); if (last) { const [a, b] = last, n = Math.ceil(Math.hypot(x - a, z - b) / .3); for (let i = 1; i < n; i++) push(mix(a, x, i / n), mix(b, z, i / n)); } push(x, z); } return p;
  }
  const memo = new Map();   // même tracé, même échantillon : changer de jour ne recalcule rien
  // {pts, day, on (jour ouvert), ferry, est}
  function setLines(a, reveal) {
    lines = a.map(l => { let p = H && memo.get(l.pts); if (!p) { p = sample(l.pts); if (H) memo.set(l.pts, p); } return { ...l, p }; });
    total = 0; for (const l of lines) if (l.on) { l.o = total; total += l.p[l.p.length - 1]?.[3] || 0; } prog = reveal && !calm && total ? 0 : 1; if (!prog) prog0 = performance.now(); dirty = true;
  }
  let prog0 = 0;
  const m4 = new THREE.Matrix4(); let E = m4.elements;
  const proj = (x, m, z) => { const y = yOf(m) * ex, w = E[3] * x + E[7] * y + E[11] * z + E[15]; return [(E[0] * x + E[4] * y + E[8] * z + E[12]) / w * vw / 2 + vw / 2, vh / 2 - (E[1] * x + E[5] * y + E[9] * z + E[13]) / w * vh / 2, w]; };
  function behind(x, m, z) {   // une montagne cache-t-elle ce point ?
    if (flat || ex < 1) return false; const c = cam.position, y = yOf(m) * ex + .03, dx = c.x - x, dy = c.y - y, dz = c.z - z, L = Math.hypot(dx, dy, dz), cap = yOf(TOP * 1000) * ex;
    for (let s = .22; s < L; s *= 1.35) { const k = s / L, Y = y + dy * k; if (Y > cap) return false; if (Y < yOf(alt(x + dx * k, z + dz * k)) * ex) return true; } return false;
  }
  function stroke(run, color, w, a, dash) { if (run.length < 2) return; ctx.globalAlpha = a; ctx.setLineDash(dash || []); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); run.forEach((s, i) => i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1])); ctx.stroke(); }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); ctx.lineJoin = ctx.lineCap = "round"; const any = lines.some(l => l.on), lim = prog * total, every = Math.max(1, Math.round(orbit().radius / 14));
    for (const l of [...lines].sort((a, b) => (a.on || 0) - (b.on || 0))) {
      const runs = []; let run = null, prev = null, i = 0;
      for (let j = 0; j < l.p.length; j += j < l.p.length - 1 ? Math.min(every, l.p.length - 1 - j) : 1) {
        const q = l.p[j]; if (l.on && l.o + q[3] > lim) break; const s = proj(q[0], q[1], q[2]);
        if (s[2] <= .05 || s[0] < -200 || s[0] > vw + 200 || s[1] < -200 || s[1] > vh + 200) { run = null; prev = null; continue; }
        const hid = (l.on || !any) && (i++ % 2 && run ? run.hid : behind(q[0], q[1], q[2])); if (!run || run.hid !== hid) { run = [...(prev ? [prev] : [])]; run.hid = hid; runs.push(run); } run.push(s); prev = s;
      }
      const hot = l.on || (hover && l.day === hover), col = l.ferry ? "#0b4da2" : "#d8391d", w = l.on ? 5 : hot ? 5 : any ? 2.5 : 3.5, dash = l.ferry || l.crow ? [1, 9] : null;
      for (const r of runs) if (!r.hid) stroke(r, "#fff", w + (any && !hot ? 1.5 : 3), any && !hot ? .5 : .95);
      for (const r of runs) r.hid ? stroke(r, col, w * .6, .38, [2, 6]) : stroke(r, col, w, any && !hot ? .42 : 1, dash);
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }

  // ---------- Repères : {el, lat, lon, pr (priorité), must, geo} ----------
  function measure() { for (const m of marks) { m.y = alt(m.x, m.z); const l = m.el.querySelector("b"); m.iw = m.geo ? 0 : m.el.offsetWidth; m.ih = m.geo ? 0 : m.el.offsetHeight; m.lw = l.offsetWidth; m.lh = l.offsetHeight; } }
  function setMarks(a) { pins.replaceChildren(...a.map(m => m.el)); marks = a.map(m => { const [x, z] = world(m.lat, m.lon); return { ...m, x, z }; }).sort((p, q) => q.pr - p.pr); measure(); dirty = true; }
  function place() {
    const used = [...blocks], hit = (a, b, c, d) => used.some(r => a < r[2] && c > r[0] && b < r[3] && d > r[1]), s = orbit().radius;
    for (const m of marks) {
      const [px, py, w] = proj(m.x, m.y, m.z), out = w <= .05 || px < -30 || px > vw + 30 || py < -30 || py > vh + 30 || (m.max && s > m.max) || (m.min && s < m.min); let show = !out, side = "";
      const x = px - m.iw / 2, y = py - m.ih / 2, box = { r: [px + m.iw / 2 + 4, py - m.lh / 2], l: [px - m.iw / 2 - 4 - m.lw, py - m.lh / 2], b: [px - m.lw / 2, py + m.ih / 2 + 1], t: [px - m.lw / 2, py - m.ih / 2 - m.lh - 1], c: [px - m.lw / 2, py - m.lh / 2] };
      if (show && !m.geo) { show = m.must || !hit(x + 5, y + 5, x + m.iw - 5, y + m.ih - 5); if (show) used.push([x, y, x + m.iw, y + m.ih]); }
      if (show) for (const k of m.geo ? "c" : (m.side || "") + "rlbt") { const [a, b] = box[k]; if (a > 4 && a + m.lw < vw - 4 && !hit(a, b, a + m.lw, b + m.lh)) { side = m.side = k; used.push([a, b, a + m.lw, b + m.lh]); break; } }
      if (m.geo) show = !!side; m.el.classList.toggle("off", !show); m.el.dataset.side = side || "none";
      if (show) { m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (!m.geo) m.el.classList.toggle("hid", behind(m.x, m.y, m.z)); }
    }
    if (rider?.pos) { const a = proj(...rider.pos), n = rider.t.at(Math.min(1, rider.f + 1.5 / rider.t.len)), [nx, nz] = world(n.lat, n.lon), b = proj(nx, alt(nx, nz), nz); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1) rider.rot = Math.atan2(b[0] - a[0], a[1] - b[1]); puck.style.transform = `translate(${(a[0] - 18).toFixed(1)}px,${(a[1] - 18).toFixed(1)}px) rotate(${(rider.rot || 0).toFixed(3)}rad)`; puck.classList.toggle("off", a[2] <= .05); }
  }

  // ---------- Mini-carte ----------
  const MW = 148, MH = Math.round(MW * D / W);
  function drawMini() {
    if (!mini.offsetParent) return; if (mini.width !== MW * 2) { mini.width = MW * 2; mini.height = MH * 2; }
    if (!base) { base = document.createElement("canvas"); base.width = MW * 2; base.height = MH * 2; const g = base.getContext("2d"), k = uni.tint.value; g.imageSmoothingQuality = "high"; if (pic) g.drawImage(pic, 0, 0, MW * 2, MH * 2); g.globalCompositeOperation = "multiply"; g.fillStyle = `rgb(${k.r * 255 | 0},${k.g * 255 | 0},${k.b * 255 | 0})`; g.fillRect(0, 0, MW * 2, MH * 2); }
    const X = x => (x / W + .5) * MW, Y = z => (z / D + .5) * MH; mtx.setTransform(2, 0, 0, 2, 0, 0); mtx.drawImage(base, 0, 0, MW, MH); mtx.lineJoin = mtx.lineCap = "round"; const any = lines.some(l => l.on);
    for (const l of lines) { mtx.beginPath(); l.p.forEach((q, i) => i % 4 && i < l.p.length - 1 ? 0 : i ? mtx.lineTo(X(q[0]), Y(q[2])) : mtx.moveTo(X(q[0]), Y(q[2]))); mtx.strokeStyle = l.ferry ? "#0b4da2" : "#d8391d"; mtx.globalAlpha = any && !l.on ? .4 : 1; mtx.lineWidth = l.on ? 2.2 : 1.3; mtx.stroke(); } mtx.globalAlpha = 1;
    const f = C.frame(vw, vh, pad), max = orbit().radius * 3, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { ray.setFromCamera({ x: (f.cx + i * f.w / 2) / vw * 2 - 1, y: 1 - (f.cy + j * f.h / 2) / vh * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction, t = d.y < -.01 ? Math.min(max, -o.y / d.y) : max; return [X(o.x + d.x * t), Y(o.z + d.z * t)]; });
    mtx.beginPath(); c.forEach((p, i) => i ? mtx.lineTo(...p) : mtx.moveTo(...p)); mtx.closePath(); mtx.fillStyle = "#ffffff59"; mtx.fill(); mtx.strokeStyle = "#171717"; mtx.lineWidth = 1.25; mtx.stroke();
    if (rider?.pos) { mtx.beginPath(); mtx.arc(X(rider.pos[0]), Y(rider.pos[2]), 3, 0, 7); mtx.fillStyle = "#d8391d"; mtx.fill(); mtx.strokeStyle = "#fff"; mtx.stroke(); }
  }
  { const go = e => { const r = mini.getBoundingClientRect(), s = orbit(); fly({ x: ((e.clientX - r.left) / r.width - .5) * W, z: ((e.clientY - r.top) / r.height - .5) * D, dist: s.radius, pol: s.phi, az: s.theta }, 500); if (rider) rider.free = true; }; mini.addEventListener("pointerdown", go); }

  // ---------- Moto ----------
  function setRider(t) { rider = t && { t, f: 0, play: false, free: false }; puck.toggleAttribute("hidden", !t); if (t) seek(0); dirty = true; }
  function seek(f) { rider.f = Math.max(0, Math.min(1, f)); const q = rider.t.at(rider.f), [x, z] = world(q.lat, q.lon); rider.pos = [x, alt(x, z), z]; dirty = true; }
  const look = () => { const a = rider.t.at(rider.f), b = rider.t.at(Math.min(1, rider.f + 5 / rider.t.len)), h = rider.f > .985 ? a.heading : C.bearing([a.lat, a.lon], [b.lat, b.lon]); return -h * Math.PI / 180; };
  function play(ms, cb, end) { if (rider.f >= 1) seek(0); Object.assign(rider, { play: true, ms, cb, end, free: false }); follow(); }
  function follow() { rider.free = false; rider.hold = performance.now() + (calm ? 0 : 900); fly({ x: rider.pos[0], z: rider.pos[2], dist: flat ? 9 : 5.2, pol: 1.04, az: flat ? 0 : look() }, 900); }
  const pause = () => { if (rider) rider.play = false; };
  function ride(now, dt) {
    if (now < rider.hold) return; seek(rider.f + dt / rider.ms); rider.cb?.(rider.f);
    if (!rider.free && !tween) { const s = orbit(); let a = s.theta; if (!flat) { const d = Math.atan2(Math.sin(look() - a), Math.cos(look() - a)); a += d * (1 - Math.exp(-dt / 900)); } setCam(rider.pos[0], mix(ctl.target.y, yOf(rider.pos[1]) * ex, 1 - Math.exp(-dt / 250)), rider.pos[2], s.radius, s.phi, a); }
    if (rider.f >= 1) { rider.play = false; rider.end?.(); }
  }

  // ---------- Boucle : ne dessine que si quelque chose a bougé ----------
  let prev = 0;
  function loop(now) {
    if (dead) return; requestAnimationFrame(loop); const dt = Math.min(80, now - prev); prev = now;
    if (tween) step(now); if (wheel) wheelStep(dt); if (rider?.play) ride(now, dt);
    if (padT) { const k = ease(Math.min(1, (now - padT.t0) / 380)); for (const i in pad) pad[i] = mix(padT.from[i], padTo[i], k); if (k >= 1) padT = null; offset(); }
    if (prog < 1) { prog = Math.min(1, (now - prog0) / 1700); prog = prog >= 1 ? 1 : ease(prog); dirty = true; }
    ctl.update(); const g = ctl.target, lx = Math.max(-W / 2, Math.min(W / 2, g.x)), lz = Math.max(-D / 2, Math.min(D / 2, g.z)); if (lx !== g.x || lz !== g.z) { cam.position.x += lx - g.x; cam.position.z += lz - g.z; g.x = lx; g.z = lz; }
    const floor = yOf(alt(cam.position.x, cam.position.z)) * ex + .25; if (!flat && cam.position.y < floor) { cam.position.y = floor; cam.lookAt(g); dirty = true; }
    if (!dirty) return; dirty = false; const t0 = performance.now(), s = orbit(), r = s.radius;
    uni.step.value = r > 34 ? 500 : r > 13 ? 200 : 100; uni.far.value = r; uni.ink.value = r > 60 ? .14 : .2; cam.updateMatrixWorld(); m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); E = m4.elements;
    ren.render(scene, cam); draw(); place(); drawMini(); viewCb?.({ az: s.theta, flat, kmPerPx: 2 * r * Math.tan(cam.fov * Math.PI / 360) / vh / KM }); stats.frames++; stats.last = performance.now() - t0;
  }
  function size() { const r = stage.getBoundingClientRect(); vw = r.width || 1; vh = r.height || 1; dpr = Math.min(2, devicePixelRatio || 1); ren.setPixelRatio(dpr); ren.setSize(vw, vh, false); over.width = vw * dpr; over.height = vh * dpr; cam.aspect = vw / vh; offset(); }
  const roStage = new ResizeObserver(size); roStage.observe(stage); size();
  $("gl").addEventListener("webglcontextlost", e => e.preventDefault()); $("gl").addEventListener("webglcontextrestored", () => dirty = true);

  let down = null; over.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  addEventListener("pointerup", e => { if (!clickCb || !mesh || e.target !== over || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const r = stage.getBoundingClientRect(), p = ground(e.clientX - r.left, e.clientY - r.top); if (p && Math.abs(p[0]) < W / 2 && Math.abs(p[1]) < D / 2) clickCb(...geo(...p)); });
  requestAnimationFrame(loop);
  return {
    load, fit, goTo, zoom, turn, north, pan, setFlat, setPad, setLines, setMarks, setRider, seek, play, follow, pause, stats, altAt: (a, b) => alt(...world(a, b)), onClick: f => clickCb = f, onView: f => { viewCb = f; dirty = true; }, hover: d => { if (hover !== d) { hover = d; dirty = true; } },
    screen: (a, b) => { const [x, z] = world(a, b); return proj(x, alt(x, z), z).slice(0, 2); }, at: (px, py) => { const p = ground(px, py); return p && geo(...p); }, get view() { const s = orbit(), g = geo(ctl.target.x, ctl.target.z); return { lat: g[0], lon: g[1], dist: s.radius, az: s.theta, pol: s.phi, flat, moving: !!(tween || wheel || padT || prog < 1), riding: !!rider?.play, free: !!rider?.free }; }
  };
});
