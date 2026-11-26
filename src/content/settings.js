// @ts-check
// 設定（storage.local）の既定値・検証・読み書き。コンテンツスクリプトとオプション画面の両方で読み込む。
// 仕様：docs/phase2-research.md 2章
(function (root) {
  /**
   * @typedef {{ autoOpen: boolean, buttonPosition: "right" | "left", maxHeight: "full" | "50" | "40" }} Settings
   */

  /** @type {Readonly<Settings>} */
  const DEFAULTS = Object.freeze({ autoOpen: false, buttonPosition: "right", maxHeight: "full" });

  const BUTTON_POSITIONS = ["right", "left"];
  const MAX_HEIGHTS = ["full", "50", "40"];

  /**
   * 保存されていた値を検証し、不正な値や欠けている値は既定値で補う。
   * @param {unknown} raw
   * @returns {Settings}
   */
  function normalize(raw) {
    /** @type {Record<string, unknown>} */
    const r = raw && typeof raw === "object" ? /** @type {any} */ (raw) : {};
    return {
      autoOpen: typeof r.autoOpen === "boolean" ? r.autoOpen : DEFAULTS.autoOpen,
      buttonPosition: /** @type {Settings["buttonPosition"]} */ (
        BUTTON_POSITIONS.includes(/** @type {string} */ (r.buttonPosition)) ? r.buttonPosition : DEFAULTS.buttonPosition
      ),
      maxHeight: /** @type {Settings["maxHeight"]} */ (
        MAX_HEIGHTS.includes(/** @type {string} */ (r.maxHeight)) ? r.maxHeight : DEFAULTS.maxHeight
      ),
    };
  }

  // ---- ここから下は拡張機能の API に依存する（テストの対象外） ----

  function storageApi() {
    /** @type {any} */
    const ext = /** @type {any} */ (root).browser ?? /** @type {any} */ (root).chrome;
    return ext.storage;
  }

  /** @returns {Promise<Settings>} */
  async function load() {
    try {
      return normalize(await storageApi().local.get(Object.keys(DEFAULTS)));
    } catch {
      return { ...DEFAULTS };
    }
  }

  /**
   * @param {Partial<Settings>} values
   * @returns {Promise<void>}
   */
  async function save(values) {
    await storageApi().local.set(values);
  }

  /**
   * 設定が変わるたびに、新しい設定で callback を呼ぶ。
   * @param {(settings: Settings) => void} callback
   */
  function onChange(callback) {
    storageApi().onChanged.addListener((/** @type {unknown} */ _changes, /** @type {string} */ area) => {
      if (area === "local") load().then(callback);
    });
  }

  const api = { DEFAULTS, normalize, load, save, onChange };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    /** @type {any} */ (root).CVMY = /** @type {any} */ (root).CVMY || {};
    /** @type {any} */ (root).CVMY.settings = api;
  }
})(globalThis);
