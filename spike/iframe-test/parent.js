// @ts-check
// Phase 0 spike（親ページ側）：m.youtube.com に live_chat の iframe を差し込んで挙動を観察する。
// 製品コードではない。検証が終わったら削除してよい。
(() => {
  const TAG = "[CVMY-spike:parent]";
  const ROOT_ID = "cvmy-spike-root";

  /** @param {...unknown} args */
  function log(...args) {
    const text = args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
    console.log(TAG, text);
    const box = document.getElementById("cvmy-spike-log");
    if (box) {
      const line = document.createElement("div");
      line.textContent = new Date().toISOString().slice(11, 19) + " " + text;
      box.prepend(line);
    }
  }

  /** @returns {string | null} */
  function getVideoId() {
    const u = new URL(location.href);
    let id = null;
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/live\/([^/?#]+)/);
      if (m) id = m[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }

  /** @type {Record<string, (id: string) => string>} */
  const VARIANTS = {
    base: (id) => `https://www.youtube.com/live_chat?v=${id}&embed_domain=m.youtube.com`,
    dark: (id) => `https://www.youtube.com/live_chat?v=${id}&embed_domain=m.youtube.com&dark_theme=1`,
    noembed: (id) => `https://www.youtube.com/live_chat?v=${id}`,
    replay: (id) => `https://www.youtube.com/live_chat_replay?v=${id}&embed_domain=m.youtube.com`,
  };

  let loadTimer = 0;

  /** @param {string} variant */
  function inject(variant) {
    removeFrame();
    const id = getVideoId();
    if (!id) {
      log("no video id in", location.href);
      return;
    }
    const src = VARIANTS[variant](id);
    const frame = document.createElement("iframe");
    frame.id = "cvmy-spike-frame";
    frame.src = src;
    frame.style.cssText =
      "position:fixed;left:0;right:0;bottom:0;width:100%;height:55vh;border:0;z-index:2147483646;background:#fff;";
    const t0 = performance.now();
    frame.addEventListener("load", () => log("iframe load event", Math.round(performance.now() - t0) + "ms"));
    frame.addEventListener("error", () => log("iframe error event"));
    loadTimer = window.setTimeout(() => log("20s elapsed since inject"), 20000);
    document.body.appendChild(frame);
    log("inject", variant, src);
  }

  function removeFrame() {
    clearTimeout(loadTimer);
    const f = document.getElementById("cvmy-spike-frame");
    if (f) {
      f.remove();
      log("iframe removed");
    }
  }

  function buildUi() {
    if (document.getElementById(ROOT_ID)) return;
    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.style.cssText =
      "position:fixed;top:0;right:0;z-index:2147483647;background:rgba(0,0,0,.8);color:#0f0;font:11px monospace;max-width:70vw;padding:2px;";
    const bar = document.createElement("div");
    for (const v of [...Object.keys(VARIANTS), "remove", "hide"]) {
      const b = document.createElement("button");
      b.textContent = v;
      b.id = "cvmy-spike-btn-" + v;
      b.style.cssText = "font:12px sans-serif;margin:1px;padding:4px 6px;";
      b.addEventListener("click", () => {
        if (v === "remove") removeFrame();
        else if (v === "hide") {
          const box = /** @type {HTMLElement} */ (document.getElementById("cvmy-spike-log"));
          box.hidden = !box.hidden;
        } else inject(v);
      });
      bar.appendChild(b);
    }
    const box = document.createElement("div");
    box.id = "cvmy-spike-log";
    box.style.cssText = "max-height:30vh;overflow:auto;white-space:pre-wrap;word-break:break-all;";
    root.append(bar, box);
    document.body.appendChild(root);
  }

  // iframe 内のプローブ（frame.js）や YouTube 自身から届く postMessage を記録する
  let foreignMsgCount = 0;
  window.addEventListener("message", (e) => {
    if (e.origin !== "https://www.youtube.com") return;
    const d = e.data;
    if (d && typeof d === "object" && d.cvmySpike) {
      log("frame:", d.kind, d.payload);
    } else if (foreignMsgCount++ < 30) {
      let s;
      try {
        s = typeof d === "string" ? d : JSON.stringify(d);
      } catch {
        s = String(d);
      }
      log("yt msg:", String(s).slice(0, 300));
    }
  });

  buildUi();
  log("ready", location.href, "UA=" + navigator.userAgent);

  // SPA 遷移の観察（スパイク用の簡易ポーリング）
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      log("url changed", lastHref);
      buildUi();
    }
  }, 1000);
})();
