// Fumée : la page démarre et ses fonctions vitales répondent.
const { test, expect } = require("../helpers/page.js");
test("la page s'ouvre avec le programme et la carte", async ({ app, page }) => {
  await app.open(); await expect(page.locator(".row")).toHaveCount(13); await expect(page.locator("#sum")).toHaveText(/13 jours, 1.145.km, 15 – 27 mai 2027/); await expect(page.locator("#msg")).toBeHidden();
  const colors = await page.evaluate(async () => { const s = document.createElement("canvas"); s.width = s.height = 40; const g = s.getContext("2d"); ROADTRIP.map.zoom(.99); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); g.drawImage(document.getElementById("mini"), 0, 0, 40, 40); return new Set(Array.from(new Uint32Array(g.getImageData(0, 0, 40, 40).data.buffer))).size; }); expect(colors).toBeGreaterThan(100);
});
test("ouvrir un jour, rouler, revenir", async ({ app, page }) => {
  await app.open(); await app.day(5); await expect(page.locator("#day h2")).toHaveText("La grande route de crête"); await page.getByRole("button", { name: "Rouler cette journée" }).click();
  await expect.poll(() => page.locator("#prof").getAttribute("aria-valuenow").then(Number), { timeout: 12000 }).toBeGreaterThan(3); await page.locator("#ride").click(); await page.getByRole("button", { name: "Voyage", exact: true }).click(); await expect(page.locator(".row").first()).toBeVisible();
});
