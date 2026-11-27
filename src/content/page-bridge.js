// @ts-check
// ページの MAIN world で動くブリッジ。プレーヤー API から動画の情報を読み、isolated world に返す。
// やり取りは document 上の CustomEvent で行い、detail は JSON 文字列に限る（Firefox の Xray 越しでも読めるように）。
// このスクリプトはページから何も受け取らず、ページの状態を変えない。
(() => {
  const REQUEST = "cvmy-request-video-info";
  const RESPONSE = "cvmy-video-info";

  document.addEventListener(REQUEST, (event) => {
    /** @type {null | {videoId: string, channelId: string | null, isLive: boolean, isLiveContent: boolean, isUpcoming: boolean, hasBroadcast: boolean, isLiveNow: boolean}} */
    let info = null;
    try {
      const req = JSON.parse(String(/** @type {CustomEvent} */ (event).detail));
      const selector = typeof req.selector === "string" ? req.selector : "";
      /** @type {any} */
      const player = selector ? document.querySelector(selector) : null;
      const response = player && typeof player.getPlayerResponse === "function" ? player.getPlayerResponse() : null;
      const details = response?.videoDetails;
      // ライブ配信とプレミア公開の動画にだけある（docs/replay-research.md 5章）
      const broadcast = response?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
      if (details && typeof details.videoId === "string") {
        info = {
          videoId: details.videoId,
          channelId: typeof details.channelId === "string" ? details.channelId : null,
          isLive: details.isLive === true,
          isLiveContent: details.isLiveContent === true,
          isUpcoming: details.isUpcoming === true,
          hasBroadcast: broadcast !== null && typeof broadcast === "object",
          isLiveNow: broadcast?.isLiveNow === true,
        };
      }
    } catch {
      info = null;
    }
    // v：応答の形式の版。MAIN world のスクリプトは拡張機能を更新してもページに残るので、
    // 古い版のブリッジの応答を isolated world 側で見分けて無視できるようにする。
    document.dispatchEvent(new CustomEvent(RESPONSE, { detail: JSON.stringify({ v: 2, info }) }));
  });
})();
