// ============================================================
// 存档（localStorage + 公共 SDK 防作弊校验）
// ============================================================
export class SaveManager {
  constructor(sdk) {
    this.sdk = sdk;
    this.key = "og_save";
  }

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const o = JSON.parse(raw);
        if (this.sdk && this.sdk.shield) this.sdk.shield.verify(o, "og_save");
        return o;
      }
    } catch (e) {}
    return { best: 0, muted: false };
  }

  save(o) {
    try {
      localStorage.setItem(this.key, JSON.stringify(o));
      if (this.sdk && this.sdk.shield) this.sdk.shield.save(o, "og_save");
    } catch (e) {}
  }
}
