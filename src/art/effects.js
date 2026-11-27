// ============================================================
// 特效系统：爆炸 / 冲击波 / 枪口火光 / 护盾涟漪 / 拾取闪光 / 屏幕震动
// 每个特效都有「发生 → 存续 → 消散」的完整生命周期，禁止简单缩放/闪色代替。
// ============================================================
import { TAU, rand, clamp } from "../game/physics.js";

export class Effects {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.shake = 0;
    this.maxShake = 24;
  }

  reset() { this.particles.length = 0; this.rings.length = 0; this.flashes.length = 0; this.shake = 0; }

  addShake(amt) { this.shake = Math.min(this.maxShake, this.shake + amt); }

  // ---------- 爆炸：火光贴图 + 粒子 + 冲击波 ----------
  explosion(x, y, opts = {}) {
    const scale = opts.scale || 1;
    const tint = opts.tint || "255,180,90";
    this.flashes.push({ x, y, r: 40 * scale, life: 0.28, maxLife: 0.28, img: opts.img, color: tint, rot: rand(0, TAU) });
    this.rings.push({ x, y, r: 8, maxR: (70 + 40 * Math.random()) * scale, life: 0.5, maxLife: 0.5, color: tint, w: 6 });
    const n = Math.floor(18 * scale);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(60, 320) * scale;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.4, 0.9), maxLife: 0.9, size: rand(2, 5) * scale,
        color: Math.random() < 0.5 ? tint : "255,240,200", g: 120, drag: 0.9,
      });
    }
    // 少量烟/碎屑
    for (let i = 0; i < 6 * scale; i++) {
      const a = rand(0, TAU), sp = rand(20, 90);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: rand(0.6, 1.3), maxLife: 1.3, size: rand(3, 7), color: "120,120,140", g: 30, drag: 0.92,
      });
    }
    this.addShake(opts.shake || 6);
  }

  // ---------- 枪口火光 ----------
  muzzle(x, y, angle, img) {
    this.flashes.push({ x, y, r: 22, life: 0.1, maxLife: 0.1, img, color: "180,240,255", rot: angle });
  }

  // ---------- 护盾吸收涟漪 ----------
  shieldHit(x, y, color = "122,215,255") {
    this.rings.push({ x, y, r: 6, maxR: 70, life: 0.6, maxLife: 0.6, color, w: 5 });
    for (let i = 0; i < 10; i++) {
      const a = rand(0, TAU), sp = rand(40, 160);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, maxLife: 0.5, size: rand(2, 4), color, g: 0, drag: 0.9 });
    }
  }

  // ---------- 拾取闪光 ----------
  pickup(x, y, color = "120,220,255") {
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU), sp = rand(60, 220);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rand(0.4, 0.8), maxLife: 0.8, size: rand(2, 5), color, g: 20, drag: 0.88 });
    }
    this.rings.push({ x, y, r: 4, maxR: 50, life: 0.4, maxLife: 0.4, color, w: 3 });
  }

  update(dt) {
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt;
      p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    const rs = this.rings;
    for (let i = rs.length - 1; i >= 0; i--) {
      const r = rs[i];
      r.life -= dt;
      if (r.life <= 0) { rs.splice(i, 1); continue; }
      r.r = r.maxR * (1 - r.life / r.maxLife);
    }
    const fs = this.flashes;
    for (let i = fs.length - 1; i >= 0; i--) {
      fs[i].life -= dt;
      if (fs[i].life <= 0) fs.splice(i, 1);
    }
    this.shake = Math.max(0, this.shake - 60 * dt);
  }

  render(ctx) {
    // 粒子（加色混合发光）
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      const r = p.size * (0.6 + 0.4 * a);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
      g.addColorStop(0, `rgba(${p.color},${a})`);
      g.addColorStop(1, `rgba(${p.color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, TAU); ctx.fill();
    }
    // 冲击波环
    for (const r of this.rings) {
      const a = clamp(r.life / r.maxLife, 0, 1);
      ctx.strokeStyle = `rgba(${r.color},${a * 0.9})`;
      ctx.lineWidth = r.w * a + 0.5;
      ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(1, r.r), 0, TAU); ctx.stroke();
    }
    // 火光贴图
    for (const f of this.flashes) {
      const a = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = a;
      if (f.img && f.img.complete) {
        ctx.save();
        ctx.translate(f.x, f.y); ctx.rotate(f.rot || 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.drawImage(f.img, -f.r, -f.r, f.r * 2, f.r * 2);
        ctx.restore();
      } else {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(${f.color},${a})`);
        g.addColorStop(1, `rgba(${f.color},0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}
