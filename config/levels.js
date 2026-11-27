// ============================================================
// 关卡布局与数值 —— 程序化生成难度曲线
// 每 5 关出现一次 BOSS（末日彗星）。等级越高陨石越快、越多、越硬。
// ============================================================
export const BOSS_EVERY = 5;

// 根据关卡序号返回该关配置
export function getLevel(n) {
  const isBoss = n % BOSS_EVERY === 0;
  const t = Math.max(0, n - 1);
  return {
    index: n,
    isBoss,
    // 需要清空的陨石数量（BOSS 关以小陨石波次为主）
    meteors: isBoss ? 0 : 6 + Math.floor(t * 1.7),
    spawnInterval: Math.max(0.4, 1.3 - t * 0.05),
    speedMul: 1 + t * 0.06,
    hpMul: 1 + t * 0.13,
    minionWaves: isBoss ? 3 : 0, // BOSS 攻击波次
  };
}

// 等级 -> 中文/英文难度描述（用于 HUD 提示）
export function levelTag(n) {
  if (n % BOSS_EVERY === 0) return { en: "BOSS", zh: "BOSS" };
  if (n <= 2) return { en: "Calm", zh: "平静" };
  if (n <= 5) return { en: "Rising", zh: "升温" };
  if (n <= 9) return { en: "Crisis", zh: "危机" };
  return { en: "Apocalypse", zh: "末日" };
}
