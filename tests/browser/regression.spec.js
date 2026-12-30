// Régression : chaque test rejoue un défaut déjà rencontré.
const { test, expect, seedOf } = require("../helpers/page.js");
test("un nom de lieu ne s'affiche jamais sans son repère", async ({ app, page }) => { await app.open(); await app.day(5); await page.waitForTimeout(300); expect(await page.locator(".pin.off > b").evaluateAll(b => b.filter(x => getComputedStyle(x.parentElement).opacity !== "0").length)).toBe(0); });
test("Shirakawa-go garde son nom en vue d'ensemble", async ({ app, page }) => { await app.open(); await expect(page.locator(".pin.stop[aria-label='Shirakawa-go']")).not.toHaveAttribute("data-side", "none"); });
test("aucun nom sous le panneau", async ({ app, page }) => { await app.open(); for (const n of [5, 9]) { await app.day(n); await page.waitForTimeout(250); expect(await page.locator(".pin:not(.off):not([data-side=none]) > b").evaluateAll(b => b.filter(x => x.getBoundingClientRect().right > document.getElementById("panel").getBoundingClientRect().left).map(x => x.textContent))).toEqual([]); await page.getByRole("button", { name: "Voyage", exact: true }).click(); } });
for (const n of [3, 5, 9, 11]) test(`le cadrage garde la route du jour ${n} hors du profil et du panneau`, async ({ app, page }) => {
  await app.open(); await app.day(n); const out = await page.evaluate(() => { const d = document.getElementById("dock").getBoundingClientRect(), id = ROADTRIP.plan.find(x => x.title === document.querySelector("#day h2").textContent); return id.legs.flatMap(l => l.pts).filter((p, i) => !(i % 5)).map(p => ROADTRIP.map.screen(...p)).filter(([x, y]) => x < 0 || x > document.getElementById("panel").getBoundingClientRect().left || y < 0 || y > d.top).length; }); expect(out, "jour " + n).toBe(0);
});
test("une modification distante n'efface pas la frappe en cours", async ({ app, page }) => {
  await app.open(); await app.edit(7); await page.locator("#f-note").focus(); await page.keyboard.type("abc"); await page.evaluate(() => FAKE.remote("days/j01", { ...FAKE.docs["days/j01"], title: "Modifié par Claude" })); await expect(page.locator("#f-note")).toBeFocused(); await expect.poll(async () => (await app.doc(7)).note).toContain("abc"); await page.getByRole("button", { name: "Voyage", exact: true }).click(); await expect(app.row(1)).toContainText("Modifié par Claude");
});
test("pas d'écriture en boucle ni au chargement", async ({ app, page }) => { await app.open(); await app.day(2); await page.waitForTimeout(900); expect(await page.evaluate(() => FAKE.writes.length)).toBe(0); });
test("les données de la première version s'ouvrent telles quelles", async ({ app, page }) => { const s = seedOf(); s["places/xabc"] = { name: "Café ajouté", lat: 36.3, lon: 137.2 }; s["days/j07"].stops.push("xabc"); await app.open({ seed: s }); await app.day(7); await expect(page.locator(".plan .etape").last()).toContainText("Café ajouté"); });
test("un voyage enregistré avant les horaires les affiche quand même", async ({ app, page }) => {
  const s = seedOf(); for (const k in s) if (k.startsWith("days/")) { delete s[k].go; for (const a of s[k].acts) for (const c of ["min", "h", "ou"]) delete a[c]; } await app.open({ seed: s }); await app.day(12); await expect(page.locator(".plan time").first()).toHaveText("6:00"); await expect(page.locator(".act", { hasText: "Dotonbori" }).locator("time")).toHaveText("19:00"); await expect(page.locator(".act", { hasText: "Dotonbori" }).locator(".du")).toHaveText("2 h"); expect(await page.evaluate(() => FAKE.writes.length)).toBe(0);
});
test("chaque ligne du plan garde ses colonnes, même quand l'heure ne se répète pas", async ({ app, page }) => {
  await app.open(); await app.day(12); const x = await page.locator(".plan > li:not(.nuit)").evaluateAll(l => l.map(e => [e.querySelector(".no"), e.querySelector(".t")].map(n => Math.round(n.getBoundingClientRect().left)))); expect(new Set(x.map(String)).size, JSON.stringify(x)).toBe(1); const img = await page.locator(".vue img").boundingBox(); expect(img.width / img.height).toBeCloseTo(2, 1);
  const p = await page.locator(".act:not(:has(.vue)) p").first().boundingBox(); expect(p.x + p.width, "le détail passe sous la durée").toBeCloseTo(img.x + img.width, 0);
});
test("ouvrir un jour n'allume aucun numéro", async ({ app, page }) => { await app.open(); await app.day(10); expect(await page.locator(".pin.spot").count()).toBeGreaterThan(1); await expect(page.locator(".pin.spot.lit, .plan .vu")).toHaveCount(0); });
for (const [w, h] of [[360, 640], [390, 844], [720, 900], [1024, 700], [1600, 1000]]) test(`aucun débordement en ${w}×${h}`, async ({ app, page }) => {
  await page.setViewportSize({ width: w, height: h }); await app.open(); const over = () => page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...["home", "day"].map(i => document.getElementById(i)).filter(e => !e.hidden).map(e => e.scrollWidth - e.clientWidth)]); expect(Math.max(...await over())).toBeLessThanOrEqual(0); await app.edit(5); expect(Math.max(...await over())).toBeLessThanOrEqual(0);
  const hit = await page.evaluate(() => { const b = i => document.getElementById(i).getBoundingClientRect(), x = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, L = ["marque", "modes", "cadran", "dock", "panel"].filter(i => b(i).width); return L.flatMap((p, k) => L.slice(k + 1).filter(q => x(b(p), b(q))).map(q => p + "/" + q)); }); expect(hit).toEqual([]);
});
test("sans WebGL, le programme reste utilisable", async ({ app, page }) => { await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }); app.errors.ignore = /WebGL/i; await app.open({ map: false }); await expect(page.locator("#load")).toContainText("programme reste modifiable"); await app.row(2).click(); await expect(page.locator("#day h2")).toHaveText("Tokyo à pied"); });
test("mouvement réduit : la caméra se place sans animation", async ({ app, page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await app.open(); await app.row(9).click(); await page.waitForTimeout(150); expect((await app.view()).moving).toBe(false); });
for (const [w, h] of [[360, 640], [390, 780], [820, 1100], [1280, 800]]) test(`la vue d'ensemble montre tout le trajet en ${w}×${h}`, async ({ app, page }) => {
  await page.setViewportSize({ width: w, height: h }); await app.open(); const out = await page.evaluate(() => { const d = document.getElementById("panel").getBoundingClientRect(), l = 0, B = ["cadran", "marque", "modes"].map(i => document.getElementById(i).getBoundingClientRect()), under = (x, y) => B.some(b => x > b.left && x < b.right && y > b.top && y < b.bottom); return ROADTRIP.plan.flatMap(x => x.legs.flatMap(l => l.pts)).filter((p, i) => !(i % 7)).map(p => ROADTRIP.map.screen(...p)).filter(([x, y]) => x < l || x > innerWidth || y < 0 || y > d.top || under(x, y)).length; }); expect(out).toBe(0);
});
test("les étiquettes ne se recouvrent pas en vue d'ensemble", async ({ app, page }) => {
  await app.open(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400); const n = await page.evaluate(() => { const R = [...document.querySelectorAll(".pin:not(.off):not(.geo):not([data-side=none]) > b")].map(e => [e.textContent, e.getBoundingClientRect()]), o = []; R.forEach(([a, p], i) => R.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) o.push(a + "/" + b); })); return o; }); expect(n).toEqual([]);
});
test("cadrage instantané : une durée nulle ne casse pas la caméra", async ({ app, page }) => { await app.open(); const v = await page.evaluate(async () => { ROADTRIP.map.fit([[35.2, 139], [35.5, 138.6]], { ms: 0 }); await new Promise(r => setTimeout(r, 200)); return { ...ROADTRIP.map.view }; }); expect(Number.isFinite(v.dist) && Number.isFinite(v.lat)).toBe(true); });
test("sur un appareil lent, la moto garde sa vitesse", async ({ app, page }) => {   // 4 images par seconde sur une horloge simulée : la charge de la machine n'y change rien
  await page.addInitScript(() => { let t = performance.now(), file = []; performance.now = () => t; const image = () => { t += 250; const l = file; file = []; for (const f of l) f(t); }; window.requestAnimationFrame = f => { if (!file.length) setTimeout(image); return file.push(f); }; });
  await app.open(); await app.day(5); await page.getByRole("button", { name: "Rouler cette journée" }).click();
  const km = () => page.evaluate(() => [parseFloat(document.querySelector("#where b").textContent.replace(/[^\d,]/g, "").replace(",", ".")), performance.now(), ROADTRIP.map.allure()]); await expect.poll(async () => (await km())[0], { timeout: 15000 }).toBeGreaterThan(.5); const a = await km(); await expect.poll(async () => (await km())[1] - a[1], { timeout: 30000 }).toBeGreaterThan(3000); const b = await km();
  expect((b[0] - a[0]) / ((b[1] - a[1]) / b[2])).toBeGreaterThan(.9);
});
test("aucune étiquette sous l'échelle", async ({ app, page }) => {
  await app.open(); await app.day(9); await page.waitForFunction(() => ROADTRIP.map.view.pret, null, { timeout: 15000 }); expect(await page.evaluate(() => { const e = document.getElementById("scale").getBoundingClientRect(); return [...document.querySelectorAll(".pin:not(.off):not([data-side=none]) > b")].filter(c => { const r = c.getBoundingClientRect(); return r.left < e.right && r.right > e.left && r.top < e.bottom && r.bottom > e.top; }).map(c => c.textContent); })).toEqual([]);
});
test("cliquer sur le profil ne laisse pas de cadre, le clavier garde le sien", async ({ app, page }) => {
  await app.open(); await app.day(5); const cadre = () => page.locator("#prof").evaluate(e => getComputedStyle(e).outlineStyle); await page.locator("#prof").click({ position: { x: 60, y: 30 } }); expect(await cadre()).toBe("none"); await page.locator("#title").focus(); await page.keyboard.press("Tab"); await page.locator("#prof").focus(); expect(await cadre()).toBe("solid");
});
test("un jour ouvert nomme son sommet avant les étapes des autres jours", async ({ app, page }) => { await app.open(); await app.day(4); await page.waitForFunction(() => ROADTRIP.map.view.pret, null, { timeout: 45000 }); await expect(page.locator(".pin.mont[aria-label^='Mont Fuji']")).not.toHaveClass(/off/); });
test("téléphone : volet ouvert en grand, l'en-tête reste dégagé", async ({ app, page }) => {
  await page.setViewportSize({ width: 390, height: 780 }); await app.open(); await app.day(4); await expect(page.locator("#cadran")).toBeVisible(); await page.locator("#grip").click(); await expect(page.locator("#cadran")).toBeHidden(); await page.locator("#grip").click(); await expect(page.locator("#cadran")).toBeVisible();
});
test("téléphone : aucun nom sous le bouton retour", async ({ app, page }) => {
  await page.setViewportSize({ width: 390, height: 780 }); await app.open(); for (const n of [4, 5, 9]) { await app.day(n); await page.waitForTimeout(400); expect(await page.evaluate(() => { const b = document.getElementById("retour").getBoundingClientRect(); return [...document.querySelectorAll(".pin:not(.off):not([data-side=none]) > b")].filter(e => { const r = e.getBoundingClientRect(); return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; }).map(e => e.textContent); }), "jour " + n).toEqual([]); await page.locator("#retour").click(); await app.still(); }
});
test("aucun bouton plus étroit que son texte", async ({ app, page }) => { await app.open(); await app.edit(5); expect(await page.locator(".foot .btn").evaluateAll(l => l.filter(b => { const s = getComputedStyle(b), r = document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width > b.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1; }).map(b => b.textContent))).toEqual([]); });
test("cliquer le profil pendant que la caméra arrive : elle s'arrête à la moto, pas à l'ancien endroit", async ({ app, page }) => {
  await app.open(); await app.day(4); await page.getByRole("button", { name: "Rouler cette journée" }).click(); await page.locator("#ride").click(); await page.evaluate(() => { ROADTRIP.map.follow(); ROADTRIP.map.seek(.6); }); await app.still();
  expect(await page.evaluate(() => { const M = ROADTRIP.map, v = M.view, [x, z] = M.moteur.monde(v.lat, v.lon), q = M.moteur.surPiste(.6); return Math.hypot(x - q[0], z - q[2]); })).toBeLessThan(.02);
});
test("aucun point de la journée sous les commandes de la carte", async ({ app, page }) => {
  await app.open(); for (const n of [4, 9]) {
    if (n > 4) await page.keyboard.press("Escape"); await app.day(n); expect(await page.evaluate(() => {
      const R = ["cadran", "scale"].map(i => document.getElementById(i).getBoundingClientRect()), out = []; for (const e of document.querySelectorAll(".pin.on,.pin.spot")) { const m = /translate\(([-\d.]+)px, ?([-\d.]+)px/.exec(e.style.transform); if (m && R.some(r => +m[1] > r.left - 4 && +m[1] < r.right + 4 && +m[2] > r.top - 4 && +m[2] < r.bottom + 4)) out.push(e.textContent); } return out;
    }), "jour " + n).toEqual([]);
    if (n === 4) await expect(page.locator(".pin.on:not(.off) b", { hasText: "Hakone" })).toBeVisible();   // le point de départ compte comme une étape du jour
  }
});
test("bord de route : ni poteau ni glissière sur la chaussée, et des virages arrondis", async ({ app, page }) => {
  await app.open(); await app.day(5); await page.getByRole("button", { name: "Rouler cette journée" }).click(); await page.waitForFunction(() => ROADTRIP.map.moteur.bord); await page.locator("#ride").click();
  const r = await page.evaluate(() => {
    const E = ROADTRIP.map.moteur, N = 3000, L = Array.from({ length: N + 1 }, (_, i) => E.surPiste(i / N)), pres = (x, z) => Math.min(...L.map(q => Math.hypot(q[0] - x, q[2] - z))) / E.KM, [pt, , rail] = E.bord, P = pt.e.array, R = rail.geometry.attributes.position.array;
    let poteau = 9, lisse = 9, angle = 0; for (let i = 0; i < pt.geometry.instanceCount; i++) poteau = Math.min(poteau, pres(P[i * 4], P[i * 4 + 2])); for (let i = 0; i < R.length; i += 30) lisse = Math.min(lisse, pres(R[i], R[i + 2]));
    const cap = i => Math.atan2(L[i + 2][0] - L[i][0], L[i + 2][2] - L[i][2]), A = []; for (let i = 0; i < N - 4; i++) { const d = cap(i + 2) - cap(i); A.push(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI); } A.sort((a, b) => a - b); return { poteau, lisse, angle: A[Math.floor(A.length * .98)], poteaux: pt.geometry.instanceCount };   // les demi-tours aux étapes ne comptent pas
  });
  expect(r.poteaux).toBeGreaterThan(200); expect(r.poteau).toBeGreaterThan(.2); expect(r.lisse).toBeGreaterThan(.155); expect(r.angle).toBeLessThan(45);
});
