// Ayarlar, istatistikler, rozet bildirimleri, PWA kurulumu ve düğmeler
import { THEMES, THEME_UNLOCK, themeId, applyTheme, isThemeUnlocked, drawBlock, rr } from "./theme.js";
import { Sfx, Music, SOUND_PACKS, soundId, setSoundId, fileStatus, uniqueFiles, packAvailable, Haptics, fx } from "./audio.js";
import * as progress from "./progress.js";
import * as game from "./game.js";
import { openTutorial } from "./tutorial.js";
import { $, fmtN } from "./util.js";
import { t, LANGS, lang, setLang } from "./i18n.js";

const GAME_URL = "https://mcanayaz.github.io/kup-kiran/";
const settingsEl = $("settings"), statsOv = $("statsOv");

/* ===================== Bildirimler ===================== */
function showToast(icon, title, name) {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<div class="ic"></div><div><div class="t"></div><div class="n"></div></div>`;
  el.querySelector(".ic").textContent = icon;
  el.querySelector(".t").textContent = title;
  el.querySelector(".n").textContent = name;
  $("toasts").appendChild(el);
  setTimeout(() => el.remove(), 3300);
}
// Yeni rozetler: her biri için bildirim; rozet sayısı bir tema eşiğini geçerse tema bildirimi de
function handleUnlock(fresh, silent) {
  if (silent) return;
  const after = progress.badgeCount(), before = after - fresh.length;
  const themes = Object.keys(THEMES).filter(id => THEME_UNLOCK[id] > before && THEME_UNLOCK[id] <= after);
  const queue = [
    ...fresh.map(b => () => { showToast(b.icon, t("toast.badge"), b.name); fx("badge"); }),
    ...themes.map(id => () => { showToast("🎨", t("toast.theme"), THEMES[id].name); fx("badge"); }),
  ];
  queue.forEach((f, i) => setTimeout(f, 500 + i * 900));
}

/* ===================== Dil ===================== */
function renderLangRow() {
  const row = $("langRow");
  row.innerHTML = "";
  for (const [id, label] of Object.entries(LANGS)) {
    const b = document.createElement("button");
    b.textContent = label; b.dataset.lang = id;
    b.className = id === lang ? "active" : "";
    b.onclick = () => {
      Sfx.play("pick");
      if (!setLang(id)) return;
      game.saveNow();                 // yarım oyun kaybolmasın
      location.reload();              // tüm metinler yeni dilde yeniden kurulur
    };
    row.appendChild(b);
  }
}

/* ===================== Tema ===================== */
function renderThemeGrid() {
  const grid = $("themeGrid");
  grid.innerHTML = "";
  const count = progress.badgeCount();
  for (const [id, th] of Object.entries(THEMES)) {
    const open = isThemeUnlocked(id, count);
    const card = document.createElement("div");
    card.className = "theme-card" + (id === themeId ? " active" : "") + (open ? "" : " locked");
    card.dataset.theme = id;
    card.style.background = `linear-gradient(180deg, ${th.css.bg2}, ${th.css.bg1})`;
    card.style.color = th.css.text;
    card.style.fontFamily = th.font;
    const c = document.createElement("canvas");
    const pw = 84, ph = 44, d = window.devicePixelRatio || 1;
    c.width = pw * d; c.height = ph * d; c.style.width = pw + "px"; c.style.height = ph + "px";
    const g = c.getContext("2d"); g.scale(d, d);
    g.fillStyle = th.board; rr(g, 0, 0, pw, ph, th.style === "pixel" ? 0 : 8); g.fill();
    const s = 20;
    [[0, 0, 0], [0, 1, 0], [1, 1, 0], [0, 2, 3], [1, 3, 5], [0, 3, 5], [1, 2, 2]].forEach(([r, cc, col]) =>
      drawBlock(g, 2 + cc * s, 2 + r * s, s, col, 1, false, th));
    card.appendChild(c);
    card.appendChild(document.createTextNode(th.name));
    if (!open) {
      const lock = document.createElement("div");
      lock.className = "lock";
      lock.textContent = t("set.lock", { n: THEME_UNLOCK[id] });
      card.appendChild(lock);
      card.title = t("set.lockT", { n: THEME_UNLOCK[id], c: count });
    }
    card.onclick = () => {
      if (!open) { fx("invalid"); return; }
      applyTheme(id); progress.noteTheme(id);
      renderThemeGrid(); Sfx.play("pick");
    };
    grid.appendChild(card);
  }
}

/* ===================== Ses ===================== */
const PLAY_ICO = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>';
export function renderSoundList() {
  const list = $("soundList");
  if (!settingsEl.classList.contains("show") && list.childElementCount) return;
  list.innerHTML = "";
  for (const [id, pack] of Object.entries(SOUND_PACKS)) {
    const ok = packAvailable(id);
    const row = document.createElement("div");
    row.className = "sound-row" + (id === soundId ? " active" : "") + (ok ? "" : " disabled");
    let desc = pack.desc;
    if (pack.files) {
      const n = Object.keys(fileStatus[id] || {}).length, total = uniqueFiles(pack).length;
      desc = ok ? t("set.kenneyOk", { n, t: total }) : t("set.kenneyNo");
    }
    row.innerHTML = `<div class="grow"><div class="name">${pack.name}</div><div class="desc">${desc}</div></div>`;
    const btn = document.createElement("button");
    btn.className = "play-btn"; btn.innerHTML = PLAY_ICO; btn.title = t("set.listen");
    btn.disabled = !ok;
    btn.onclick = e => { e.stopPropagation(); previewPack(id); };
    row.appendChild(btn);
    row.onclick = () => {
      if (!ok) return;
      setSoundId(id);
      renderSoundList(); previewPack(id);
    };
    list.appendChild(row);
  }
}
function previewPack(id) {
  Sfx.init();
  Sfx.playPack(id, "pick");
  setTimeout(() => Sfx.playPack(id, "place"), 180);
  setTimeout(() => Sfx.playPack(id, "clear", 2, 2), 450);
}

/* ===================== İstatistikler ===================== */
function renderStats() {
  const s = progress.stats, badges = progress.badges, B = progress.BADGES;
  const tiles = [
    [fmtN(s.games), t("st.games")],
    [fmtN(+localStorage.getItem("kk_best") || 0), t("st.bestC")],
    [fmtN(+localStorage.getItem("kk_tbest") || 0), t("st.bestT")],
    [s.games ? fmtN(Math.round(s.totalScore / s.games)) : "–", t("st.avg")],
    [fmtN(s.lines), t("st.lines")],
    ["x" + s.bestCombo, t("st.combo")],
    [fmtN(s.bestMulti), t("st.multi")],
    [fmtN(s.boardClears), t("st.clears")],
    [fmtN(s.blocks), t("st.blocks")],
    [fmtN(s.dailyDates.length), t("st.days")],
    [t("st.days.v", { n: s.bestStreak }), t("st.streak")],
    [fmtN(s.timedGames), t("st.timed")],
  ];
  $("statGrid").innerHTML = tiles
    .map(([v, l]) => `<div class="stat-tile"><div class="v">${v}</div><div class="l">${l}</div></div>`).join("");
  $("badgeCount").textContent = `${progress.badgeCount()}/${B.length}`;
  $("badgeGrid").innerHTML = B.map(b => {
    const has = !!badges[b.id];
    let bar = "";
    if (!has && b.progress) { const [c, m] = b.progress(); bar = `<div class="bar" title="${c}/${m}"><i style="width:${(c / m) * 100}%"></i></div>`; }
    const when = has ? `<div class="d">${badges[b.id].split("-").reverse().join(".")}</div>` : "";
    return `<div class="bdg ${has ? "got" : "locked"}"><div class="ic">${b.icon}</div><div class="n">${b.name}</div><div class="d">${b.desc}</div>${when}${bar}</div>`;
  }).join("");
}

/* ===================== PWA ===================== */
let installPrompt = null;
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function renderInstall() {
  const sec = $("installSection"), box = $("installBox");
  box.innerHTML = "";
  if (isStandalone() || window.Capacitor?.isNativePlatform?.()) { sec.style.display = "none"; return; }
  if (installPrompt) {
    box.textContent = t("inst.prompt");
    const b = document.createElement("button");
    b.className = "main-btn"; b.textContent = t("inst.btn");
    b.onclick = async () => {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null; renderInstall();
    };
    box.appendChild(b);
  } else if (isIOS) {
    box.innerHTML = t("inst.ios");
  } else {
    box.textContent = t("inst.other");
  }
  sec.style.display = "";
}

/* ===================== Paylaş ===================== */
async function shareResult() {
  const btn = $("shareBtn");
  const { day, score, streak } = game.shareInfo();
  const text = t("share.text", { day, score }) + (streak > 1 ? t("share.streak", { n: streak }) : "");
  const url = location.protocol.startsWith("http") ? location.origin + location.pathname : GAME_URL;
  try {
    if (navigator.share) { await navigator.share({ title: "Block Bloom", text, url }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try {
    await navigator.clipboard.writeText(text + "\n" + url);
    btn.textContent = t("share.copied");
  } catch { btn.textContent = t("share.fail"); }
  setTimeout(() => (btn.textContent = t("over.share")), 1600);
}

function syncMute() {
  $("icoSound").style.display = Sfx.muted ? "none" : "";
  $("icoMute").style.display = Sfx.muted ? "" : "none";
}
const closeOnBackdrop = el => el.addEventListener("pointerdown", e => { if (e.target === el) el.classList.remove("show"); });

export function init() {
  progress.setOnUnlock(handleUnlock);
  const tap = fn => () => { Sfx.init(); fn(); };
  $("restartBtn").onclick = tap(game.newGame);
  $("againBtn").onclick = tap(game.again);
  $("undoBtn").onclick = tap(game.undo);
  $("undoOverBtn").onclick = tap(game.undo);
  window.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); Sfx.init(); game.undo(); }
  });
  $("muteBtn").onclick = tap(() => { Sfx.setMuted(!Sfx.muted); syncMute(); });
  syncMute();

  $("settingsBtn").onclick = tap(() => { settingsEl.classList.add("show"); renderLangRow(); renderThemeGrid(); renderSoundList(); renderInstall(); });
  $("closeSettings").onclick = () => settingsEl.classList.remove("show");
  closeOnBackdrop(settingsEl);

  const volEl = $("vol");
  volEl.value = Math.round(Sfx.volume * 100);
  volEl.oninput = () => Sfx.setVolume(volEl.value / 100);
  volEl.onchange = () => Sfx.play("pick");

  const vibeToggle = $("vibeToggle");
  if (Haptics.supported) $("vibeRow").style.display = "";
  vibeToggle.checked = Haptics.on;
  vibeToggle.onchange = () => { Haptics.set(vibeToggle.checked); Haptics.buzz(30); };

  const musicToggle = $("musicToggle");
  musicToggle.checked = Music.enabled;
  musicToggle.onchange = () => { Sfx.init(); Music.setEnabled(musicToggle.checked); };
  $("howtoBtn").onclick = () => { settingsEl.classList.remove("show"); openTutorial(); };

  $("statsBtn").onclick = tap(() => { renderStats(); statsOv.classList.add("show"); });
  $("closeStats").onclick = () => statsOv.classList.remove("show");
  closeOnBackdrop(statsOv);
  $("resetStats").onclick = () => {
    if (!confirm(t("stats.resetQ"))) return;
    progress.resetProgress(themeId);
    renderStats();
  };

  $("shareBtn").onclick = shareResult;

  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; renderInstall(); });
  window.addEventListener("appinstalled", () => { installPrompt = null; renderInstall(); });
  // Arka plana geçince sesi durdur, dönünce devam et
  document.addEventListener("visibilitychange", () => {
    if (!Sfx.ctx) return;
    document.hidden ? Sfx.ctx.suspend() : Sfx.ctx.resume();
  });
}
