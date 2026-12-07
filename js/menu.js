// Ekran gezintisi: ana menü → (macera haritası →) oyun
import { ADV_LEVELS, ADV_PER_PICTURE, dayNumber, todayStr } from "./core.js";
import * as adv from "./adventure.js";
import * as game from "./game.js";
import { Sfx, Music } from "./audio.js";
import { $, fmtN } from "./util.js";
import { t } from "./i18n.js";

const app = $("app");
let mapChapter = 0;

export function show(screen) {
  app.dataset.screen = screen;
  Music.setWanted(screen !== "play");
  if (screen === "home") renderHome();
  if (screen === "map") renderMap();
  if (screen === "play") window.dispatchEvent(new Event("resize")); // tuval görünür olunca boyutlansın
  if (screen !== "play") $("overlay").classList.remove("show");
}
// Oyundan geri: macera bölümündeysen haritaya, değilse ana menüye
export const back = () => show(app.dataset.screen === "play" && game.getMode() === "adventure" ? "map" : "home");

function renderHome() {
  const n = adv.nextLevel();
  $("subAdventure").textContent = adv.completedCount()
    ? t("home.advProg", { n, s: adv.totalStars(), max: ADV_LEVELS * 3 })
    : t("home.advNew");
  $("subClassic").textContent = t("home.classic", { best: fmtN(+localStorage.getItem("kk_best") || 0) });
  const today = todayStr(), doneToday = localStorage.getItem("kk_streak_last") === today;
  const streak = doneToday ? +localStorage.getItem("kk_streak") || 0 : 0;
  $("subDaily").textContent = `#${dayNumber(today)} · ` + (doneToday ? t("home.dailyDone", { n: streak }) : t("home.dailyNew"));
  $("subTimed").textContent = t("home.timed", { best: fmtN(+localStorage.getItem("kk_tbest") || 0) });
}

function renderMap() {
  const chapters = $("chapters");
  chapters.innerHTML = "";
  adv.PICTURES.forEach((p, i) => {
    const b = document.createElement("button");
    b.textContent = `${i + 1}. ${p.name}`;
    b.className = i === mapChapter ? "active" : "";
    b.disabled = !adv.isUnlocked(i * ADV_PER_PICTURE + 1);
    b.onclick = () => { mapChapter = i; Sfx.play("pick"); renderMap(); };
    chapters.appendChild(b);
  });
  drawPicture();
  const levels = $("levels"), next = adv.nextLevel();
  levels.innerHTML = "";
  for (let k = 1; k <= ADV_PER_PICTURE; k++) {
    const n = mapChapter * ADV_PER_PICTURE + k, st = adv.starsOf(n), open = adv.isUnlocked(n);
    const b = document.createElement("button");
    b.className = "lvl" + (st ? " done" : "") + (open ? "" : " locked") + (n === next && !st ? " next" : "");
    b.innerHTML = `<span>${open ? n : "🔒"}</span><span class="st">${st ? "★".repeat(st) + "☆".repeat(3 - st) : ""}</span>`;
    b.dataset.level = n;
    b.onclick = () => {
      Sfx.init();
      if (!open) return Sfx.play("invalid");
      Sfx.play("pick");
      game.startAdventure(n);
      show("play");
    };
    levels.appendChild(b);
  }
}

function drawPicture() {
  const cv = $("picCv"), px = adv.picturePixels(mapChapter), shown = px.filter(p => p.shown).length;
  const size = Math.min(180, innerWidth - 120), cs = size / 12, d = devicePixelRatio || 1;
  cv.width = size * d; cv.height = size * d; cv.style.width = cv.style.height = size + "px";
  const g = cv.getContext("2d");
  g.setTransform(d, 0, 0, d, 0, 0);
  for (const p of px) {
    g.fillStyle = p.shown ? p.color : "rgba(255,255,255,0.07)";
    g.fillRect(p.x * cs + 1, p.y * cs + 1, cs - 2, cs - 2);
  }
  const done = adv.chapterDone(mapChapter);
  $("picName").textContent = done ? t("map.picDone", { name: adv.PICTURES[mapChapter].name }) : t("map.picProg", { p: Math.round((shown / px.length) * 100) });
}

export function init() {
  mapChapter = adv.chapterOf(adv.nextLevel());
  document.querySelectorAll(".mode-card").forEach(b => (b.onclick = () => {
    Sfx.init(); Sfx.play("pick");
    const m = b.dataset.go;
    if (m === "adventure") { mapChapter = adv.chapterOf(adv.nextLevel()); show("map"); return; }
    game.setMode(m);
    show("play");
  }));
  $("backBtn").onclick = () => { Sfx.init(); Sfx.play("drop"); back(); };
  $("menuBtn").onclick = back;
  show("home");
}
