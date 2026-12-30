const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "tests/browser", testMatch: "*.spec.js", timeout: process.env.CI ? 90000 : 45000 /* GitHub dessine sans carte graphique */, expect: { timeout: 8000 }, fullyParallel: true, workers: process.env.CI ? 2 : 4, retries: process.env.CI ? 1 : 0, reporter: process.env.CI ? [["list"], ["github"]] : "line",
  use: { baseURL: "http://localhost:8124", locale: "fr-FR", timezoneId: "Asia/Tokyo", viewport: { width: 1280, height: 800 }, launchOptions: { args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] } },
  webServer: { command: "python3 -m http.server 8124 -d site", url: "http://localhost:8124/index.html", reuseExistingServer: !process.env.CI, stdout: "ignore", stderr: "ignore" }
});
