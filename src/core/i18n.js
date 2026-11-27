// ============================================================
// 国际化（i18n）
// 语言由 config/game.config.js 的 lang 决定（默认英文），游戏内不提供切换按钮。
// 用法：i18n.t("key", {score: 123})；或给 DOM 节点加 data-i18n="key" 后调用 apply()。
// ============================================================
import { LOCALES } from "../../config/locales.js";
import { GAME_CONFIG } from "../../config/game.config.js";

export class I18n {
  constructor() {
    this.lang = (GAME_CONFIG.lang || "en").toLowerCase();
    if (!LOCALES[this.lang]) this.lang = "en";
    this.dict = LOCALES[this.lang];
  }

  /** 取文案，支持 {var} 占位替换；缺失时回退英文 */
  t(key, vars) {
    let s = this.dict[key];
    if (s == null) s = LOCALES.en[key];
    if (s == null) return key;
    if (vars) {
      for (const k in vars) s = s.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
    }
    return s;
  }

  /** 把页面中所有 data-i18n / data-i18n-html 节点套用当前语言 */
  apply(root = document) {
    if (!root) return;
    root.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = this.t(el.getAttribute("data-i18n"));
    });
    root.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = this.t(el.getAttribute("data-i18n-html"));
    });
    root.documentElement && root.documentElement.setAttribute("lang", this.lang);
  }
}
