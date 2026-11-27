// ============================================================
// 游戏核心参数（物理 / 相机 / 世界主题）—— 调手感改这里
// 全部为纯数据，游戏逻辑只读配置，方便平衡性调整。
// ============================================================
export const GAME_CONFIG = {
  lang: "en", // 默认英文；游戏内不提供语言切换按钮，由本配置控制
  version: "1.0.0",
  appId: "orbital-guardian",
  appName: "Orbital Guardian",

  canvas: { width: 1280, height: 720 },

  world: {
    earthLineY: 600, // 陨石撞击地球的判定线（逻辑坐标）
    spawnTop: -90, // 陨石生成在屏幕上方之外
  },

  player: {
    x: 640,
    y: 652,
    moveSpeed: 540, // 键盘左右移动速度（像素/秒）
    minX: 80,
    maxX: 1200,
    fireRate: 0.16, // 普通射击间隔（秒）
    rapidFireRate: 0.07, // 急速射击间隔
    bulletSpeed: 1000,
    bulletDamage: 1,
    bulletRadius: 7,
    multishotAngles: [-13, 0, 13], // 多重射击角度（度）
    maxBullets: 80,
  },

  meteors: {
    baseSpeed: [70, 150], // 下落速度范围（像素/秒）
    speedPerLevel: 7,
    radius: [24, 50],
    rotationSpeed: [0.3, 1.4], // 自转角速度（弧度/秒）
    scoreBase: 100,
    earthDamage: { small: 6, medium: 12, large: 22 }, // 按体型给地球造成伤害
    spawnInterval: 1.25, // 基础生成间隔
    minInterval: 0.32,
    hpBase: 1,
  },

  boss: {
    hp: 140,
    radius: 130,
    speed: 24,
    earthDamage: 55,
    attackInterval: 2.0,
    minions: 3, // 每次攻击召唤的小陨石数
  },

  earth: { maxHP: 100, startHP: 100 },

  powerups: {
    dropChance: 0.17, // 每摧毁一个陨石的掉落概率
    fallSpeed: [55, 105],
    types: ["shield", "rapid", "multi", "repair", "bomb"],
    duration: { rapid: 8, multi: 10, shield: 14 }, // 增益持续秒数
    shieldHits: 4, // 护盾可吸收次数
    repairAmount: 25, // 修复地球血量
    radius: 26,
  },

  combo: { window: 2.6, step: 0.12, max: 5 }, // 连击倍数上限

  fx: { shakeDecay: 5.5, maxShake: 24 },

  colors: {
    accent: "#39e6ff",
    accent2: "#ffb347",
    danger: "#ff4d6d",
    good: "#5cff9d",
    shield: "#7ad7ff",
  },
};
