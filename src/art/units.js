// ============================================================
// 单位美术：玩家防御炮塔、陨石、BOSS、增益胶囊
// 全部基于 AI 生成贴图 + 程序化光效（推进火焰 / 辉光 / 受击高光 / 核心脉冲）。
// ============================================================
import { TAU, clamp, lerp } from "../game/physics.js";

const METEOR_IMG = { molten: "meteorMolten", icy: "meteorIcy", iron: "meteorIron" };
const METEOR_TINT = { molten: "255,140,60", icy: "120,210,255", iron: "200,120,255" };

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}
function noGlow(ctx) { ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; }

// 玩家炮塔：贴图 + 推进火焰 + 瞄准旋转 + 后坐力
export function drawPlayer(ctx, img, p, t, aimAngle) {
  const size = 132;
  ctx.save();
  ctx.translate(p.x - Math.cos(aimAngle) * p.recoil, p.y - Math.sin(aimAngle) * p.recoil);
  ctx.rotate(aimAngle + Math.PI / 2); // 贴图默认朝上

  // 推进火焰（尾部 = 下方）
  const flame = 0.7 + 0.3 * Math.sin(t * 40) + Math.random() * 0.1;
  ctx.save();
  glow(ctx, "rgba(120,220,255,0.9)", 24);
  const fg = ctx.createRadialGradient(0, size * 0.42, 2, 0, size * 0.42, size * 0.5 * flame);
  fg.addColorStop(0, "rgba(220,250,255,0.95)");
  fg.addColorStop(0.4, "rgba(90,200,255,0.8)");
  fg.addColorStop(1, "rgba(40,120,255,0)");
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(0, size * 0.42, size * 0.16 * flame, size * 0.42 * flame, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 机体辉光
  glow(ctx, "rgba(57,230,255,0.7)", 18);
  if (img && img.complete) {
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
  } else {
    ctx.fillStyle = "#39e6ff";
    ctx.beginPath();
    ctx.moveTo(0, -size / 2);
    ctx.lineTo(size / 2, size / 2);
    ctx.lineTo(-size / 2, size / 2);
    ctx.closePath();
    ctx.fill();
  }
  noGlow(ctx);

  // 护盾buff：机体淡蓝光环
  if (p.buffs && p.buffs.shield > 0) {
    ctx.strokeStyle = "rgba(122,215,255,0.8)";
    ctx.lineWidth = 3;
    glow(ctx, "rgba(122,215,255,0.8)", 14);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.62, 0, TAU);
    ctx.stroke();
    noGlow(ctx);
  }
  ctx.restore();
}

// 陨石：贴图 + 自转 + 类型辉光 + 受击高光 + 损伤染色
export function drawMeteor(ctx, img, m, t) {
  const imgKey = METEOR_IMG[m.type] || "meteorMolten";
  const tex = img && img[imgKey];
  const tint = METEOR_TINT[m.type] || "255,140,60";
  const d = m.r * 2;

  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.angle);

  glow(ctx, `rgba(${tint},0.55)`, 18);
  if (tex && tex.complete) {
    ctx.drawImage(tex, -m.r, -m.r, d, d);
  } else {
    const g = ctx.createRadialGradient(0, 0, m.r * 0.2, 0, 0, m.r);
    g.addColorStop(0, `rgba(${tint},1)`);
    g.addColorStop(1, "rgba(20,20,30,1)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, m.r, 0, TAU); ctx.fill();
  }
  noGlow(ctx);

  // 损伤染色
  if (m.maxHp > 1 && m.hp < m.maxHp) {
    const dmg = 1 - m.hp / m.maxHp;
    ctx.fillStyle = `rgba(255,60,60,${0.25 * dmg})`;
    ctx.beginPath(); ctx.arc(0, 0, m.r, 0, TAU); ctx.fill();
  }
  // 受击高光
  if (m.hitFlash > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(255,255,255,${clamp(m.hitFlash, 0, 1) * 0.8})`;
    ctx.beginPath(); ctx.arc(0, 0, m.r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}

// BOSS：末日彗星，缓慢旋转 + 核心脉冲 + 血量越低越危险
export function drawBoss(ctx, img, b, t) {
  const d = b.r * 2;
  const hpFrac = clamp(b.hp / b.maxHp, 0, 1);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);

  // 危险光环
  if (hpFrac < 0.6) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    ctx.strokeStyle = `rgba(255,80,90,${0.3 + 0.4 * pulse})`;
    ctx.lineWidth = 4;
    glow(ctx, "rgba(255,80,90,0.7)", 30);
    ctx.beginPath(); ctx.arc(0, 0, b.r * 1.25, 0, TAU); ctx.stroke();
    noGlow(ctx);
  }

  glow(ctx, "rgba(255,120,40,0.5)", 26);
  if (img && img.boss && img.boss.complete) {
    ctx.drawImage(img.boss, -b.r, -b.r, d, d);
  } else {
    const g = ctx.createRadialGradient(0, 0, b.r * 0.2, 0, 0, b.r);
    g.addColorStop(0, "#ffcaa0");
    g.addColorStop(1, "#3a1a10");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
  }
  noGlow(ctx);

  // 暴露的熔岩核心脉冲
  const coreR = b.r * (0.28 + 0.05 * Math.sin(t * 5));
  const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR);
  cg.addColorStop(0, "rgba(255,240,200,0.95)");
  cg.addColorStop(0.5, "rgba(255,140,40,0.85)");
  cg.addColorStop(1, "rgba(255,60,20,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(0, 0, coreR, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

// 增益胶囊：从精灵表切片（一行 5 个：shield/rapid/multi/repair/bomb）
const PU_ORDER = ["shield", "rapid", "multi", "repair", "bomb"];
export function drawPowerup(ctx, img, pu, t) {
  const idx = Math.max(0, PU_ORDER.indexOf(pu.type));
  const tex = img && img.powerups;
  const d = pu.r * 2;
  ctx.save();
  ctx.translate(pu.x, pu.y);
  const bob = Math.sin(t * 3 + pu.x) * 4;
  ctx.translate(0, bob);

  // 光晕
  glow(ctx, "rgba(120,220,255,0.7)", 16);
  if (tex && tex.complete) {
    const cw = tex.naturalWidth / 5, ch = tex.naturalHeight;
    const cell = Math.min(cw, ch);
    const sx = idx * cw + (cw - cell) / 2, sy = (ch - cell) / 2;
    ctx.drawImage(tex, sx, sy, cell, cell, -pu.r, -pu.r, d, d);
  } else {
    ctx.fillStyle = "#39e6ff";
    ctx.beginPath(); ctx.arc(0, 0, pu.r, 0, TAU); ctx.fill();
  }
  noGlow(ctx);

  // 旋转外环
  ctx.rotate(t * 1.5);
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath(); ctx.arc(0, 0, pu.r * 1.25, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}
