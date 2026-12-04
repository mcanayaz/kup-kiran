// Tarayıcıda uçtan uca duman testi: npm run test:e2e
// Chrome/Edge yolu: CHROME_PATH=... (verilmezse Windows'taki Edge denenir).
// Açık bir tarayıcıya bağlanmak için: BROWSER_URL=http://127.0.0.1:9222
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { canPlace, shapeSize, dailySet, todayStr } from "../js/core.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = spawn(process.execPath, ["serve.js"], { cwd: ROOT, env: { ...process.env, PORT, HOST: "127.0.0.1" }, stdio: "ignore" });
await sleep(400);

const browser = process.env.BROWSER_URL
  ? await puppeteer.connect({ browserURL: process.env.BROWSER_URL })
  : await puppeteer.launch({
      executablePath: process.env.CHROME_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      headless: true, args: ["--autoplay-policy=no-user-gesture-required"],
    });
const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : browser;
const page = await ctx.newPage();
await page.setViewport({ width: 400, height: 800, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem("kk_tut_done", "1"); } catch {} });

let passed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log("✔", name); }
  catch (e) { console.error("✘", name, "\n ", e.message); process.exitCode = 1; }
}
const kk = expr => page.evaluate(new Function(`return (${expr})`));

// Tepsideki i. parçayı geçerli ilk yere sürükler; konduğu yeri döndürür
async function dragPiece(i) {
  const st = await page.evaluate(i => {
    const r = document.getElementById("cv").getBoundingClientRect();
    return { left: r.left, top: r.top, w: r.width, cell: __kk.cell, grid: __kk.grid, p: __kk.tray[i] };
  }, i);
  assert.ok(st.p, "tepside parça yok: " + i);
  const { rows, cols } = shapeSize(st.p.cells);
  let spot = null;
  for (let r = 0; r < 8 && !spot; r++) for (let c = 0; c < 8 && !spot; c++) if (canPlace(st.grid, st.p.cells, r, c)) spot = [r, c];
  assert.ok(spot, "parça sığmıyor");
  const cell = st.cell, W = st.w;
  const sx = st.left + (W / 3) * i + W / 6, sy = st.top + 8 * cell + cell * 0.6 + cell * 1.6;
  const tx = st.left + spot[1] * cell + (cols * cell) / 2, ty = st.top + spot[0] * cell + rows * cell;
  await page.mouse.move(sx, sy); await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(sx + ((tx - sx) * k) / 8, sy + ((ty - sy) * k) / 8);
  await page.mouse.up();
  await sleep(50);
  return spot;
}
const filled = () => kk("__kk.grid.flat().filter(v => v !== -1).length");

await page.goto(BASE + "?debug", { waitUntil: "networkidle0" });
await sleep(300);

await step("modüller hatasız yüklenir", async () => {
  assert.equal(await kk("typeof __kk"), "object");
  assert.equal(await kk("__kk.tray.length"), 3);
  assert.equal(await kk("document.querySelectorAll('.mode-btn').length"), 3);
  assert.equal(await kk("getComputedStyle(document.body).overflow"), "hidden"); // CSS dosyası yüklendi
});

await step("tema kilitleri: başta yalnızca seçili tema açık", async () => {
  await page.click("#settingsBtn");
  await sleep(100);
  assert.equal(await kk("document.querySelectorAll('.theme-card').length"), 5);
  assert.equal(await kk("document.querySelectorAll('.theme-card.locked').length"), 4);
  await page.click('.theme-card[data-theme="neon"]');
  assert.equal(await kk("localStorage.getItem('kk_theme')"), "gece");
  await page.click("#closeSettings");
});

await step("klasik: sürükle-bırak parçayı yerleştirir", async () => {
  const before = await filled();
  const p = await kk("__kk.tray[0].cells.length");
  await dragPiece(0);
  assert.equal(await filled(), before + p);
  assert.equal(await kk("__kk.tray[0]"), null);
  assert.equal(await kk("document.getElementById('undoBtn').disabled"), false);
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), /Seviye 1/);
});

await step("günlük: parçalar tohumdan gelir", async () => {
  await page.click('.mode-btn[data-mode="daily"]');
  await sleep(100);
  const tray = await kk("__kk.tray.map(p => p && { cells: p.cells, color: p.color })");
  assert.deepEqual(tray, dailySet(todayStr(), 0));
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), /Günlük #/);
});

await step("süreli: süre ilk parçayla başlar, bitince oyun biter", async () => {
  await page.click('.mode-btn[data-mode="timed"]');
  await sleep(100);
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), /⏱ 1:30.*ilk parçayla/);
  await sleep(600);
  assert.equal(await kk("__kk.timeLeft"), 90000, "başlamadan süre akmamalı");
  await dragPiece(0);
  await sleep(500);
  const t = await kk("__kk.timeLeft");
  assert.ok(t < 90000 && t > 85000, "süre akıyor: " + t);
  await page.evaluate(() => { __kk.timeLeft = 400; });
  await sleep(1200);
  assert.equal(await kk("document.getElementById('overlay').classList.contains('show')"), true);
  assert.equal(await kk("document.getElementById('overTitle').textContent"), "Süre Doldu!");
  assert.ok((await kk("+localStorage.getItem('kk_tbest')")) > 0);
});

await step("rozet tema kilidini açar ve bildirim gösterir", async () => {
  await sleep(1800);
  const toasts = await kk("[...document.querySelectorAll('.toast')].map(t => t.textContent)");
  assert.ok(toasts.some(t => /Yeni tema açıldı/.test(t)), "toastlar: " + toasts.join(" | "));
  await page.click("#againBtn");
  await page.click("#settingsBtn");
  await sleep(100);
  assert.equal(await kk("document.querySelectorAll('.theme-card.locked').length"), 3);
  await page.click('.theme-card[data-theme="seker"]');
  assert.equal(await kk("localStorage.getItem('kk_theme')"), "seker");
  await page.click("#closeSettings");
});

await step("süreli oyun kalan süreyle kaydedilir", async () => {
  await dragPiece(0);
  await sleep(300);
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(300);
  assert.equal(await kk("__kk.mode"), "timed");
  const t = await kk("__kk.timeLeft");
  assert.ok(t < 90000 && t > 80000, "geri yüklenen süre: " + t);
});

await step("konsolda hata yok", async () => { assert.deepEqual(errors, []); });

console.log(`\n${passed} adım geçti`);
await page.close();
if (ctx !== browser) await ctx.close();
process.env.BROWSER_URL ? browser.disconnect() : await browser.close();
server.kill();
