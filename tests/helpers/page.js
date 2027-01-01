// Ouvre la page avec une fausse base partagée, comme dans l'artefact en ligne.
const base = require("@playwright/test"), fs = require("fs"), path = require("path"), { TEMPLATES } = require("./site.js");
const fake = fs.readFileSync(path.join(__dirname, "fakedb.js"), "utf8");
const seedOf = (k = "alpes") => { const t = TEMPLATES[k], s = { "trip/meta": { title: t.title, start: "2027-05-15" } }; t.days.forEach((d, i) => s["days/j" + String(i + 1).padStart(2, "0")] = { pos: (i + 1) * 10, ...d }); return JSON.parse(JSON.stringify(s)); };
const test = base.test.extend({
  errors: async ({ page }, use) => { const e = []; page.on("pageerror", x => e.push(x.message)); page.on("console", m => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && e.push(m.text())); await use(e); base.expect(e.filter(x => !e.ignore?.test(x)), "aucune erreur dans la page").toEqual([]); },
  app: async ({ page, errors }, use) => {
    const app = {
      page, errors,
      async open({ seed = seedOf(), map = true, local = false, fichiers = true } = {}) {
        if (!local) await page.route("**/_blob/*", async r => { const u = await page.evaluate(k => window.FICHIERS?.[k] || sessionStorage.getItem("f-" + k), r.request().url().split("/").pop()).catch(() => null); u ? r.fulfill({ contentType: "image/jpeg", body: Buffer.from(u.split(",")[1], "base64") }) : r.fulfill({ status: 404, body: "" }); });
        if (!local) await page.addInitScript(`${fake}; { let s = ${JSON.stringify(seed)}; try { s = JSON.parse(sessionStorage.getItem("fake")) || s } catch (e) {} window.FAKE = makeFakeDb(s, { delay: 5 }); addEventListener("pagehide", () => sessionStorage.setItem("fake", JSON.stringify(FAKE.docs))); window.FICHIERS = {}; window.EFFACES = []; window.PANNE = null; const assets = { upload: async b => { if (PANNE) throw { code: PANNE, message: PANNE }; const id = Array.from({ length: 32 }, () => "abcdef0123456789"[Math.random() * 16 | 0]).join(""), u = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); FICHIERS[id] = u; try { sessionStorage.setItem("f-" + id, u); } catch (e) {} return { id, url: "/_blob/" + id, sizeBytes: b.size, contentType: b.type }; }, delete: async id => { EFFACES.push(id); delete FICHIERS[id]; sessionStorage.removeItem("f-" + id); return { deleted: true }; } }; window.claude = { use: async n => n === "db" ? FAKE.db : n === "assets" && ${fichiers} ? assets : null }; }`);
        await page.goto("/index.html"); if (map) await page.locator("#load").waitFor({ state: "hidden", timeout: 30000 }); if (Object.keys(seed).length && !local) await page.locator(".row").first().waitFor(); await app.still();
      },
      still: () => page.waitForFunction(() => !ROADTRIP.map.view.moving, null, { timeout: 15000 }),
      view: () => page.evaluate(() => ({ ...ROADTRIP.map.view })), docs: () => page.evaluate(() => FAKE.docs), row: n => page.locator(".row").nth(n - 1),
      async day(n) { await app.row(n).click(); await page.locator("#day h2").waitFor(); await app.still(); },
      async edit(n) { await app.day(n); await page.getByRole("button", { name: "Modifier" }).click(); },
      doc: n => page.evaluate(k => FAKE.docs[k], "days/j" + String(n).padStart(2, "0"))
    }; await use(app);
  }
});
module.exports = { test, expect: base.expect, seedOf };
