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

  // ---- チャットリプレイの continuation（docs/replay-research.md 3章） ----

  const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;

  /**
   * protobuf の varint。フィールド番号が 2^31 を超えるので、ビット演算を使わずに計算する。
   * @param {number} value 0 以上の整数
   * @returns {number[]}
   */
  function pbVarint(value) {
    const out = [];
    let v = value;
    while (v >= 0x80) {
      out.push((v % 0x80) + 0x80);
      v = Math.floor(v / 0x80);
    }
    out.push(v);
    return out;
  }

  /**
   * @param {number} field
   * @param {number} value
   * @returns {number[]}
   */
  function pbInt(field, value) {
    return [...pbVarint(field * 8), ...pbVarint(value)];
  }

  /**
   * @param {number} field
   * @param {number[] | string} bytes 文字列は ASCII に限る
   * @returns {number[]}
   */
  function pbBytes(field, bytes) {
    const b = typeof bytes === "string" ? Array.from(bytes, (c) => c.charCodeAt(0)) : bytes;
    return [...pbVarint(field * 8 + 2), ...pbVarint(b.length), ...b];
  }

  /**
   * @param {number[]} bytes
   * @returns {string} 標準の base64（"=" の埋めあり）
   */
  function toBase64(bytes) {
    return btoa(String.fromCharCode(...bytes));
  }

  /**
   * PC 版が liveChatRenderer から得ているリプレイ用 continuation を、チャンネル ID と動画 ID から組み立てる。
   * m.youtube.com のページには liveChatRenderer が含まれないため。
   * @param {string} videoId
   * @param {string} channelId
   * @returns {string}
   */
  function buildReplayContinuation(videoId, channelId) {
    if (!VIDEO_ID_RE.test(videoId)) throw new Error("invalid video id");
    if (!CHANNEL_ID_RE.test(channelId)) throw new Error("invalid channel id");
    const inner = [
      ...pbBytes(1, pbBytes(5, [...pbBytes(1, channelId), ...pbBytes(2, videoId)])),
      ...pbBytes(3, pbBytes(48687757, pbBytes(1, videoId))),
      ...pbInt(4, 1),
      ...pbInt(6, 0),
    ];
    const outer = pbBytes(156074452, [
      ...pbBytes(3, encodeURIComponent(toBase64(inner))),
      ...pbInt(8, 1),
      ...pbBytes(14, [...pbInt(1, 4), ...pbInt(3, 2), ...pbInt(4, 0), ...pbInt(5, 0), ...pbInt(6, 0), ...pbInt(7, 0)]),
      ...pbInt(15, 1),
    ]);
    return toBase64(outer);
  }

  /**
   * チャットリプレイの iframe URL を組み立てる。
   * @param {string} videoId
   * @param {string} channelId
   * @param {{ dark: boolean, offsetMs: number }} options offsetMs は読み込み時点の再生位置
   * @returns {string}
   */
  function buildReplayUrl(videoId, channelId, { dark, offsetMs }) {
    const url = new URL("https://www.youtube.com/live_chat_replay");
    url.searchParams.set("continuation", buildReplayContinuation(videoId, channelId));
    url.searchParams.set("embed_domain", "m.youtube.com");
    if (dark) url.searchParams.set("dark_theme", "1");
    url.searchParams.set("playerOffsetMs", String(Math.max(0, Math.floor(offsetMs))));
    return url.toString();
  }

  /**
   * @typedef {{
   *   videoId: string,
   *   channelId: string | null,
   *   isLive: boolean,
   *   isLiveContent: boolean,
   *   isUpcoming: boolean,
   *   hasBroadcast?: boolean,
   *   isLiveNow?: boolean,
   * }} VideoInfo
   * hasBroadcast：microformat に liveBroadcastDetails がある（ライブ配信・プレミア公開の動画）
   * isLiveNow：liveBroadcastDetails.isLiveNow
   * @typedef {"live" | "upcoming" | "archive" | "none" | "unknown"} ChatKind
   */

  /**
   * プレーヤーのレスポンスからチャットの種類を判定する（docs/phase1-research.md 3章、docs/replay-research.md 5章）。
   * archive はライブ配信のアーカイブとプレミア公開済みの動画。チャットリプレイが無い場合は、
   * iframe の中に YouTube 側のメッセージが出る。
   * @param {VideoInfo | null} info
   * @param {string} expectedVideoId 古い値が残っていないかを確かめるための、URL 上の動画 ID
   * @returns {ChatKind}
   */
  function classifyVideo(info, expectedVideoId) {
    if (!info || info.videoId !== expectedVideoId) return "unknown";
    if (info.isLive || info.isLiveNow) return "live";
    if (info.isUpcoming) return "upcoming";
    if (info.isLiveContent || info.hasBroadcast) return "archive";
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

  /** page-bridge.js の応答の形式の版 */
  const BRIDGE_VERSION = 2;

  /**
   * MAIN world のブリッジ（page-bridge.js）からプレーヤーの情報を1回だけ取得する。
   * @param {string} playerSelector
   * @returns {Promise<VideoInfo | null>}
   */
  function queryPlayerOnce(playerSelector) {
    return new Promise((resolve) => {
      /** @param {Event} event */
      const onResponse = (event) => {
        /** @type {any} */
        let data;
        try {
          const message = JSON.parse(String(/** @type {CustomEvent} */ (event).detail));
          // 拡張機能の更新前から残っている古いブリッジの応答（v がない）は無視して、新しいほうを待つ
          if (!message || typeof message !== "object" || message.v !== BRIDGE_VERSION) return;
          data = message.info;
        } catch {
          return;
        }
        clearTimeout(timer);
        document.removeEventListener("cvmy-video-info", onResponse);
        if (
          data &&
          typeof data.videoId === "string" &&
          typeof data.isLive === "boolean" &&
          typeof data.isLiveContent === "boolean" &&
          typeof data.isUpcoming === "boolean"
        ) {
          resolve({
            videoId: data.videoId,
            isLive: data.isLive,
            isLiveContent: data.isLiveContent,
            isUpcoming: data.isUpcoming,
            hasBroadcast: data.hasBroadcast === true,
            isLiveNow: data.isLiveNow === true,
            channelId: typeof data.channelId === "string" && CHANNEL_ID_RE.test(data.channelId) ? data.channelId : null,
          });
          return;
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
   * @returns {Promise<{ kind: ChatKind, channelId: string | null }>}
   */
  async function detectChat(videoId, playerSelector, maxWaitMs = 8000) {
    const deadline = Date.now() + maxWaitMs;
    for (;;) {
      const info = await queryPlayerOnce(playerSelector);
      const kind = classifyVideo(info, videoId);
      if (kind !== "unknown" || Date.now() >= deadline) {
        return { kind, channelId: kind === "unknown" || !info ? null : info.channelId };
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  /**
   * @param {string} videoId
   * @param {string} playerSelector
   * @returns {Promise<ChatKind>}
   */
  async function detectChatKind(videoId, playerSelector) {
    return (await detectChat(videoId, playerSelector)).kind;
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

  const api = {
    extractVideoId,
    buildChatUrl,
    buildReplayContinuation,
    buildReplayUrl,
    classifyVideo,
    isDarkColor,
    detectChat,
    detectChatKind,
    isPageDark,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    /** @type {any} */ (root).CVMY = /** @type {any} */ (root).CVMY || {};
    /** @type {any} */ (root).CVMY.video = api;
  }
})(globalThis);
