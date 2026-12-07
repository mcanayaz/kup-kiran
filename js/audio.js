// Ses motoru (Web Audio), ses paketleri ve titreşim
import { t } from "./i18n.js";

export const Sfx = {
  ctx: null, master: null,
  muted: localStorage.getItem("kk_muted") === "1",
  volume: localStorage.getItem("kk_vol") !== null ? +localStorage.getItem("kk_vol") : 0.6,
  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.applyGain();
    this.decodeAll();
    Music.sync();
  },
  gain() { return this.muted ? 0 : this.volume; },
  applyGain() { if (this.master) this.master.gain.value = this.gain(); },
  setMuted(m) { this.muted = m; localStorage.setItem("kk_muted", m ? "1" : "0"); this.applyGain(); },
  setVolume(v) { this.volume = v; localStorage.setItem("kk_vol", v); this.applyGain(); },
  tone(freq, dur, { type = "sine", vol = 0.3, slide = null, delay = 0, attack = 0.005, detune = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, { vol = 0.2, freq = 1200, delay = 0, q = 1, type = "bandpass" } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  },
  // Dosyalar indirilip Web Audio tamponuna çözülür: düşük gecikme, iPhone'da da ses seviyesi çalışır.
  raw: {}, buffers: {},
  decodeAll() {
    if (!this.ctx) return;
    for (const [url, ab] of Object.entries(this.raw)) {
      if (this.buffers[url] || ab === "decoding") continue;
      this.raw[url] = "decoding";
      this.ctx.decodeAudioData(ab).then(b => { this.buffers[url] = b; }).catch(() => {});
    }
  },
  playFile(url, { rate = 1, vol = 1 } = {}) {
    const buf = this.ctx && this.buffers[url];
    if (buf) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = buf; src.playbackRate.value = rate; g.gain.value = vol;
      src.connect(g).connect(this.master);
      src.start();
      return;
    }
    const a = new Audio(url); // tampon henüz hazır değilse yedek
    a.volume = Math.min(1, this.gain() * vol * 1.4);
    a.playbackRate = rate;
    a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
    a.play().catch(() => {});
  },
  play(ev, ...args) { this.playPack(soundId, ev, ...args); },
  playPack(id, ev, ...args) {
    if (this.muted) return;
    const pack = SOUND_PACKS[id];
    const klasik = SOUND_PACKS.klasik;
    if (pack.files) {
      const url = pack.pickFile(ev);
      if (url) { pack.playFile(ev, url, ...args); return; }
      klasik[ev] && klasik[ev](this, ...args); // eksik dosyada sentez yedeği
      return;
    }
    const fn = pack[ev] ? pack[ev].bind(pack) : klasik[ev] && klasik[ev].bind(klasik);
    fn && fn(this, ...args);
  },
};

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const st = (base, semis) => base * Math.pow(2, semis / 12);

export const SOUND_PACKS = {
  klasik: {
    pick:    S => S.tone(520, 0.08, { vol: 0.25, slide: 780 }),
    drop:    S => S.tone(300, 0.07, { vol: 0.15, slide: 200 }),
    place:   S => { S.tone(170, 0.14, { type: "triangle", vol: 0.45, slide: 85 }); S.noise(0.06, { vol: 0.12, freq: 900 }); },
    invalid: S => S.tone(140, 0.12, { type: "square", vol: 0.08, slide: 110 }),
    clear: (S, lines, combo) => {
      const base = st(392, Math.min(combo, 6));
      for (let i = 0; i < 3 + lines; i++) {
        const f = st(base, PENTA[i]);
        S.tone(f, 0.22, { type: "triangle", vol: 0.22, delay: i * 0.055 });
        S.tone(f * 2, 0.12, { vol: 0.06, delay: i * 0.055 });
      }
      S.noise(0.35, { vol: 0.15, freq: 3000, q: 0.6 });
    },
    boardClear: S => [523, 659, 784, 1047, 1319].forEach((f, i) => S.tone(f, 0.4, { type: "triangle", vol: 0.2, delay: 0.25 + i * 0.08 })),
    newSet:  S => { S.tone(880, 0.1, { vol: 0.08 }); S.tone(1320, 0.12, { vol: 0.06, delay: 0.06 }); },
    gameOver: S => [392, 330, 262, 196].forEach((f, i) => S.tone(f, 0.35, { type: "triangle", vol: 0.25, delay: i * 0.18 })),
    undo:    S => { S.tone(900, 0.16, { vol: 0.18, slide: 300 }); S.noise(0.12, { vol: 0.06, freq: 2000 }); },
    badge:   S => [784, 988, 1175, 1568, 1976].forEach((f, i) => S.tone(f, 0.3, { type: "triangle", vol: 0.16, delay: i * 0.06 })),
    levelUp: S => [523, 659, 784, 1047].forEach((f, i) => S.tone(f, 0.25, { type: "square", vol: 0.07, delay: i * 0.07 })),
    tick:    S => S.tone(1400, 0.03, { type: "square", vol: 0.05 }),
  },
  retro: {
    pick:    S => S.tone(660, 0.05, { type: "square", vol: 0.1, slide: 990 }),
    drop:    S => S.tone(440, 0.06, { type: "square", vol: 0.08, slide: 220 }),
    place:   S => { S.tone(220, 0.08, { type: "square", vol: 0.14, slide: 110 }); S.noise(0.05, { vol: 0.1, freq: 400, type: "lowpass" }); },
    invalid: S => { S.tone(120, 0.08, { type: "square", vol: 0.12 }); S.tone(100, 0.1, { type: "square", vol: 0.12, delay: 0.09 }); },
    clear: (S, lines, combo) => {
      const base = st(523, Math.min(combo, 6) * 2);
      [0, 4, 7, 12, 16, 19, 24].slice(0, 3 + lines).forEach((s, i) => S.tone(st(base, s), 0.07, { type: "square", vol: 0.12, delay: i * 0.045 }));
      S.noise(0.2, { vol: 0.12, freq: 5000, type: "highpass" });
    },
    boardClear: S => [0, 4, 7, 12, 7, 12, 16, 24].forEach((s, i) => S.tone(st(523, s), 0.09, { type: "square", vol: 0.12, delay: 0.25 + i * 0.07 })),
    newSet:  S => { S.tone(988, 0.05, { type: "square", vol: 0.06 }); S.tone(1319, 0.08, { type: "square", vol: 0.06, delay: 0.05 }); },
    gameOver: S => [0, -1, -2, -3, -5, -7, -12].forEach((s, i) => S.tone(st(330, s), 0.14, { type: "square", vol: 0.12, delay: i * 0.12 })),
  },
  marimba: {
    _hit(S, f, vol, delay = 0) {
      S.tone(f, 0.35, { vol, delay, attack: 0.002 });
      S.tone(f * 4, 0.08, { vol: vol * 0.25, delay, attack: 0.002 });
      S.tone(f * 10, 0.03, { vol: vol * 0.08, delay, attack: 0.001 });
    },
    pick(S)    { this._hit(S, 784, 0.18); },
    drop(S)    { this._hit(S, 392, 0.12); },
    place(S)   { this._hit(S, 196, 0.4); S.noise(0.04, { vol: 0.08, freq: 700 }); },
    invalid(S) { this._hit(S, 147, 0.25); this._hit(S, 139, 0.2, 0.08); },
    clear(S, lines, combo) {
      const base = st(330, Math.min(combo, 6));
      for (let i = 0; i < 3 + lines; i++) this._hit(S, st(base, PENTA[i]), 0.25, i * 0.07);
    },
    boardClear(S) { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this._hit(S, st(392, s), 0.22, 0.25 + i * 0.07)); },
    newSet(S)  { this._hit(S, 1047, 0.08); this._hit(S, 1568, 0.06, 0.07); },
    gameOver(S) { [7, 4, 0, -5].forEach((s, i) => this._hit(S, st(330, s), 0.3, i * 0.22)); },
  },
  kristal: {
    _bell(S, f, vol, delay = 0, dur = 0.9) {
      S.tone(f, dur, { vol, delay, attack: 0.003 });
      S.tone(f, dur * 0.9, { vol: vol * 0.6, delay, detune: 7 });
      S.tone(f * 2.76, dur * 0.4, { vol: vol * 0.2, delay });
    },
    pick(S)    { this._bell(S, 1568, 0.07, 0, 0.25); },
    drop(S)    { this._bell(S, 1047, 0.05, 0, 0.2); },
    place(S)   { this._bell(S, 523, 0.12, 0, 0.35); S.noise(0.05, { vol: 0.06, freq: 6000, type: "highpass" }); },
    invalid(S) { S.tone(233, 0.2, { type: "sawtooth", vol: 0.05, slide: 200 }); },
    clear(S, lines, combo) {
      const base = st(784, Math.min(combo, 6));
      for (let i = 0; i < 3 + lines; i++) this._bell(S, st(base, PENTA[i]), 0.1, i * 0.06);
      S.noise(0.5, { vol: 0.08, freq: 8000, type: "highpass" });
    },
    boardClear(S) { [0, 7, 12, 16, 19, 24, 28].forEach((s, i) => this._bell(S, st(784, s), 0.08, 0.25 + i * 0.09, 1.4)); },
    newSet(S)  { this._bell(S, 2093, 0.04, 0, 0.4); },
    gameOver(S) { [12, 7, 3, 0].forEach((s, i) => this._bell(S, st(392, s), 0.12, i * 0.25, 1.2)); },
  },
  kenney: {
    // Kenney "Interface Sounds" eşleşmeleri (süre/perde ölçümüne göre seçildi).
    // Dizi = her çalışta rastgele varyant. Yüklenemeyen olay sentez sese düşer.
    dir: "sounds/kenney/",
    files: {
      pick:       ["select_001.ogg", "select_002.ogg"],   // 0.04 sn, kısa tık
      drop:       ["back_002.ogg"],                       // 0.07 sn, tepsiye geri dönüş
      place:      ["drop_002.ogg", "drop_003.ogg"],       // 0.19 sn, ~800 Hz tok vuruş
      invalid:    ["error_008.ogg"],                      // 0.14 sn, kısa ve hafif uyarı
      clear:      ["confirmation_001.ogg"],               // 0.29 sn, yükselen onay
      clearBig:   ["confirmation_004.ogg"],               // 0.49 sn, 2+ hat için katman
      combo:      ["glass_003.ogg"],                      // 0.12 sn, yükselen cam tınısı
      boardClear: ["maximize_005.ogg"],                   // 0.53 sn, parlak yükselen kuyruk
      newSet:     ["pluck_001.ogg"],                      // 0.10 sn, yumuşak çekme
      gameOver:   ["error_005.ogg"],                      // 0.50 sn, 1.5 kHz -> 215 Hz düşüş
      undo:       ["minimize_008.ogg"],                   // 0.23 sn, alçalan "geri sar"
      badge:      ["confirmation_003.ogg"],               // 0.32 sn, parlak yükselen ödül
      levelUp:    ["maximize_006.ogg"],                   // 0.38 sn, yükselen
      tick:       ["tick_002.ogg"],                       // 0.02 sn, süre azalırken saniye tıkı
    },
    pickFile(ev) {
      const ok = (this.files[ev] || []).filter(f => fileStatus.kenney && fileStatus.kenney[f]);
      return ok.length ? this.dir + ok[Math.floor(Math.random() * ok.length)] : null;
    },
    playFile(ev, url, lines = 1, combo = 0) {
      if (ev !== "clear") { Sfx.playFile(url); return; }
      const rate = 1 + Math.min(combo, 8) * 0.05;
      Sfx.playFile(url, { rate });
      const big = lines >= 2 && this.pickFile("clearBig");
      if (big) setTimeout(() => Sfx.playFile(big, { rate, vol: 0.7 }), 90);
      const cmb = combo >= 2 && this.pickFile("combo");
      if (cmb) setTimeout(() => Sfx.playFile(cmb, { rate: 0.9 + Math.min(combo, 8) * 0.08, vol: 0.8 }), 160);
    },
  },
};
for (const id in SOUND_PACKS) Object.defineProperties(SOUND_PACKS[id], {
  name: { get: () => t("snd." + id) }, desc: { get: () => t("sndD." + id) },
});

// Varsayılan: Kenney. Eski kayıtlı seçimler bir kez Kenney'e taşınır.
if (localStorage.getItem("kk_sound_v") !== "2") { localStorage.setItem("kk_sound", "kenney"); localStorage.setItem("kk_sound_v", "2"); }
export let soundId = SOUND_PACKS[localStorage.getItem("kk_sound")] ? localStorage.getItem("kk_sound") : "kenney";
export function setSoundId(id) { soundId = id; localStorage.setItem("kk_sound", id); }

export const fileStatus = {}; // {paket: {dosya: true}}
export const uniqueFiles = pack => [...new Set(Object.values(pack.files).flat())];
export function packAvailable(id) {
  const p = SOUND_PACKS[id];
  return !p.files || (fileStatus[id] && Object.keys(fileStatus[id]).length > 0);
}
// Dosya paketlerini indirir; her dosya geldikçe onUpdate çağrılır
export function probeFilePacks(onUpdate = () => {}) {
  for (const [id, pack] of Object.entries(SOUND_PACKS)) {
    if (!pack.files) continue;
    fileStatus[id] = {};
    for (const f of uniqueFiles(pack)) {
      fetch(pack.dir + f).then(r => (r.ok ? r.arrayBuffer() : Promise.reject())).then(ab => {
        Sfx.raw[pack.dir + f] = ab;
        fileStatus[id][f] = true;
        Sfx.decodeAll(); onUpdate();
      }).catch(() => {});
    }
  }
}

/* ---------- Titreşim ---------- */
// Android tarayıcılarında çalışır; iPhone tarayıcıları titreşim API'sini desteklemez.
export const Haptics = {
  supported: typeof navigator.vibrate === "function",
  on: localStorage.getItem("kk_vibe") !== "0",
  set(v) { this.on = v; localStorage.setItem("kk_vibe", v ? "1" : "0"); },
  buzz(pattern) { if (this.supported && this.on) try { navigator.vibrate(pattern); } catch {} },
  event(ev, lines = 1) {
    const P = {
      pick: 8, place: 15, invalid: [20, 40, 20], undo: 20,
      clear: lines >= 2 ? [40, 40, 70] : 35,
      boardClear: [60, 50, 60, 50, 140],
      gameOver: [80, 60, 220],
      badge: [30, 40, 30, 40, 60],
      levelUp: [20, 30, 20],
    };
    if (P[ev] !== undefined) this.buzz(P[ev]);
  },
};

// Oyun olayları: ses + titreşim birlikte
export function fx(ev, ...args) { Sfx.play(ev, ...args); Haptics.event(ev, ...args); }

/* ===================== Menü müziği ===================== */
// Dosya yok: Web Audio ile üretilen sakin bir müzik kutusu döngüsü (C – Am – F – G).
// Ana ses düğmesine ve ses seviyesine bağlıdır; Ayarlar'dan ayrıca kapatılabilir.
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const MELODY = [ // her akor 8 adım (sekizlik), null = sus
  [72, null, 76, null, 79, 76, null, 74],
  [72, null, 69, null, 72, null, 76, null],
  [77, null, 76, null, 72, null, 69, null],
  [74, null, 71, 74, 79, null, 74, null],
];
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const STEP = 0.32; // saniye

export const Music = {
  enabled: localStorage.getItem("kk_music") !== "0",
  want: false, playing: false, bus: null, timer: null, next: 0, step: 0,
  setEnabled(on) {
    this.enabled = on; localStorage.setItem("kk_music", on ? "1" : "0");
    on ? this.sync() : this.stop();
  },
  // Menüdeyken çalsın mı? (ekran gezintisi çağırır)
  setWanted(w) { this.want = w; this.sync(); },
  sync() {
    if (this.want && this.enabled && Sfx.ctx) this.start(); else this.stop();
  },
  start() {
    if (this.playing) return;
    const ctx = Sfx.ctx;
    this.bus = ctx.createGain();
    this.bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 1.5); // yavaşça girer
    this.bus.connect(Sfx.master);
    this.playing = true; this.step = 0; this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 100);
    this.schedule();
  },
  stop() {
    if (!this.playing) return;
    this.playing = false; clearInterval(this.timer);
    const bus = this.bus, ctx = Sfx.ctx;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), ctx.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    setTimeout(() => bus.disconnect(), 800);
  },
  note(freq, t, dur, vol, type) {
    const ctx = Sfx.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (type === "sine" ? 0.4 : 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bus);
    o.start(t); o.stop(t + dur + 0.05);
  },
  schedule() {
    const ctx = Sfx.ctx;
    while (this.next < ctx.currentTime + 0.5) {
      const bar = Math.floor(this.step / 8) % 4, s = this.step % 8, t = this.next;
      if (s === 0) { // yumuşak akor + bas
        for (const n of CHORDS[bar]) this.note(midi(n), t, STEP * 8, 0.035, "sine");
        this.note(midi(CHORDS[bar][0] - 12), t, STEP * 7, 0.06, "sine");
      }
      const m = MELODY[bar][s];
      if (m) this.note(midi(m), t, 1.1, 0.07, "triangle");
      this.step++; this.next += STEP;
    }
  },
};
