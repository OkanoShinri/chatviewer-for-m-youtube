// @ts-check
// チャット表示ボタン（F1）とチャットパネル（F2・F5・F6）。iframe の生成と破棄もここで行う。
(function (root) {
  /** @type {any} */
  const CVMY = /** @type {any} */ (root).CVMY;
  /** @type {any} */
  const ext = /** @type {any} */ (root).browser ?? /** @type {any} */ (root).chrome;

  const LOAD_TIMEOUT_MS = 20000;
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
    /**
     * @param {() => boolean} [isOwner] このインスタンスが UI の持ち主かを返す（main.js）。
     *   持ち主でなくなったら、遅れて終わった処理でも UI を作らない。
     */
    constructor(isOwner = () => true) {
      this.isOwner = isOwner;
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
      /** @type {import("./settings.js").Settings} */
      this.settings = { ...CVMY.settings.DEFAULTS };
      /** @type {Set<string>} ユーザーが×ボタンで閉じた動画。自動では開き直さない（ページを開いている間だけ覚える） */
      this.dismissed = new Set();
      /** @type {(() => void) | null} チャットリプレイの同期を止める関数 */
      this.replaySync = null;
      /** @type {(() => void) | null} iframe の準備完了の待ち受けを止める関数 */
      this.frameCleanup = null;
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
        this.maybeAutoOpen();
      }
    }

    /**
     * 設定を反映する。開いているパネルやボタンにもすぐ反映する。
     * @param {import("./settings.js").Settings} settings
     */
    applySettings(settings) {
      const turnedOnAutoOpen = settings.autoOpen && !this.settings.autoOpen;
      this.settings = settings;
      this.button?.classList.toggle("cvmy-pos-left", settings.buttonPosition === "left");
      this.layout();
      if (turnedOnAutoOpen) this.maybeAutoOpen();
    }

    /** 自動で開く設定が ON で、ライブ配信中と判定できたらパネルを開く */
    async maybeAutoOpen() {
      const videoId = this.videoId;
      if (!this.settings.autoOpen || videoId === null || this.panel || this.dismissed.has(videoId)) return;
      const kind = await CVMY.video.detectChatKind(videoId, CVMY.selectors.moviePlayer);
      if (kind === "live" && this.videoId === videoId && !this.panel && this.settings.autoOpen && !this.dismissed.has(videoId)) {
        this.open();
      }
    }

    /** 新しいインスタンスに引き継いだとき、自分の UI と監視をすべて片付ける */
    retire() {
      this.videoId = null;
      this.close();
      this.removeButton();
      document.removeEventListener("fullscreenchange", this.onFullscreenChange);
    }

    ensureButton() {
      if (!this.isOwner()) return;
      if (this.button && this.button.isConnected) return;
      const b = document.createElement("button");
      b.type = "button";
      b.id = "cvmy-toggle";
      b.className = "cvmy-toggle";
      b.classList.toggle("cvmy-pos-left", this.settings.buttonPosition === "left");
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
      if (this.panel || this.videoId === null || !this.isOwner()) return;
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
        iconButton("cvmy-close", msg("buttonClose"), ICON_CLOSE, () => {
          if (this.videoId !== null) this.dismissed.add(this.videoId);
          this.close();
        })
      );
      // ヘッダー部分のスワイプが下のページのスクロールにならないようにする
      header.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

      const body = document.createElement("div");
      body.className = "cvmy-panel-body";
      panel.append(header, body);

      this.panel = panel;
      this.body = body;
      document.body.appendChild(panel);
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
      this.stopFrameWatchers();
      cancelAnimationFrame(this.layoutFrame);
      window.removeEventListener("resize", this.onLayoutChange);
      window.removeEventListener("orientationchange", this.onLayoutChange);
      window.removeEventListener("scroll", this.onLayoutChange);
      window.visualViewport?.removeEventListener("resize", this.onLayoutChange);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      document.documentElement.classList.remove("cvmy-scroll-lock");
      this.fitPlayer(0);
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

    /** パネルを配置する。縦向きはプレーヤーの下、横向きは右側に置き、プレーヤーをその左に収める（F2、Phase 2） */
    layout() {
      if (!this.panel) return;
      const player = document.querySelector(CVMY.selectors.playerContainer);
      const header = document.querySelector(CVMY.selectors.header);
      const { mode, top, lockScroll } = CVMY.layout.computeLayout({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        playerBottom: player ? player.getBoundingClientRect().bottom : null,
        headerBottom: header ? header.getBoundingClientRect().bottom : null,
        maxHeight: this.settings.maxHeight,
      });
      this.panel.style.top = top + "px";
      this.panel.classList.toggle("cvmy-side", mode === "side");
      document.documentElement.classList.toggle("cvmy-scroll-lock", lockScroll);
      const fullscreen = document.fullscreenElement !== null && document.fullscreenElement !== undefined;
      const sideWidth = mode === "side" && !fullscreen ? this.panel.getBoundingClientRect().width : 0;
      this.fitPlayer(sideWidth);
    }

    /**
     * 横向きでパネルを開いている間、プレーヤーの外枠の幅をパネルの分だけ縮め、
     * 動画全体がパネルの左側に見えるようにする（docs/phase2-research.md 5章）。
     * 0 を渡すと元に戻す。プレーヤーの中身には手を入れない。
     * @param {number} sideWidth 右側のパネルの幅（px）
     */
    fitPlayer(sideWidth) {
      const player = document.querySelector(CVMY.selectors.playerContainer);
      if (!(player instanceof HTMLElement)) return;
      const value = sideWidth > 0 ? Math.max(0, Math.round(window.innerWidth - sideWidth)) + "px" : "";
      if (player.style.width === value) return;
      player.style.width = value;
      // プレーヤーは window の resize イベントで動画の大きさを計算し直す（外枠の変化だけでは追従しない）
      window.dispatchEvent(new Event("resize"));
    }

    updateFullscreen() {
      const hidden = document.fullscreenElement !== null && document.fullscreenElement !== undefined;
      this.panel?.classList.toggle("cvmy-hidden-fullscreen", hidden);
      this.button?.classList.toggle("cvmy-hidden-fullscreen", hidden);
      // 全画面表示ではプレーヤーの幅を元に戻し、終わったら縮め直す
      this.scheduleLayout();
    }

    /** チャットの中身を読み込む（読み込み直す） */
    async load() {
      if (!this.panel || !this.body || this.videoId === null) return;
      const generation = ++this.generation;
      const videoId = this.videoId;
      clearTimeout(this.loadTimer);
      this.stopFrameWatchers();
      const dark = CVMY.video.isPageDark();
      this.panel.classList.toggle("cvmy-theme-dark", dark);
      this.showStatus("loading");

      const { kind, channelId } = await CVMY.video.detectChat(videoId, CVMY.selectors.moviePlayer);
      if (generation !== this.generation || !this.body) return;
      if (!this.isOwner()) {
        this.retire();
        return;
      }
      if (kind === "none") {
        this.showStatus("message", msg("statusNoChat"));
        return;
      }
      const replay = kind === "archive";
      if (replay && channelId === null) {
        this.showStatus("message", msg("statusNoChat"));
        return;
      }
      // live・upcoming・unknown はライブチャット、archive はチャットリプレイを読み込む
      const frame = document.createElement("iframe");
      frame.className = "cvmy-frame";
      frame.title = msg("panelTitle");
      frame.src = replay
        ? CVMY.video.buildReplayUrl(videoId, channelId, { dark, offsetMs: this.contentTimeMs() })
        : CVMY.video.buildChatUrl(videoId, { dark });
      // 準備完了の合図は、iframe 内の chat-frame.js が描画を確かめて送るもの（早い）と、
      // iframe の load イベント（遅い。www.youtube.com の権限がないときはこちらだけ）の早いほう。
      let ready = false;
      const onReady = () => {
        if (generation !== this.generation || ready) return;
        ready = true;
        clearTimeout(this.loadTimer);
        this.body?.classList.remove("cvmy-is-loading");
        this.body?.querySelector(".cvmy-status")?.remove();
        if (replay) this.startReplaySync(frame, generation);
      };
      /** @param {MessageEvent} event */
      const onMessage = (event) => {
        if (event.origin !== "https://www.youtube.com" || event.source !== frame.contentWindow) return;
        if (event.data && typeof event.data === "object" && event.data["cvmy-frame-ready"] === true) onReady();
      };
      window.addEventListener("message", onMessage);
      this.frameCleanup = () => window.removeEventListener("message", onMessage);
      frame.addEventListener("load", onReady);
      // タイムアウトしても iframe は残し、エラー表示を上に重ねる。遅れて読み込みが終われば load で消える。
      this.loadTimer = window.setTimeout(() => {
        if (generation !== this.generation) return;
        this.showStatus("error", msg("statusTimeout"), { keepFrame: true });
      }, LOAD_TIMEOUT_MS);
      this.body.appendChild(frame);
    }

    /** @returns {HTMLVideoElement | null} */
    findVideo() {
      const v = document.querySelector(CVMY.selectors.mainVideo);
      return v instanceof HTMLVideoElement ? v : null;
    }

    /** 本編の再生位置（ミリ秒）。広告中は広告の再生位置になってしまうので 0 を返す */
    contentTimeMs() {
      if (document.querySelector(CVMY.selectors.adShowing)) return 0;
      return (this.findVideo()?.currentTime ?? 0) * 1000;
    }

    /**
     * チャットリプレイに再生位置と再生状態を送り続ける（R2）。
     * PC 版は onVideoProgress のたびに秒数を送っている。ここでは video 要素のイベントで同じことをする。
     * iframe 内の replay-relay.js が受け取り、YouTube のチャットが受け付ける形で送り直す。
     * @param {HTMLIFrameElement} frame
     * @param {number} generation
     */
    startReplaySync(frame, generation) {
      this.stopFrameWatchers();
      /** @param {Event | null} event */
      const send = (event) => {
        if (generation !== this.generation || !frame.contentWindow || !this.isOwner()) {
          this.stopFrameWatchers();
          return;
        }
        // プレーヤーが video 要素を作り直しても追従できるよう、要素はイベントのたびに探し直す
        const video = this.findVideo();
        if (!video || (event && event.target !== video)) return;
        /** @type {{ progress?: number, state?: number }} */
        let payload;
        if (document.querySelector(CVMY.selectors.adShowing)) {
          // 広告中の currentTime は広告の再生位置なので送らず、チャットを止めておく
          payload = { state: 2 };
        } else {
          payload = { progress: video.currentTime };
          const type = event ? event.type : "";
          if (type === "waiting") payload.state = 3;
          else if (video.paused) payload.state = 2;
          else if (type !== "timeupdate") payload.state = 1;
        }
        frame.contentWindow.postMessage({ "cvmy-replay": payload }, "https://www.youtube.com");
      };
      // メディアのイベントはバブリングしないので、document でキャプチャして受け取る
      const events = ["timeupdate", "seeked", "play", "playing", "pause", "waiting", "ratechange"];
      for (const e of events) document.addEventListener(e, send, true);
      this.replaySync = () => {
        for (const e of events) document.removeEventListener(e, send, true);
      };
      send(null);
    }

    /** iframe に関するイベントの監視（再生位置の同期・準備完了の待ち受け）をすべて止める */
    stopFrameWatchers() {
      this.replaySync?.();
      this.replaySync = null;
      this.frameCleanup?.();
      this.frameCleanup = null;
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
        // スピナー（panel.css）と文言を並べて出す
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
