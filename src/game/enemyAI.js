// ============================================================
// 敌人 AI：陨石运动 + BOSS 攻击模式
// ============================================================
import { rand, clamp } from "./physics.js";

const TYPES = ["molten", "icy", "iron"];

// 生成一个陨石的参数（受关卡难度系数影响）
export function spawnMeteorParams(level, cfg) {
  const type = TYPES[Math.floor(Math.random() * TYPES.length)];
  const r = rand(cfg.radius[0], cfg.radius[1]);
  const speed = rand(cfg.baseSpeed[0], cfg.baseSpeed[1]) * (level.speedMul || 1);
  const big = r > cfg.radius[1] * 0.82;
  const hp = Math.max(1, Math.round(cfg.hpBase * (level.hpMul || 1) * (big ? 1.8 : 1)));
  return {
    type,
    r,
    vy: speed,
    vx: rand(-45, 45),
    hp,
    maxHp: hp,
    spin: rand(cfg.rotationSpeed[0], cfg.rotationSpeed[1]) * (Math.random() < 0.5 ? 1 : -1),
  };
}

export function updateMeteor(m, dt) {
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  m.angle += m.spin * dt;
  m.vx += Math.sin(m.y * 0.012) * 6 * dt; // 轻微蛇形漂移
  if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt * 4);
}

// BOSS：缓慢悬停后周期性召唤小陨石
export function updateBoss(b, dt, api) {
  if (b.y < b.hoverY) {
    b.y += b.vy * dt;
  } else {
    b.attackTimer -= dt;
  }
  b.angle += b.spin * dt;
  b.x += Math.sin(b.y * 0.01 + b.angle) * 18 * dt; // 缓慢横移

  if (b.attackTimer <= 0 && b.y >= b.hoverY) {
    b.attackTimer = b.attackInterval;
    for (let i = 0; i < b.minions; i++) {
      api.spawnMinion(rand(180, 1100), -50, rand(90, 170));
    }
  }
}
