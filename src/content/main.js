// @ts-check
// エントリーポイント（manifest で最後に読み込む）
(function (root) {
  /** @type {any} */
  const CVMY = /** @type {any} */ (root).CVMY;
  if (CVMY.started) return;
  CVMY.started = true;

  const ui = new CVMY.panel.ChatUi();
  CVMY.navigation.watch((/** @type {string} */ href) => {
    ui.setVideo(CVMY.video.extractVideoId(href));
  });
})(globalThis);
