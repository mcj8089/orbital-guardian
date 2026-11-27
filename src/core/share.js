// ============================================================
// 社媒分享
//  - 移动端优先调用原生 Web Share API（navigator.share）一键调起系统面板
//  - 桌面端点击平台按钮打开官方分享 URL（新标签）
//  - TikTok / Instagram / YouTube 无通用网页接口：生成带昵称 + logo + 网址的
//    分享卡片 PNG，引导用户发到对应 App 并粘贴链接
//  - 每次分享触发 SDK 埋点（平台 + 结果）
// ============================================================
import { ASSETS } from "./assets.js";

export const SHARE_LINK = "https://pipygames.com";

// 平台定义：type=card 表示无网页分享接口，走「生成卡片 + 复制链接」
export const SHARE_PLATFORMS = [
  { id: "facebook", label: "Facebook", emoji: "📘", color: "#1877F2",
    url: (u, t) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
  { id: "x", label: "X", emoji: "🐦", color: "#1d9bf0",
    url: (u, t) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}` },
  { id: "reddit", label: "Reddit", emoji: "👽", color: "#ff4500",
    url: (u, t) => `https://www.reddit.com/submit?url=${encodeURIComponent(u)}&title=${encodeURIComponent(t)}` },
  { id: "whatsapp", label: "WhatsApp", emoji: "💬", color: "#25D366",
    url: (u, t) => `https://api.whatsapp.com/send?text=${encodeURIComponent(t + " " + u)}` },
  { id: "telegram", label: "Telegram", emoji: "✈️", color: "#229ED9",
    url: (u, t) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}` },
  { id: "linkedin", label: "LinkedIn", emoji: "💼", color: "#0A66C2",
    url: (u, t) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}` },
  { id: "youtube", label: "YouTube", emoji: "▶️", color: "#FF0000", type: "card" },
  { id: "tiktok", label: "TikTok", emoji: "♪", color: "#00f2ea", type: "card" },
  { id: "instagram", label: "Instagram", emoji: "📷", color: "#E1306C", type: "card" },
];

export class ShareManager {
  constructor(sdk, i18n, opts = {}) {
    this.sdk = sdk;
    this.i18n = i18n;
    this.getSnapshot = opts.getSnapshot || (() => null); // 返回游戏 canvas
    this.getNickname = opts.getNickname || (() => "Player");
  }

  getLink() { return SHARE_LINK; }

  getText(score) {
    return this.i18n.t("share.text", { score: String(score || 0) });
  }

  track(platform, result) {
    if (this.sdk && this.sdk.track) {
      this.sdk.track("share", { platform, result: result || "ok" });
    }
  }

  // 移动端原生分享
  async nativeShare(score) {
    const text = this.getText(score);
    const url = this.getLink();
    if (navigator.share) {
      try {
        await navigator.share({ title: this.i18n.t("game.title"), text, url });
        this.track("native", "ok");
        return true;
      } catch (e) {
        this.track("native", "cancel");
        return false;
      }
    }
    return false;
  }

  // 统一分享入口，返回 {type:'open'|'card', url?, card?}
  async share(platform, score) {
    const text = this.getText(score);
    const url = this.getLink();
    // 移动端且支持原生分享：除卡片类平台外优先原生
    if (platform.type !== "card" && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      const ok = await this.nativeShare(score);
      if (ok) return { type: "native" };
    }
    if (platform.type === "card") {
      const card = this.generateCard(score);
      this.track(platform.id, "card");
      return { type: "card", card };
    }
    const u = platform.url(url, text);
    window.open(u, "_blank", "noopener");
    this.track(platform.id, "open");
    return { type: "open", url: u };
  }

  // 生成分享卡片：背景 + 游戏截图 + logo + 昵称 + 网址
  generateCard(score) {
    const W = 1080, H = 1350;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const c = cv.getContext("2d");

    // 背景
    const bg = this._img("shareCard");
    if (bg && bg.complete) {
      c.drawImage(bg, 0, 0, W, H);
    } else {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#0a1430"); g.addColorStop(1, "#05070f");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }

    // 顶部暗化条放标题
    c.fillStyle = "rgba(3,8,20,0.55)";
    c.fillRect(0, 0, W, 200);
    const em = this._img("emblem");
    if (em && em.complete) {
      c.drawImage(em, 60, 50, 100, 100);
    }
    c.fillStyle = "#ffffff";
    c.font = "bold 56px 'Segoe UI', system-ui, sans-serif";
    c.textBaseline = "middle";
    c.fillText(this.i18n.t("share.cardTitle"), 190, 100);
    c.font = "26px 'Segoe UI', system-ui, sans-serif";
    c.fillStyle = "#9fd8ff";
    c.fillText(this.i18n.t("share.cardSub"), 192, 150);

    // 游戏截图
    const snap = this.getSnapshot && this.getSnapshot();
    const sx = 70, sy = 230, sw = W - 140, sh = 560;
    c.save();
    c.shadowColor = "rgba(57,230,255,0.5)";
    c.shadowBlur = 30;
    c.fillStyle = "#000";
    this._roundRect(c, sx, sy, sw, sh, 24); c.fill();
    c.restore();
    if (snap) {
      c.save();
      this._roundRect(c, sx, sy, sw, sh, 24); c.clip();
      c.drawImage(snap, 0, 0, snap.width, snap.height, sx, sy, sw, sh);
      c.restore();
    }

    // 分数
    c.fillStyle = "#39e6ff";
    c.font = "bold 120px 'Segoe UI', system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(String(score || 0), W / 2, 880);
    c.fillStyle = "#cfeaff";
    c.font = "30px 'Segoe UI', system-ui, sans-serif";
    c.fillText(this.i18n.t("hud.score"), W / 2, 950);
    c.textAlign = "left";

    // 昵称
    c.fillStyle = "#ffffff";
    c.font = "34px 'Segoe UI', system-ui, sans-serif";
    c.fillText(this.i18n.t("share.title"), 70, 1030);
    c.fillStyle = "#ffd27a";
    c.font = "bold 40px 'Segoe UI', system-ui, sans-serif";
    c.fillText(this.getNickname(), 70, 1085);

    // 网址条
    c.fillStyle = "rgba(57,230,255,0.12)";
    this._roundRect(c, 70, 1160, W - 140, 110, 18); c.fill();
    c.fillStyle = "#39e6ff";
    c.font = "bold 40px 'Segoe UI', system-ui, sans-serif";
    c.fillText("🔗 " + SHARE_LINK, 110, 1215);

    return cv.toDataURL("image/png");
  }

  _img(key) { return window.__OG_IMAGES && window.__OG_IMAGES[key]; }

  _roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  async copyLink() {
    const url = this.getLink();
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch (e) {
      // 降级：临时输入框
      try {
        const ta = document.createElement("textarea");
        ta.value = url; document.body.appendChild(ta); ta.select();
        document.execCommand("copy"); document.body.removeChild(ta);
        return true;
      } catch (e2) { return false; }
    }
  }
}
