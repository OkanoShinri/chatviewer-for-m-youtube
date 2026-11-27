// @ts-check
// エントリーポイント（manifest で最後に読み込む）
(function (root) {
  /** @type {any} */
  const CVMY = /** @type {any} */ (root).CVMY;
  if (CVMY.started) return;
  CVMY.started = true;

  // Firefox は拡張機能のインストール・更新時に、開いているタブへもコンテンツスクリプトを入れ直す。
  // 前のインスタンスはしばらく動き続けることがあり、遅れて終わった処理がパネルを作り直すこともある。
  // そこで、最後に起動したインスタンスだけが UI を持つ。<html> の属性に自分の ID を書き、
  // 他のインスタンスはこれを見て自分の UI を片付けて止まる（ChatUi.isOwner）。
  const OWNER_ATTR = "data-cvmy-owner";
  const instanceId = Math.random().toString(36).slice(2);
  document.documentElement.setAttribute(OWNER_ATTR, instanceId);
  const isOwner = () => document.documentElement.getAttribute(OWNER_ATTR) === instanceId;

  // 前のインスタンスが残したボタン・パネル（iframe ごと）を片付ける
  for (const el of document.querySelectorAll("#cvmy-panel, #cvmy-toggle")) el.remove();
  document.documentElement.classList.remove("cvmy-scroll-lock");
  const player = document.querySelector(CVMY.selectors.playerContainer);
  if (player instanceof HTMLElement && player.style.width) {
    // 横向きで縮めた幅（ChatUi.fitPlayer）を戻し、プレーヤーに動画の大きさを計算し直させる
    player.style.removeProperty("width");
    window.dispatchEvent(new Event("resize"));
  }

  const ui = new CVMY.panel.ChatUi(isOwner);
  /** @type {(() => void) | null} */
  let stopWatching = null;
  CVMY.settings.onChange((/** @type {any} */ settings) => {
    if (isOwner()) ui.applySettings(settings);
  });

  // 設定を読み込んでから遷移の監視を始める（自動で開く設定を最初の動画にも効かせるため）
  CVMY.settings.load().then((/** @type {any} */ settings) => {
    if (!isOwner()) return;
    ui.applySettings(settings);
    stopWatching = CVMY.navigation.watch((/** @type {string} */ href) => {
      if (!isOwner()) {
        // 新しいインスタンスに引き継いだので、監視も止める
        stopWatching?.();
        ui.retire();
        return;
      }
      ui.setVideo(CVMY.video.extractVideoId(href));
    });
  });
})(globalThis);
