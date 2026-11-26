// @ts-check
const test = require("node:test");
const assert = require("node:assert/strict");
const { computeLayout } = require("../src/content/layout.js");

// エミュレータで実測した値（docs/phase1-research.md、docs/phase2-research.md）
const portrait = { viewportWidth: 414, viewportHeight: 786, playerBottom: 281, headerBottom: 48 };
const landscape = { viewportWidth: 875, viewportHeight: 273, playerBottom: 444, headerBottom: 48 };

test("縦向き・上限なし：プレーヤーの下端から。スクロールはロックする", () => {
  assert.deepEqual(computeLayout({ ...portrait, maxHeight: "full" }), { mode: "bottom", top: 281, lockScroll: true });
});

test("縦向き・上限 50%／40%：上端が下がり、スクロールはロックしない", () => {
  assert.deepEqual(computeLayout({ ...portrait, maxHeight: "50" }), { mode: "bottom", top: 393, lockScroll: false });
  assert.deepEqual(computeLayout({ ...portrait, maxHeight: "40" }), { mode: "bottom", top: 472, lockScroll: false });
});

test("縦向き・上限があっても、残りの領域がそれより狭ければプレーヤーの下端のまま", () => {
  const r = computeLayout({ ...portrait, playerBottom: 500, maxHeight: "50" });
  assert.deepEqual(r, { mode: "bottom", top: 500, lockScroll: true });
});

test("縦向き・プレーヤーが見つからない／画面外／大きすぎるときは画面の 40% の位置", () => {
  for (const playerBottom of [null, 0, -100, 700]) {
    assert.equal(computeLayout({ ...portrait, playerBottom, maxHeight: "full" }).top, Math.round(786 * 0.4));
  }
});

test("横向き：右側に重ね、上端はヘッダーの下端。スクロールはロックしない", () => {
  assert.deepEqual(computeLayout({ ...landscape, maxHeight: "full" }), { mode: "side", top: 48, lockScroll: false });
  assert.deepEqual(computeLayout({ ...landscape, maxHeight: "40" }), { mode: "side", top: 48, lockScroll: false });
  assert.equal(computeLayout({ ...landscape, headerBottom: null, maxHeight: "full" }).top, 0);
});
