// Oyun durumu, çizim, dokunma/fare girişi, modlar (klasik/günlük/süreli/macera), kayıt ve geri alma
import {
  N, emptyGrid, isEmpty, canPlace, canPlaceAnywhere, linesAfter, shapeSize, clearPoints, BOARD_CLEAR_BONUS,
  levelFor, levelFactor, randomSet, dailyStartGrid, dailySet, todayStr, shiftDate, dayNumber,
  ADV_LEVELS, adventureLevel, adventureSet, advProgress, advDone, starsFor,
} from "./core.js";
import * as adv from "./adventure.js";
import { T, drawBlock, rr } from "./theme.js";
import { Sfx, fx, Haptics } from "./audio.js";
import * as progress from "./progress.js";
import { confetti, reduceMotion } from "./fxlayer.js";
import { $, readJSON, easeOutBack, clamp01 } from "./util.js";

const cv = $("cv"), ctx = cv.getContext("2d");
const scoreEl = $("score"), bestEl = $("best"), infoEl = $("dailyInfo");

export const MODES = ["classic", "daily", "timed", "adventure"];
const UNDO_LIMIT = 3;                         // klasikte oyun başına geri alma hakkı
export const TIMED_START = 90_000;            // süreli mod başlangıç süresi (ms)
export const TIME_PER_LINE = 3_000;           // silinen her hat için eklenen süre (ms)

// Macera bölümü seçilerek açılır; uygulama açılışında son kalıcı moda (klasik/günlük/süreli) dönülür
const PERSISTED = ["classic", "daily", "timed"];
let mode = PERSISTED.includes(localStorage.getItem("kk_mode")) ? localStorage.getItem("kk_mode") : "classic";
let grid, tray, score = 0, displayScore = 0, best = 0, combo = 0, movesSinceClear = 0, gameOver = false;
let setIndex = 0, dailyDate = todayStr(), usedUndo = false, gameId = "", level = 0;
let history = [], undosLeft = UNDO_LIMIT;
let timeLeft = TIMED_START, timerStarted = false, lastSecond = -1;
let advN = 1, advL = null, marks = [], got = {}, linesCleared = 0, movesLeft = 0, flyGems = [], lastResult = null;
let anims = [], clearing = [], particles = [], popups = [];
let shake = 0, flash = null, drag = null, hoverPos = null;
let gameOverTimer = null, countdownTimer = null, lastFrame = 0, infoText = "";
let W, H, cell, boardSize, trayY, trayH;
const boardX = 0, boardY = 0;

export const getMode = () => mode;
export const isGameOver = () => gameOver;
const isPaused = () => document.hidden || $("app").dataset.screen !== "play" || !!document.querySelector(".overlay.show");

/* ===================== Yerleşim ===================== */
function layout() {
  const stage = $("stage"), cs = getComputedStyle(stage);
  // Kullanılabilir yükseklik: dolgu hariç. Tuval yüksekliği = W * (1 + (0.6 + 3.2) / N) (tahta + boşluk + tepsi)
  const availH = Math.max(0, stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)); // ekran gizliyken 0
  W = Math.min(stage.clientWidth, 432, availH / (1 + 3.8 / N));
  boardSize = W; cell = boardSize / N;
  trayY = boardSize + cell * 0.6;
  trayH = cell * 3.2;
  H = trayY + trayH;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.width = W + "px"; cv.style.height = H + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* ===================== Rekor ve seri ===================== */
function bestKey() {
  return mode === "daily" ? "kk_dbest_" + dailyDate : mode === "timed" ? "kk_tbest" : mode === "adventure" ? "kk_abest_" + advN : "kk_best";
}
const loadBest = () => +localStorage.getItem(bestKey()) || 0;
export function currentStreak() {
  const last = localStorage.getItem("kk_streak_last");
  if (!last) return 0;
  const t = todayStr();
  return last === t || last === shiftDate(t, -1) ? +localStorage.getItem("kk_streak") || 0 : 0;
}
function recordDailyFinish() {
  const last = localStorage.getItem("kk_streak_last");
  if (last === dailyDate) return;
  const s = last === shiftDate(dailyDate, -1) ? (+localStorage.getItem("kk_streak") || 0) + 1 : 1;
  localStorage.setItem("kk_streak", s);
  localStorage.setItem("kk_streak_last", dailyDate);
}

/* ===================== Kayıt ===================== */
const saveKey = () => "kk_save_" + mode;
function saveGame() {
  if (gameOver) { localStorage.removeItem(saveKey()); return; }
  localStorage.setItem(saveKey(), JSON.stringify({
    v: 1, date: dailyDate, grid, score, combo, movesSinceClear, setIndex, undosLeft, usedUndo, gameId,
    timeLeft, timerStarted, advN, marks, got, linesCleared, movesLeft,
    tray: tray.map(p => p && { cells: p.cells, color: p.color, marks: p.marks }),
    history: mode === "classic" ? history : [],
  }));
}
function loadGame() {
  const s = readJSON(saveKey(), null);
  if (!s || s.v !== 1) return false;
  if (mode === "daily" && s.date !== todayStr()) return false;
  if (mode === "adventure" && (s.advN !== advN || !s.marks)) return false;
  resetTransient();
  dailyDate = mode === "daily" ? s.date : todayStr();
  grid = s.grid; score = displayScore = s.score; combo = s.combo; movesSinceClear = s.movesSinceClear;
  setIndex = s.setIndex; undosLeft = s.undosLeft; history = s.history || [];
  usedUndo = !!s.usedUndo; gameId = s.gameId || "eski";
  timeLeft = s.timeLeft ?? TIMED_START; timerStarted = !!s.timerStarted;
  marks = s.marks || []; got = s.got || {}; linesCleared = s.linesCleared || 0; movesLeft = s.movesLeft ?? 0;
  level = mode === "daily" || mode === "adventure" ? 0 : levelFor(score);
  const born = performance.now() - 2000; // geri yüklenen parçalar animasyonsuz görünsün
  tray = s.tray.map(p => p && { cells: p.cells, color: p.color, marks: p.marks, born });
  best = loadBest(); bestEl.textContent = Math.max(best, score); scoreEl.textContent = score;
  syncUndo(); syncMode();
  checkGameOver();
  return true;
}
function resetTransient() {
  clearTimeout(gameOverTimer); clearInterval(countdownTimer);
  anims = []; clearing = []; particles = []; popups = []; flyGems = [];
  gameOver = false; lastResult = null; drag = null; hoverPos = null; flash = null; lastSecond = -1;
  $("overlay").classList.remove("show");
}

/* ===================== Oyun akışı ===================== */
export function newGame() {
  resetTransient();
  if (mode === "daily") dailyDate = todayStr();
  setIndex = 0;
  grid = mode === "daily" ? dailyStartGrid(dailyDate) : mode === "adventure" ? advL.grid.map(r => r.slice()) : emptyGrid();
  marks = mode === "adventure" ? advL.marks.slice() : []; got = {};
  if (mode === "adventure") { linesCleared = 0; movesLeft = advL.moves; }
  score = displayScore = 0; combo = 0; movesSinceClear = 0; level = 0;
  best = loadBest(); bestEl.textContent = best;
  history = []; undosLeft = mode === "classic" ? UNDO_LIMIT : 0;
  usedUndo = false; gameId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  timeLeft = TIMED_START; timerStarted = false;
  tray = makeSet();
  updateScoreEl(true);
  syncUndo(); syncMode();
  saveGame();
  if (mode === "adventure") popups.push({ text: goalText(), x: W / 2, y: boardSize * 0.45, t: performance.now() + 150, size: 30, color: "accent" });
}
function makeSet() {
  const born = performance.now();
  // Günlük mod zorluktan etkilenmez: herkes aynı parçaları alır
  const set = mode === "daily" ? dailySet(dailyDate, setIndex++)
    : mode === "adventure" ? adventureSet(advL, setIndex++, grid)
    : randomSet(grid, levelFactor(level));
  return set.map(p => ({ ...p, born }));
}

export function setMode(m) {
  if (!PERSISTED.includes(m)) return;
  if (m === mode) { if (gameOver) newGame(); return; } // biten oyuna dönülünce yenisi başlar
  if (!gameOver) saveGame();
  mode = m; localStorage.setItem("kk_mode", m);
  if (!loadGame()) newGame();
}
// Macera bölümünü açar; aynı bölümün yarım kalmış oyunu varsa oradan devam eder
export function startAdventure(n) {
  if (!adv.isUnlocked(n)) return;
  if (!gameOver) saveGame();
  mode = "adventure"; advN = n; advL = adventureLevel(n);
  if (!loadGame()) newGame();
}
// Oyun sonu ana düğmesi: kazanılan bölümden sonra sıradakine geç, yoksa yeniden oyna
export function again() {
  if (mode === "adventure" && lastResult?.won && advN < ADV_LEVELS) startAdventure(advN + 1);
  else newGame();
}
const advState = () => ({ score, lines: linesCleared, got });
const GOAL_LABEL = { score: "puan", lines: "hat", d: "elmas", s: "yıldız", h: "kalp", r: "kaya" };
const GOAL_ICON = { score: "🎯", lines: "💥", d: "💎", s: "⭐", h: "❤️", r: "🪨" };
function goalText() {
  return advProgress(advL, advState()).map(g => `${GOAL_ICON[g.key]} ${g.target} ${GOAL_LABEL[g.key]}`).join(" · ");
}
// Üstteki görev sayacı: her hedef için simge + kalan adet (bitince ✓)
let goalsKey = "";
function updateGoals() {
  const el = $("goals");
  if (mode !== "adventure") { if (goalsKey) { el.innerHTML = ""; goalsKey = ""; } return; }
  const items = advProgress(advL, advState());
  const key = advN + "|" + items.map(g => g.key + (g.target - g.cur)).join(",");
  if (key === goalsKey) return;
  const prev = goalsKey; goalsKey = key;
  el.innerHTML = "";
  for (const g of items) {
    const left = g.target - g.cur;
    const item = document.createElement("div");
    item.className = "goal" + (left <= 0 ? " done" : "");
    item.dataset.key = g.key;
    if (g.key === "score" || g.key === "lines") item.innerHTML = `<span class="gi">${GOAL_ICON[g.key]}</span>`;
    else {
      const c = document.createElement("canvas"), sz = 40, d = devicePixelRatio || 1;
      c.width = c.height = sz * d; c.style.width = c.style.height = sz + "px";
      const g2 = c.getContext("2d"); g2.scale(d, d);
      drawGem(g2, sz / 2, sz / 2, sz * 1.25, g.key);
      item.appendChild(c);
    }
    const n = document.createElement("b");
    n.textContent = left <= 0 ? "✓" : left;
    item.appendChild(n);
    if (prev.startsWith(advN + "|") && !prev.includes(g.key + left)) item.classList.add("pop");
    el.appendChild(item);
  }
}
// Hedef simgesinin tuval koordinatı (uçan taşın varış noktası)
function goalTarget(kind) {
  const el = document.querySelector(`#goals .goal[data-key="${kind}"]`), r = cv.getBoundingClientRect();
  if (!el) return { x: W / 2, y: -cell };
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2 - r.left, y: b.top + 20 - r.top };
}

function infoLine() {
  if (mode === "daily") {
    const [y, m, d] = dailyDate.split("-").map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
    const st = currentStreak();
    return `Günlük #${dayNumber(dailyDate)} · ${label}` + (st ? ` · 🔥 ${st} gün` : "") + " · geri alma yok";
  }
  if (mode === "adventure") return `Bölüm ${advN} · ${movesLeft} hamle kaldı`;
  const lv = `Seviye ${level + 1}`;
  if (mode === "timed") {
    const s = Math.ceil(Math.max(0, timeLeft) / 1000);
    return `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} · ${lv}` + (timerStarted || gameOver ? "" : " · ilk parçayla başlar");
  }
  return lv;
}
function updateInfo(force = false) {
  const t = infoLine();
  if (force || t !== infoText) { infoEl.textContent = t; infoText = t; }
  infoEl.classList.toggle("timed", mode === "timed" || mode === "adventure");
  updateGoals();
  infoEl.classList.toggle("low", !gameOver && (mode === "timed" ? timerStarted && timeLeft < 10_000 : mode === "adventure" && movesLeft <= 3));
}
function syncMode() {
  updateInfo(true);
  $("undoBtn").style.display = mode === "classic" ? "" : "none";
}
export function shareInfo() { return { day: dayNumber(dailyDate), score, streak: currentStreak() }; }

/* ===================== Geri alma (yalnızca klasik) ===================== */
function snapshot() {
  return { grid: grid.map(row => row.slice()), tray: tray.map(p => p && { cells: p.cells, color: p.color }), score, combo, movesSinceClear, setIndex };
}
export const canUndo = () => mode === "classic" && history.length > 0 && undosLeft > 0 && !drag;
function syncUndo() {
  $("undoBtn").disabled = !canUndo();
  $("undoCount").textContent = undosLeft;
  $("undoOverBtn").style.display = canUndo() ? "" : "none";
}
export function undo() {
  if (!canUndo()) return;
  const s = history.pop();
  undosLeft--; usedUndo = true;
  const now = performance.now();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
    if (s.grid[r][c] !== -1 && grid[r][c] !== s.grid[r][c]) anims.push({ r, c, t: now });
  grid = s.grid;
  tray = s.tray.map(p => p && { cells: p.cells, color: p.color, born: now });
  score = displayScore = s.score; scoreEl.textContent = score;
  combo = s.combo; movesSinceClear = s.movesSinceClear; setIndex = s.setIndex || 0;
  level = levelFor(score);
  clearing = []; particles = []; clearInterval(countdownTimer);
  bestEl.textContent = Math.max(best, score);
  popups = popups.filter(p => p.text !== "Geri alındı");
  popups.push({ text: "Geri alındı", x: W / 2, y: boardSize * 0.5, t: now, size: 30, color: "accent" });
  clearTimeout(gameOverTimer);
  gameOver = false;
  $("overlay").classList.remove("show");
  fx("undo");
  syncUndo(); updateInfo();
  saveGame();
}

/* ===================== Yerleştirme ===================== */
function place(i, r0, c0) {
  if (mode === "classic") { history.push(snapshot()); if (history.length > 20) history.shift(); }
  const p = tray[i];
  const now = performance.now();
  const lines = linesAfter(grid, p.cells, r0, c0);
  const size = shapeSize(p.cells);
  p.cells.forEach(([r, c], j) => {
    grid[r0 + r][c0 + c] = p.color;
    if (mode === "adventure") marks[(r0 + r) * N + c0 + c] = p.marks?.[j] || null;
    anims.push({ r: r0 + r, c: c0 + c, t: now });
  });
  tray[i] = null;
  score += p.cells.length;
  fx("place");

  const n = lines.rows.length + lines.cols.length;
  let boardClear = false;
  if (n > 0) {
    combo++; movesSinceClear = 0;
    const gained = clearPoints(n, combo);
    score += gained;
    const toClear = new Map();
    lines.rows.forEach(r => { for (let c = 0; c < N; c++) toClear.set(r * N + c, [r, c]); });
    lines.cols.forEach(c => { for (let r = 0; r < N; r++) toClear.set(r * N + c, [r, c]); });
    const cr = r0 + size.rows / 2, cc = c0 + size.cols / 2;
    for (const [r, c] of toClear.values()) {
      const delay = Math.hypot(r - cr, c - cc) * 28;
      clearing.push({ r, c, color: grid[r][c], t: now, delay, mark: marks[r * N + c] });
      grid[r][c] = -1;
      const m = marks[r * N + c];
      if (m) {
        marks[r * N + c] = null;
        got[m] = (got[m] || 0) + 1;
        flyGems.push({ r, c, t: now + delay, kind: m, to: goalTarget(m) });
      }
    }
    if (mode === "adventure") {
      linesCleared += n;
      if (flyGems.length) setTimeout(() => { fx("badge"); updateInfo(); }, 700);
    }
    fx("clear", n, combo);
    shake = reduceMotion ? 0 : Math.min(4 + n * 3, 16);
    popups.push({ text: "+" + gained, x: boardX + cc * cell, y: boardY + cr * cell, t: now, size: 30 + n * 4 });
    const words = ["", "", "Güzel!", "Harika!", "Muhteşem!", "Efsane!"];
    if (n >= 2) popups.push({ text: words[Math.min(n, 5)], x: W / 2, y: boardSize * 0.42, t: now + 80, size: 42, color: "accent" });
    if (combo > 1) popups.push({ text: "Kombo x" + combo, x: W / 2, y: boardSize * 0.56, t: now + 160, size: 30, color: 6 });
    // Kutlama: büyük silmede ya da uzun komboda ekran parlaması
    if (n >= 3 || combo >= 3) flash = { t: now, strength: Math.min(0.5, 0.12 + 0.07 * Math.max(n, combo)) * (reduceMotion ? 0.5 : 1) };
    if (mode === "timed") {
      timeLeft += n * TIME_PER_LINE;
      popups.push({ text: `+${(n * TIME_PER_LINE) / 1000} sn`, x: W / 2, y: boardSize * 0.7, t: now + 120, size: 26, color: 3 });
    }
    if (isEmpty(grid)) {
      boardClear = true;
      score += BOARD_CLEAR_BONUS;
      fx("boardClear");
      popups.push({ text: `Tahta Temiz! +${BOARD_CLEAR_BONUS}`, x: W / 2, y: boardSize * 0.3, t: now + 300, size: 34, color: 2 });
      setTimeout(() => confetti({ count: 140, colors: T.palette }), 250);
    }
  } else {
    movesSinceClear++;
    if (movesSinceClear >= 3) combo = 0;
  }
  progress.recordMove({ cells: p.cells.length, n, combo, boardClear, score, mode, usedUndo });
  checkLevelUp(now);
  updateScoreEl();
  if (mode === "adventure") {
    movesLeft--;
    if (advDone(advL, advState())) endGame("win", 900);
    else if (movesLeft <= 0) endGame("outOfMoves", 900);
    updateInfo();
  }
  if (tray.every(x => x === null)) {
    tray = makeSet();
    setTimeout(() => Sfx.play("newSet"), 120);
  }
  checkGameOver();
  syncUndo();
  saveGame();
}

function checkLevelUp(now) {
  if (mode === "daily" || mode === "adventure") return;
  const l = levelFor(score);
  if (l <= level) return;
  level = l;
  popups.push({ text: `Seviye ${l + 1}!`, x: W / 2, y: boardSize * 0.2, t: now + 250, size: 36, color: "accent" });
  setTimeout(() => {
    fx("levelUp");
    const r = cv.getBoundingClientRect();
    confetti({ count: 60, colors: T.palette, origin: { x: r.left + W / 2, y: r.top + boardSize * 0.25 } });
  }, 250);
  updateInfo();
}

/* ===================== Oyun sonu ===================== */
function checkGameOver() {
  if (gameOver || tray.some(p => p && canPlaceAnywhere(grid, p.cells))) return;
  endGame("noMoves", 900);
}
function endGame(reason, delay) {
  gameOver = true;
  drag = null; hoverPos = null;
  localStorage.removeItem(saveKey());
  updateInfo();
  gameOverTimer = setTimeout(() => showGameOver(reason), delay);
}
function showGameOver(reason) {
  const daily = mode === "daily", timed = mode === "timed", adventure = mode === "adventure", won = reason === "win";
  fx(won ? "boardClear" : "gameOver");
  const nb = score > best;
  if (nb) { best = score; localStorage.setItem(bestKey(), best); bestEl.textContent = best; }
  let pictureDone = false, starCount = 0;
  if (adventure && won) {
    starCount = starsFor(movesLeft, advL.moves);
    pictureDone = adv.recordStars(advN, starCount).pictureCompleted;
  }
  lastResult = { won };
  if (daily) recordDailyFinish();
  progress.recordGameEnd({ mode, score, gameId, dailyDate, streak: currentStreak(), usedUndo });
  $("overTitle").textContent = adventure ? (won ? `Bölüm ${advN} Tamam!` : reason === "outOfMoves" ? "Hamle Bitti" : "Yer Kalmadı")
    : daily ? `Günlük #${dayNumber(dailyDate)} Bitti`
    : timed ? (reason === "timeUp" ? "Süre Doldu!" : "Hamle Kalmadı") : "Oyun Bitti";
  $("finalScore").textContent = score;
  $("newBest").textContent = pictureDone ? `🖼️ Resim tamamlandı: ${adv.PICTURES[adv.chapterOf(advN)].name}!`
    : adventure ? "" : nb ? (daily ? "Bugünün rekoru!" : "Yeni rekor!") : "";
  $("overStars").innerHTML = won ? [1, 2, 3].map(k => `<span class="${k <= starCount ? "" : "off"}">★</span>`).join("") : "";
  $("shareBtn").style.display = daily ? "" : "none";
  $("againBtn").textContent = adventure ? (won && advN < ADV_LEVELS ? "Sonraki Bölüm ▶" : won ? "Tekrar Oyna" : "Tekrar Dene")
    : daily ? "Tekrar Dene" : "Tekrar Oyna";
  const res = $("dailyResult");
  clearInterval(countdownTimer);
  if (daily) {
    const st = currentStreak();
    const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, "0")).join(":"); };
    const toMidnight = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n; };
    const tick = () => { res.innerHTML = `Bugünün en iyisi: <b>${best}</b> · 🔥 Seri: <b>${st} gün</b><br>Yeni bulmaca: <b>${fmt(toMidnight())}</b>`; };
    tick(); countdownTimer = setInterval(tick, 1000);
  } else if (adventure) {
    res.innerHTML = won ? `Kalan hamle: <b>${movesLeft}</b>` : `Görev: <b>${goalText()}</b>`;
  } else if (timed) {
    res.innerHTML = `En iyi süreli skor: <b>${best}</b> · Seviye <b>${level + 1}</b>`;
  } else res.innerHTML = "";
  if ($("app").dataset.screen === "play") $("overlay").classList.add("show"); // menüye dönüldüyse üstüne açılmasın
  if (pictureDone) setTimeout(() => { confetti({ count: 260, colors: T.palette }); fx("levelUp"); }, 200);
  else if (won) setTimeout(() => confetti({ count: 120, colors: T.palette }), 200);
  else if (nb && score > 0 && !adventure) setTimeout(() => confetti({ count: 200, colors: T.palette }), 200);
  syncMode(); syncUndo();
}
function updateScoreEl(instant) {
  if (instant) { displayScore = score; scoreEl.textContent = score; }
  scoreEl.classList.add("bump");
  setTimeout(() => scoreEl.classList.remove("bump"), 120);
  if (score > best) bestEl.textContent = score;
}

/* ===================== Çizim ===================== */
function drawBoard(now) {
  ctx.fillStyle = T.board;
  rr(ctx, boardX, boardY, boardSize, boardSize, T.style === "pixel" ? 0 : cell * 0.25);
  ctx.fill();
  // Tahta çerçevesi: zemin arka plandan net ayrılsın
  ctx.strokeStyle = T.cellB; ctx.lineWidth = Math.max(2, cell * 0.05);
  ctx.stroke();
  const cr = T.style === "pixel" ? 0 : cell * 0.14;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    ctx.fillStyle = (r + c) % 2 ? T.cellA : T.cellB;
    rr(ctx, boardX + c * cell + cell * 0.06, boardY + r * cell + cell * 0.06, cell * 0.88, cell * 0.88, cr);
    ctx.fill();
  }
  let preview = null;
  if (drag && hoverPos && hoverPos.valid) {
    preview = new Set();
    hoverPos.lines.rows.forEach(r => { for (let c = 0; c < N; c++) preview.add(r * N + c); });
    hoverPos.lines.cols.forEach(c => { for (let r = 0; r < N; r++) preview.add(r * N + c); });
  }
  const dragColor = drag ? tray[drag.i].color : 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const v = grid[r][c];
    if (v === -1) continue;
    let s = cell, x = boardX + c * cell, y = boardY + r * cell;
    const a = anims.find(a => a.r === r && a.c === c);
    if (a) {
      const k = Math.min((now - a.t) / 180, 1);
      const sc = 1 + Math.sin(k * Math.PI) * 0.12;
      x -= (s * sc - s) / 2; y -= (s * sc - s) / 2; s *= sc;
    }
    const inPrev = preview && preview.has(r * N + c);
    drawBlock(ctx, x, y, s, inPrev ? dragColor : v, 1, inPrev);
    if (marks[r * N + c]) drawGem(ctx, x + s / 2, y + s / 2, s, marks[r * N + c]);
  }
  if (preview) {
    const p = tray[drag.i];
    p.cells.forEach(([r, c], j) => {
      const r2 = hoverPos.r + r, c2 = hoverPos.c + c, al = preview.has(r2 * N + c2) ? 0.9 : 0.4;
      drawBlock(ctx, boardX + c2 * cell, boardY + r2 * cell, cell, p.color, al);
      if (p.marks?.[j]) drawGem(ctx, boardX + c2 * cell + cell / 2, boardY + r2 * cell + cell / 2, cell, p.marks[j], al);
    });
  }
  for (const k of clearing) {
    const t = (now - k.t - k.delay) / 380;
    const x = boardX + k.c * cell, y = boardY + k.r * cell;
    if (t < 0) { drawBlock(ctx, x, y, cell, k.color); if (k.mark) drawGem(ctx, x + cell / 2, y + cell / 2, cell, k.mark); continue; }
    if (t >= 1) continue;
    if (!k.burst) { k.burst = true; burst(x + cell / 2, y + cell / 2, T.palette[k.color], reduceMotion ? 2 : 6); }
    const sc = 1 - t, fl = Math.max(0, 1 - t * 3);
    ctx.save();
    ctx.translate(x + cell / 2, y + cell / 2);
    ctx.rotate(T.style === "pixel" ? 0 : t * 0.8);
    drawBlock(ctx, -cell * sc / 2, -cell * sc / 2, cell * sc, k.color, 1 - t * 0.5);
    if (fl > 0) {
      ctx.globalAlpha = fl; ctx.fillStyle = "#fff";
      rr(ctx, -cell * sc / 2, -cell * sc / 2, cell * sc, cell * sc, T.style === "pixel" ? 0 : cell * 0.18); ctx.fill();
    }
    ctx.restore();
  }
}
// Görev işaretleri: d elmas, s yıldız, h kalp, r kaya. g: çizim bağlamı (tahta ya da sayaç tuvali)
function drawGem(g, cx, cy, s, kind, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(cx, cy);
  const k = s * 0.32, lw = Math.max(1.5, s * 0.05);
  g.lineWidth = lw; g.lineJoin = "round"; g.strokeStyle = "#fff";
  const grad = (a, b, c) => { const gr = g.createLinearGradient(0, -k, 0, k); gr.addColorStop(0, a); gr.addColorStop(0.5, b); gr.addColorStop(1, c); return gr; };
  if (kind === "r") {
    g.fillStyle = "rgba(40,30,50,0.5)";
    rr(g, -s * 0.36, -s * 0.36, s * 0.72, s * 0.72, s * 0.12); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.6)";
    g.beginPath(); g.moveTo(-s * 0.2, -s * 0.25); g.lineTo(0, -s * 0.02); g.lineTo(-s * 0.08, s * 0.22);
    g.moveTo(0, -s * 0.02); g.lineTo(s * 0.22, s * 0.06); g.stroke();
  } else if (kind === "s") {
    g.fillStyle = grad("#fff6c2", "#ffd23d", "#ff9f1c");
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? k * 0.45 : k * 1.05;
      g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad + k * 0.05);
    }
    g.closePath(); g.fill(); g.stroke();
  } else if (kind === "h") {
    g.fillStyle = grad("#ffd0dc", "#ff4d6d", "#c9184a");
    g.beginPath();
    g.moveTo(0, k * 0.95);
    g.bezierCurveTo(-k * 1.3, k * 0.1, -k * 0.9, -k * 1.05, 0, -k * 0.4);
    g.bezierCurveTo(k * 0.9, -k * 1.05, k * 1.3, k * 0.1, 0, k * 0.95);
    g.closePath(); g.fill(); g.stroke();
  } else {
    g.fillStyle = grad("#e8fbff", "#5ee0ff", "#2b7bff");
    g.beginPath(); g.moveTo(0, -k); g.lineTo(k * 0.85, 0); g.lineTo(0, k); g.lineTo(-k * 0.85, 0); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.beginPath(); g.moveTo(-k * 0.3, -k * 0.35); g.lineTo(0, -k * 0.7); g.lineTo(k * 0.15, -k * 0.35); g.closePath(); g.fill();
  }
  g.restore();
}
// Toplanan taşlar görev satırına doğru uçar
function drawFlyGems(now) {
  for (const f of flyGems) {
    const k = clamp01((now - f.t) / 650);
    if (k <= 0) continue;
    const e = k * k;
    const x0 = boardX + f.c * cell + cell / 2, y0 = boardY + f.r * cell + cell / 2;
    drawGem(ctx, x0 + (f.to.x - x0) * e, y0 + (f.to.y - y0) * e - Math.sin(k * Math.PI) * cell, cell * (1 + 0.3 * Math.sin(k * Math.PI)), f.kind, 1 - k * 0.4);
  }
  flyGems = flyGems.filter(f => now - f.t < 650);
}
function drawFlash(now) {
  if (!flash) return;
  const k = (now - flash.t) / 350;
  if (k >= 1) { flash = null; return; }
  ctx.save();
  ctx.globalAlpha = (1 - k) * flash.strength;
  const gr = ctx.createRadialGradient(W / 2, boardSize / 2, 0, W / 2, boardSize / 2, boardSize * 0.75);
  gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, T.css.accent);
  ctx.fillStyle = gr;
  rr(ctx, 0, 0, W, boardSize, T.style === "pixel" ? 0 : cell * 0.25); ctx.fill();
  ctx.restore();
}

function trayLayout(i, p) {
  const slotW = W / 3, ts = cell * 0.5;
  const { rows, cols } = shapeSize(p.cells);
  const cx = slotW * i + slotW / 2, cy = trayY + trayH / 2;
  return { ts, x: cx - (cols * ts) / 2, y: cy - (rows * ts) / 2, cx, cy };
}
function drawTray(now) {
  for (let i = 0; i < 3; i++) {
    const p = tray[i];
    if (!p || (drag && drag.i === i)) continue;
    const L = trayLayout(i, p);
    // Yeni parçalar sırayla aşağıdan kayarak gelir
    const k = clamp01((now - p.born - i * 80) / 380);
    if (k <= 0) continue;
    const e = easeOutBack(k);
    const dy = reduceMotion ? 0 : (1 - e) * cell * 2.4;
    const fits = canPlaceAnywhere(grid, p.cells);
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.translate(L.cx, L.cy + dy); ctx.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e); ctx.translate(-L.cx, -L.cy);
    p.cells.forEach(([r, c], j) => {
      drawBlock(ctx, L.x + c * L.ts, L.y + r * L.ts, L.ts, p.color, fits ? 1 : 0.3);
      if (p.marks?.[j]) drawGem(ctx, L.x + c * L.ts + L.ts / 2, L.y + r * L.ts + L.ts / 2, L.ts, p.marks[j], fits ? 1 : 0.3);
    });
    ctx.restore();
  }
}
function dragOrigin() {
  const { rows, cols } = shapeSize(tray[drag.i].cells);
  const lift = drag.pointerType === "touch" ? cell * 1.4 : cell * 0.5;
  return { x: drag.x - (cols * cell) / 2, y: drag.y - rows * cell - lift + cell * 0.5 };
}
function drawDrag() {
  if (!drag) return;
  const p = tray[drag.i], o = dragOrigin();
  const k = Math.min((performance.now() - drag.t) / 120, 1);
  const s = cell * (0.5 + 0.5 * k);
  const { rows, cols } = shapeSize(p.cells);
  const ox = o.x + (cols * (cell - s)) / 2, oy = o.y + (rows * (cell - s)) / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
  p.cells.forEach(([r, c], j) => {
    drawBlock(ctx, ox + c * s, oy + r * s, s, p.color, 0.95);
    if (p.marks?.[j]) { ctx.save(); ctx.shadowColor = "transparent"; drawGem(ctx, ox + c * s + s / 2, oy + r * s + s / 2, s, p.marks[j]); ctx.restore(); }
  });
  ctx.restore();
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 4;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
      life: 1, decay: 0.015 + Math.random() * 0.02,
      size: cell * (0.1 + Math.random() * 0.18), color,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    });
  }
}
function drawParticles() {
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.18; p.vx *= 0.98; p.rot += p.vr; p.life -= p.decay;
    ctx.save();
    ctx.globalAlpha = Math.max(p.life, 0);
    ctx.translate(p.x, p.y);
    if (T.style !== "pixel") ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (T.style === "neon") { ctx.shadowColor = p.color; ctx.shadowBlur = 8; }
    if (T.style === "candy") { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  }
  particles = particles.filter(p => p.life > 0);
}
function drawPopups(now) {
  for (const p of popups) {
    const t = (now - p.t) / 1100;
    if (t < 0 || t > 1) continue;
    const sc = t < 0.15 ? easeOutBack(t / 0.15) : 1;
    const col = p.color === "accent" ? T.css.accent : typeof p.color === "number" ? T.palette[p.color] : T.popText;
    ctx.save();
    ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    ctx.translate(p.x, p.y - t * 40); ctx.scale(sc, sc);
    ctx.font = `800 ${p.size}px ${T.font}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.lineWidth = 7; ctx.strokeStyle = T.popStroke;
    ctx.strokeText(p.text, 0, 0);
    if (T.style === "neon") { ctx.shadowColor = col; ctx.shadowBlur = 16; }
    ctx.fillStyle = col; ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }
  popups = popups.filter(p => now - p.t < 1100);
}

function tickTimer(now) {
  const dt = lastFrame ? Math.min(100, now - lastFrame) : 0;
  lastFrame = now;
  if (mode !== "timed") return;
  if (timerStarted && !gameOver && !isPaused()) {
    timeLeft -= dt;
    const sec = Math.ceil(timeLeft / 1000);
    if (timeLeft < 10_000 && sec !== lastSecond && sec > 0) { lastSecond = sec; Sfx.play("tick"); }
    if (timeLeft <= 0) { timeLeft = 0; endGame("timeUp", 300); }
  }
  updateInfo();
}

function frame(now) {
  tickTimer(now);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shake > 0.2) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.86; }
  drawBoard(now);
  drawFlash(now);
  ctx.restore();
  drawTray(now);
  drawParticles();
  drawFlyGems(now);
  drawDrag();
  drawPopups(now);
  anims = anims.filter(a => now - a.t < 200);
  clearing = clearing.filter(k => now - k.t - k.delay < 400);
  if (displayScore < score) {
    displayScore = Math.min(score, displayScore + Math.max(1, Math.ceil((score - displayScore) * 0.15)));
    scoreEl.textContent = displayScore;
  }
  requestAnimationFrame(frame);
}

/* ===================== Giriş ===================== */
function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function updateHover() {
  const p = tray[drag.i], o = dragOrigin();
  const fc = (o.x - boardX) / cell, fr = (o.y - boardY) / cell;
  let r = Math.round(fr), c = Math.round(fc);
  let valid = canPlace(grid, p.cells, r, c);
  // Mıknatıs: tam isabet yoksa 1 hücre içindeki en yakın geçerli yere otur
  if (!valid) {
    let bestD = 1.0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr2 = Math.round(fr) + dr, cc2 = Math.round(fc) + dc;
      const d = Math.hypot(rr2 - fr, cc2 - fc);
      if (d < bestD && canPlace(grid, p.cells, rr2, cc2)) { bestD = d; r = rr2; c = cc2; valid = true; }
    }
  }
  const lines = valid ? linesAfter(grid, p.cells, r, c) : { rows: [], cols: [] };
  // İpucu: parça hat silecek bir konuma girince kısa titreşim
  if (lines.rows.length + lines.cols.length > 0 && hoverPos && (hoverPos.r !== r || hoverPos.c !== c)) Haptics.buzz(10);
  hoverPos = { r, c, valid, lines };
}
function onDown(e) {
  Sfx.init();
  if (gameOver) return;
  const { x, y } = pos(e);
  if (y < trayY - cell * 0.3) return;
  const i = Math.max(0, Math.min(2, Math.floor(x / (W / 3))));
  if (!tray[i]) return;
  if (mode === "timed" && !timerStarted) { timerStarted = true; updateInfo(); }
  drag = { i, x, y, pointerType: e.pointerType, t: performance.now() };
  cv.setPointerCapture(e.pointerId);
  updateHover();
  fx("pick");
}
function onMove(e) {
  if (!drag) return;
  const { x, y } = pos(e);
  drag.x = x; drag.y = y;
  updateHover();
}
function onUp() {
  if (!drag) return;
  const d = drag, h = hoverPos, invalidSpot = dragOrigin().y < boardSize;
  drag = null; hoverPos = null;
  if (gameOver) return;
  if (h && h.valid) place(d.i, h.r, h.c);
  else invalidSpot ? fx("invalid") : Sfx.play("drop");
  syncUndo();
}

export function init() {
  cv.addEventListener("pointerdown", onDown);
  cv.addEventListener("pointermove", onMove);
  cv.addEventListener("pointerup", onUp);
  cv.addEventListener("pointercancel", () => { drag = null; hoverPos = null; syncUndo(); });
  window.addEventListener("resize", layout);
  // Arka plana geçerken süreli oyunun kalan süresini kaydet
  document.addEventListener("visibilitychange", () => { if (document.hidden && grid && !gameOver) saveGame(); });
  layout();
  if (!loadGame()) newGame();
  requestAnimationFrame(frame);
}

// Otomatik testler için (yalnızca ?debug ile window'a bağlanır)
export function saveNow() { if (grid && !gameOver) saveGame(); }
export const debug = {
  get tray() { return tray; }, get grid() { return grid; }, get cell() { return cell; },
  get level() { return level; }, get mode() { return mode; },
  get marks() { return marks; }, get got() { return got; }, get movesLeft() { return movesLeft; }, set movesLeft(v) { movesLeft = v; },
  winNow() { if (mode === "adventure" && !gameOver) endGame("win", 300); },
  get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; },
};
