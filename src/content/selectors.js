// @ts-check
// DOM セレクタはこのファイルにだけ書く（YouTube 側の変更に備えて1か所に集める）。
// 根拠：docs/phase1-research.md、docs/phase2-research.md
(function (root) {
  const selectors = Object.freeze({
    /** 上部のヘッダー。横向きのとき、パネルの上端をこの下端に合わせる。 */
    header: "#header-bar",
    /** プレーヤーの外枠。縦画面では position: fixed で画面上部に固定される。パネルの上端をこの下端に合わせる。 */
    playerContainer: "#player-container-id",
    /** プレーヤー本体。MAIN world で getPlayerResponse() を呼ぶ対象。 */
    moviePlayer: "#movie_player",
  });

  /** @type {any} */ (root).CVMY = /** @type {any} */ (root).CVMY || {};
  /** @type {any} */ (root).CVMY.selectors = selectors;
})(globalThis);
