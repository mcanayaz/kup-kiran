// İstatistikler ve rozetler (yalnızca veri ve kurallar; ekranı ui.js çizer)
import { readJSON } from "./util.js";
import { todayStr, ADV_LEVELS } from "./core.js";
import * as adv from "./adventure.js";

export const STAT_DEFAULT = {
  games: 0, classicGames: 0, timedGames: 0, advGames: 0, totalScore: 0, lines: 0, blocks: 0, boardClears: 0,
  bestCombo: 0, bestMulti: 0, bestStreak: 0, dailyDates: [], themes: [],
};
export let stats = { ...STAT_DEFAULT, ...readJSON("kk_stats", {}) };
export let badges = readJSON("kk_badges", {}); // {id: "YYYY-AA-GG"}
const saveStats = () => localStorage.setItem("kk_stats", JSON.stringify(stats));

const prog = (cur, max) => () => [Math.min(cur(), max), max];
export const BADGES = [
  { id: "ilk_adim", icon: "🎮", name: "İlk Adım", desc: "İlk oyununu bitir", test: () => stats.games >= 1 },
  { id: "ilk_hat", icon: "💥", name: "Patlat!", desc: "İlk hattını sil", test: () => stats.lines >= 1 },
  { id: "ikili", icon: "✌️", name: "Çift Vuruş", desc: "Tek hamlede 2 hat sil", test: () => stats.bestMulti >= 2 },
  { id: "dortlu", icon: "🎆", name: "Dörtlü Patlama", desc: "Tek hamlede 4 hat sil", test: () => stats.bestMulti >= 4 },
  { id: "temiz", icon: "✨", name: "Tertemiz", desc: "Tahtayı tamamen temizle", test: () => stats.boardClears >= 1 },
  { id: "kombo5", icon: "🔗", name: "Kombo Ustası", desc: "x5 komboya ulaş", test: () => stats.bestCombo >= 5, progress: prog(() => stats.bestCombo, 5) },
  { id: "kombo10", icon: "⚡", name: "Durdurulamaz", desc: "x10 komboya ulaş", test: () => stats.bestCombo >= 10, progress: prog(() => stats.bestCombo, 10) },
  { id: "skor1k", icon: "🥉", name: "Binlik", desc: "Bir oyunda 1.000 puan", test: c => c.score >= 1000 },
  { id: "skor3k", icon: "🥈", name: "Üç Bin", desc: "Bir oyunda 3.000 puan", test: c => c.score >= 3000 },
  { id: "skor10k", icon: "🥇", name: "On Bin", desc: "Bir oyunda 10.000 puan", test: c => c.score >= 10000 },
  { id: "saf", icon: "🧘", name: "Saf Oyun", desc: "Klasikte geri almadan 1.000 puan", test: c => c.mode === "classic" && !c.usedUndo && c.score >= 1000 },
  { id: "hizli", icon: "⏱️", name: "Hızlı Eller", desc: "Süreli modda 500 puan", test: c => c.mode === "timed" && c.score >= 500 },
  { id: "zaman", icon: "⌛", name: "Zamana Karşı", desc: "Süreli modda 1.500 puan", test: c => c.mode === "timed" && c.score >= 1500 },
  { id: "hat100", icon: "🧱", name: "Yüz Hat", desc: "Toplam 100 hat sil", test: () => stats.lines >= 100, progress: prog(() => stats.lines, 100) },
  { id: "hat1000", icon: "🏗️", name: "Bin Hat", desc: "Toplam 1.000 hat sil", test: () => stats.lines >= 1000, progress: prog(() => stats.lines, 1000) },
  { id: "oyun25", icon: "🎯", name: "Müdavim", desc: "25 oyun bitir", test: () => stats.games >= 25, progress: prog(() => stats.games, 25) },
  { id: "gunluk1", icon: "📅", name: "Günün Oyuncusu", desc: "İlk günlük bulmacanı bitir", test: () => stats.dailyDates.length >= 1 },
  { id: "seri3", icon: "🔥", name: "Üç Gün", desc: "3 günlük seri yap", test: () => stats.bestStreak >= 3, progress: prog(() => stats.bestStreak, 3) },
  { id: "seri7", icon: "🏆", name: "Bir Hafta", desc: "7 günlük seri yap", test: () => stats.bestStreak >= 7, progress: prog(() => stats.bestStreak, 7) },
  { id: "macera1", icon: "🗺️", name: "Yola Çık", desc: "İlk macera bölümünü bitir", test: () => adv.completedCount() >= 1 },
  { id: "resim1", icon: "🖼️", name: "İlk Resim", desc: "Macerada bir resmi tamamla", test: () => adv.chapterDone(0) || adv.chapterDone(1) || adv.chapterDone(2) },
  { id: "yildiz45", icon: "⭐", name: "Yıldız Avcısı", desc: "Macerada 45 yıldız topla", test: () => adv.totalStars() >= 45, progress: prog(() => adv.totalStars(), 45) },
  { id: "macera_tum", icon: "👑", name: "Macera Ustası", desc: `${ADV_LEVELS} bölümün hepsini bitir`, test: () => adv.completedCount() >= ADV_LEVELS, progress: prog(() => adv.completedCount(), ADV_LEVELS) },
  { id: "kasif", icon: "🎨", name: "Kâşif", desc: "5 temanın hepsini dene", test: () => stats.themes.length >= 5, progress: prog(() => stats.themes.length, 5) },
];

let onUnlock = () => {};
export const setOnUnlock = fn => { onUnlock = fn; };
export const badgeCount = () => BADGES.filter(b => badges[b.id]).length;

// ctx: { score, mode, usedUndo }. usedUndo varsayılanı true: bilinmiyorsa "Saf Oyun" verilmez.
export function checkBadges(ctx = {}, silent = false) {
  const c = { score: 0, mode: "", usedUndo: true, ...ctx };
  const fresh = BADGES.filter(b => !badges[b.id] && b.test(c));
  if (!fresh.length) return;
  for (const b of fresh) badges[b.id] = todayStr();
  localStorage.setItem("kk_badges", JSON.stringify(badges));
  onUnlock(fresh, silent);
}

export function recordMove({ cells, n, combo, boardClear, score, mode, usedUndo }) {
  stats.blocks += cells;
  if (n > 0) {
    stats.lines += n;
    stats.bestMulti = Math.max(stats.bestMulti, n);
    stats.bestCombo = Math.max(stats.bestCombo, combo);
  }
  if (boardClear) stats.boardClears++;
  saveStats();
  checkBadges({ score, mode, usedUndo });
}

// Geri alınıp yeniden biten oyun iki kez sayılmaz: yalnızca skor farkı eklenir
export function recordGameEnd({ mode, score, gameId, dailyDate, streak, usedUndo }) {
  const rec = readJSON("kk_lastrec", null);
  if (rec && rec.id === gameId) {
    stats.totalScore += score - rec.score;
  } else {
    stats.games++;
    if (mode === "classic") stats.classicGames++;
    if (mode === "timed") stats.timedGames++;
    if (mode === "adventure") stats.advGames++;
    stats.totalScore += score;
  }
  if (mode === "daily" && !stats.dailyDates.includes(dailyDate)) stats.dailyDates = stats.dailyDates.concat(dailyDate).slice(-400);
  stats.bestStreak = Math.max(stats.bestStreak, streak);
  localStorage.setItem("kk_lastrec", JSON.stringify({ id: gameId, score }));
  saveStats();
  checkBadges({ score, mode, usedUndo });
}

export function noteTheme(id) {
  if (stats.themes.includes(id)) return;
  stats.themes = stats.themes.concat(id);
  saveStats();
  checkBadges();
}

export function resetProgress(currentTheme) {
  stats = { ...STAT_DEFAULT, dailyDates: [], themes: [currentTheme] };
  saveStats();
  badges = {};
  localStorage.setItem("kk_badges", "{}");
}
