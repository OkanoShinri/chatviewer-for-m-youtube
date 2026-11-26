// @ts-check
// チャット表示ボタン（F1）とチャットパネル（F2・F5・F6）。iframe の生成と破棄もここで行う。
(function (root) {
  /** @type {any} */
  const CVMY = /** @type {any} */ (root).CVMY;
  /** @type {any} */
  const ext = /** @type {any} */ (root).browser ?? /** @type {any} */ (root).chrome;

  const LOAD_TIMEOUT_MS = 20000;
  /** プレーヤーが見つからないときに使う、パネル上端の位置（画面の高さに対する割合） */
  const FALLBACK_TOP_RATIO = 0.4;
  const SVG_NS = "http://www.w3.org/2000/svg";

  /** @param {string} key */
  function msg(key) {
    return (ext && ext.i18n && ext.i18n.getMessage(key)) || key;
  }

  /**
   * SVG のアイコンを作る（innerHTML を使わない）。
   * @param {string} pathData
   */
  function icon(pathData) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "cvmy-icon");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", pathData);
    svg.appendChild(path);
    return svg;
  }

  const ICON_CHAT = "M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2z";
  const ICON_CLOSE = "M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4z";
  const ICON_RELOAD = "M17.7 6.3A8 8 0 1 0 19.9 14h-2.1a6 6 0 1 1-1.5-6.2L13 11h7V4z";

  /**
   * @param {string} id
   * @param {string} label
   * @param {string} pathData
   * @param {() => void} onClick
   */
  function iconButton(id, label, pathData, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.id = id;
    b.className = "cvmy-icon-button";
    b.setAttribute("aria-label", label);
    b.title = label;
    b.appendChild(icon(pathData));
    b.addEventListener("click", onClick);
    return b;
  }

  class ChatUi {
    constructor() {
      /** @type {string | null} 表示対象の動画 ID。null なら視聴ページではない */
      this.videoId = null;
      /** @type {HTMLButtonElement | null} */
      this.button = null;
      /** @type {HTMLElement | null} */
      this.panel = null;
      /** @type {HTMLElement | null} */
      this.body = null;
      /** 非同期処理の世代番号。動画の切り替えや閉じる操作で古い処理の結果を捨てるために使う */
      this.generation = 0;
      this.loadTimer = 0;
      this.layoutFrame = 0;
      /** @type {ResizeObserver | null} */
      this.resizeObserver = null;
      this.onLayoutChange = () => this.scheduleLayout();
      this.onFullscreenChange = () => this.updateFullscreen();
      document.addEventListener("fullscreenchange", this.onFullscreenChange);
    }

    /**
     * 視聴ページの動画を設定する。null なら UI をすべて消す（F3）。
     * @param {string | null} videoId
     */
    setVideo(videoId) {
      if (videoId === this.videoId) return;
      this.videoId = videoId;
      if (videoId === null) {
        this.close();
        this.removeButton();
        return;
      }
      if (this.panel) {
        this.load();
      } else {
        this.ensureButton();
      }
    }

    ensureButton() {
      if (this.button && this.button.isConnected) return;
      const b = document.createElement("button");
      b.type = "button";
      b.id = "cvmy-toggle";
      b.className = "cvmy-toggle";
      b.setAttribute("aria-label", msg("buttonOpenChat"));
      b.title = msg("buttonOpenChat");
      b.appendChild(icon(ICON_CHAT));
      b.addEventListener("click", () => this.open());
      document.body.appendChild(b);
      this.button = b;
      this.updateFullscreen();
    }

    removeButton() {
      this.button?.remove();
      this.button = null;
    }

    open() {
      if (this.panel || this.videoId === null) return;
      const panel = document.createElement("section");
      panel.id = "cvmy-panel";
      panel.className = "cvmy-panel";
      panel.setAttribute("aria-label", msg("panelTitle"));

      const header = document.createElement("div");
      header.className = "cvmy-panel-header";
      const title = document.createElement("span");
      title.className = "cvmy-panel-title";
      title.textContent = msg("panelTitle");
      header.append(
        title,
        iconButton("cvmy-reload", msg("buttonReload"), ICON_RELOAD, () => this.load()),
        iconButton("cvmy-close", msg("buttonClose"), ICON_CLOSE, () => this.close())
      );
      // ヘッダー部分のスワイプが下のページのスクロールにならないようにする
      header.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

      const body = document.createElement("div");
      body.className = "cvmy-panel-body";
      panel.append(header, body);

      this.panel = panel;
      this.body = body;
      document.body.appendChild(panel);
      document.documentElement.classList.add("cvmy-scroll-lock");
      if (this.button) this.button.hidden = true;

      window.addEventListener("resize", this.onLayoutChange);
      window.addEventListener("orientationchange", this.onLayoutChange);
      window.addEventListener("scroll", this.onLayoutChange, { passive: true });
      window.visualViewport?.addEventListener("resize", this.onLayoutChange);
      const player = document.querySelector(CVMY.selectors.playerContainer);
      if (player && typeof ResizeObserver !== "undefined") {
        this.resizeObserver = new ResizeObserver(this.onLayoutChange);
        this.resizeObserver.observe(player);
      }
      this.layout();
      this.updateFullscreen();
      this.load();
    }

    /** パネルを閉じて iframe を破棄する */
    close() {
      this.generation++;
      clearTimeout(this.loadTimer);
      cancelAnimationFrame(this.layoutFrame);
      window.removeEventListener("resize", this.onLayoutChange);
      window.removeEventListener("orientationchange", this.onLayoutChange);
      window.removeEventListener("scroll", this.onLayoutChange);
      window.visualViewport?.removeEventListener("resize", this.onLayoutChange);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      document.documentElement.classList.remove("cvmy-scroll-lock");
      if (this.panel) {
        this.panel.remove(); // 中の iframe も一緒に破棄される
        this.panel = null;
        this.body = null;
      }
      if (this.videoId !== null) {
        this.ensureButton();
        if (this.button) this.button.hidden = false;
      }
    }

    scheduleLayout() {
      cancelAnimationFrame(this.layoutFrame);
      this.layoutFrame = requestAnimationFrame(() => this.layout());
    }

    /** パネルの上端をプレーヤーの下端に合わせる（F2） */
    layout() {
      if (!this.panel) return;
      const viewportHeight = window.innerHeight;
      let top = Math.round(viewportHeight * FALLBACK_TOP_RATIO);
      const player = document.querySelector(CVMY.selectors.playerContainer);
      if (player) {
        const bottom = Math.round(player.getBoundingClientRect().bottom);
        // プレーヤーが画面外にある、または画面の大半を占めている場合は既定の位置にする
        if (bottom > 0 && bottom < viewportHeight - 120) top = bottom;
      }
      this.panel.style.top = top + "px";
    }

    updateFullscreen() {
      const hidden = document.fullscreenElement !== null && document.fullscreenElement !== undefined;
      this.panel?.classList.toggle("cvmy-hidden-fullscreen", hidden);
      this.button?.classList.toggle("cvmy-hidden-fullscreen", hidden);
    }

    /** チャットの中身を読み込む（読み込み直す） */
    async load() {
      if (!this.panel || !this.body || this.videoId === null) return;
      const generation = ++this.generation;
      const videoId = this.videoId;
      clearTimeout(this.loadTimer);
      const dark = CVMY.video.isPageDark();
      this.panel.classList.toggle("cvmy-theme-dark", dark);
      this.showStatus("loading");

      const kind = await CVMY.video.detectChatKind(videoId, CVMY.selectors.moviePlayer);
      if (generation !== this.generation || !this.body) return;
      if (kind === "none") {
        this.showStatus("message", msg("statusNoChat"));
        return;
      }
      if (kind === "archive") {
        this.showStatus("message", msg("statusReplayUnsupported"));
        return;
      }
      // live・upcoming・unknown は iframe を読み込む
      const frame = document.createElement("iframe");
      frame.className = "cvmy-frame";
      frame.title = msg("panelTitle");
      frame.src = CVMY.video.buildChatUrl(videoId, { dark });
      frame.addEventListener("load", () => {
        if (generation !== this.generation) return;
        clearTimeout(this.loadTimer);
        this.body?.classList.remove("cvmy-is-loading");
        this.body?.querySelector(".cvmy-status")?.remove();
      });
      // タイムアウトしても iframe は残し、エラー表示を上に重ねる。遅れて読み込みが終われば load で消える。
      this.loadTimer = window.setTimeout(() => {
        if (generation !== this.generation) return;
        this.showStatus("error", msg("statusTimeout"), { keepFrame: true });
      }, LOAD_TIMEOUT_MS);
      this.body.appendChild(frame);
    }

    /**
     * パネル本体の表示を切り替える。loading はこの後に追加される iframe の上に重ねて表示し、
     * iframe の load で消す。それ以外の状態は、keepFrame を指定しない限り iframe を破棄する。
     * @param {"loading" | "message" | "error"} state
     * @param {string} [text]
     * @param {{ keepFrame?: boolean }} [options]
     */
    showStatus(state, text, { keepFrame = false } = {}) {
      const body = this.body;
      if (!body) return;
      if (keepFrame) body.querySelector(".cvmy-status")?.remove();
      else body.replaceChildren();
      body.classList.toggle("cvmy-is-loading", state === "loading");
      const status = document.createElement("div");
      status.className = "cvmy-status";
      if (state === "loading") {
        // アニメーションしない読み込み中の表示（panel.css のコメントを参照）
        const mark = document.createElement("div");
        mark.className = "cvmy-loading-mark";
        mark.setAttribute("aria-hidden", "true");
        status.appendChild(mark);
        status.setAttribute("role", "status");
      }
      const p = document.createElement("p");
      p.className = "cvmy-status-text";
      p.textContent = state === "loading" ? msg("statusLoading") : text ?? "";
      status.appendChild(p);
      if (state === "error") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "cvmy-retry";
        retry.textContent = msg("buttonRetry");
        retry.addEventListener("click", () => this.load());
        status.appendChild(retry);
      }
      body.appendChild(status);
    }
  }

  CVMY.panel = { ChatUi };
})(globalThis);
