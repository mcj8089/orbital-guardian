// ============================================================
// 域名锁配置 —— 公共 SDK 读取 window.SDK_DOMAIN
// 仅允许 localhost 与 pipygames.com 运行；其它域名加载后 3 秒跳转。
// ============================================================
window.SDK_DOMAIN = {
  enabled: true,
  // 白名单：本地开发 / 官方站点
  allowedHosts: [
    "localhost",
    "127.0.0.1",
    "::1",
    "pipygames.com",
    "www.pipygames.com",
  ],
  redirectUrl: "https://pipygames.com",
  redirectDelayMs: 3000,
  allowFileProtocol: true, // 本地双击 file:// 也允许（上线前可改 false）
  allowIframe: true,
  debug: false,
};
