// Saf oyun mantığı testleri: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  N, SHAPES, parseShape, normalize, rotate, shapeSize, emptyGrid, isEmpty, canPlace, canPlaceAnywhere, linesAfter,
  clearPoints, levelFor, levelFactor, shapeWeight, randomShape, randomSet, hashStr, mulberry32,
  dateStr, shiftDate, dayNumber, dailyStartGrid, dailySet, LEVEL_SCORES,
} from "../js/core.js";

const full = () => Array.from({ length: N }, () => Array(N).fill(0));
const key = cells => JSON.stringify([...cells].map(c => c.join(",")).sort());

test("şekiller normalize edilmiş ve tekrarsız", () => {
  assert.ok(SHAPES.length > 10);
  const seen = new Set();
  for (const s of SHAPES) {
    assert.equal(Math.min(...s.cells.map(c => c[0])), 0);
    assert.equal(Math.min(...s.cells.map(c => c[1])), 0);
    assert.ok(s.w > 0);
    const k = key(s.cells);
    assert.ok(!seen.has(k), "tekrar eden şekil: " + k);
    seen.add(k);
  }
});

test("parseShape, rotate ve shapeSize", () => {
  const L = parseShape(["X.", "X.", "XX"]);
  assert.deepEqual(shapeSize(L), { rows: 3, cols: 2 });
  const r = rotate(L);
  assert.deepEqual(shapeSize(r), { rows: 2, cols: 3 });
  assert.equal(key(rotate(rotate(rotate(rotate(L))))), key(L));
  assert.equal(key(normalize([[2, 3], [3, 3]])), key([[0, 0], [1, 0]]));
});

test("canPlace sınırları ve doluluğu kontrol eder", () => {
  const g = emptyGrid();
  const sq = [[0, 0], [0, 1], [1, 0], [1, 1]];
  assert.ok(canPlace(g, sq, 0, 0));
  assert.ok(canPlace(g, sq, N - 2, N - 2));
  assert.ok(!canPlace(g, sq, N - 1, 0));
  assert.ok(!canPlace(g, sq, -1, 0));
  g[1][1] = 3;
  assert.ok(!canPlace(g, sq, 0, 0));
  assert.ok(canPlaceAnywhere(g, sq));
  assert.ok(!canPlaceAnywhere(full(), [[0, 0]]));
});

test("linesAfter dolan satır ve sütunları bulur", () => {
  const g = emptyGrid();
  for (let c = 0; c < N - 1; c++) g[2][c] = 1;   // 2. satırda son hücre boş
  for (let r = 0; r < N; r++) if (r !== 2) g[r][N - 1] = 1; // son sütunda 2. satır boş
  assert.deepEqual(linesAfter(g, [[0, 0]], 2, N - 1), { rows: [2], cols: [N - 1] });
  assert.deepEqual(linesAfter(g, [[0, 0]], 0, 0), { rows: [], cols: [] });
  assert.ok(!isEmpty(g));
  assert.ok(isEmpty(emptyGrid()));
});

test("puanlama: çoklu silme ve kombo", () => {
  assert.equal(clearPoints(1, 1), 10);
  assert.equal(clearPoints(2, 1), 40);
  assert.equal(clearPoints(3, 1), 90);
  assert.equal(clearPoints(1, 3), 30);
  assert.equal(clearPoints(2, 2), 60);
});

test("seviye eşikleri", () => {
  assert.equal(levelFor(0), 0);
  assert.equal(levelFor(499), 0);
  assert.equal(levelFor(500), 1);
  assert.equal(levelFor(1500), 2);
  assert.equal(levelFor(99999), LEVEL_SCORES.length - 1);
  assert.equal(levelFactor(0), 0);
  assert.equal(levelFactor(LEVEL_SCORES.length - 1), 1);
});

test("zorluk: yüksek seviyede büyük parçalar sıklaşır", () => {
  const big = SHAPES.find(s => s.cells.length >= 5), small = SHAPES.find(s => s.cells.length <= 2);
  assert.equal(shapeWeight(big, 0), big.w);
  assert.ok(shapeWeight(big, 1) > big.w);
  assert.ok(shapeWeight(small, 1) < small.w);
  const avg = f => { const rand = mulberry32(42); let t = 0; for (let i = 0; i < 4000; i++) t += randomShape(rand, f).length; return t / 4000; };
  assert.ok(avg(1) > avg(0) + 0.2, `ortalama hücre: ${avg(0)} → ${avg(1)}`);
});

test("randomSet en az bir sığan parça verir", () => {
  const g = full();
  g[0][0] = -1; // yalnızca tek hücre boş
  const rand = mulberry32(7);
  let ok = 0;
  for (let i = 0; i < 50; i++) if (randomSet(g, 0, rand).some(p => canPlaceAnywhere(g, p.cells))) ok++;
  assert.ok(ok > 0);
  const set = randomSet(emptyGrid(), 0.5, rand);
  assert.equal(set.length, 3);
  for (const p of set) assert.ok(p.color >= 0 && p.color < 7);
});

test("tohumlu RNG ve tarih yardımcıları", () => {
  assert.equal(hashStr("abc"), hashStr("abc"));
  assert.notEqual(hashStr("abc"), hashStr("abd"));
  const a = mulberry32(1), b = mulberry32(1);
  for (let i = 0; i < 5; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
  assert.equal(dateStr(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(shiftDate("2026-03-01", -1), "2026-02-28");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(dayNumber("2026-12-01"), 1);
  assert.equal(dayNumber("2027-01-01"), 32);
});

test("günlük bulmaca belirlenimci ve satır içermez", () => {
  const d = "2026-12-04";
  assert.deepEqual(dailyStartGrid(d), dailyStartGrid(d));
  assert.deepEqual(dailySet(d, 0), dailySet(d, 0));
  assert.notDeepEqual(dailySet(d, 0), dailySet(d, 1));
  for (let i = 0; i < 30; i++) {
    const g = dailyStartGrid(shiftDate(d, i));
    const filled = g.flat().filter(v => v !== -1).length;
    assert.ok(filled >= 4, "başlangıçta blok var");
    for (let r = 0; r < N; r++) assert.ok(g[r].some(v => v === -1), "dolu satır olmamalı");
  }
});
