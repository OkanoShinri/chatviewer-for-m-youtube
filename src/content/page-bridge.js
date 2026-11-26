// @ts-check
// ページの MAIN world で動くブリッジ。プレーヤー API から動画の情報を読み、isolated world に返す。
// やり取りは document 上の CustomEvent で行い、detail は JSON 文字列に限る（Firefox の Xray 越しでも読めるように）。
// このスクリプトはページから何も受け取らず、ページの状態を変えない。
(() => {
  const REQUEST = "cvmy-request-video-info";
  const RESPONSE = "cvmy-video-info";

  document.addEventListener(REQUEST, (event) => {
    /** @type {null | {videoId: string, isLive: boolean, isLiveContent: boolean, isUpcoming: boolean}} */
    let info = null;
    try {
      const req = JSON.parse(String(/** @type {CustomEvent} */ (event).detail));
      const selector = typeof req.selector === "string" ? req.selector : "";
      /** @type {any} */
      const player = selector ? document.querySelector(selector) : null;
      const details = player && typeof player.getPlayerResponse === "function"
        ? player.getPlayerResponse()?.videoDetails
        : null;
      if (details && typeof details.videoId === "string") {
        info = {
          videoId: details.videoId,
          isLive: details.isLive === true,
          isLiveContent: details.isLiveContent === true,
          isUpcoming: details.isUpcoming === true,
        };
      }
    } catch {
      info = null;
    }
    document.dispatchEvent(new CustomEvent(RESPONSE, { detail: JSON.stringify(info) }));
  });
})();
