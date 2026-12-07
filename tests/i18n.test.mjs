// Sözlük testi: iki dilde de aynı anahtarlar ve aynı {değişkenler} olmalı
import { test } from "node:test";
import assert from "node:assert/strict";
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.navigator ??= { language: "tr" };
const { _dicts } = await import("../js/i18n.js");

test("tr ve en sözlükleri aynı anahtarlara sahip", () => {
  assert.deepEqual(Object.keys(_dicts.en).sort(), Object.keys(_dicts.tr).sort());
});

test("değişken adları iki dilde aynı", () => {
  const vars = s => (s.match(/\{\w+\}/g) || []).sort().join(",");
  for (const k of Object.keys(_dicts.tr)) assert.equal(vars(_dicts.en[k]), vars(_dicts.tr[k]), k);
});
