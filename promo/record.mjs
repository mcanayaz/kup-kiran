// Tanıtım videosu 1. adım: oyunun gerçek oynanışını kaydeder ve ekran görüntüleri alır.
// Kullanım: Edge/Chrome'u --remote-debugging-port=9344 ile aç, sonra: node promo/record.mjs
// Çıktı: promo/build/ (klipler .webm, olay zamanları events.json, ekran görüntüleri .png)
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "promo", "build");
mkdirSync(OUT, { recursive: true });
const PORT = 8130, BASE = `http://127.0.0.1:${PORT}/`;
const server = spawn(process.execPath, ["serve.js"], { cwd: ROOT, env: { ...process.env, PORT, HOST: "127.0.0.1" }, stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SLOW = 0.4;                       // oyun zamanı / gerçek zaman
const wait = ms => sleep(ms / SLOW);    // oyun zamanında bekle
await sleep(500);

const browser = await puppeteer.connect({ browserURL: process.env.BROWSER_URL || "http://127.0.0.1:9344" });
const ALL_THEMES = ["gece", "seker", "orman", "neon", "retro"];

async function newPage(storage) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 780, deviceScaleFactor: 2 });
  // Oyun zamanını yavaşlat: ekran görüntüsü döngüsü 2x'te ~18 fps, 0.4x ile video zamanında ~45 fps
  await page.evaluateOnNewDocument(S => {
    const rn = performance.now.bind(performance), T0 = rn(), rd = Date.now.bind(Date), D0 = rd();
    performance.now = () => T0 + (rn() - T0) * S;
    Date.now = () => D0 + (rd() - D0) * S;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => raf(() => cb(performance.now()));
    const st = window.setTimeout.bind(window);
    window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / S, ...a);
  }, SLOW);
  await page.evaluateOnNewDocument(s => {
    try { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } catch {}
  }, {
    kk_tut_done: "1", kk_lang: "en", kk_muted: "1", kk_music: "0", kk_vibe: "0",
    kk_best: "2480", kk_tbest: "1320", kk_themes_owned: JSON.stringify(ALL_THEMES),
    kk_adv: JSON.stringify({ 1: 3 }), ...storage,
  });
  await page.goto(BASE + "?debug", { waitUntil: "networkidle0" });
  await wait(800);
  // Parmak imleci (videoda dokunuşu göstermek için)
  await page.evaluate(() => {
    const d = document.createElement("div");
    d.id = "finger";
    d.style.cssText = "position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;" +
      "background:rgba(255,255,255,.55);border:3px solid rgba(255,255,255,.9);box-shadow:0 4px 14px rgba(0,0,0,.35);" +
      "pointer-events:none;z-index:99;opacity:0;transition:none";
    document.body.appendChild(d);
    const st = document.createElement("style");
    st.textContent = "#toasts{display:none!important}";
    document.head.appendChild(st);
  });
  return { ctx, page };
}
const finger = (page, x, y, show = true, down = false) => page.evaluate((x, y, show, down) => {
  const f = document.getElementById("finger");
  f.style.left = x + "px"; f.style.top = y + "px"; f.style.opacity = show ? 1 : 0;
  f.style.transform = down ? "scale(.8)" : "scale(1)";
}, x, y, show, down);

const go = async (page, sel) => { await page.click(sel); await wait(400); };

// Parçayı (r, c) hücresine yumuşak bir hareketle sürükler
async function drag(page, i, r, c, ms = 650) {
  const st = await page.evaluate(i => {
    const b = document.getElementById("cv").getBoundingClientRect();
    return { left: b.left, top: b.top, w: b.width, cell: __kk.cell, p: __kk.tray[i] };
  }, i);
  const rows = Math.max(...st.p.cells.map(q => q[0])) + 1, cols = Math.max(...st.p.cells.map(q => q[1])) + 1;
  const sx = st.left + (st.w / 3) * i + st.w / 6, sy = st.top + 8 * st.cell + st.cell * 2.2;
  const tx = st.left + c * st.cell + (cols * st.cell) / 2, ty = st.top + r * st.cell + rows * st.cell;
  await finger(page, sx, sy); await wait(180);
  await page.mouse.move(sx, sy); await page.mouse.down(); await finger(page, sx, sy, true, true);
  const steps = 30;
  for (let k = 1; k <= steps; k++) {
    const e = 1 - Math.pow(1 - k / steps, 3);
    const x = sx + (tx - sx) * e, y = sy + (ty - sy) * e;
    await page.mouse.move(x, y); await finger(page, x, y, true, true);
    await wait(ms / steps);
  }
  await wait(90);
  await page.mouse.up(); const tUp = Date.now(); await finger(page, tx, ty, true, false);
  await wait(150); await finger(page, tx, ty, false);
  return tUp;
}

// 2x kareleri, oyun zamanı damgasıyla, ekran görüntüsü döngüsüyle kaydeder
async function record(page, name) {
  const dir = join(OUT, name); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const cdp = await page.createCDPSession(), frames = [];
  const start = Date.now();
  let on = true;
  const loop = (async () => {
    while (on) {
      const t = (Date.now() - start) * SLOW;
      const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 390, height: 780, scale: 2 } });
      const file = String(frames.length).padStart(4, "0") + ".jpg";
      frames.push({ t: Math.round(t), file });
      writeFileSync(join(dir, file), Buffer.from(data, "base64"));
    }
  })();
  return { start, async stop() { on = false; await loop; writeFileSync(join(dir, "frames.json"), JSON.stringify(frames)); } };
}

const G = rows => rows.map(r => [...r].map(ch => (ch === "." ? -1 : +ch)));
const events = {};

/* ---------- Klip 1: klasik, üç hamlede 2 hat → kombo x2 → kombo x3 ---------- */
{
  const { ctx, page } = await newPage({});
  await go(page, '.mode-card[data-go="classic"]');
  await page.evaluate(g => {
    const grid = __kk.grid;
    g.forEach((row, r) => row.forEach((v, c) => (grid[r][c] = v)));
    __kk.tray[0] = { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], color: 5, born: 0 };
    __kk.tray[1] = { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: 2, born: 0 };
    __kk.tray[2] = { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: 4, born: 0 };
  }, G(["12..3.54", ".2.63..4", "3..1.2.4", ".4.15..6", "5.2..13.", "616....2", "...34561", "...21354"]));
  await wait(300);
  const rec = await record(page, "classic");
  const t0 = rec.start, ev = [];
  await wait(700);
  ev.push({ t: Math.round(((await drag(page, 0, 6, 0)) - t0) * SLOW), type: "place", lines: 2 }); await wait(900);
  ev.push({ t: Math.round(((await drag(page, 1, 5, 3)) - t0) * SLOW), type: "place", lines: 1 }); await wait(900);
  ev.push({ t: Math.round(((await drag(page, 2, 4, 7)) - t0) * SLOW), type: "place", lines: 1 }); await wait(2400);
  await rec.stop();
  events.classic = ev;
  await ctx.close();
}

/* ---------- Klip 2: macera bölüm 2, taşları toplama ---------- */
{
  const { ctx, page } = await newPage({});
  await go(page, '.mode-card[data-go="adventure"]');
  await go(page, '.lvl[data-level="2"]');
  await page.evaluate(() => {
    const g = __kk.grid, m = __kk.marks;
    for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) { g[r][c] = -1; m[r * 8 + c] = null; }
    const row = (r, cols, color) => cols.forEach(c => (g[r][c] = color));
    row(7, [0, 1, 2, 3, 4, 5], 3); m[57] = "d"; m[60] = "s";
    row(6, [0, 1, 5, 6, 7], 1); m[49] = "s"; m[54] = "d";
    __kk.tray[0] = { cells: [[0, 0], [0, 1]], color: 6, born: 0, marks: ["d", null] };
    __kk.tray[1] = { cells: [[0, 0], [0, 1], [0, 2]], color: 0, born: 0 };
    __kk.tray[2] = { cells: [[0, 0], [1, 0], [1, 1]], color: 2, born: 0 };
  });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await wait(300);
  const rec = await record(page, "adventure");
  const t0 = rec.start, ev = [];
  await wait(700);
  ev.push({ t: Math.round(((await drag(page, 0, 7, 6)) - t0) * SLOW), type: "place", lines: 1, gems: 3 }); await wait(1000);
  ev.push({ t: Math.round(((await drag(page, 1, 6, 2)) - t0) * SLOW), type: "place", lines: 1, gems: 2 }); await wait(2300);
  await rec.stop();
  events.adventure = ev;
  await ctx.close();
}

/* ---------- Ekran görüntüleri ---------- */
const shot = async (page, name) => page.screenshot({ path: join(OUT, name + ".png") });
{
  const { ctx, page } = await newPage({});
  await wait(1200); await shot(page, "home");
  await ctx.close();
}
{
  const adv = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, [3, 3, 2, 3, 1][i % 5]]));
  const { ctx, page } = await newPage({ kk_adv: JSON.stringify(adv) });
  await go(page, '.mode-card[data-go="adventure"]');
  await page.click("#chapters button:nth-child(2)"); await wait(300);
  await shot(page, "map");
  await ctx.close();
}
{
  const { ctx, page } = await newPage({ kk_theme: "seker" });
  await go(page, '.mode-card[data-go="timed"]');
  await page.evaluate(g => { g.forEach((row, r) => row.forEach((v, c) => (__kk.grid[r][c] = v))); },
    G(["........", "..11....", ".1144...", "..4422..", "6..22.3.", "66...33.", "5555..3.", "5..0000."]));
  await wait(400); await shot(page, "timed");
  await ctx.close();
}
{
  const { ctx, page } = await newPage({ kk_theme: "neon" });
  await go(page, '.mode-card[data-go="daily"]');
  await wait(400); await shot(page, "daily");
  await ctx.close();
}

writeFileSync(join(OUT, "events.json"), JSON.stringify(events, null, 2));
browser.disconnect();
server.kill();
console.log("kayıt tamam:", OUT);
