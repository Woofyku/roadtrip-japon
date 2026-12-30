// Gestes au doigt sur téléphone : déplacer, tourner autour d'un lieu, zoomer, incliner.
const { test, expect } = require("../helpers/page.js");
test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });

// Glisse un ou plusieurs doigts : [[x0, y0, x1, y1], ...] ; tenir : attente avant de bouger ; calme : pause avant de lever, donc sans élan
async function glisser(page, L, { pas = 10, tenir = 0, calme = true } = {}) {
  const c = await page.context().newCDPSession(page), a = k => L.map(([x0, y0, x1, y1], id) => ({ x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, id }));
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: a(0) }); if (tenir) await page.waitForTimeout(tenir);
  for (let i = 1; i <= pas; i++) await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: a(i / pas) });
  if (calme) await page.waitForTimeout(160); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await c.detach();
}
const sol = (page, x, y) => page.evaluate(p => ROADTRIP.map.at(...p), [x, y]), ecran = (page, p) => page.evaluate(p => ROADTRIP.map.screen(...p), p);
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), angle = d => Math.atan2(Math.sin(d), Math.cos(d));
const bouton = page => page.locator("#autour");

test("un doigt déplace la carte, et le sol reste sous le doigt", async ({ app, page }) => {
  await app.open(); const p = await sol(page, 200, 330), v = await app.view(); await glisser(page, [[200, 330, 270, 400]]); await app.still(); expect(loin(await ecran(page, p), [270, 400])).toBeLessThan(14); expect((await app.view()).az).toBeCloseTo(v.az, 2);
});
test("deux doigts : pincer zoome et tourner pivote, le sol reste sous les doigts", async ({ app, page }) => {
  await app.open(); const a = await sol(page, 150, 330), b = await sol(page, 250, 330), v = await app.view(); await glisser(page, [[150, 330, 130, 260], [250, 330, 270, 400]], { pas: 16 }); await app.still(); const w = await app.view();
  expect(w.dist).toBeLessThan(v.dist * .75); expect(Math.abs(angle(w.az - v.az))).toBeGreaterThan(.4); expect(loin(await ecran(page, a), [130, 260])).toBeLessThan(40); expect(loin(await ecran(page, b), [270, 400])).toBeLessThan(40);
});
test("deux doigts qui montent ensemble couchent la vue vers l'horizon", async ({ app, page }) => {
  await app.open(); const v = await app.view(); await glisser(page, [[150, 360, 150, 250], [250, 360, 250, 250]]); await app.still(); const w = await app.view(); expect(w.pol).toBeGreaterThan(v.pol + .2); expect(w.az).toBeCloseTo(v.az, 2); expect(w.dist / v.dist).toBeCloseTo(1, 1);
  await glisser(page, [[150, 250, 150, 400], [250, 250, 250, 400]]); await app.still(); expect((await app.view()).pol).toBeLessThan(w.pol - .2);
});
test("toucher un lieu : un doigt tourne autour, le lieu reste au centre", async ({ app, page }) => {
  await app.open(); await app.day(4); await expect(bouton(page)).toHaveText("Tourner autour"); await page.locator(".pin.spot").nth(1).evaluate(e => e.click()); await app.still(); await expect(bouton(page)).toContainText("Pagode Chureito"); await expect(bouton(page)).toHaveAttribute("aria-pressed", "true"); await expect(page.locator("#cible")).toBeVisible(); expect(await page.evaluate(() => [document.getElementById("app").scrollTop, document.getElementById("panel").getBoundingClientRect().top > innerHeight * .5]), "le programme ne monte pas sur la carte").toEqual([0, true]);
  const v = await app.view(), c = [v.lat, v.lon], e = await ecran(page, c); await glisser(page, [[320, 200, 200, 200]]); await app.still(); let w = await app.view(); expect(Math.abs(angle(w.az - v.az))).toBeGreaterThan(.6); expect(w.dist).toBeCloseTo(v.dist, 1); expect(loin(await ecran(page, c), e)).toBeLessThan(6);
  await glisser(page, [[320, 160, 320, 260]]); await app.still(); expect((await app.view()).pol).toBeLessThan(w.pol - .2); w = await app.view(); await glisser(page, [[250, 200, 230, 180], [290, 240, 310, 260]]); await app.still(); expect((await app.view()).dist).toBeLessThan(w.dist * .8); expect(loin(await ecran(page, c), e)).toBeLessThan(6);
  await bouton(page).tap(); await expect(bouton(page)).toHaveText("Tourner autour"); await expect(page.locator("#cible")).toBeHidden(); w = await app.view(); await glisser(page, [[320, 200, 240, 200]]); await app.still(); expect((await app.view()).az).toBeCloseTo(w.az, 2); expect(loin([(await app.view()).lat, (await app.view()).lon], c)).toBeGreaterThan(.0005);
});
test("le bouton tourne autour du milieu de l'écran, sans saut", async ({ app, page }) => {
  await app.open(); await app.day(4); const p = await sol(page, 250, 220), e = await ecran(page, p); await bouton(page).tap(); await expect(bouton(page)).toHaveAttribute("aria-pressed", "true"); await app.still(); expect(loin(await ecran(page, p), e)).toBeLessThan(6);
  const c = await page.locator("#cible").boundingBox(), panneau = await page.locator("#panel").boundingBox(); expect(c.y + c.height).toBeLessThan(panneau.y); const v = await app.view(); await glisser(page, [[330, 200, 230, 200]]); await app.still(); expect(Math.abs(angle((await app.view()).az - v.az))).toBeGreaterThan(.5);
});
test("un appui long choisit le point autour duquel tourner", async ({ app, page }) => {
  await app.open(); await app.day(4); const [x, y] = await page.evaluate(() => { for (let y = 330; y > 150; y -= 20) for (let x = 340; x > 60; x -= 20) if (document.elementFromPoint(x, y).id === "over") return [x, y]; }), p = await sol(page, x, y); await glisser(page, [[x, y, x, y]], { tenir: 700, pas: 1 }); await expect(bouton(page)).toHaveAttribute("aria-pressed", "true"); await app.still(); const v = await app.view(); expect(loin([v.lat, v.lon], p)).toBeLessThan(.01);
});
test("glisser depuis une étiquette déplace aussi la carte, sans ouvrir le lieu", async ({ app, page }) => {
  await app.open(); const b = await page.locator(".pin:not(.off):not([data-side=none]):not(.geo) > b").first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, v = await app.view(); await glisser(page, [[x, y, x + (x > 200 ? -80 : 80), y + 60]]); await app.still(); const w = await app.view(); expect(loin([v.lat, v.lon], [w.lat, w.lon])).toBeGreaterThan(.05); await expect(page.locator("#day")).toBeHidden();
});
test("l'élan prolonge le geste puis s'arrête", async ({ app, page }) => {
  await app.open(); await glisser(page, [[320, 330, 180, 330]], { calme: false, pas: 6 }); const a = await app.view(); await app.still(); const b = await app.view(); expect(b.moving).toBe(false); expect(Math.abs(b.lon - a.lon)).toBeLessThan(4);
});
test("en roulant, un doigt tourne autour de la moto sans la perdre", async ({ app, page }) => {
  await app.open(); await app.day(4); await page.getByRole("button", { name: "Rouler cette journée" }).tap(); await page.locator("#ride").tap(); await page.locator("#vues [data-vue=moto]").tap(); /* mise en pause en plein mouvement de caméra : on part de la vue posée */ await app.still(); await expect(bouton(page)).toBeHidden(); const v = await app.view(); await glisser(page, [[300, 330, 180, 330]]); await app.still(); const w = await app.view();
  expect(w.free).toBe(false); expect(Math.abs(angle(w.az - v.az))).toBeGreaterThan(.5); expect(w.lat).toBeCloseTo(v.lat, 3); await page.locator("#vues [data-vue=moto]").tap(); await app.still(); expect(Math.abs(angle((await app.view()).az - v.az)), "la vue choisie se remet derrière la moto").toBeLessThan(.1);
});
test("photos au doigt : toucher pour agrandir, glisser pour passer à la suivante", async ({ app, page }) => {
  await app.open(); await app.day(4); await page.locator(".vue").tap(); const d = page.locator("#photo"); await expect(d).toBeVisible(); await expect(d.locator("img")).toHaveJSProperty("complete", true); const b = await d.locator("img").boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(390);
  const y = b.y + b.height * .75; await glisser(page, [[b.x + b.width * .8, y, b.x + b.width * .2, y]]); await expect(d.locator("h2")).toHaveText("Rive nord-ouest du lac Motosu"); for (const n of ["Photo précédente", "Photo suivante", "Fermer"]) { const q = await d.getByRole("button", { name: n }).boundingBox(); expect(Math.min(q.width, q.height), n).toBeGreaterThanOrEqual(44); expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(390); }
  await d.getByRole("button", { name: "Voir sur la carte" }).tap(); await expect(d).toBeHidden(); await app.still(); expect((await app.view()).autour).toBe("Rive nord-ouest du lac Motosu");
});
