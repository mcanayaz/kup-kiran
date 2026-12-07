// Macera bölümleri: belirlenimci mi, basit bir bot bile hepsini bitirebiliyor mu?
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  N, ADV_LEVELS, adventureLevel, adventureSet, advProgress, advDone, starsFor, solveLevel,
} from "../js/core.js";

test("bölümler belirlenimci", () => {
  assert.deepEqual(adventureLevel(7), adventureLevel(7));
  const L = adventureLevel(2);
  assert.deepEqual(adventureSet(L, 0, L.grid), adventureSet(L, 0, L.grid));
});

test("taşlar dolu hücrelerde, başlangıç tahtasında dolu hat yok", () => {
  for (let n = 1; n <= ADV_LEVELS; n++) {
    const L = adventureLevel(n);
    assert.ok(L.moves > 0 && Object.values(L.goal).every(t => t > 0));
    assert.ok(L.grid.flat().filter(v => v !== -1).length >= 6, `bölüm ${n} küplerle başlamalı`);
    L.marks.forEach((m, k) => { if (m) assert.notEqual(L.grid[Math.floor(k / N)][k % N], -1); });
    if (L.type === "clear") assert.equal(L.goal.r, L.marks.filter(m => m === "r").length);
    if (L.type === "collect") assert.ok(Object.keys(L.goal).length >= 2 && L.marks.some(Boolean));
    for (let r = 0; r < N; r++) assert.ok(L.grid[r].some(v => v === -1));
    for (let c = 0; c < N; c++) assert.ok(L.grid.some(row => row[c] === -1));
  }
});

test("taş görevinde parçalar da taş taşır", () => {
  const L = adventureLevel(2);
  assert.equal(L.type, "collect");
  let withGem = 0;
  for (let i = 0; i < 20; i++) for (const p of adventureSet(L, i, L.grid)) if (p.marks) {
    withGem++;
    assert.equal(p.marks.length, p.cells.length);
    assert.equal(p.marks.filter(Boolean).length, 1);
    assert.ok(p.marks.filter(Boolean).every(m => m in L.goal));
  }
  assert.ok(withGem > 10);
});

test("ilerleme hesabı", () => {
  const L = adventureLevel(2);
  const [d, s2] = advProgress(L, { score: 0, lines: 0, got: { d: 1 } });
  assert.deepEqual(d, { key: "d", cur: 1, target: L.goal.d });
  assert.equal(s2.cur, 0);
  assert.equal(advDone(L, { got: { d: 99, s: 99 } }), true);
  assert.equal(advDone(L, { got: { d: 99 } }), false);
  const M = { moves: 30, slack: 10 };
  assert.equal(starsFor(5, M), 3);
  assert.equal(starsFor(2, M), 2);
  assert.equal(starsFor(1, M), 1);
});

test("bot her bölümü bitirebiliyor", () => {
  const fails = [], report = [];
  for (let n = 1; n <= ADV_LEVELS; n++) {
    const L = adventureLevel(n), res = solveLevel(L);
    report.push(`${n}:${L.type}:${res.won ? res.stars + "★ kalan " + res.moves : "✗ " + res.reason}`);
    if (!res.won) fails.push(n);
  }
  if (process.env.ADV_REPORT) console.log(report.join("\n"));
  assert.deepEqual(fails, [], report.join("  "));
});
