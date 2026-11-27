// ============================================================
// 广告配置 —— 公共 SDK 读取 window.SDK_ADS
// 当前无广告账号：enabled=false，游戏内不出现任何广告按钮，流程自动降级。
// 拿到账号后把 enabled 改为 true 并填写各 placement 的 id 即可。
// 接口与原游戏 Ads 完全一致：GameSDK.ads.canShow / showRewarded / showInterstitial
// ============================================================
window.SDK_ADS = {
  enabled: false, // 上线接入广告时改 true
  provider: "mock", // none | mock | y8bridge | custom（Poki/CrazyGames 为竞品，不接）
  testMode: true,
  global: {
    pauseGameDuringAd: true,
    muteAudioDuringAd: true,
    fillTimeoutMs: 9000,
    simulateMs: 1200,
  },
  placements: {
    // 复活：看完激励视频继续游戏
    revive: { format: "rewarded", id: "", enabled: true, maxPerRun: 1, cooldownMs: 0, sdk: "" },
    // 结算双倍金币
    doubleCoins: { format: "rewarded", id: "", enabled: true, maxPerRun: 1, cooldownMs: 0, sdk: "" },
    // 通关间隙插屏
    stageClear: { format: "interstitial", id: "", enabled: false, everyNLevels: 3, cooldownMs: 45000, sdk: "" },
    // 游戏结束插屏
    gameOver: { format: "interstitial", id: "", enabled: false, everyNPlays: 2, cooldownMs: 60000, sdk: "" },
  },
  providerConfig: {
    custom: { scriptUrl: "", adapterGlobal: "GameAdAdapter" },
  },
  mockText: "广告播放中…",
};
