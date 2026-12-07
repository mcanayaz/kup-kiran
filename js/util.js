// Küçük ortak yardımcılar
export const $ = id => document.getElementById(id);
export function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
import { locale } from "./i18n.js";
export const fmtN = v => Number(v).toLocaleString(locale);
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp01 = k => Math.max(0, Math.min(1, k));
export const easeInOut = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
