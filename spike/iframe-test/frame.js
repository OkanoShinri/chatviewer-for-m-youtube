// @ts-check
// Phase 0 spike（iframe 側）：www.youtube.com/live_chat 内の状態を親ページへ報告する。
// 製品コードではない。
(() => {
  const TAG = "[CVMY-spike:frame]";
  const isTop = window.top === window;

  /** @param {string} kind @param {unknown} payload */
  function report(kind, payload) {
    console.log(TAG, kind, JSON.stringify(payload));
    if (isTop) return;
    try {
      window.parent.postMessage({ cvmySpike: true, kind, payload }, "https://m.youtube.com");
    } catch (e) {
      console.log(TAG, "postMessage failed", String(e));
    }
  }

  report("start", {
    href: location.href,
    referrer: document.referrer,
    isTop,
    ua: navigator.userAgent,
  });

  window.addEventListener("error", (e) => {
    report("js-error", { msg: e.message, src: e.filename, line: e.lineno });
  });

  function snapshot(label) {
    const q = (/** @type {string} */ s) => !!document.querySelector(s);
    report(label, {
      href: location.href,
      title: document.title,
      htmlDark: document.documentElement.hasAttribute("dark"),
      bodyBg: document.body ? getComputedStyle(document.body).backgroundColor : null,
      hasApp: q("yt-live-chat-app"),
      hasRenderer: q("yt-live-chat-renderer"),
      itemCount: document.querySelectorAll("yt-live-chat-text-message-renderer").length,
      hasInput: q("yt-live-chat-message-input-renderer"),
      hasInputField: q("#input.yt-live-chat-text-input-field-renderer, yt-live-chat-text-input-field-renderer #input"),
      hasSignIn: q("yt-live-chat-message-input-renderer a[href*='ServiceLogin'], #sign-in, yt-live-chat-restricted-participation-renderer"),
      bodyTextHead: document.body ? (document.body.innerText || "").slice(0, 200) : null,
    });
  }

  document.addEventListener("DOMContentLoaded", () => snapshot("domcontentloaded"));
  window.addEventListener("load", () => snapshot("load"));
  setTimeout(() => snapshot("t+5s"), 5000);
  setTimeout(() => snapshot("t+15s"), 15000);

  // 親から届く postMessage（PC 版はここで再生位置を送っている見込み：Phase 3 の参考）
  let n = 0;
  window.addEventListener("message", (e) => {
    if (n++ > 20) return;
    let s;
    try {
      s = typeof e.data === "string" ? e.data : JSON.stringify(e.data);
    } catch {
      s = String(e.data);
    }
    console.log(TAG, "msg from", e.origin, String(s).slice(0, 300));
  });
})();
