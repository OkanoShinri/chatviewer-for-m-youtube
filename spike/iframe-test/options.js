// @ts-check
// Phase 0 spike: DNR ルールセットの ON/OFF 切り替え
/* global browser, chrome */
const api = typeof browser !== "undefined" ? browser : chrome;
const ids = ["ua_desktop", "ch_desktop"];
const status = /** @type {HTMLElement} */ (document.getElementById("status"));

async function refresh() {
  const enabled = await api.declarativeNetRequest.getEnabledRulesets();
  for (const id of ids) {
    const el = /** @type {HTMLInputElement} */ (document.getElementById(id));
    el.checked = enabled.includes(id);
  }
  status.textContent = "enabled: " + JSON.stringify(enabled);
}

for (const id of ids) {
  const el = /** @type {HTMLInputElement} */ (document.getElementById(id));
  el.addEventListener("change", async () => {
    try {
      await api.declarativeNetRequest.updateEnabledRulesets(
        el.checked ? { enableRulesetIds: [id] } : { disableRulesetIds: [id] }
      );
    } catch (e) {
      status.textContent = "error: " + String(e);
      return;
    }
    refresh();
  });
}
refresh();
