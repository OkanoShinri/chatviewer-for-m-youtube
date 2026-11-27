// @ts-check
// www.youtube.com の live_chat / live_chat_replay の iframe 内（MAIN world）で動くスクリプト。
// m.youtube.com に埋め込まれたときだけ、次の2つを行う。
//  1. 準備完了の通知：チャット欄が描画されたら親ページに知らせる。iframe の load イベントは、
//     チャットの画像などを読み終えるまで来ず、遅い回線では数十秒かかるため（docs/replay-research.md 7章）。
//  2. 再生位置の中継：リプレイのチャットは、自分と同じ origin（www.youtube.com）から届いた
//     "yt-player-*" メッセージしか受け付けない。親から届いた再生位置・再生状態を検証し、
//     同じ形式で自分のウィンドウに送り直す（docs/replay-research.md 4章）。
(() => {
  if (window.parent === window) return;
  const PARENT_ORIGIN = "https://m.youtube.com";
  const KEY = "cvmy-replay";

  // ---- 1. 準備完了の通知 ----
  // 通常のチャット欄、またはチャットが無効などのメッセージが描画されたら準備完了とみなす
  const READY_SELECTOR = "yt-live-chat-renderer, yt-live-chat-message-renderer";
  const notifyReady = () => {
    if (!document.querySelector(READY_SELECTOR)) return false;
    window.parent.postMessage({ "cvmy-frame-ready": true }, PARENT_ORIGIN);
    return true;
  };
  if (!notifyReady()) {
    const observer = new MutationObserver(() => {
      if (notifyReady()) observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  }

  // ---- 2. 再生位置の中継 ----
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
