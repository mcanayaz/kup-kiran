// Tanıtım videosu 2. adım: compose.html'i kare kare çizer, müziği üretir, efektleri karıştırır → MP4.
// Önce: node promo/record.mjs (promo/build/ dolu olmalı). Edge/Chrome 9344 portunda açık olmalı.
// Kullanım: node promo/render.mjs  →  promo/block-bloom-short.mp4
import puppeteer from "puppeteer-core";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BUILD = join(ROOT, "promo", "build");
const OUT = join(ROOT, "promo", "block-bloom-short.mp4");
const FPS = 30, DUR = 24, SR = 48000;
const PORT = 8132;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = spawn(process.execPath, ["serve.js"], { cwd: ROOT, env: { ...process.env, PORT }, stdio: "ignore" });
await sleep(500);
const browser = await puppeteer.connect({ browserURL: process.env.BROWSER_URL || "http://127.0.0.1:9344" });
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${PORT}/promo/compose.html`, { waitUntil: "networkidle0" });
await page.evaluate(() => window.ready);
const { S, CLIP } = await page.evaluate(() => window.TIMELINE);

// Önizleme: PREVIEW="1.5,5,22" → promo/build/prev-*.png
if (process.env.PREVIEW) {
  for (const t of process.env.PREVIEW.split(",").map(Number)) {
    await page.evaluate(t => window.render(t), t);
    await page.screenshot({ path: join(BUILD, `prev-${t}.png`) });
  }
  await page.close(); browser.disconnect(); server.kill(); process.exit(0);
}

/* ---------- ses ---------- */
const audio = new Float32Array(SR * DUR * 2); // stereo, iç içe
function addMono(buf, at, vol = 1, pan = 0) {
  const o = Math.round(at * SR), l = vol * (1 - Math.max(0, pan)), r = vol * (1 + Math.min(0, pan));
  for (let i = 0; i < buf.length && o + i < SR * DUR; i++) {
    if (o + i < 0) continue;
    audio[(o + i) * 2] += buf[i] * l; audio[(o + i) * 2 + 1] += buf[i] * r;
  }
}
const cache = {};
function snd(name) {
  if (cache[name]) return cache[name];
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", join(ROOT, "sounds", "kenney", name), "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"], { maxBuffer: 1 << 26 });
  return (cache[name] = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4));
}

// Müzik kutusu (oyundaki menü müziğinin hızlandırılmış hali): C – Am – F – G
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const MELODY = [
  [72, null, 76, null, 79, 76, null, 74],
  [72, null, 69, null, 72, null, 76, null],
  [77, null, 76, null, 72, null, 69, null],
  [74, null, 71, 74, 79, null, 74, null],
];
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const STEP = 60 / 112 / 2; // 112 BPM sekizlik
function tone(freq, t0, dur, vol, type, pan = 0) {
  const n = Math.round((dur + 0.05) * SR), buf = new Float32Array(n), atk = type === "sine" ? 0.06 : 0.008;
  for (let i = 0; i < n; i++) {
    const t = i / SR, ph = (freq * t) % 1;
    let w = type === "sine" ? Math.sin(2 * Math.PI * ph) : 1 - 4 * Math.abs(ph - 0.5); // üçgen
    if (type === "bell") w = Math.sin(2 * Math.PI * ph) * 0.8 + Math.sin(4 * Math.PI * ph) * 0.2 * Math.exp(-t * 6);
    const env = t < atk ? t / atk : Math.exp(-(t - atk) * (type === "sine" ? 1.2 : 4.2));
    buf[i] = w * env * vol;
  }
  addMono(buf, t0, 1, pan);
}
function kick(t0, vol) {
  const n = Math.round(0.25 * SR), buf = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += (55 + 90 * Math.exp(-t * 30)) / SR; buf[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 14) * vol; }
  addMono(buf, t0);
}
function hat(t0, vol) {
  const n = Math.round(0.05 * SR), buf = new Float32Array(n);
  let s = 12345, prev = 0;
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; const w = s / 0x3fffffff - 1; buf[i] = (w - prev) * Math.exp(-i / SR * 70) * vol; prev = w; }
  addMono(buf, t0, 1, 0.2);
}
const musicEnd = DUR - 0.2;
for (let step = 0, t = 0.05; t < musicEnd; step++, t += STEP) {
  const bar = Math.floor(step / 8) % 4, s = step % 8, beat = step % 2 === 0;
  if (s === 0) {
    CHORDS[bar].forEach((n, k) => tone(midi(n), t, STEP * 8, 0.05, "sine", (k - 1) * 0.3));
    tone(midi(CHORDS[bar][0] - 12), t, STEP * 7, 0.11, "sine");
  }
  if (s === 4) tone(midi(CHORDS[bar][0] - 12), t, STEP * 3, 0.07, "sine");
  const m = MELODY[bar][s];
  if (m) tone(midi(m), t, 1.0, 0.09, "triangle", 0.1), tone(midi(m + 12), t, 0.6, 0.025, "bell", -0.2);
  if (t > 2.6 && t < S.end[0] + 2.5) {
    if (beat && (step / 2) % 2 === 0) kick(t, 0.32);
    if (!beat) hat(t, 0.06);
  }
}
// müzik girişi/çıkışı yumuşak
for (let i = 0; i < SR * DUR; i++) {
  const t = i / SR, f = Math.min(1, t / 0.4, (DUR - t) / 1.6);
  audio[i * 2] *= Math.max(0, f); audio[i * 2 + 1] *= Math.max(0, f);
}

// Efektler: oyundaki gerçek olay zamanları + sahne geçişleri
const ev = JSON.parse(readFileSync(join(BUILD, "events.json"), "utf8"));
const at = (scene, clipStart, ms) => scene[0] + (ms - clipStart) / 1000;
addMono(snd("pluck_001.ogg"), 0.12, 0.8);
for (let k = 0; k < 10; k++) addMono(snd(k % 2 ? "select_002.ogg" : "select_001.ogg"), 0.62 + k * 0.06, 0.55, (k % 5 - 2) * 0.2);
const gameSfx = (list, scene, start) => list.forEach((e, i) => {
  const t = at(scene, start, e.t);
  addMono(snd(i % 2 ? "drop_003.ogg" : "drop_002.ogg"), t, 0.9);
  addMono(snd(e.lines >= 2 ? "confirmation_004.ogg" : "confirmation_001.ogg"), t + 0.03, 0.8);
  if (i > 0) addMono(snd("glass_003.ogg"), t + 0.12, 0.7);
  if (e.gems) addMono(snd("confirmation_003.ogg"), t + 0.45, 0.45);
});
gameSfx(ev.classic, S.classic, CLIP.classic);
gameSfx(ev.adventure, S.adv, CLIP.adventure);
for (let i = 0; i < 4; i++) addMono(snd("pluck_001.ogg"), S.modes[0] + 0.15 + i * 0.16, 0.6, (i % 2 ? 0.3 : -0.3));
addMono(snd("pluck_001.ogg"), S.end[0] + 0.08, 0.7);
for (let k = 0; k < 10; k++) addMono(snd("select_001.ogg"), S.end[0] + 0.25 + k * 0.06, 0.45, (k % 5 - 2) * 0.2);
addMono(snd("maximize_006.ogg"), S.end[0] + 0.9, 0.9);
addMono(snd("confirmation_003.ogg"), S.end[0] + 1.0, 0.7);

// WAV yaz (16-bit, yumuşak sınırlayıcı)
const pcm = Buffer.alloc(44 + audio.length * 2);
pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + audio.length * 2, 4); pcm.write("WAVEfmt ", 8);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24);
pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write("data", 36); pcm.writeUInt32LE(audio.length * 2, 40);
for (let i = 0; i < audio.length; i++) pcm.writeInt16LE(Math.round(Math.tanh(audio[i]) * 32000), 44 + i * 2);
const WAV = join(BUILD, "audio.wav");
writeFileSync(WAV, pcm);

/* ---------- görüntü: kareleri ffmpeg'e akıt ---------- */
const ff = spawn("ffmpeg", ["-v", "error", "-y",
  "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
  "-i", WAV,
  "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
  "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high",
  "-c:a", "aac", "-b:a", "192k", "-ar", String(SR), "-movflags", "+faststart", "-shortest", OUT], { stdio: ["pipe", "inherit", "inherit"] });
const cdp = await page.createCDPSession();
const N = FPS * DUR;
for (let f = 0; f < N; f++) {
  await page.evaluate(t => window.render(t), f / FPS);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95 });
  if (!ff.stdin.write(Buffer.from(data, "base64"))) await new Promise(r => ff.stdin.once("drain", r));
  if (f % 90 === 0) process.stdout.write(`kare ${f}/${N}\n`);
}
ff.stdin.end();
await new Promise(r => ff.on("close", r));
await page.close(); browser.disconnect(); server.kill();
console.log("video:", OUT);
