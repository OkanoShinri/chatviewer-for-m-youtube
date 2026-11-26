// @ts-check
// オプション画面：設定の読み書きと、ホスト権限の確認・要求（docs/phase2-research.md 2・3章）
(function (root) {
  /** @type {any} */
  const ext = /** @type {any} */ (root).browser ?? /** @type {any} */ (root).chrome;
  /** @type {any} */
  const CVMY = /** @type {any} */ (root).CVMY;
  // m.youtube.com：ボタンとパネル。www.youtube.com：チャットリプレイを再生位置に同期させる中継（docs/replay-research.md）
  const ORIGINS = ["https://m.youtube.com/*", "https://www.youtube.com/*"];

  /** @param {string} key */
  function msg(key) {
    return ext.i18n.getMessage(key) || "";
  }

  /** data-i18n 属性の要素に文言を入れる（innerHTML は使わない） */
  function localize() {
    document.documentElement.lang = ext.i18n.getUILanguage();
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const text = msg(/** @type {HTMLElement} */ (el).dataset.i18n || "");
      if (text) el.textContent = text;
    }
  }

  /** @param {import("../content/settings.js").Settings} settings */
  function render(settings) {
    /** @type {HTMLInputElement} */ (document.getElementById("cvmy-autoOpen")).checked = settings.autoOpen;
    for (const name of /** @type {const} */ (["buttonPosition", "maxHeight"])) {
      for (const input of document.querySelectorAll(`input[name="${name}"]`)) {
        const radio = /** @type {HTMLInputElement} */ (input);
        radio.checked = radio.value === settings[name];
      }
    }
  }

  function bind() {
    const autoOpen = /** @type {HTMLInputElement} */ (document.getElementById("cvmy-autoOpen"));
    autoOpen.addEventListener("change", () => CVMY.settings.save({ autoOpen: autoOpen.checked }));
    for (const name of ["buttonPosition", "maxHeight"]) {
      for (const input of document.querySelectorAll(`input[name="${name}"]`)) {
        input.addEventListener("change", () => {
          const radio = /** @type {HTMLInputElement} */ (input);
          // 変えた項目だけを保存する（normalize の結果をそのまま保存すると、他の項目が既定値で上書きされる）
          if (radio.checked) CVMY.settings.save({ [name]: CVMY.settings.normalize({ [name]: radio.value })[name] });
        });
      }
    }
  }

  async function renderPermission() {
    const section = /** @type {HTMLElement} */ (document.getElementById("cvmy-permission"));
    const text = /** @type {HTMLElement} */ (document.getElementById("cvmy-permission-text"));
    const button = /** @type {HTMLButtonElement} */ (document.getElementById("cvmy-permission-request"));
    let granted = false;
    try {
      granted = await ext.permissions.contains({ origins: ORIGINS });
    } catch {
      granted = false;
    }
    section.hidden = false;
    text.textContent = msg(granted ? "permissionGranted" : "permissionMissing");
    button.hidden = granted;
  }

  async function main() {
    localize();
    bind();
    // 設定を変えるのはこの画面だけなので、描画は開いたときの1回でよい
    render(await CVMY.settings.load());

    const button = /** @type {HTMLButtonElement} */ (document.getElementById("cvmy-permission-request"));
    button.addEventListener("click", async () => {
      try {
        // ユーザー操作の中で呼ぶ必要がある
        await ext.permissions.request({ origins: ORIGINS });
      } finally {
        renderPermission();
      }
    });
    ext.permissions.onAdded?.addListener(renderPermission);
    ext.permissions.onRemoved?.addListener(renderPermission);
    renderPermission();
  }

  main();
})(globalThis);
