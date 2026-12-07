// Macera bölümleri: belirlenimci mi, basit bir bot bile hepsini bitirebiliyor mu?
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  N, ADV_LEVELS, adventureLevel, adventureSet, advProgress, advDone, starsFor,
  canPlace, linesAfter, clearPoints, isEmpty, BOARD_CLEAR_BONUS,
} from "../js/core.js";

// Tek hamle ileriye bakan açgözlü bot: hat, taş ve tahta temizliğini öne alır, dağınıklıktan kaçınır
export function playLevel(n) {
  const L = adventureLevel(n);
  const grid = L.grid.map(r => r.slice());
  const s = { score: 0, lines: 0, gems: L.gems.slice() };
  let combo = 0, msc = 0, setIndex = 0, moves = L.moves, tray = [];
  while (moves > 0) {
    if (tray.every(p => !p)) tray = adventureSet(n, setIndex++, grid, L.f);
    let best = null;
    tray.forEach((p, i) => {
      if (!p) return;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!canPlace(grid, p.cells, r, c)) continue;
        const ln = linesAfter(grid, p.cells, r, c);
        const hit = new Set();
        ln.rows.forEach(rr => { for (let cc = 0; cc < N; cc++) hit.add(rr * N + cc); });
        ln.cols.forEach(cc => { for (let rr = 0; rr < N; rr++) hit.add(rr * N + cc); });
        const filledAfter = grid.flat().filter(v => v !== -1).length + p.cells.length - hit.size;
        let v = (ln.rows.length + ln.cols.length) * 100 + s.gems.filter(g => hit.has(g)).length * 160 - filledAfter * 2;
        if (filledAfter === 0) v += 300;
        // Taş bulunan satır/sütunları doldurmaya teşvik
        const put = new Set(p.cells.map(([a, b]) => (r + a) * N + c + b));
        for (const g of s.gems) {
          if (hit.has(g)) continue;
          const gr = Math.floor(g / N), gc = g % N;
          for (const k of put) if (Math.floor(k / N) === gr || k % N === gc) v += 6;
        }
        // Komşuluk: kenara ve dolu hücreye yaslanmak boşluk bırakmaz
        for (const [a, b] of p.cells) for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const y = r + a + da, x = c + b + db;
          if (y < 0 || x < 0 || y >= N || x >= N || grid[y][x] !== -1) v += 3;
        }
        if (!best || v > best.v) best = { v, i, r, c, ln, hit };
      }
    });
    if (!best) return { won: false, s, moves, reason: "yer yok" };
    const p = tray[best.i]; tray[best.i] = null; moves--;
    for (const [a, b] of p.cells) grid[best.r + a][best.c + b] = p.color;
    s.score += p.cells.length;
    const k = best.ln.rows.length + best.ln.cols.length;
    if (k) {
      combo++; msc = 0; s.score += clearPoints(k, combo); s.lines += k;
      for (const h of best.hit) grid[Math.floor(h / N)][h % N] = -1;
      s.gems = s.gems.filter(g => !best.hit.has(g));
      if (isEmpty(grid)) s.score += BOARD_CLEAR_BONUS;
    } else if (++msc >= 3) combo = 0;
    if (advDone(L, s)) return { won: true, s, moves, stars: starsFor(moves, L.moves) };
  }
  return { won: false, s, moves, reason: "hamle bitti" };
}

test("bölümler belirlenimci", () => {
  assert.deepEqual(adventureLevel(7), adventureLevel(7));
  const L = adventureLevel(2);
  assert.deepEqual(adventureSet(2, 0, L.grid, L.f), adventureSet(2, 0, L.grid, L.f));
});

test("taşlar dolu hücrelerde, başlangıç tahtasında dolu hat yok", () => {
  for (let n = 1; n <= ADV_LEVELS; n++) {
    const L = adventureLevel(n);
    assert.ok(L.moves > 0 && L.target > 0);
    for (const g of L.gems) assert.notEqual(L.grid[Math.floor(g / N)][g % N], -1);
    if (L.type === "gems" || L.type === "clear") assert.equal(L.target, L.gems.length);
    for (let r = 0; r < N; r++) assert.ok(L.grid[r].some(v => v === -1));
    for (let c = 0; c < N; c++) assert.ok(L.grid.some(row => row[c] === -1));
  }
});

test("ilerleme hesabı", () => {
  const L = adventureLevel(2); // taş bölümü
  assert.equal(L.type, "gems");
  assert.deepEqual(advProgress(L, { gems: L.gems.slice(1) }), [1, L.target]);
  assert.equal(advDone(L, { gems: [] }), true);
  assert.equal(starsFor(10, 20), 3);
  assert.equal(starsFor(3, 20), 2);
  assert.equal(starsFor(0, 20), 1);
});

test("bot her bölümü bitirebiliyor", () => {
  const fails = [], report = [];
  for (let n = 1; n <= ADV_LEVELS; n++) {
    const L = adventureLevel(n), res = playLevel(n);
    report.push(`${n}:${L.type}:${res.won ? res.stars + "★ kalan " + res.moves : "✗ " + res.reason + " " + advProgress(L, res.s).join("/")}`);
    if (!res.won) fails.push(n);
  }
  if (process.env.ADV_REPORT) console.log(report.join("\n"));
  assert.deepEqual(fails, [], report.join("  "));
});
