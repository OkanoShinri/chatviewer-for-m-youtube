// @ts-check
// SPA 遷移の検知（docs/phase1-research.md 2章）。
// m.youtube.com 独自の state-navigateend と popstate を主に使い、念のため URL のポーリングも併用する。
(function (root) {
  const POLL_INTERVAL_MS = 1000;

  /**
   * URL が変わるたびに callback(href) を呼ぶ。最初に1回、現在の URL で呼ぶ。
   * @param {(href: string) => void} callback
   * @returns {() => void} 監視を止める関数
   */
  function watch(callback) {
    let last = "";
    const check = () => {
      const href = location.href;
      if (href === last) return;
      last = href;
      callback(href);
    };
    window.addEventListener("state-navigateend", check);
    window.addEventListener("popstate", check);
    const timer = setInterval(check, POLL_INTERVAL_MS);
    check();
    return () => {
      window.removeEventListener("state-navigateend", check);
      window.removeEventListener("popstate", check);
      clearInterval(timer);
    };
  }

  /** @type {any} */ (root).CVMY = /** @type {any} */ (root).CVMY || {};
  /** @type {any} */ (root).CVMY.navigation = { watch };
})(globalThis);
