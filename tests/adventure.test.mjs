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
    assert.ok(L.moves > 0 && L.target > 0);
    assert.ok(L.grid.flat().filter(v => v !== -1).length >= 6, `bölüm ${n} küplerle başlamalı`);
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
    const L = adventureLevel(n), res = solveLevel(L);
    report.push(`${n}:${L.type}:${res.won ? res.stars + "★ kalan " + res.moves : "✗ " + res.reason + " " + advProgress(L, res.s).join("/")}`);
    if (!res.won) fails.push(n);
  }
  if (process.env.ADV_REPORT) console.log(report.join("\n"));
  assert.deepEqual(fails, [], report.join("  "));
});
