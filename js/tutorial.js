// "Nasıl oynanır?" — 3 adımlı animasyonlu anlatım
import { shapeSize } from "./core.js";
import { T, drawBlock, rr } from "./theme.js";
import { Sfx } from "./audio.js";
import { $, lerp, easeInOut } from "./util.js";

const TUT_STEPS = [
  {
    title: "Sürükle ve bırak",
    text: "Alttaki parçalardan birini tutup tahtaya sürükle. Parçalar döndürülemez, göründüğü gibi yerleşir.",
    base: [[3, 0, 0], [3, 1, 0], [2, 0, 0], [3, 6, 4], [3, 7, 4], [2, 7, 4]],
    piece: { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: 5, to: [1, 3] },
    clear: [],
  },
  {
    title: "Satırı ya da sütunu doldur",
    text: "Dolan satır ve sütunlar patlar, puan kazanırsın. Aynı anda birden fazla hat silersen puan katlanır.",
    base: [[3, 0, 0], [3, 1, 1], [3, 2, 2], [3, 3, 3], [3, 4, 4], [3, 7, 6], [2, 0, 1], [2, 1, 1]],
    piece: { cells: [[0, 0], [0, 1]], color: 2, to: [3, 5] },
    clear: [3], popup: "+10",
  },
  {
    title: "Kombo yap, yer açık tut",
    text: "Üst üste silmeler kombo yapar. Hiçbir parça sığmayınca oyun biter. Süreli modda her silme sana zaman kazandırır.",
    base: [0, 1, 2, 3, 5, 6, 7].flatMap((c, i) => [[2, c, i % 7], [3, c, (i + 3) % 7]]).concat([[1, 0, 5]]),
    piece: { cells: [[0, 0], [1, 0]], color: 6, to: [2, 4] },
    clear: [2, 3], popup: "+40 Harika!",
  },
];
let tutStep = 0, tutRAF = 0, tutStart = 0;
const tutEl = $("tutorial");
const tutCv = $("tutCv"), tg = tutCv.getContext("2d");
const TW = 240, TH = 200, TC = 30; // demo: 8x4 tahta (30 px hücre) + tepsi alanı

function setupTutCanvas() {
  const d = window.devicePixelRatio || 1;
  tutCv.width = TW * d; tutCv.height = TH * d;
  tutCv.style.width = TW + "px"; tutCv.style.height = TH + "px";
  tg.setTransform(d, 0, 0, d, 0, 0);
}
const free = (st, r, c) => !st.base.some(([br, bc]) => br === r && bc === c);

function drawTut(t) {
  const st = TUT_STEPS[tutStep];
  const PLACE = 0.62, CL0 = 0.68, CL1 = 0.86;
  const px = T.style === "pixel";
  tg.clearRect(0, 0, TW, TH);
  tg.fillStyle = T.cellA; rr(tg, 40, 4 * TC + 12, TW - 80, TH - 4 * TC - 12, px ? 0 : 12); tg.fill();
  tg.fillStyle = T.board; rr(tg, 0, 0, TW, 4 * TC, px ? 0 : 10); tg.fill();
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
    tg.fillStyle = (r + c) % 2 ? T.cellA : T.cellB;
    rr(tg, c * TC + 2, r * TC + 2, TC - 4, TC - 4, px ? 0 : 5); tg.fill();
  }
  const { rows, cols } = shapeSize(st.piece.cells);
  const [tr, tc] = st.piece.to;
  const cleared = new Set(st.clear);
  const cells = st.base.map(([r, c, col]) => ({ r, c, col, piece: false }));
  if (t >= PLACE) st.piece.cells.forEach(([r, c]) => cells.push({ r: tr + r, c: tc + c, col: st.piece.color, piece: true }));

  for (const k of cells) {
    let s = TC, x = k.c * TC, y = k.r * TC;
    if (k.piece && t < PLACE + 0.06) { const sc = 1 + Math.sin(((t - PLACE) / 0.06) * Math.PI) * 0.12; x -= (s * sc - s) / 2; y -= (s * sc - s) / 2; s *= sc; }
    if (cleared.has(k.r) && t >= CL0) {
      const q = (t - CL0) / (CL1 - CL0);
      if (q >= 1) continue;
      const sc = 1 - q;
      drawBlock(tg, x + (TC - TC * sc) / 2, y + (TC - TC * sc) / 2, TC * sc, k.col);
      if (q < 0.4) { tg.globalAlpha = 1 - q / 0.4; tg.fillStyle = "#fff"; rr(tg, x + 2, y + 2, TC - 4, TC - 4, 5); tg.fill(); tg.globalAlpha = 1; }
      continue;
    }
    drawBlock(tg, x, y, s, k.col);
  }

  if (t < PLACE) {
    // Parça tepsiden tahtaya uçar, parmak izi peşinden gelir
    const k = easeInOut(Math.min(1, Math.max(0, (t - 0.12) / 0.45)));
    const s = lerp(16, TC, k);
    const sx = TW / 2, sy = 4 * TC + 40;
    const ex = tc * TC + (cols * TC) / 2, ey = tr * TC + (rows * TC) / 2;
    const cx = lerp(sx, ex, k), cy = lerp(sy, ey, k);
    if (k > 0 && k < 1) {
      for (const [r, c] of st.piece.cells)
        if (free(st, tr + r, tc + c)) drawBlock(tg, ex - (cols * TC) / 2 + c * TC, ey - (rows * TC) / 2 + r * TC, TC, st.piece.color, 0.25);
    }
    for (const [r, c] of st.piece.cells) drawBlock(tg, cx - (cols * s) / 2 + c * s, cy - (rows * s) / 2 + r * s, s, st.piece.color);
    tg.globalAlpha = t < 0.12 ? (t / 0.12) * 0.5 : 0.5;
    tg.fillStyle = "#fff";
    tg.beginPath(); tg.arc(cx, cy + (rows * s) / 2 + 18, 13, 0, Math.PI * 2); tg.fill();
    tg.globalAlpha = 1;
  }
  if (st.popup && t >= CL0 && t < 0.98) {
    const q = (t - CL0) / (0.98 - CL0);
    const yMid = (st.clear.reduce((a, r) => a + r, 0) / st.clear.length) * TC + TC / 2;
    tg.save();
    tg.globalAlpha = q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1;
    tg.font = `800 22px ${T.font}`; tg.textAlign = "center"; tg.textBaseline = "middle";
    tg.lineJoin = "round"; tg.lineWidth = 5; tg.strokeStyle = T.popStroke;
    tg.strokeText(st.popup, TW / 2, yMid - q * 24);
    tg.fillStyle = T.css.accent; tg.fillText(st.popup, TW / 2, yMid - q * 24);
    tg.restore();
  }
  tg.font = `600 12px ${T.font}`; tg.textAlign = "center"; tg.fillStyle = T.css.muted;
  if (t < 0.12) tg.fillText("parçayı tut", TW / 2, TH - 8);
}

function tutLoop(now) {
  drawTut(((now - tutStart) % 2800) / 2800);
  tutRAF = requestAnimationFrame(tutLoop);
}
function showTutStep(i) {
  tutStep = i;
  const st = TUT_STEPS[i];
  $("tutTitle").textContent = st.title;
  $("tutText").textContent = st.text;
  document.querySelectorAll("#tutDots span").forEach((d, k) => d.classList.toggle("on", k === i));
  $("tutNext").textContent = i === TUT_STEPS.length - 1 ? "Başla" : "İleri";
  tutStart = performance.now();
}
export function openTutorial() {
  setupTutCanvas();
  showTutStep(0);
  tutEl.classList.add("show");
  cancelAnimationFrame(tutRAF); tutRAF = requestAnimationFrame(tutLoop);
}
function closeTutorial() {
  tutEl.classList.remove("show");
  cancelAnimationFrame(tutRAF);
  localStorage.setItem("kk_tut_done", "1");
}
export function init() {
  $("tutNext").onclick = () => {
    Sfx.init(); Sfx.play("pick");
    if (tutStep < TUT_STEPS.length - 1) showTutStep(tutStep + 1); else closeTutorial();
  };
  $("tutSkip").onclick = () => { Sfx.init(); closeTutorial(); };
}
