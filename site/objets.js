// Objets de la carte, modélisés en code. Mètres, avant = +x, haut = +y. Chaque sommet porte sa couleur. Expose window.OBJETS.
window.OBJETS = (() => {
const V = (x, y, z) => new THREE.Vector3(x, y, z), col = new THREE.Color();
function fin(g, hex, gloss = 0) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, c = new Float32Array(n * 4); col.set(hex);
  for (let i = 0; i < n; i++) { c[i * 4] = col.r; c[i * 4 + 1] = col.g; c[i * 4 + 2] = col.b; c[i * 4 + 3] = gloss; } g.setAttribute("tint", new THREE.BufferAttribute(c, 4)); return g;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); return g; };
function merge(a) {   // réunit des morceaux déjà colorés
  a = a.map(g => g.index ? g.toNonIndexed() : g); const n = a.reduce((s, g) => s + g.attributes.position.count, 0), o = new THREE.BufferGeometry();
  for (const [k, d] of [["position", 3], ["normal", 3], ["tint", 4]]) { const b = new Float32Array(n * d); let i = 0; for (const g of a) { b.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(b, d)); } return o;
}
function rod(a, b, r, r2 = r, s = 10) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), s); g.translate(0, d.length() / 2, 0); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()))); g.translate(a.x, a.y, a.z); return g; }
const tube = (p, r, n = 40, s = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n, r, s);
function plate(pts, w, bevel = .03, curve = true) {   // profil vu de côté (x, y), épaisseur w
  const s = new THREE.Shape(); if (curve) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), true, 'catmullrom', .5).getPoints(pts.length * 7); s.setFromPoints(c.map(p => new THREE.Vector2(p.x, p.y))); } else s.setFromPoints(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, w - 2 * bevel), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 12 }); g.translate(0, 0, -(w - 2 * bevel) / 2); return g;
}
const box = (x, y, z, r = .02) => plate([[-x / 2 + r, -y / 2 + r], [x / 2 - r, -y / 2 + r], [x / 2 - r, y / 2 - r], [-x / 2 + r, y / 2 - r]], z, r, false);

function moto({ paint = '#c9331a', rider = true, jacket = '#3b4148', helmet = '#eceae4', bags = '#8f959b' } = {}) {
  const o = [], dark = '#17181a', met = '#a9adb1', blk = '#232426', add = (g, c, s) => o.push(fin(g, c, s)), both = f => { f(1); f(-1); };
  for (const [x, w] of [[.76, .055], [-.72, .075]]) {
    add(at(new THREE.TorusGeometry(.275, w, 14, 48), x, .33, 0), '#101112', .12);
    for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; both(s => add(at(new THREE.BoxGeometry(.02, .014, w * .8), x + Math.cos(a) * (.275 + w * .93), .33 + Math.sin(a) * (.275 + w * .93), s * w * .42, 0, s * .35, a + 1.571), '#0c0d0e', .05)); }
    add(at(new THREE.TorusGeometry(.222, .016, 8, 48), x, .33, .02), met, .8); add(at(new THREE.TorusGeometry(.222, .016, 8, 48), x, .33, -.02), met, .8);
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, b = a + (i % 2 ? .5 : -.5); add(rod(V(x + Math.cos(a) * .04, .33 + Math.sin(a) * .04, i % 4 < 2 ? .045 : -.045), V(x + Math.cos(b) * .218, .33 + Math.sin(b) * .218, 0), .0035, .0035, 5), met, .7); }
    add(at(new THREE.CylinderGeometry(.045, .045, .13, 18), x, .33, 0, 1.571), blk, .4); add(at(new THREE.CylinderGeometry(.135, .135, .006, 32), x, .33, .072, 1.571), '#8d9195', .8); add(at(new THREE.CylinderGeometry(.085, .085, .01, 24), x, .33, .072, 1.571), blk, .3);
  }
  both(s => { add(rod(V(.76, .33, s * .095), V(.6, .72, s * .095), .027), blk, .5); add(rod(V(.62, .68, s * .095), V(.47, 1.03, s * .095), .02), met, .9); add(rod(V(-.72, .33, s * .1), V(-.18, .42, s * .1), .026), blk, .4); add(rod(V(-.6, .42, s * .13), V(-.42, .82, s * .13), .018), '#c9a24a', .7); for (let i = 0; i < 9; i++) add(at(new THREE.TorusGeometry(.028, .006, 6, 14), -.585 + i * .017, .455 + i * .037, s * .13, 1.18, 0, 0), '#e2e2df', .6); });
  add(at(new THREE.TorusGeometry(.35, .02, 8, 30, 1.7).scale(1, 1, 3.4), .76, .345, 0, 0, 0, .75), paint, .7);                       // garde-boue avant
  add(plate([[-1.02, .78], [-.72, .8], [-.5, .84], [-.52, .8], [-.78, .74], [-1.04, .73]], .15, .02), blk, .4);
  add(plate([[.42, .86], [.45, 1.0], [.34, 1.1], [.12, 1.12], [-.1, 1.04], [-.16, .95], [-.05, .87], [.2, .82]], .3, .11), paint, .85); // réservoir
  add(plate([[.3, .9], [.33, .98], [.05, 1.0], [-.05, .93], [.1, .88]], .345, .03), '#efece4', .7);
  add(at(new THREE.CylinderGeometry(.034, .034, .03, 20), .2, 1.128, 0), met, .9);
  add(plate([[-.06, .95], [-.14, 1.01], [-.32, .965], [-.6, .985], [-.8, 1.03], [-.82, .97], [-.6, .9], [-.3, .87], [-.1, .89]], .27, .05), '#2b2320', .3);  // selle
  add(box(.4, .22, .24, .03).translate(.1, .42, 0), '#55585b', .5); add(at(new THREE.CylinderGeometry(.12, .12, .3, 26), .02, .42, 0, 1.571), '#6b6e71', .6); add(at(new THREE.CylinderGeometry(.1, .1, .32, 26), .2, .4, 0, 1.571), '#74777a', .6);
  for (let i = 0; i < 9; i++) add(box(.23, .012, .27, .004).rotateZ(-.18).translate(.14 + i * .004, .55 + i * .026, 0), i % 2 ? '#4a4d50' : '#8e9296', .5); add(box(.2, .06, .24, .02).rotateZ(-.18).translate(.18, .8, 0), '#7d8184', .6);
  both(s => { add(tube([V(.46, .98, s * .04), V(.3, .8, s * .13), V(.3, .45, s * .14), V(.18, .28, s * .13), V(-.2, .3, s * .12)], .018), blk, .5); add(tube([V(.42, .95, s * .05), V(0, .86, s * .12), V(-.45, .84, s * .12), V(-.95, .87, s * .1)], .016), blk, .5); add(rod(V(-.2, .3, s * .12), V(-.4, .84, s * .12), .017), blk, .5); add(rod(V(-.05, .34, s * .12), V(-.05, .34, s * .27), .014), met, .7); });
  add(tube([V(.24, .72, .06), V(.42, .62, .12), V(.4, .35, .16), V(.15, .24, .17), V(-.25, .27, .18), V(-.5, .42, .2)], .021, 50), '#b49a78', .95); add(at(new THREE.CylinderGeometry(.045, .05, .48, 22), -.72, .52, .21, 0, 0, 1.15), '#3a3c3e', .7); add(at(new THREE.CylinderGeometry(.032, .036, .03, 18), -.95, .622, .21, 0, 0, 1.15), '#0a0a0a', .2);
  add(at(new THREE.SphereGeometry(.095, 28, 18).scale(.8, 1, 1), .58, .95, 0), blk, .8); add(at(new THREE.CylinderGeometry(.086, .086, .012, 30), .645, .95, 0, 0, 0, 1.571), '#fff3d0', 1.6); add(at(new THREE.TorusGeometry(.088, .009, 8, 30), .648, .95, 0, 0, 1.571), met, .95);
  add(plate([[.6, 1.06], [.52, 1.27], [.5, 1.27], [.57, 1.06]], .22, .006, false), '#aab6bd', .9);
  add(tube([V(.3, 1.2, -.4), V(.4, 1.18, -.25), V(.46, 1.09, -.08), V(.46, 1.09, .08), V(.4, 1.18, .25), V(.3, 1.2, .4)], .0125, 40), blk, .6);
  both(s => { add(rod(V(.35, 1.19, s * .3), V(.27, 1.205, s * .43), .019), '#111', .1); add(rod(V(.38, 1.18, s * .27), V(.36, 1.36, s * .36), .006), blk, .5); add(at(new THREE.SphereGeometry(.05, 18, 12).scale(.35, .75, 1.25), .355, 1.38, s * .385), blk, .7); add(at(new THREE.CircleGeometry(.045, 20).scale(1.2, .75, 1), .333, 1.38, s * .385, 0, -1.571), '#b9cbd6', 1); add(at(new THREE.SphereGeometry(.026, 12, 8), .5, 1.0, s * .17), '#e58a1e', .8); add(at(new THREE.SphereGeometry(.026, 12, 8), -.98, .8, s * .13), '#e58a1e', .8);
    add(box(.42, .34, .19, .035).translate(-.66, .66, s * .285), bags, .5); add(box(.43, .05, .2, .015).translate(-.66, .8, s * .285), '#6f757b', .5); for (const x of [-.78, -.54]) add(box(.03, .33, .205, .006).translate(x, .66, s * .285), '#2a2c2e', .3); });
  add(at(new THREE.CylinderGeometry(.125, .125, .56, 24), -.78, 1.13, 0, 1.571), '#4d5a45', .08); for (const z of [-.16, .16]) add(at(new THREE.TorusGeometry(.128, .009, 6, 26), -.78, 1.13, z), '#1c1c1c', .2); both(s => add(at(new THREE.CylinderGeometry(.126, .1, .03, 24), -.78, 1.13, s * .29, 1.571 * s), '#3f4a39', .08));
  add(at(new THREE.CylinderGeometry(.06, .06, .5, 18), -.62, 1.09, 0, 1.571), '#b7502f', .1);
  add(box(.025, .06, .16, .01).translate(-1.0, .83, 0), '#c01712', 1.3); add(box(.012, .11, .21, .004).rotateZ(-.3).translate(-1.05, .67, 0), '#f4f4ee', .3); add(box(.013, .035, .14, .002).rotateZ(-.3).translate(-1.057, .665, 0), '#1e6b45', .2);
  if (rider) {
    const j = jacket, tr = '#23262b', cap = (a, b, r, r2, c, g = .12) => { add(rod(a, b, r, r2, 16), c, g); add(at(new THREE.SphereGeometry(r, 16, 12), a.x, a.y, a.z), c, g); add(at(new THREE.SphereGeometry(r2, 16, 12), b.x, b.y, b.z), c, g); };
    const hip = V(-.26, 1.07, 0), ch = V(-.02, 1.53, 0);
    add(at(new THREE.SphereGeometry(.165, 22, 16).scale(1, .9, 1.12), hip.x, hip.y, 0), tr, .1);
    for (const [y, o] of [[-.17, 0], [.17, 0]]) add(at(new THREE.SphereGeometry(.165, 22, 14).translate(0, y, 0).scale(.86, 1, 1.24), -.155, 1.32, 0, 0, 0, -.46), j, .14); add(at(new THREE.CylinderGeometry(.165, .165, .34, 24).scale(.86, 1, 1.24), -.155, 1.32, 0, 0, 0, -.46), j, .14); { const g = new THREE.SphereGeometry(.17, 22, 16).scale(.82, .7, 1.36); add(at(g, -.04, 1.51, 0, 0, 0, -.4), j, .14); }
    add(plate([[-.33, 1.2], [-.3, 1.24], [-.13, 1.55], [-.17, 1.56], [-.34, 1.26]], .25, .02), '#c9331a', .14);                    // bande du blouson, visible de dos
    both(s => { cap(V(-.02, 1.52, s * .2), V(.1, 1.3, s * .36), .068, .056, j); cap(V(.1, 1.3, s * .36), V(.29, 1.22, s * .37), .055, .04, j); add(at(new THREE.SphereGeometry(.05, 14, 10).scale(1.3, .85, .9), .33, 1.21, s * .37), '#1a1a1a', .15); cap(V(-.22, 1.03, s * .1), V(.2, .92, s * .235), .098, .07, tr); cap(V(.2, .92, s * .235), V(-.02, .5, s * .22), .068, .05, tr); cap(V(-.02, .52, s * .22), V(-.03, .4, s * .22), .06, .056, '#15120f', .25); add(box(.27, .09, .1, .03).translate(.03, .37, s * .225), '#15120f', .3); });
    cap(V(0, 1.6, 0), V(.03, 1.67, 0), .062, .06, '#1c1c1c');
    add(at(new THREE.SphereGeometry(.142, 34, 26).scale(1.1, 1, .94), .06, 1.775, 0), helmet, .8); add(at(new THREE.SphereGeometry(.144, 30, 12, -1.0, 2.0, 1.12, .62).scale(1.1, 1, .94), .066, 1.775, 0, 0, 0, 0), '#16191d', 1.1); add(at(new THREE.SphereGeometry(.1, 20, 14).scale(1.05, .72, 1), .1, 1.69, 0), helmet, .8);
    add(at(new THREE.TorusGeometry(.143, .014, 8, 44).scale(1.1, 1, 1), .06, 1.775, 0), '#c9331a', .7);
  }
  return merge(o);
}

function roof(r0, r1, h, lift, th = .12) {   // toit à quatre pans, avant-toits relevés
  const P = [], N = 10, M = 6, pt = (k, u, v, dy) => { const s = u * 2 - 1, r = r0 + (r1 - r0) * v, y = h * Math.pow(1 - v, 1.55) + lift * Math.pow(Math.abs(s), 3.2) * v * v + dy, a = k * Math.PI / 2, x = r, z = s * r; return V(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); };
  const q = (a, b, c, d) => P.push(a, b, c, a, c, d);
  for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { for (let j = 0; j < M; j++) { q(pt(k, i / N, j / M, 0), pt(k, (i + 1) / N, j / M, 0), pt(k, (i + 1) / N, (j + 1) / M, 0), pt(k, i / N, (j + 1) / M, 0)); q(pt(k, i / N, (j + 1) / M, -th), pt(k, (i + 1) / N, (j + 1) / M, -th), pt(k, (i + 1) / N, j / M, -th), pt(k, i / N, j / M, -th)); } q(pt(k, i / N, 1, 0), pt(k, (i + 1) / N, 1, 0), pt(k, (i + 1) / N, 1, -th), pt(k, i / N, 1, -th)); }
  const g = new THREE.BufferGeometry().setFromPoints(P); g.computeVertexNormals(); return g;
}
function pagode() {   // Chureito : cinq étages, 19,5 m
  const o = [], add = (g, c, s = .15) => o.push(fin(g, c, s)), red = '#c4331d', wh = '#f1ece1', rf = '#3f4a52';
  add(new THREE.BoxGeometry(9, 1.2, 9).translate(0, .6, 0), '#9b9a94'); add(new THREE.BoxGeometry(7.4, .3, 7.4).translate(0, 1.35, 0), red);
  let y = 1.5, w = 5; for (let i = 0; i < 5; i++) {
    const h = i ? 1.75 : 2.7; add(new THREE.BoxGeometry(w * .93, h, w * .93).translate(0, y + h / 2, 0), wh);
    for (let a = 0; a < 4; a++) for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(.13, .13, h, 8).translate(w / 2 * .96, y + h / 2, (k / 3 - .5) * w * .94); g.rotateY(a * Math.PI / 2); add(g, red); }
    for (let a = 0; a < 4; a++) { for (const [yy, hh] of [[.12, .2], [h - .14, .26], [h * .5, .1]]) { const g = new THREE.BoxGeometry(.14, hh, w * .98).translate(w / 2 * .97, y + yy, 0); g.rotateY(a * Math.PI / 2); add(g, red); } const d = new THREE.BoxGeometry(.06, h * .62, w * .26).translate(w / 2 * .945, y + h * .42, 0); d.rotateY(a * Math.PI / 2); add(d, i ? '#2f5e49' : '#7a1f14');
      if (i) { const r = new THREE.BoxGeometry(.07, .08, w * 1.3).translate(w * .65, y + .62, 0); r.rotateY(a * Math.PI / 2); add(r, red); for (let k = 0; k < 9; k++) { const p = new THREE.BoxGeometry(.06, .6, .06).translate(w * .65, y + .32, (k / 8 - .5) * w * 1.3); p.rotateY(a * Math.PI / 2); add(p, red); } } for (let k = 0; k < 13; k++) { const p = new THREE.BoxGeometry(1.5, .1, .1).translate(w / 2 + .72, y + h + .06, (k / 12 - .5) * w * 1.42); p.rotateY(a * Math.PI / 2); add(p, '#d9b25a'); } }
    if (i) add(new THREE.BoxGeometry(w * 1.32, .1, w * 1.32).translate(0, y + .02, 0), '#8d2314'); add(roof(w * .3, w * .5 + 1.72, i == 4 ? 1.9 : 1.05, .5).translate(0, y + h + .12, 0), rf, .3); y += h + (i == 4 ? 1.9 : .85); w *= .9;
  }
  add(new THREE.CylinderGeometry(.07, .1, 5.6, 10).translate(0, y + 2.6, 0), '#b98d3c', .7); for (let k = 0; k < 9; k++) add(new THREE.TorusGeometry(.42 - k * .024, .05, 6, 20).rotateX(1.571).translate(0, y + .9 + k * .36, 0), '#c79a45', .7); add(new THREE.SphereGeometry(.2, 12, 10).translate(0, y + 5.4, 0), '#c79a45', .7); add(new THREE.ConeGeometry(.5, .5, 4).translate(0, y + .1, 0), rf);
  return merge(o);
}
function torii() {   // torii du lac Ashi
  const o = [], red = '#cf3a1c', add = (g, c, s = .3) => o.push(fin(g, c, s));
  for (const s of [-1, 1]) { add(rod(V(0, -2, s * 3.5), V(0, 8.2, s * 3.1), .42, .34, 22), red); add(new THREE.CylinderGeometry(.62, .7, 1, 22).translate(0, .1, s * 3.42), '#2a2524'); add(new THREE.CylinderGeometry(.5, .5, .22, 20).translate(0, 7.9, s * 3.11), '#2a2524'); }
  const beam = (y, L, h, d, c, up) => { const P = [], n = 24; const f = u => y + up * Math.pow(Math.abs(u), 2.4); for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; P.push([u * L, f(u)]); } for (let i = n; i >= 0; i--) { const u = i / n * 2 - 1; P.push([u * (L - .25), f(u) - h]); } add(plate(P, d, .05, false).rotateY(Math.PI / 2), c); };
  beam(9.05, 5.5, .42, 1.0, '#2a2524', .55); beam(8.66, 5.2, .5, .78, red, .5); add(new THREE.BoxGeometry(.4, .55, 8.6).translate(0, 6.5, 0), red); add(new THREE.BoxGeometry(.34, 1.4, .5).translate(0, 7.5, 0), red); add(new THREE.BoxGeometry(.14, 1.15, .85).translate(.3, 7.45, 0), '#22201f'); add(new THREE.BoxGeometry(.16, .85, .55).translate(.32, 7.45, 0), '#c79a45', .6);
  return merge(o);
}
function tente(c = '#d9652b') {
  const o = [], add = (g, k, s = .1) => o.push(fin(g, k, s)); const g = new THREE.SphereGeometry(1.5, 28, 14, 0, 6.283, 0, 1.571).scale(1.25, .82, 1); add(g, c); add(new THREE.TorusGeometry(1.52, .03, 6, 40, Math.PI).scale(1.24, .82, 1).rotateY(.6), '#eee'); add(new THREE.TorusGeometry(1.52, .03, 6, 40, Math.PI).scale(1.24, .82, 1).rotateY(-.6), '#eee');
  add(plate([[-.55, 0], [.55, 0], [.4, .7], [0, .98], [-.4, .7]], .06, .02).rotateY(1.571).translate(1.66, .02, 0).rotateZ(.12), '#5a2a17'); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add(new THREE.DodecahedronGeometry(.13).translate(3.4 + Math.cos(a) * .42, .08, 1.3 + Math.sin(a) * .42), '#77736d'); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283; add(rod(V(3.4 + Math.cos(a) * .3, .05, 1.3 + Math.sin(a) * .3), V(3.4, .4, 1.3), .045), '#4a3222'); } add(new THREE.ConeGeometry(.16, .55, 7).translate(3.4, .42, 1.3), '#ffb347', 1.6); return merge(o);
}
function poteau() { const o = [], add = (g, c) => o.push(fin(g, c, .1)); add(new THREE.CylinderGeometry(.11, .17, 9.6, 12).translate(0, 4.8, 0), '#a9a69e'); for (const y of [9.0, 8.2]) { add(new THREE.BoxGeometry(.09, .09, 2.0).translate(0, y, 0), '#7c7a74'); for (const z of [-.85, -.35, .35, .85]) add(new THREE.CylinderGeometry(.045, .06, .2, 8).translate(0, y + .14, z), '#e8e6df'); } add(new THREE.CylinderGeometry(.24, .24, .75, 16).translate(.36, 7.1, 0), '#8f938f'); return merge(o); }
const boite = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
// Toit à deux pans : faîte le long de z
const pignon = (l, h, L, y) => { const s = new THREE.Shape([[-l / 2, 0], [l / 2, 0], [0, h]].map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }).translate(0, y, -L / 2); };
function chateau(murs = "#22262d") {   // donjon : socle en pierre, étages qui rentrent, toits relevés
  const o = [], add = (g, c, s = .1) => o.push(fin(g, c, s)); const b = new THREE.CylinderGeometry(8.6, 11.6, 6.4, 4, 1).rotateY(Math.PI / 4).translate(0, 3.2, 0); add(b, "#8b8578");
  let y = 6.4, w = 11.6; for (let i = 0; i < 5; i++) { const h = i ? 2.5 : 3.4; add(boite(w, h, w, 0, y + h / 2, 0), i % 2 ? "#efeae0" : murs); add(boite(w * 1.012, h * .42, w * 1.012, 0, y + h * .72, 0), "#efeae0"); for (let a = 0; a < 4; a++) for (let k = -1; k < 2; k++) { const g = boite(.12, h * .3, w * .1, w / 2 + .08, y + h * .7, k * w * .28); g.rotateY(a * Math.PI / 2); add(g, "#22262d"); }
    add(roof(w * (i == 4 ? .1 : .36), w * .5 + 1.5, i == 4 ? 3.2 : 1.5, .55, .2).translate(0, y + h, 0), "#4a565f"); if (i === 1 || i === 2) for (const a of [0, 1, 2, 3]) { const g = pignon(w * .5, 2, 1.2, 0).rotateY(Math.PI / 2).translate(w * .5 + .5, y + h + .1, 0); g.rotateY(a * Math.PI / 2); add(g, i === 1 ? "#efeae0" : "#4a565f"); } y += h + (i == 4 ? 3.2 : 1.05); w *= .8; }
  for (const s of [-1, 1]) add(new THREE.ConeGeometry(.28, 1.3, 6).translate(0, y + .1, s * 1.2), "#d8a93c", .4); return merge(o);
}
function gassho() {   // trois maisons à grand toit de chaume
  const o = [], add = (g, c) => o.push(fin(g, c)); for (const [x, z, r, k] of [[0, 0, 0, 1], [13, 9, .16, .82], [-11, 11, -.1, .74]]) { const L = []; const p = (g, c) => L.push(fin(g, c));
    p(boite(9, 3.4, 13, 0, 1.7, 0), "#6b4a33"); p(boite(9.1, 1.3, 13.1, 0, 2.1, 0), "#efe6d2"); p(pignon(13.4, 11.4, 14.4, 3.1), "#a98b57"); p(pignon(11.4, 9.7, 14.7, 3.2), "#5a4030"); p(boite(1.6, .9, 15, 0, 14.4, 0), "#7d6540"); for (const s of [-1, 1]) for (const y of [5.4, 8.2]) p(boite(2.2, 1.5, .2, 0, y, s * 7.4), "#efe6d2");
    for (const g of L) { g.scale(k, k, k); g.rotateY(r); g.translate(x, 0, z); o.push(g); } } return merge(o);
}
function temple() {   // grande salle sur piliers, toit ample
  const o = [], add = (g, c, s = .1) => o.push(fin(g, c, s)); add(boite(17, 1.4, 24, 0, .7, 0), "#a09a8c"); add(boite(12, 6.4, 18.6, 0, 4.6, 0), "#efe6d6"); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.36, .36, 6.4, 8).translate(s * 7, 4.6, (k / 6 - .5) * 21), "#a5381f"); for (const s of [-1, 1]) add(boite(.5, .8, 22, s * 7, 7.5, 0), "#a5381f");
  add(roof(3.4, 11.4, 6.6, 1.1, .4).scale(.92, 1, 1.26).translate(0, 7.8, 0), "#48555f"); add(pignon(8, 3.4, 13, 13.2), "#48555f"); add(boite(.9, .8, 14, 0, 16.8, 0), "#37424b"); return merge(o);
}
function tour() {   // tour en treillis de grande ville
  const o = [], add = (g, c) => o.push(fin(g, c, .2)), R = "#cf3f22", W = "#f1ece1", l = y => 11 * Math.pow(1 - y / 62, 1.7) + .7; for (let k = 0; k < 9; k++) { const a = k * 5.6, b = a + 5.6, p = l(a), q = l(b), c = k % 3 === 1 ? W : R; for (let i = 0; i < 4; i++) { const f = (r, y, j) => { const t = (i + j) * Math.PI / 2 + Math.PI / 4; return V(Math.cos(t) * r, y, Math.sin(t) * r); }; add(rod(f(p, a, 0), f(q, b, 0), .55, .5, 5), c); add(rod(f(p, a, 0), f(q, b, 1), .26, .26, 4), c); add(rod(f(p, a, 1), f(q, b, 0), .26, .26, 4), c); } }
  add(boite(9.4, 3.4, 9.4, 0, 27, 0), W); add(boite(9.8, .8, 9.8, 0, 28.9, 0), R); add(boite(3.6, 2.6, 3.6, 0, 51, 0), W); add(new THREE.CylinderGeometry(.3, .7, 15, 6).translate(0, 59, 0), R); return merge(o);
}
function phare() { const o = [], add = (g, c, s) => o.push(fin(g, c, s)); add(new THREE.CylinderGeometry(1.9, 2.8, 13, 14).translate(0, 6.5, 0), "#f4f1e8"); add(new THREE.CylinderGeometry(2.6, 2.6, .5, 14).translate(0, 13.2, 0), "#c43a20"); add(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 12).translate(0, 14.6, 0), "#ffe7a6", 1.6); add(new THREE.ConeGeometry(1.9, 1.7, 14).translate(0, 16.5, 0), "#c43a20"); add(boite(7, 3, 5, 4, 1.5, 0), "#f4f1e8"); add(pignon(6, 1.8, 7.6, 3).rotateY(Math.PI / 2).translate(4, 0, 0), "#4a565f"); return merge(o); }
function bain() {   // bain en plein air : bassin, rochers, abri
  const o = [], add = (g, c, s) => o.push(fin(g, c, s)); add(new THREE.CylinderGeometry(6, 6, .7, 26).scale(1.3, 1, 1).translate(0, .4, 0), "#8fc3cf"); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, k = 1 + .35 * Math.sin(i * 7.3); add(new THREE.DodecahedronGeometry(1.05 * k).translate(Math.cos(a) * 8.1, .55, Math.sin(a) * 6.3), i % 3 ? "#7d7a74" : "#9a968c"); }
  for (const [x, z] of [[-6, -9], [-6, -14], [4, -9], [4, -14]]) add(boite(.5, 5, .5, x, 2.5, z), "#6b4a33"); add(pignon(8, 2.6, 13, 5).rotateY(Math.PI / 2).translate(-1, 0, -11.5), "#4a565f"); for (const [x, h] of [[-3, 5], [1.4, 7], [4.4, 4.6]]) add(tube([V(x, 1, 0), V(x + 1, h * .4, .6), V(x - .9, h * .75, -.4), V(x + .5, h * 1.3, 0)], .34, 18, 6), "#f6f3ea"); return merge(o);
}
function voilier() { const o = [], add = (g, c) => o.push(fin(g, c)); add(plate([[-5, 1.6], [5.6, 2], [4.2, 0], [-4, 0]], 2.6, .2, false), "#6b4a33"); add(rod(V(.2, 1, 0), V(.2, 11.4, 0), .16), "#4a3222"); const v = new THREE.CylinderGeometry(6, 6, 6.8, 12, 1, true, -.62, 1.24).translate(0, 7, -5.6).rotateY(Math.PI / 2).translate(.6, 0, 0); add(v, "#fbf8ef"); return merge(o); }
function sapin(n = 3, s = 6) { const o = [fin(new THREE.CylinderGeometry(.02, .034, .22, 4).translate(0, .11, 0), "#5a4030")]; for (let k = 0; k < n; k++) { const t = k / n, h = .92 / n * 1.45; const g = new THREE.ConeGeometry(.215 * (1 - t * .72), h, s, 1, true); g.rotateY(k * 1.1); g.translate(Math.sin(k * 5) * .012, .16 + t * .84 + h / 2 - .05, 0); o.push(fin(g, "#ffffff")); } return merge(o); }
function rond(d = 1) { const o = [fin(rod(V(0, 0, 0), V(0, .4, 0), .035, .022, 4), "#5a4030")], r = i => { const x = Math.sin(i * 217.3 + 91.7) * 43758.5; return x - Math.floor(x); }; const n = d ? 5 : 2; for (let k = 0; k < n; k++) { const g = new THREE.IcosahedronGeometry(d ? .18 + r(k) * .1 : .27, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const m = 1 + .2 * Math.sin(p.getX(i) * 41 + p.getY(i) * 37 + p.getZ(i) * 29 + k); p.setXYZ(i, p.getX(i) * m, p.getY(i) * m * .82, p.getZ(i) * m); } g.translate((r(k + 9) - .5) * (d ? .36 : .2), .5 + r(k + 20) * .26, (r(k + 30) - .5) * .36); g.computeVertexNormals(); o.push(fin(g, "#ffffff")); } return merge(o); }
function maison() { return merge([fin(boite(1, .5, .78, 0, .25, 0), "#eee7d8"), fin(boite(1.01, .16, .79, 0, .2, 0), "#8a6a4c"), fin(pignon(1.1, .42, 1.24, .48).rotateY(Math.PI / 2), "#ffffff")]); }
return { moto, pagode, torii, tente, poteau, chateau, gassho, temple, tour, phare, bain, voilier, sapin, rond, maison };
})();
