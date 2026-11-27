// ============================================================
// 场景美术：深空背景 + 地球能量护盾可视化
// 全部基于 AI 生成的 bg-space 主视觉，叠加程序化光效，避免任何几何拼接感。
// ============================================================
import { clamp, lerp } from "../game/physics.js";

export function drawBackground(ctx, images, t, w, h) {
  const bg = images.bgSpace;
  // 覆盖式绘制，保持原始画质
  if (bg && bg.complete && bg.naturalWidth) {
    const iw = bg.naturalWidth, ih = bg.naturalHeight;
    const scale = Math.max(w / iw, h / ih) * 1.04;
    const dw = iw * scale, dh = ih * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2 + Math.sin(t * 0.2) * 4; // 极缓呼吸
    ctx.drawImage(bg, dx, dy, dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0a1330");
    g.addColorStop(1, "#05070f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // 顶部轻微暗角，突出 HUD
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, "rgba(0,0,0,0.35)");
  vg.addColorStop(0.25, "rgba(0,0,0,0)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // 扫描线（科幻氛围，极淡）
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = "#39e6ff";
  const off = (t * 60) % 40;
  for (let y = -40 + off; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

// 地球能量护盾 / 完整度可视化（沿地表的一道流光能量带，非纯色矩形）
export function drawEarthField(ctx, earthLineY, hpFraction, t, w) {
  hpFraction = clamp(hpFraction, 0, 1);
  const danger = hpFraction < 0.35;
  const col = danger ? [255, 77, 109] : hpFraction < 0.7 ? [255, 179, 71] : [92, 255, 157];
  const [r, g, b] = col;

  ctx.save();
  // 地表辉光带
  const grad = ctx.createLinearGradient(0, earthLineY - 26, 0, earthLineY + 10);
  grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
  grad.addColorStop(0.6, `rgba(${r},${g},${b},${0.35 * (0.6 + 0.4 * Math.sin(t * 3))})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, earthLineY - 26, w, 36);

  // 能量基线
  ctx.strokeStyle = `rgba(${r},${g},${b},0.9)`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `rgba(${r},${g},${b},0.9)`;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(0, earthLineY);
  ctx.lineTo(w, earthLineY);
  ctx.stroke();

  // 沿线的扫描能量点（速度与血量相关）
  const speed = lerp(40, 220, hpFraction);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = ((i / n) * w + t * speed) % w;
    const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 4 + i));
    ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
    ctx.beginPath();
    ctx.arc(x, earthLineY, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
