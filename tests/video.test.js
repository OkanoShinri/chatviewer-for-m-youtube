// @ts-check
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  extractVideoId,
  buildChatUrl,
  buildReplayContinuation,
  buildReplayUrl,
  classifyVideo,
  isDarkColor,
} = require("../src/content/video.js");

test("extractVideoId: /watch?v=", () => {
  assert.equal(extractVideoId("https://m.youtube.com/watch?v=DjdUEyjx8GM"), "DjdUEyjx8GM");
  assert.equal(extractVideoId("https://m.youtube.com/watch?v=DjdUEyjx8GM&pp=abc&t=10s"), "DjdUEyjx8GM");
  assert.equal(extractVideoId("https://m.youtube.com/watch?pp=x&v=a-b_c1234XY"), "a-b_c1234XY");
});

test("extractVideoId: /live/{id}", () => {
  assert.equal(extractVideoId("https://m.youtube.com/live/DjdUEyjx8GM"), "DjdUEyjx8GM");
  assert.equal(extractVideoId("https://m.youtube.com/live/DjdUEyjx8GM?si=xyz"), "DjdUEyjx8GM");
  assert.equal(extractVideoId("https://m.youtube.com/live/DjdUEyjx8GM/"), "DjdUEyjx8GM");
});

test("extractVideoId: 視聴ページ以外や不正な ID は null", () => {
  assert.equal(extractVideoId("https://m.youtube.com/"), null);
  assert.equal(extractVideoId("https://m.youtube.com/feed/subscriptions"), null);
  assert.equal(extractVideoId("https://m.youtube.com/shorts/DjdUEyjx8GM"), null);
  assert.equal(extractVideoId("https://m.youtube.com/watch"), null);
  assert.equal(extractVideoId("https://m.youtube.com/watch?v=short"), null);
  assert.equal(extractVideoId("https://m.youtube.com/watch?v=DjdUEyjx8GMx"), null);
  assert.equal(extractVideoId("https://m.youtube.com/watch?v=Djd%3CEyjx8G"), null);
  assert.equal(extractVideoId("https://m.youtube.com/live/DjdUEyjx8GM/extra"), null);
  assert.equal(extractVideoId("https://m.youtube.com/@channel/live"), null);
  assert.equal(extractVideoId("not a url"), null);
});

test("buildChatUrl: embed_domain を必ず付け、ダークのときだけ dark_theme=1", () => {
  assert.equal(
    buildChatUrl("DjdUEyjx8GM", { dark: false }),
    "https://www.youtube.com/live_chat?v=DjdUEyjx8GM&embed_domain=m.youtube.com"
  );
  assert.equal(
    buildChatUrl("DjdUEyjx8GM", { dark: true }),
    "https://www.youtube.com/live_chat?v=DjdUEyjx8GM&embed_domain=m.youtube.com&dark_theme=1"
  );
  assert.throws(() => buildChatUrl("bad&id=1", { dark: false }));
});

test("classifyVideo", () => {
  const base = { videoId: "DjdUEyjx8GM", channelId: null, isLive: false, isLiveContent: false, isUpcoming: false };
  assert.equal(classifyVideo({ ...base, isLive: true, isLiveContent: true }, "DjdUEyjx8GM"), "live");
  assert.equal(classifyVideo({ ...base, isUpcoming: true, isLiveContent: true }, "DjdUEyjx8GM"), "upcoming");
  assert.equal(classifyVideo({ ...base, isLiveContent: true }, "DjdUEyjx8GM"), "archive");
  assert.equal(classifyVideo(base, "DjdUEyjx8GM"), "none");
  // プレミア公開：isLiveContent は false だが liveBroadcastDetails がある
  assert.equal(classifyVideo({ ...base, hasBroadcast: true }, "DjdUEyjx8GM"), "archive");
  assert.equal(classifyVideo({ ...base, hasBroadcast: true, isLiveNow: true }, "DjdUEyjx8GM"), "live");
  // SPA 遷移直後に前の動画の値が残っている場合
  assert.equal(classifyVideo({ ...base, isLive: true, videoId: "WB0gwUnLwc8" }, "DjdUEyjx8GM"), "unknown");
  assert.equal(classifyVideo(null, "DjdUEyjx8GM"), "unknown");
});

// 実際の PC 版のページ（liveChatRenderer）から取った continuation（docs/replay-research.md 3章）
const CHANNEL = "UCJFZiqLMntJufDCHc6bQixg";
const REAL_TOKENS = {
  "3TEs7EN5niM":
    "op2w0wRyGl5DaWtxSndvWVZVTktSbHBwY1V4TmJuUktkV1pFUTBoak5tSlJhWGhuRWdzelZFVnpOMFZPTlc1cFRSb1Q2cWpkdVFFTkNnc3pWRVZ6TjBWT05XNXBUU0FCTUFBJTNEQAFyDAgEGAIgACgAMAA4AHgB",
  "4RzYnWVy1lg":
    "op2w0wRyGl5DaWtxSndvWVZVTktSbHBwY1V4TmJuUktkV1pFUTBoak5tSlJhWGhuRWdzMFVucFpibGRXZVRGc1p4b1Q2cWpkdVFFTkNnczBVbnBaYmxkV2VURnNaeUFCTUFBJTNEQAFyDAgEGAIgACgAMAA4AHgB",
};

test("buildReplayContinuation: PC 版の continuation と一致する", () => {
  for (const [videoId, token] of Object.entries(REAL_TOKENS)) {
    assert.equal(buildReplayContinuation(videoId, CHANNEL), token);
  }
  assert.throws(() => buildReplayContinuation("bad", CHANNEL));
  assert.throws(() => buildReplayContinuation("3TEs7EN5niM", "UCshort"));
});

test("buildReplayUrl: continuation・embed_domain・再生位置を付ける", () => {
  const url = new URL(buildReplayUrl("3TEs7EN5niM", CHANNEL, { dark: true, offsetMs: 12345.6 }));
  assert.equal(url.origin + url.pathname, "https://www.youtube.com/live_chat_replay");
  assert.equal(url.searchParams.get("continuation"), REAL_TOKENS["3TEs7EN5niM"]);
  assert.equal(url.searchParams.get("embed_domain"), "m.youtube.com");
  assert.equal(url.searchParams.get("dark_theme"), "1");
  assert.equal(url.searchParams.get("playerOffsetMs"), "12345");
  const light = new URL(buildReplayUrl("3TEs7EN5niM", CHANNEL, { dark: false, offsetMs: -5 }));
  assert.equal(light.searchParams.has("dark_theme"), false);
  assert.equal(light.searchParams.get("playerOffsetMs"), "0");
});

test("isDarkColor", () => {
  assert.equal(isDarkColor("rgb(15, 15, 15)"), true);
  assert.equal(isDarkColor("rgb(255, 255, 255)"), false);
  assert.equal(isDarkColor("rgba(0, 0, 0, 0)"), null);
  assert.equal(isDarkColor("rgba(255, 255, 255, 0.9)"), false);
  assert.equal(isDarkColor("rgb(15 15 15 / 100%)"), true);
  assert.equal(isDarkColor("transparent"), null);
});
