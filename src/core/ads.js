// ============================================================
// 广告封装 —— 直接复用公共 SDK 的 AdManager（接口与原游戏 Ads 一致）
// 当前 ads.enabled=false，canShow 返回 false，调用方据此自动降级（不弹广告、不显示按钮）。
// ============================================================
export class AdManager {
  constructor(sdk) {
    this.sdk = sdk;
    this.overlay = null;
  }

  bindOverlay(el) {
    this.overlay = el;
    if (this.sdk && this.sdk.ads && typeof this.sdk.ads.bindOverlay === "function") {
      this.sdk.ads.bindOverlay({
        show: (text) => this._show(text),
        hide: () => this._hide(),
      });
    }
  }

  _show(text) {
    if (!this.overlay) return;
    const t = this.overlay.querySelector(".ad-text");
    if (t) t.textContent = text || "";
    this.overlay.classList.add("show");
  }

  _hide() {
    if (this.overlay) this.overlay.classList.remove("show");
  }

  canShow(name) {
    return this.sdk && this.sdk.ads ? this.sdk.ads.canShow(name) : false;
  }

  async showRewarded(name) {
    if (!this.canShow(name)) return false;
    return await this.sdk.ads.showRewarded(name);
  }

  async showInterstitial(name, ctx) {
    if (!this.canShow(name)) return false;
    return await this.sdk.ads.showInterstitial(name, ctx);
  }
}
