// @ts-check
// パネルの配置を計算する純粋な関数（docs/phase1-research.md 1章、docs/phase2-research.md 1・2章）。
(function (root) {
  /** プレーヤーが見つからない・画面外にあるときに使う、パネル上端の位置（画面の高さに対する割合） */
  const FALLBACK_TOP_RATIO = 0.4;
  /** パネルに最低限残したい高さ（px）。プレーヤーの下端がこれより下なら既定の位置にする */
  const MIN_PANEL_HEIGHT = 120;
  /** @type {Record<string, number>} */
  const MAX_HEIGHT_RATIO = { "50": 0.5, "40": 0.4 };

  /**
   * @typedef {{ mode: "bottom" | "side", top: number, lockScroll: boolean }} Layout
   */

  /**
   * @param {{
   *   viewportWidth: number,
   *   viewportHeight: number,
   *   playerBottom: number | null,
   *   headerBottom: number | null,
   *   maxHeight: "full" | "50" | "40",
   * }} input
   * @returns {Layout}
   */
  function computeLayout({ viewportWidth, viewportHeight, playerBottom, headerBottom, maxHeight }) {
    // 横向き：右側に重ねて表示する。ページのスクロールはロックしない。
    if (viewportWidth > viewportHeight) {
      const top = headerBottom !== null && headerBottom > 0 && headerBottom < viewportHeight / 2 ? Math.round(headerBottom) : 0;
      return { mode: "side", top, lockScroll: false };
    }

    // 縦向き：プレーヤーの下から画面の下端まで
    let top = Math.round(viewportHeight * FALLBACK_TOP_RATIO);
    if (playerBottom !== null && playerBottom > 0 && playerBottom < viewportHeight - MIN_PANEL_HEIGHT) {
      top = Math.round(playerBottom);
    }
    let lockScroll = true;
    const ratio = MAX_HEIGHT_RATIO[maxHeight];
    if (ratio !== undefined) {
      const limitedTop = Math.round(viewportHeight * (1 - ratio));
      if (limitedTop > top) {
        // 上限でパネルが下がり、間に本文が見えるので、ページのスクロールは残す
        top = limitedTop;
        lockScroll = false;
      }
    }
    return { mode: "bottom", top, lockScroll };
  }

  const api = { computeLayout };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    /** @type {any} */ (root).CVMY = /** @type {any} */ (root).CVMY || {};
    /** @type {any} */ (root).CVMY.layout = api;
  }
})(globalThis);
