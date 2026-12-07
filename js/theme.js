// Temalar, tema kilitleri ve blok çizimi
import { readJSON } from "./util.js";
import { t } from "./i18n.js";

export const THEMES = {
  gece: {
    style: "gloss",
    palette: ["#ff6b6b", "#ffb84d", "#7bd389", "#3ec6c1", "#4d9de0", "#9b6dff", "#ff7ac6"],
    css: { bg1: "#1b1f4a", bg2: "#2c2f6e", text: "#f3f4ff", muted: "#9aa0d6", accent: "#ffcf5a",
           btn: "rgba(255,255,255,0.08)", card1: "#2d3180", card2: "#1a1d52", glow: "rgba(155,109,255,0.5)" },
    board: "rgba(10,12,40,0.85)", cellA: "rgba(255,255,255,0.11)", cellB: "rgba(255,255,255,0.15)",
    popStroke: "rgba(20,10,50,0.75)", popText: "#fff", font: '"Segoe UI", system-ui, sans-serif',
  },
  seker: {
    style: "candy",
    palette: ["#ff6f91", "#ff9671", "#ffc75f", "#7fd8be", "#6ab7ff", "#b39cff", "#f78fd8"],
    css: { bg1: "#ffc8dd", bg2: "#fff0f6", text: "#6b2d5c", muted: "#b0709c", accent: "#ff5c8a",
           btn: "rgba(255,255,255,0.6)", card1: "#fff5fa", card2: "#ffd9e8", glow: "rgba(255,92,138,0.4)" },
    board: "rgba(255,255,255,0.6)", cellA: "rgba(255,120,170,0.20)", cellB: "rgba(255,120,170,0.28)",
    popStroke: "rgba(255,255,255,0.95)", popText: "#ff4f80", font: '"Segoe UI", system-ui, sans-serif',
  },
  orman: {
    style: "wood",
    palette: ["#c8553d", "#f2a541", "#8cb369", "#5b8e7d", "#4f7ca0", "#a2789c", "#e0c27c"],
    css: { bg1: "#24331f", bg2: "#4a5d3a", text: "#fbf3df", muted: "#bfc7a0", accent: "#f2d16b",
           btn: "rgba(255,240,200,0.1)", card1: "#5a4632", card2: "#3a2c1f", glow: "rgba(242,209,107,0.4)" },
    board: "rgba(48,33,20,0.88)", cellA: "rgba(255,230,180,0.12)", cellB: "rgba(255,230,180,0.17)",
    popStroke: "rgba(40,25,10,0.85)", popText: "#fff8e0", font: 'Georgia, "Segoe UI", serif',
  },
  neon: {
    style: "neon",
    palette: ["#ff2e88", "#ffe600", "#00ff9c", "#00e5ff", "#3d7bff", "#b84dff", "#ff7a00"],
    css: { bg1: "#05050d", bg2: "#17173a", text: "#e8f7ff", muted: "#7f8bbd", accent: "#00e5ff",
           btn: "rgba(0,229,255,0.1)", card1: "#16163a", card2: "#08081a", glow: "rgba(0,229,255,0.7)" },
    board: "rgba(0,0,0,0.65)", cellA: "rgba(120,140,255,0.13)", cellB: "rgba(120,140,255,0.19)",
    popStroke: "rgba(0,0,0,0.9)", popText: "#fff", font: '"Segoe UI", system-ui, sans-serif',
  },
  retro: {
    style: "pixel",
    palette: ["#e43b44", "#feae34", "#63c74d", "#2ce8f5", "#0099db", "#b55088", "#f77622"],
    css: { bg1: "#181425", bg2: "#262b44", text: "#ffffff", muted: "#8b9bb4", accent: "#feae34",
           btn: "rgba(255,255,255,0.08)", card1: "#3a4466", card2: "#262b44", glow: "rgba(254,174,52,0.4)",
           font: '"Courier New", Consolas, monospace' },
    board: "#0e0b18", cellA: "rgba(255,255,255,0.10)", cellB: "rgba(255,255,255,0.14)",
    popStroke: "#181425", popText: "#fff", font: '"Courier New", Consolas, monospace',
  },
};
for (const id in THEMES) Object.defineProperty(THEMES[id], "name", { get: () => t("theme." + id) });

/* ---------- Kilitler ---------- */
// Tema, toplam rozet sayısı bu eşiğe ulaşınca açılır
export const THEME_UNLOCK = { gece: 0, seker: 1, orman: 3, neon: 6, retro: 10 };
export let themeId = THEMES[localStorage.getItem("kk_theme")] ? localStorage.getItem("kk_theme") : "gece";
export let T = THEMES[themeId];

// Kilitler eklenmeden önce seçilmiş olan tema açık kalır
let owned = readJSON("kk_themes_owned", null);
if (!owned) { owned = [themeId]; localStorage.setItem("kk_themes_owned", JSON.stringify(owned)); }

export const isThemeUnlocked = (id, badgeCount) => badgeCount >= THEME_UNLOCK[id] || owned.includes(id);

export function applyTheme(id) {
  themeId = id; T = THEMES[id];
  localStorage.setItem("kk_theme", id);
  // Bir kez kullanılan tema, istatistikler sıfırlansa bile açık kalır
  if (!owned.includes(id)) { owned.push(id); localStorage.setItem("kk_themes_owned", JSON.stringify(owned)); }
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(T.css)) root.setProperty("--" + k, v);
  if (!T.css.font) root.setProperty("--font", '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif');
  document.querySelector('meta[name="theme-color"]').setAttribute("content", T.css.bg1);
}

/* ---------- Çizim yardımcıları ---------- */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
  return `rgb(${r},${g},${b})`;
}
export function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function rr(g, x, y, w, h, rad) {
  rad = Math.max(0, Math.min(rad, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

const BLOCK_STYLES = {
  gloss(g, x, y, s, col) {
    const pad = s * 0.04, rad = s * 0.18;
    const gr = g.createLinearGradient(x, y, x, y + s);
    gr.addColorStop(0, shade(col, 0.18)); gr.addColorStop(1, shade(col, -0.18));
    g.fillStyle = gr; rr(g, x + pad, y + pad, s - pad * 2, s - pad * 2, rad); g.fill();
    g.shadowBlur = 0;
    const ins = s * 0.16;
    const g2 = g.createLinearGradient(x, y + ins, x, y + s - ins);
    g2.addColorStop(0, shade(col, 0.32)); g2.addColorStop(1, shade(col, 0.02));
    g.fillStyle = g2; rr(g, x + ins, y + ins, s - ins * 2, s - ins * 2, rad * 0.6); g.fill();
    g.fillStyle = "rgba(255,255,255,0.35)";
    rr(g, x + ins + s * 0.04, y + ins + s * 0.04, s * 0.22, s * 0.08, s * 0.04); g.fill();
  },
  candy(g, x, y, s, col) {
    const pad = s * 0.05;
    const gr = g.createRadialGradient(x + s * 0.4, y + s * 0.35, s * 0.05, x + s / 2, y + s / 2, s * 0.7);
    gr.addColorStop(0, shade(col, 0.45)); gr.addColorStop(0.6, col); gr.addColorStop(1, shade(col, -0.15));
    g.fillStyle = gr; rr(g, x + pad, y + pad, s - pad * 2, s - pad * 2, s * 0.34); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = shade(col, -0.12); g.lineWidth = s * 0.035; g.stroke();
    g.fillStyle = "rgba(255,255,255,0.75)";
    g.beginPath(); g.ellipse(x + s * 0.34, y + s * 0.28, s * 0.14, s * 0.07, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + s * 0.58, y + s * 0.22, s * 0.035, 0, Math.PI * 2); g.fill();
  },
  neon(g, x, y, s, col) {
    const pad = s * 0.1, rad = s * 0.14;
    g.shadowColor = col; g.shadowBlur = Math.max(g.shadowBlur, s * 0.35);
    g.fillStyle = rgba(col, 0.22); rr(g, x + pad, y + pad, s - pad * 2, s - pad * 2, rad); g.fill();
    g.strokeStyle = col; g.lineWidth = s * 0.08; g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = s * 0.025;
    rr(g, x + pad, y + pad, s - pad * 2, s - pad * 2, rad); g.stroke();
  },
  wood(g, x, y, s, col) {
    const pad = s * 0.05, rad = s * 0.1;
    g.fillStyle = shade(col, -0.35); rr(g, x + pad, y + pad, s - pad * 2, s - pad * 2, rad); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = col; rr(g, x + pad, y + pad, s - pad * 2, s - pad * 2 - s * 0.09, rad); g.fill();
    g.strokeStyle = shade(col, -0.12); g.lineWidth = s * 0.025;
    for (let k = 0; k < 3; k++) {
      const yy = y + s * (0.3 + k * 0.17);
      g.beginPath(); g.moveTo(x + s * 0.18, yy);
      g.quadraticCurveTo(x + s * 0.5, yy + s * (k % 2 ? 0.06 : -0.06), x + s * 0.82, yy); g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x + pad + rad, y + pad + s * 0.03, s - pad * 2 - rad * 2, s * 0.05);
  },
  pixel(g, x, y, s, col) {
    const pad = Math.max(1, s * 0.04), b = s * 0.13;
    const X = x + pad, Y = y + pad, S = s - pad * 2;
    g.fillStyle = col; g.fillRect(X, Y, S, S);
    g.shadowBlur = 0;
    g.fillStyle = shade(col, 0.4); g.fillRect(X, Y, S, b); g.fillRect(X, Y, b, S);
    g.fillStyle = shade(col, -0.35); g.fillRect(X, Y + S - b, S, b); g.fillRect(X + S - b, Y, b, S);
    g.fillStyle = "rgba(255,255,255,0.8)"; g.fillRect(X + b * 1.4, Y + b * 1.4, b, b);
  },
};

// color: palet sırası (sayı) ya da doğrudan renk kodu
export function drawBlock(g, x, y, s, color, alpha = 1, glow = false, theme = T) {
  const col = typeof color === "string" ? color : theme.palette[color];
  g.save();
  g.globalAlpha = alpha;
  if (glow) { g.shadowColor = col; g.shadowBlur = s * 0.6; }
  BLOCK_STYLES[theme.style](g, x, y, s, col);
  g.restore();
}
