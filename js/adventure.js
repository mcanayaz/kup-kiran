// Macera ilerlemesi (bölüm yıldızları) ve resim albümü.
// İlerleme istatistik sıfırlamasından etkilenmez: rekorlar gibi ayrı anahtarda (kk_adv) tutulur.
import { readJSON } from "./util.js";
import { ADV_LEVELS, ADV_PER_PICTURE } from "./core.js";
import { t } from "./i18n.js";

// Her 10 bölüm bir resmi tamamlar. "." boş; diğer harfler renk tablosundan.
export const PICTURES = [
  {
    colors: { R: "#ff5d5d", W: "#f4f6ff", B: "#4d9de0", O: "#ff9f1c", Y: "#ffd93d" },
    art: [
      ".....RR.....",
      "....RWWR....",
      "....WWWW....",
      "...WWBBWW...",
      "...WBBBBW...",
      "...WWBBWW...",
      "...WWWWWW...",
      "..RWWWWWWR..",
      ".RRWWWWWWRR.",
      ".RR.WWWW.RR.",
      "....OYYO....",
      ".....OO.....",
    ],
  },
  {
    colors: { R: "#ff5d8f", Y: "#ffd93d", N: "#a0673a" },
    art: [
      "....RRRR....",
      "..RRYYYYRR..",
      ".RRYYRRYYRR.",
      ".RYYRRRRYYR.",
      "RRYYRRRRYYRR",
      "RRYYRRRRYYRR",
      ".RYYRRRRYYR.",
      "..RYYRRYYR..",
      "...RYYYYR...",
      "....N..N....",
      "....NNNN....",
      "....NNNN....",
    ],
  },
  {
    colors: { R: "#ff5d5d", W: "#f4f6ff", Y: "#ffd93d", G: "#8d99ae", B: "#4d9de0" },
    art: [
      ".....YY.....",
      "....YYYY....",
      "....GGGG....",
      "....RRRR....",
      "....WWWW....",
      "....RRRR....",
      "...WWWWWW...",
      "...RRRRRR...",
      "...WWWWWW...",
      "..RRRRRRRR..",
      "BBGGGGGGGGBB",
      "BBBBBBBBBBBB",
    ],
  },
  {
    colors: { W: "#f4f6ff", R: "#ff5d5d", N: "#a0673a", B: "#4d9de0", L: "#8fd3ff" },
    art: [
      ".....W......",
      ".....WW.....",
      ".....WWW....",
      "....RWWWW...",
      "...RRWWWWW..",
      "..RRRWWWWWW.",
      ".....N......",
      "NNNNNNNNNNN.",
      ".NNNNNNNNN..",
      "..NNNNNNN...",
      "BBBBBBBBBBBB",
      ".LL..LL..LL.",
    ],
  },
  {
    colors: { G: "#3fae5a", L: "#7be08f", R: "#ff5d5d", N: "#a0673a" },
    art: [
      "....GGGG....",
      "..GGGGGGGG..",
      ".GGLGGGGLGG.",
      "GGGGGGRGGGGG",
      "GGRGGGGGGLGG",
      "GLGGGGGGGGRG",
      ".GGGGLGGGGG.",
      "..GGGGGGGG..",
      ".....NN.....",
      ".....NN.....",
      "....NNNN....",
      ".LLLLLLLLLL.",
    ],
  },
  {
    colors: { F: "#5c5f73", R: "#ff5d5d", G: "#aab2c8", D: "#3a3f6b", N: "#a0673a", E: "#5fcf7a" },
    art: [
      ".....FR.....",
      ".....FRR....",
      "G.G..F...G.G",
      "GGG.GGGG.GGG",
      "GDG.GDDG.GDG",
      "GGGGGGGGGGGG",
      "GGGDGGGGDGGG",
      "GGGGGGGGGGGG",
      "GGGGNNNNGGGG",
      "GGGNNNNNNGGG",
      "GGGNNNNNNGGG",
      "EEEEEEEEEEEE",
    ],
  },
];
PICTURES.forEach((p, i) => Object.defineProperty(p, "name", { get: () => t("pic." + i) }));

let stars = readJSON("kk_adv", {}); // { bölümNo: 1..3 }
const save = () => localStorage.setItem("kk_adv", JSON.stringify(stars));

export const starsOf = n => stars[n] || 0;
export const completedCount = () => Object.keys(stars).length;
export const totalStars = () => Object.values(stars).reduce((a, b) => a + b, 0);
// Oynanabilecek en yüksek bölüm: bitmemiş ilk bölüm (hepsi bittiyse son bölüm)
export function nextLevel() {
  let n = 1;
  while (stars[n] && n < ADV_LEVELS) n++;
  return n;
}
export const isUnlocked = n => n >= 1 && n <= ADV_LEVELS && (n === 1 || !!stars[n - 1] || !!stars[n]);
export const chapterOf = n => Math.floor((n - 1) / ADV_PER_PICTURE);
export const chapterDone = ch => {
  for (let k = 1; k <= ADV_PER_PICTURE; k++) if (!stars[ch * ADV_PER_PICTURE + k]) return false;
  return true;
};

// Sonucu kaydeder; daha iyi yıldız eskisinin yerine geçer
export function recordStars(n, s) {
  const first = !stars[n];
  const wasDone = chapterDone(chapterOf(n));
  if (s > (stars[n] || 0)) { stars[n] = s; save(); }
  return { first, pictureCompleted: !wasDone && chapterDone(chapterOf(n)) };
}

// Resim pikselleri aşağıdan yukarı 10 parçaya bölünür; her biten bölüm bir parçayı açar
export function picturePixels(ch) {
  const pic = PICTURES[ch], px = [];
  pic.art.forEach((row, y) => [...row].forEach((ch2, x) => { if (ch2 !== ".") px.push({ x, y, color: pic.colors[ch2] }); }));
  px.sort((a, b) => b.y - a.y || a.x - b.x);
  px.forEach((p, i) => {
    p.chunk = Math.floor((i * ADV_PER_PICTURE) / px.length);
    p.shown = !!stars[ch * ADV_PER_PICTURE + p.chunk + 1];
  });
  return px;
}
