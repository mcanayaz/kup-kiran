// Saf oyun mantığı: DOM ve localStorage kullanmaz, Node testlerinden de içe aktarılır.

export const N = 8;        // tahta boyutu (N x N)
export const COLORS = 7;   // palet renk sayısı

/* ---------- Parçalar ---------- */
// X = dolu. w = görülme ağırlığı. Döndürülmüş hâller otomatik üretilir.
const BASE_SHAPES = [
  { g: ["X"], w: 2 },
  { g: ["XX"], w: 3 },
  { g: ["XXX"], w: 3 },
  { g: ["XXXX"], w: 2 },
  { g: ["XXXXX"], w: 1 },
  { g: ["XX", "XX"], w: 3 },
  { g: ["XXX", "XXX", "XXX"], w: 1 },
  { g: ["XX", "X."], w: 3 },
  { g: ["XXX", "X..", "X.."], w: 1 },
  { g: ["X.", "X.", "XX"], w: 2 },
  { g: [".X", ".X", "XX"], w: 2 },
  { g: ["XXX", ".X."], w: 2 },
  { g: [".XX", "XX."], w: 1 },
  { g: ["XX.", ".XX"], w: 1 },
  { g: ["XX", "XX", "XX"], w: 1 },
];

export function parseShape(g) {
  const cells = [];
  g.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === "X") cells.push([r, c]); }));
  return cells;
}
export function normalize(cells) {
  const minR = Math.min(...cells.map(p => p[0])), minC = Math.min(...cells.map(p => p[1]));
  return cells.map(([r, c]) => [r - minR, c - minC]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
export function rotate(cells) { return normalize(cells.map(([r, c]) => [c, -r])); }

export const SHAPES = [];
for (const s of BASE_SHAPES) {
  let cur = normalize(parseShape(s.g));
  const seen = new Set(), variants = [];
  for (let i = 0; i < 4; i++) {
    const key = JSON.stringify(cur);
    if (!seen.has(key)) { seen.add(key); variants.push(cur); }
    cur = rotate(cur);
  }
  for (const v of variants) SHAPES.push({ cells: v, w: s.w / variants.length });
}
export const TOTAL_W = SHAPES.reduce((a, s) => a + s.w, 0);

export function shapeSize(cells) {
  return { rows: Math.max(...cells.map(p => p[0])) + 1, cols: Math.max(...cells.map(p => p[1])) + 1 };
}

/* ---------- Zorluk ---------- */
// Seviye skorla yükselir; yüksek seviyede büyük parçalar (5+ hücre) sıklaşır, küçükler (1-2 hücre) azalır.
export const LEVEL_SCORES = [0, 500, 1500, 3000, 5000];
export function levelFor(score) {
  let l = 0;
  LEVEL_SCORES.forEach((s, i) => { if (score >= s) l = i; });
  return l;
}
export const levelFactor = l => l / (LEVEL_SCORES.length - 1); // 0..1
export function shapeWeight(s, f) {
  if (!f) return s.w;
  if (s.cells.length >= 5) return s.w * (1 + 1.5 * f);
  if (s.cells.length <= 2) return s.w * (1 - 0.5 * f);
  return s.w;
}
// f = 0 iken eski algoritmayla birebir aynı sonucu verir (günlük bulmacalar değişmesin diye)
export function randomShape(rand = Math.random, f = 0) {
  const total = f ? SHAPES.reduce((a, s) => a + shapeWeight(s, f), 0) : TOTAL_W;
  let r = rand() * total;
  for (const s of SHAPES) { r -= shapeWeight(s, f); if (r <= 0) return s.cells; }
  return SHAPES[0].cells;
}
export function makePiece(rand = Math.random, f = 0) {
  return { cells: randomShape(rand, f), color: Math.floor(rand() * COLORS) };
}

/* ---------- Tahta ---------- */
export const emptyGrid = () => Array.from({ length: N }, () => Array(N).fill(-1));
export const isEmpty = grid => grid.every(row => row.every(v => v === -1));

export function canPlace(grid, cells, r0, c0) {
  for (const [r, c] of cells) {
    const rr = r0 + r, cc = c0 + c;
    if (rr < 0 || cc < 0 || rr >= N || cc >= N || grid[rr][cc] !== -1) return false;
  }
  return true;
}
export function canPlaceAnywhere(grid, cells) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(grid, cells, r, c)) return true;
  return false;
}
// Parça (r0,c0)'a konursa dolacak satır ve sütunlar
export function linesAfter(grid, cells, r0, c0) {
  const filled = new Set(cells.map(([r, c]) => (r0 + r) * N + (c0 + c)));
  const isFull = (r, c) => grid[r][c] !== -1 || filled.has(r * N + c);
  const rows = [], cols = [];
  for (let r = 0; r < N; r++) { let ok = true; for (let c = 0; c < N; c++) if (!isFull(r, c)) { ok = false; break; } if (ok) rows.push(r); }
  for (let c = 0; c < N; c++) { let ok = true; for (let r = 0; r < N; r++) if (!isFull(r, c)) { ok = false; break; } if (ok) cols.push(c); }
  return { rows, cols };
}

/* ---------- Puan ---------- */
export const BOARD_CLEAR_BONUS = 300;
export function clearPoints(n, combo) {
  return n * 10 * n + (combo > 1 ? (combo - 1) * 10 * n : 0);
}

/* ---------- Parça setleri ---------- */
// Klasik/süreli: en az bir parçanın sığmasını dener
export function randomSet(grid, f = 0, rand = Math.random) {
  for (let tries = 0; tries < 30; tries++) {
    const set = [makePiece(rand, f), makePiece(rand, f), makePiece(rand, f)];
    if (set.some(p => canPlaceAnywhere(grid, p.cells))) return set;
  }
  return [makePiece(rand, f), makePiece(rand, f), makePiece(rand, f)];
}

/* ---------- Tohumlu rastgelelik ve tarih ---------- */
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const DAILY_EPOCH = Date.UTC(2026, 11, 1); // Günlük #1 = 1 Aralık 2026
export function dateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const todayStr = () => dateStr(new Date());
export function shiftDate(ds, days) { const [y, m, d] = ds.split("-").map(Number); return dateStr(new Date(y, m - 1, d + days)); }
export function dayNumber(ds) { const [y, m, d] = ds.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - DAILY_EPOCH) / 864e5) + 1; }

/* ---------- Günlük bulmaca ---------- */
// Aynı tarih herkes için aynı başlangıç tahtasını ve aynı set sırasını verir
export function dailyStartGrid(date) {
  return scatterShapes(emptyGrid(), mulberry32(hashStr(date + ":board")), 4);
}
// Tahtaya hat tamamlamayan küçük (2-4 hücre) şekiller serpiştirir
function scatterShapes(grid, rand, count) {
  const small = SHAPES.filter(s => s.cells.length >= 2 && s.cells.length <= 4);
  let placed = 0, tries = 0;
  while (placed < count && tries++ < 300 * count) {
    const sh = small[Math.floor(rand() * small.length)].cells, col = Math.floor(rand() * COLORS);
    const r0 = Math.floor(rand() * N), c0 = Math.floor(rand() * N);
    if (!canPlace(grid, sh, r0, c0)) continue;
    const L = linesAfter(grid, sh, r0, c0);
    if (L.rows.length || L.cols.length) continue;
    for (const [a, b] of sh) grid[r0 + a][c0 + b] = col;
    placed++;
  }
  return grid;
}
export function dailySet(date, index) {
  const rand = mulberry32(hashStr(date + ":set:" + index));
  return [makePiece(rand), makePiece(rand), makePiece(rand)];
}

/* ---------- Macera ---------- */
// Her bölüm sabit tohumdan üretilir: aynı bölüm herkes için aynı tahtayla ve aynı parçalarla başlar.
// Tahta her bölümde rastgele dağılmış küplerle başlar; oyuncu bunların arasına yerleştirir.
// Görevler (L.goal):  { score }  puana ulaş · { lines }  hat sil
//   { d, s, h }  taş topla: 💎 elmas, ⭐ yıldız, ❤️ kalp. Taşlar tahtada ve tepsideki parçaların üstünde gelir;
//                taşlı küp bir hat silinirken patlarsa taş toplanır.
//   { r }        kaya kır: başlangıçtaki kayalı küplerin hepsini sil.
export const ADV_LEVELS = 60;
export const ADV_PER_PICTURE = 10;
export const GEM_KINDS = ["d", "s", "h"];
const ADV_PATTERN = ["score", "collect", "lines", "collect", "clear"];

// Bölüm, açgözlü bot onu bitirebilene kadar farklı dizilişlerle (varyant) yeniden üretilir:
// böylece her bölümün çözülebilir olması üretim sırasında garanti edilir.
// Hamle sınırı da bottan ölçülür: botun harcadığı hamle + küçük bir pay (ileri bölümlerde azalır).
// Pay cömert tutulur (oyuncular bottan daha temkinli oynar): botun hamlesinin %45'i + 3, ileri bölümlerde %25'e iner.
// Yıldızlar paya göre verilir: payın yarısı kalırsa 3, beşte biri kalırsa 2 yıldız.
const MOVE_CAP = 90;
const slackFor = (tier, used) => 3 + Math.round(used * (0.45 - 0.02 * Math.min(tier, 10)));
const levelCache = new Map();
export function adventureLevel(n) {
  if (levelCache.has(n)) return levelCache.get(n);
  let L;
  for (let v = 0; v < 80; v++) {
    L = buildLevel(n, v);
    const res = solveLevel(L);
    if (!res.won) continue;
    const used = MOVE_CAP - res.moves;
    L.botMoves = used;
    L.slack = slackFor(Math.floor((n - 1) / 5), used);
    L.moves = used + L.slack;
    break;
  }
  levelCache.set(n, L);
  return L;
}
const filledCells = grid => { const out = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] !== -1) out.push(r * N + c); return out; };
function buildLevel(n, v) {
  const key = v ? `macera:${n}v${v}` : `macera:${n}`;
  const rand = mulberry32(hashStr(key));
  const t5 = Math.floor((n - 1) / 5);                   // her 5 bölümde zorlaşır
  const tier = t5 <= 5 ? t5 : 5 + (t5 - 5) * 0.5;       // 30. bölümden sonra artış yavaşlar
  const type = ADV_PATTERN[(n - 1) % 5];
  const f = Math.min(0.85, 0.1 + tier * 0.15);             // büyük parça sıklığı
  const grid = scatterShapes(emptyGrid(), rand, (type === "clear" ? 3 : type === "collect" ? 4 : 5) + Math.floor(Math.min(tier, 6) * 0.7));
  const marks = Array(N * N).fill(null);
  let goal;
  if (type === "score") goal = { score: 250 + Math.round(tier * 100) };
  else if (type === "lines") goal = { lines: 7 + Math.round(tier * 2) };
  else if (type === "collect") {
    const kinds = GEM_KINDS.slice(0, tier >= 2 ? 3 : 2), per = Math.round(tier >= 2 ? 3 + tier : 4 + tier);
    goal = Object.fromEntries(kinds.map(k => [k, per]));
    // Başlangıç taşları: dolu hücrelerin yarısı kadar, türler sırayla
    const cells = filledCells(grid);
    const want = Math.ceil(cells.length / 2);
    for (let i = 0; i < want; i++) marks[cells.splice(Math.floor(rand() * cells.length), 1)[0]] = kinds[i % kinds.length];
  } else {
    const cells = filledCells(grid);
    for (const k of cells) marks[k] = "r";
    goal = { r: cells.length };
  }
  return { n, key, type, goal, moves: MOVE_CAP, grid, marks, f };
}
// Parça seti; taş görevinde parçaların bir kısmı üstünde taşla gelir (p.marks: hücre başına tür ya da null)
export function adventureSet(L, index, grid) {
  const set = randomSet(grid, L.f, mulberry32(hashStr(`${L.key}:set:${index}`)));
  if (L.type !== "collect") return set;
  const rand = mulberry32(hashStr(`${L.key}:gem:${index}`)), kinds = Object.keys(L.goal);
  for (const p of set) {
    if (rand() >= 0.55) continue;
    p.marks = p.cells.map(() => null);
    p.marks[Math.floor(rand() * p.cells.length)] = kinds[Math.floor(rand() * kinds.length)];
  }
  return set;
}
// s: { score, lines, got: { tür: adet } } → [{ key, cur, target }]
export function advProgress(L, s) {
  return Object.entries(L.goal).map(([key, target]) => {
    const cur = key === "score" ? s.score : key === "lines" ? s.lines : (s.got[key] || 0);
    return { key, cur: Math.min(cur, target), target };
  });
}
export const advDone = (L, s) => advProgress(L, s).every(g => g.cur >= g.target);
// Kalan hamle oranına göre 1-3 yıldız
export function starsFor(movesLeft, L) {
  const slack = L.slack ?? L.moves * 0.3;
  return movesLeft >= slack * 0.5 ? 3 : movesLeft >= slack * 0.2 ? 2 : 1;
}

// Tek hamle ileriye bakan açgözlü bot: hat ve gereken taşları öne alır, dağınıklıktan kaçınır.
// Bölüm üretiminde çözülebilirlik denetimi için kullanılır (oyuncu bundan daha iyi oynayabilir).
export function solveLevel(L) {
  const grid = L.grid.map(r => r.slice()), marks = L.marks.slice();
  const s = { score: 0, lines: 0, got: {} };
  const need = k => k in L.goal && (s.got[k] || 0) < L.goal[k];
  let combo = 0, msc = 0, setIndex = 0, moves = L.moves, tray = [];
  while (moves > 0) {
    if (tray.every(p => !p)) tray = adventureSet(L, setIndex++, grid);
    let best = null;
    const filledNow = grid.flat().filter(v => v !== -1).length;
    tray.forEach((p, i) => {
      if (!p) return;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!canPlace(grid, p.cells, r, c)) continue;
        const ln = linesAfter(grid, p.cells, r, c);
        const hit = new Set();
        ln.rows.forEach(rr => { for (let cc = 0; cc < N; cc++) hit.add(rr * N + cc); });
        ln.cols.forEach(cc => { for (let rr = 0; rr < N; rr++) hit.add(rr * N + cc); });
        const put = p.cells.map(([a, b]) => (r + a) * N + c + b);
        const filledAfter = filledNow + p.cells.length - hit.size;
        let v = (ln.rows.length + ln.cols.length) * 100 - filledAfter * 2;
        for (const h of hit) { const j = put.indexOf(h); const m = j >= 0 ? p.marks?.[j] : marks[h]; if (m && need(m)) v += 160; }
        // Gereken taşların satır/sütununu doldurmaya teşvik
        for (let g = 0; g < N * N; g++) {
          if (!marks[g] || !need(marks[g]) || hit.has(g)) continue;
          const gr = Math.floor(g / N), gc = g % N;
          for (const k of put) if (Math.floor(k / N) === gr || k % N === gc) v += 6;
        }
        for (const [a, b] of p.cells) for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const y = r + a + da, x = c + b + db;
          if (y < 0 || x < 0 || y >= N || x >= N || grid[y][x] !== -1) v += 3;
        }
        if (!best || v > best.v) best = { v, i, r, c, ln, hit };
      }
    });
    if (!best) return { won: false, s, moves, reason: "yer yok" };
    const p = tray[best.i]; tray[best.i] = null; moves--;
    p.cells.forEach(([a, b], j) => { grid[best.r + a][best.c + b] = p.color; marks[(best.r + a) * N + best.c + b] = p.marks?.[j] || null; });
    s.score += p.cells.length;
    const k = best.ln.rows.length + best.ln.cols.length;
    if (k) {
      combo++; msc = 0; s.score += clearPoints(k, combo); s.lines += k;
      for (const h of best.hit) {
        grid[Math.floor(h / N)][h % N] = -1;
        if (marks[h]) { s.got[marks[h]] = (s.got[marks[h]] || 0) + 1; marks[h] = null; }
      }
      if (isEmpty(grid)) s.score += BOARD_CLEAR_BONUS;
    } else if (++msc >= 3) combo = 0;
    if (advDone(L, s)) return { won: true, s, moves, stars: starsFor(moves, L) };
  }
  return { won: false, s, moves, reason: "hamle bitti" };
}
