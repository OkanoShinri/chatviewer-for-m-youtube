// @ts-check
// www.youtube.com/live_chat_replay の iframe 内（MAIN world）で動く中継スクリプト（docs/replay-research.md 4章）。
// リプレイのチャットは、自分と同じ origin（www.youtube.com）から届いた "yt-player-*" メッセージしか受け付けない。
// そこで、m.youtube.com の親ページから届いた再生位置・再生状態を検証し、同じ形式で自分のウィンドウに送り直す。
(() => {
  // m.youtube.com に埋め込まれたときだけ動く（PC 版の通常のチャット欄では何もしない）
  if (window.parent === window) return;
  const PARENT_ORIGIN = "https://m.youtube.com";
  const KEY = "cvmy-replay";

  window.addEventListener("message", (event) => {
    if (event.origin !== PARENT_ORIGIN || event.source !== window.parent) return;
    const data = event.data;
    if (!data || typeof data !== "object" || !(KEY in data)) return;
    const payload = data[KEY];
    if (!payload || typeof payload !== "object") return;
    const { progress, state } = payload;
    if (typeof progress === "number" && Number.isFinite(progress) && progress >= 0) {
      window.postMessage({ "yt-player-video-progress": progress }, location.origin);
    }
    // 1 = 再生中、2 = 一時停止、3 = バッファリング中（YouTube プレーヤーの状態値）
    if (state === 1 || state === 2 || state === 3) {
      window.postMessage({ "yt-player-state-change": state }, location.origin);
    }
  });
})();
