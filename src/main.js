// ============================================================
// 入口：域名锁 → SDK 初始化 → 素材加载 → 组装依赖 → 启动游戏
// ============================================================
import { enforceDomain } from "./core/domainlock.js";
import { AdManager } from "./core/ads.js";
import { SaveManager } from "./core/save.js";
import { ShareManager, SHARE_PLATFORMS } from "./core/share.js";
import { I18n } from "./core/i18n.js";
import { AudioManager } from "./core/audio.js";
import { preloadImages, ASSETS } from "./core/assets.js";
import { UI } from "./ui/ui.js";
import { Game } from "./game/game.js";

async function main() {
  const sdk = window.GameSDK ? window.GameSDK.init() : null;

  // --- 域名锁：未授权域名先锁定界面并倒计时跳转 ---
  const i18n = new I18n();
  i18n.apply(document);
  const locked = enforceDomain(sdk, {
    onLock: () => {
      const load = document.getElementById("loading");
      const bar = document.getElementById("loadBar");
      const pct = document.getElementById("loadPct");
      const title = load && load.querySelector(".load-title");
      if (title) { title.textContent = i18n.t("lock.title"); title.classList.add("danger"); }
      if (pct) pct.textContent = i18n.t("lock.msg");
      if (bar) bar.classList.add("danger");
    },
    onTick: (left) => {
      const pct = document.getElementById("loadPct");
      if (pct) pct.textContent = i18n.t("lock.msg") + " " + left;
    },
  });
  if (locked) return; // 已锁定，等待跳转

  // --- 提前进度桩：UI 创建前加载进度也能落到加载条上 ---
  const setProgress = (p) => {
    const bar = document.getElementById("loadBar");
    const pct = document.getElementById("loadPct");
    if (bar) bar.style.width = Math.round(p * 100) + "%";
    if (pct) pct.textContent = Math.round(p * 100) + "%";
  };
  window.__ui = { setProgress };

  // --- 加载图片（进度 0~0.5）---
  const images = await preloadImages((p) => setProgress(p * 0.5));
  window.__OG_IMAGES = images; // 分享卡片取图用

  // --- 音频（进度 0.5~0.9）---
  const audio = new AudioManager();
  audio.init();
  const audioUrls = {};
  for (const [k, url] of Object.entries(ASSETS.audio)) audioUrls[k] = url;
  await audio.load(audioUrls);
  setProgress(0.95);

  // --- 依赖组装 ---
  const save = new SaveManager(sdk);
  const ads = new AdManager(sdk);
  ads.bindOverlay(document.getElementById("adOverlay"));

  const share = new ShareManager(sdk, i18n, {
    getSnapshot: () => document.getElementById("gameCanvas"),
    getNickname: () => (save.load().nickname || "Guardian"),
  });
  share.SHARE_PLATFORMS = SHARE_PLATFORMS;

  const canvas = document.getElementById("gameCanvas");
  const ui = new UI({ i18n, audio, share, game: null });
  window.__ui = ui;

  const game = new Game({ canvas, images, audio, ui, i18n, sdk, share, save });
  ui.game = game;

  // --- 尺寸自适应（用布局视口 clientWidth/Height，避免异常 innerHeight） ---
  const fit = () => {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    if (!vw || !vh) return;
    game.resize();
    const s = Math.min(vw / game.W, vh / game.H);
    canvas.style.width = Math.round(game.W * s) + "px";
    canvas.style.height = Math.round(game.H * s) + "px";
    document.documentElement.style.setProperty("--stage-w", Math.round(game.W * s) + "px");
    document.documentElement.style.setProperty("--stage-h", Math.round(game.H * s) + "px");
  };
  window.addEventListener("resize", fit);
  fit();
  // 视口稳定后再校正几次（无头/iframe 环境首帧尺寸可能不准）
  setTimeout(fit, 300);
  setTimeout(fit, 1000);
  requestAnimationFrame(() => fit());

  // --- 恢复静音偏好（静音状态写回存档） ---
  const saved = save.load();
  if (saved.muted) ui.toggleMute();
  ui.el.btnSound && ui.el.btnSound.addEventListener("click", () => {
    const o = save.load(); o.muted = audio.muted; save.save(o);
  });

  // --- 启动 ---
  sdk && sdk.trackLoad({ ms: Math.round(performance.now()) });
  setProgress(1);
  ui.hideLoading();
  game.start();
  game.showMenu();
}

main().catch((e) => {
  console.error("[OrbitalGuardian] 启动失败：", e);
  const pct = document.getElementById("loadPct");
  if (pct) pct.textContent = "Error: " + e.message;
});
