// Tarayıcıda uçtan uca duman testi: npm run test:e2e
// Chrome/Edge yolu: CHROME_PATH=... (verilmezse Windows'taki Edge denenir).
// Açık bir tarayıcıya bağlanmak için: BROWSER_URL=http://127.0.0.1:9222
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { canPlace, shapeSize, dailySet, todayStr, adventureLevel, adventureSet } from "../js/core.js";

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
// Dil sabit: testler Türkçe metinleri denetler (İngilizce ayrı adımda)
await page.evaluateOnNewDocument(() => { try { localStorage.setItem("kk_tut_done", "1"); if (!localStorage.getItem("kk_lang")) localStorage.setItem("kk_lang", "tr"); } catch {} });

let passed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log("✔", name); }
  catch (e) { console.error("✘", name, "\n ", e.message); process.exitCode = 1; }
}
const kk = expr => page.evaluate(new Function(`return (${expr})`));

// Ana menüden bir moda geçer (macera için haritada bölüm seçer)
async function go(mode, level) {
  if (await kk("document.getElementById('app').dataset.screen") !== "home") { await page.click("#backBtn"); await sleep(50); }
  if (await kk("document.getElementById('app').dataset.screen") !== "home") { await page.click("#backBtn"); await sleep(50); }
  await page.click(`.mode-card[data-go="${mode}"]`);
  await sleep(100);
  if (level) { await page.click(`.lvl[data-level="${level}"]`); await sleep(100); }
}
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

await step("modüller hatasız yüklenir, ana menü açılır", async () => {
  assert.equal(await kk("typeof __kk"), "object");
  assert.equal(await kk("document.getElementById('app').dataset.screen"), "home");
  assert.equal(await kk("document.querySelectorAll('.mode-card').length"), 4);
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
  await go("classic");
  assert.equal(await kk("document.getElementById('app').dataset.screen"), "play");
  assert.equal(await kk("__kk.tray.length"), 3);
  const before = await filled();
  const p = await kk("__kk.tray[0].cells.length");
  await dragPiece(0);
  assert.equal(await filled(), before + p);
  assert.equal(await kk("__kk.tray[0]"), null);
  assert.equal(await kk("document.getElementById('undoBtn').disabled"), false);
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), /Seviye 1/);
});

await step("günlük: parçalar tohumdan gelir", async () => {
  await go("daily");
  const tray = await kk("__kk.tray.map(p => p && { cells: p.cells, color: p.color })");
  assert.deepEqual(tray, dailySet(todayStr(), 0));
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), /Günlük #/);
});

await step("süreli: süre ilk parçayla başlar, bitince oyun biter", async () => {
  await go("timed");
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

await step("macera: harita, kilitli bölümler, görev ve hamle", async () => {
  await go("adventure");
  assert.equal(await kk("document.getElementById('app').dataset.screen"), "map");
  assert.equal(await kk("document.querySelectorAll('.lvl').length"), 10);
  assert.equal(await kk("document.querySelectorAll('.lvl.locked').length"), 9);
  await page.click('.lvl[data-level="2"]'); // kilitli: açılmaz
  assert.equal(await kk("document.getElementById('app').dataset.screen"), "map");
  await page.click('.lvl[data-level="1"]');
  await sleep(100);
  assert.equal(await kk("__kk.mode"), "adventure");
  const L = adventureLevel(1);
  assert.deepEqual(await kk("__kk.tray.map(p => p && { cells: p.cells, color: p.color })"), adventureSet(L, 0, L.grid));
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), new RegExp(`Bölüm 1 .* ${L.moves} hamle`));
  await dragPiece(0);
  assert.equal(await kk("__kk.movesLeft"), L.moves - 1);
});

await step("macera: hamle bitince kaybedilir, bölüm açılmaz", async () => {
  await page.evaluate(() => { __kk.movesLeft = 1; });
  await dragPiece(1);
  await sleep(1200);
  assert.equal(await kk("document.getElementById('overTitle').textContent"), "Hamle Bitti");
  assert.equal(await kk("document.getElementById('againBtn').textContent"), "Tekrar Dene");
  assert.equal(await kk("localStorage.getItem('kk_adv')"), null);
});

await step("macera: kazanınca yıldız, sonraki bölüm açılır", async () => {
  await page.click("#againBtn");
  await sleep(100);
  assert.equal(await kk("__kk.movesLeft"), adventureLevel(1).moves);
  await page.evaluate(() => __kk.game.debug.winNow());
  await sleep(1200);
  assert.equal(await kk("document.getElementById('overTitle').textContent"), "Bölüm 1 Tamam!");
  assert.equal(await kk("document.querySelectorAll('#overStars span:not(.off)').length"), 3);
  assert.equal(await kk("JSON.parse(localStorage.getItem('kk_adv'))[1]"), 3);
  assert.match(await kk("document.getElementById('againBtn').textContent"), /Sonraki Bölüm/);
  await page.click("#menuBtn");
  await sleep(100);
  assert.equal(await kk("document.getElementById('app').dataset.screen"), "map");
  assert.equal(await kk("document.querySelectorAll('.lvl.locked').length"), 8);
  assert.equal(await kk("document.querySelectorAll('.lvl.done').length"), 1);
});

await step("macera: taşlı satır silinince taş toplanır, sayaç düşer", async () => {
  // Bölüm 2'yi (taş görevi) aç; 1. bölüm önceki adımda bitti, 2. bölüm açık
  await page.click('.lvl[data-level="2"]');
  await sleep(200);
  const goalD = await kk("+document.querySelector('#goals .goal[data-key=d] b').textContent");
  // Kurgu: en alt satır son hücre hariç dolu, (7,0)'da elmas; tepsiye tek hücrelik parça koy
  await page.evaluate(() => {
    const g = __kk.grid, m = __kk.marks;
    for (let c = 0; c < 8; c++) { g[7][c] = c === 7 ? -1 : 2; m[56 + c] = null; }
    m[56] = "d";
    __kk.tray[0] = { cells: [[0, 0]], color: 1, born: 0 };
  });
  const st = await page.evaluate(() => { const r = document.getElementById("cv").getBoundingClientRect(); return { left: r.left, top: r.top, cell: __kk.cell, w: r.width }; });
  const sx = st.left + st.w / 6, sy = st.top + 8 * st.cell + st.cell * 2.2;
  const tx = st.left + 7.5 * st.cell, ty = st.top + 8 * st.cell;
  await page.mouse.move(sx, sy); await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(sx + ((tx - sx) * k) / 8, sy + ((ty - sy) * k) / 8);
  await page.mouse.up();
  await sleep(900);
  assert.equal(await kk("__kk.got.d"), 1);
  assert.equal(await kk("__kk.marks[56]"), null);
  assert.equal(await kk("+document.querySelector('#goals .goal[data-key=d] b').textContent"), goalD - 1);
});

await step("menü müziği: menüde çalar, oyunda durur, ayardan kapanır", async () => {
  const music = () => page.evaluate(() => import("./js/audio.js").then(m => m.Music.playing));
  if (await kk("document.getElementById('app').dataset.screen") !== "home") { await page.click("#backBtn"); await sleep(50); }
  if (await kk("document.getElementById('app').dataset.screen") !== "home") { await page.click("#backBtn"); await sleep(50); }
  await page.mouse.click(5, 700); await sleep(100); // ilk dokunuş sesi açar
  assert.equal(await music(), true);
  await go("classic");
  assert.equal(await music(), false);
  await page.click("#backBtn"); await sleep(50);
  assert.equal(await music(), true);
  await page.click("#settingsBtn"); await sleep(150);
  await page.click("#musicToggle"); await sleep(50);
  assert.equal(await music(), false);
  assert.equal(await kk("localStorage.getItem('kk_music')"), "0");
  await page.click("#musicToggle");
  await page.click("#closeSettings");
});

await step("dil: ayarlardan İngilizceye geçilir, kayıt korunur", async () => {
  await go("classic");
  const before = await kk("JSON.stringify(__kk.grid)");
  await page.click("#settingsBtn"); await sleep(150);
  assert.equal(await kk("document.querySelectorAll('#langRow button').length"), 2);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click('#langRow button[data-lang="en"]')]);
  await sleep(300);
  assert.equal(await kk("document.documentElement.lang"), "en");
  assert.equal(await kk("document.querySelector('.mode-card[data-go=classic] b').textContent"), "Classic");
  assert.equal(await kk("document.getElementById('subAdventure').textContent.length > 0"), true);
  await go("classic");
  assert.equal(await kk("JSON.stringify(__kk.grid)"), before);
  assert.match(await kk("document.getElementById('dailyInfo').textContent"), /^Level \d/);
  await page.click("#statsBtn"); await sleep(150);
  assert.match(await kk("document.querySelector('#statGrid .l').textContent"), /Games finished/);
  assert.match(await kk("document.querySelector('#badgeGrid .bdg .n').textContent"), /First Step/);
  await page.click("#closeStats");
});

await step("konsolda hata yok", async () => { assert.deepEqual(errors, []); });

console.log(`\n${passed} adım geçti`);
await page.close();
if (ctx !== browser) await ctx.close();
process.env.BROWSER_URL ? browser.disconnect() : await browser.close();
server.kill();
