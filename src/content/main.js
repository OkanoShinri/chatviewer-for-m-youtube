// @ts-check
// エントリーポイント（manifest で最後に読み込む）
(function (root) {
  /** @type {any} */
  const CVMY = /** @type {any} */ (root).CVMY;
  if (CVMY.started) return;
  CVMY.started = true;

  // Firefox は拡張機能のインストール・更新時に、開いているタブへもコンテンツスクリプトを入れ直す。
  // 前のインスタンスが作ったボタン・パネル（iframe ごと）は動かないまま残るので、先に片付ける。
  for (const el of document.querySelectorAll("#cvmy-panel, #cvmy-toggle")) el.remove();
  document.documentElement.classList.remove("cvmy-scroll-lock");

  const ui = new CVMY.panel.ChatUi();
  CVMY.settings.onChange((/** @type {any} */ settings) => ui.applySettings(settings));

  // 設定を読み込んでから遷移の監視を始める（自動で開く設定を最初の動画にも効かせるため）
  CVMY.settings.load().then((/** @type {any} */ settings) => {
    ui.applySettings(settings);
    CVMY.navigation.watch((/** @type {string} */ href) => {
      ui.setVideo(CVMY.video.extractVideoId(href));
    });
  });
})(globalThis);
