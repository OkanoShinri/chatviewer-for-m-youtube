// @ts-check
const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULTS, normalize } = require("../src/content/settings.js");

test("既定値：自動で開くは OFF、ボタンは右下、高さは上限なし", () => {
  assert.deepEqual(DEFAULTS, { autoOpen: false, buttonPosition: "right", maxHeight: "full" });
  assert.deepEqual(normalize({}), DEFAULTS);
  assert.deepEqual(normalize(undefined), DEFAULTS);
  assert.deepEqual(normalize(null), DEFAULTS);
});

test("正しい値はそのまま使う", () => {
  assert.deepEqual(normalize({ autoOpen: true, buttonPosition: "left", maxHeight: "40" }), {
    autoOpen: true,
    buttonPosition: "left",
    maxHeight: "40",
  });
  assert.equal(normalize({ maxHeight: "50" }).maxHeight, "50");
});

test("不正な値は既定値に戻す", () => {
  assert.deepEqual(normalize({ autoOpen: "yes", buttonPosition: "top", maxHeight: 50, extra: 1 }), DEFAULTS);
});
