// ============================================================
// 域名锁封装 —— 直接调用公共 SDK 的 guardDomain。
// 未授权域名会等待 redirectDelayMs 后跳转到 redirectUrl（默认 pipygames.com）。
// 返回 true 表示被锁定（游戏应停止初始化）。
// ============================================================
export function enforceDomain(sdk, { onLock, onTick } = {}) {
  if (!sdk || typeof sdk.guardDomain !== "function") return false;
  return sdk.guardDomain({
    onLock: (delay) => onLock && onLock(delay),
    onTick: (left) => onTick && onTick(left),
  });
}
