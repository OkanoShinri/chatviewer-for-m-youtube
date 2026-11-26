// @ts-check
// 動画 ID の取り出し、チャット URL の組み立て、ライブ判定、テーマ判定。
// 上半分の純粋な関数は tests/video.test.js から読み込む。
(function (root) {
  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  /**
   * 視聴ページの URL から動画 ID を取り出す。対象は /watch?v={id} と /live/{id}。
   * @param {string} href
   * @returns {string | null}
   */
  function extractVideoId(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    let id = null;
    if (url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else {
      const m = url.pathname.match(/^\/live\/([^/]+)\/?$/);
      if (m) id = m[1];
    }
    return id !== null && VIDEO_ID_RE.test(id) ? id : null;
  }

  /**
   * ライブチャットの iframe URL を組み立てる。embed_domain は必須（docs/spike-results.md）。
   * @param {string} videoId
   * @param {{ dark: boolean }} options
   * @returns {string}
   */
  function buildChatUrl(videoId, { dark }) {
    if (!VIDEO_ID_RE.test(videoId)) throw new Error("invalid video id");
    const url = new URL("https://www.youtube.com/live_chat");
    url.searchParams.set("v", videoId);
    url.searchParams.set("embed_domain", "m.youtube.com");
    if (dark) url.searchParams.set("dark_theme", "1");
    return url.toString();
  }

  /**
   * @typedef {{ videoId: string, isLive: boolean, isLiveContent: boolean, isUpcoming: boolean }} VideoInfo
   * @typedef {"live" | "upcoming" | "archive" | "none" | "unknown"} ChatKind
   */

  /**
   * プレーヤーの videoDetails からチャットの種類を判定する（docs/phase1-research.md 3章）。
   * @param {VideoInfo | null} info
   * @param {string} expectedVideoId 古い値が残っていないかを確かめるための、URL 上の動画 ID
   * @returns {ChatKind}
   */
  function classifyVideo(info, expectedVideoId) {
    if (!info || info.videoId !== expectedVideoId) return "unknown";
    if (info.isLive) return "live";
    if (info.isUpcoming) return "upcoming";
    if (info.isLiveContent) return "archive";
    return "none";
  }

  /**
   * CSS の色文字列が暗い色かを返す。透明・解釈できない場合は null。
   * @param {string} cssColor 例："rgb(15, 15, 15)"、"rgba(0, 0, 0, 0)"
   * @returns {boolean | null}
   */
  function isDarkColor(cssColor) {
    const m = String(cssColor).match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
    if (!m) return null;
    if (m[4] !== undefined) {
      const a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      if (a === 0) return null;
    }
    const [r, g, b] = [m[1], m[2], m[3]].map(Number);
    // 相対輝度の簡易版（0〜255）
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma < 128;
  }

  // ---- ここから下は DOM に依存する（テストの対象外） ----

  /**
   * MAIN world のブリッジ（page-bridge.js）からプレーヤーの情報を1回だけ取得する。
   * @param {string} playerSelector
   * @returns {Promise<VideoInfo | null>}
   */
  function queryPlayerOnce(playerSelector) {
    return new Promise((resolve) => {
      /** @param {Event} event */
      const onResponse = (event) => {
        clearTimeout(timer);
        document.removeEventListener("cvmy-video-info", onResponse);
        try {
          const data = JSON.parse(String(/** @type {CustomEvent} */ (event).detail));
          if (
            data &&
            typeof data.videoId === "string" &&
            typeof data.isLive === "boolean" &&
            typeof data.isLiveContent === "boolean" &&
            typeof data.isUpcoming === "boolean"
          ) {
            resolve(data);
            return;
          }
        } catch {
          // 下で null を返す
        }
        resolve(null);
      };
      const timer = setTimeout(() => {
        document.removeEventListener("cvmy-video-info", onResponse);
        resolve(null);
      }, 1000);
      document.addEventListener("cvmy-video-info", onResponse);
      document.dispatchEvent(
        new CustomEvent("cvmy-request-video-info", { detail: JSON.stringify({ selector: playerSelector }) })
      );
    });
  }

  /**
   * 指定した動画のチャット種別を判定する。SPA 遷移の直後はプレーヤーに前の動画の値が残っているので、
   * videoId が一致するまで 500ms 間隔で取り直す。
   * @param {string} videoId
   * @param {string} playerSelector
   * @param {number} [maxWaitMs]
   * @returns {Promise<ChatKind>}
   */
  async function detectChatKind(videoId, playerSelector, maxWaitMs = 8000) {
    const deadline = Date.now() + maxWaitMs;
    for (;;) {
      const kind = classifyVideo(await queryPlayerOnce(playerSelector), videoId);
      if (kind !== "unknown" || Date.now() >= deadline) return kind;
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  /**
   * ページがダークテーマかを判定する（docs/phase1-research.md 4章）。
   * @returns {boolean}
   */
  function isPageDark() {
    const fromBg = isDarkColor(getComputedStyle(document.documentElement).backgroundColor);
    if (fromBg !== null) return fromBg;
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }

  const api = { extractVideoId, buildChatUrl, classifyVideo, isDarkColor, detectChatKind, isPageDark };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    /** @type {any} */ (root).CVMY = /** @type {any} */ (root).CVMY || {};
    /** @type {any} */ (root).CVMY.video = api;
  }
})(globalThis);
