// ============================================================
// 游戏主引擎：状态机 + 固定步长循环 + 输入 + 碰撞 + 渲染
// 状态：LOADING / MENU / HOWTO / TUTORIAL / PLAYING / PAUSED / GAMEOVER / WIN
// ============================================================
import { GAME_CONFIG } from "../../config/game.config.js";
import { getLevel, BOSS_EVERY } from "../../config/levels.js";
import {
  clamp, lerp, rand, TAU, circleHit, normAngle,
} from "./physics.js";
import { drawBackground, drawEarthField } from "../art/scene.js";
import { drawPlayer, drawMeteor, drawBoss, drawPowerup } from "../art/units.js";
import { Effects } from "../art/effects.js";
import { LevelRunner } from "./level.js";
import { spawnMeteorParams, updateMeteor, updateBoss } from "./enemyAI.js";
import { Tutorial } from "./tutorial.js";

export const STATE = {
  LOADING: "loading", MENU: "menu", HOWTO: "howto", TUTORIAL: "tutorial",
  PLAYING: "playing", PAUSED: "paused", GAMEOVER: "gameover", WIN: "win",
};

const WIN_LEVEL = BOSS_EVERY * 3; // 第 15 关（第三个 BOSS）通关即胜利

export class Game {
  constructor(deps) {
    this.canvas = deps.canvas;
    this.ctx = this.canvas.getContext("2d");
    this.images = deps.images;
    this.audio = deps.audio;
    this.ui = deps.ui;
    this.i18n = deps.i18n;
    this.sdk = deps.sdk;
    this.share = deps.share;
    this.save = deps.save;

    this.W = GAME_CONFIG.canvas.width;
    this.H = GAME_CONFIG.canvas.height;
    this.earthLineY = GAME_CONFIG.world.earthLineY;

    this.state = STATE.LOADING;
    this.effects = new Effects();
    this.tutorial = new Tutorial({
      spawnMeteor: () => this._tutSpawnMeteor(),
      spawnPowerup: () => this._tutSpawnPowerup(),
      setPrompt: (k) => this.ui.setTutorial(this.i18n.t(k)),
      getState: () => ({
        aimMoved: this._aimMoved,
        meteorKilled: this._tutMeteorKilled,
        powerupGot: this._tutPowerupGot,
      }),
    });

    this._bindInput();
    this._resetWorld();
    this.best = (this.save && this.save.load().best) || 0;
    this.dpr = 1;
  }

  // ---------------- 世界初始化 ----------------
  _resetWorld() {
    this.player = {
      x: this.W / 2, y: GAME_CONFIG.player.y,
      aimAngle: -Math.PI / 2, recoil: 0,
      fireCD: 0,
      buffs: { rapid: 0, multi: 0 },
    };
    this.bullets = [];
    this.meteors = [];
    this.powerups = [];
    this.boss = null;
    this.earthHP = GAME_CONFIG.earth.earthHP || GAME_CONFIG.earth.startHP;
    this.earthMaxHP = GAME_CONFIG.earth.maxHP;
    this.earthShield = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.level = 0;
    this.levelRunner = null;
    this.banner = null; this.bannerT = 0;
    this._aimMoved = false;
    this._tutMeteorKilled = false;
    this._tutPowerupGot = false;
    this.target = { x: this.W / 2, y: 120 };
    this.effects.reset();
    this.kills = 0;
  }

  // ---------------- 画布尺寸 / DPR ----------------
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
  }

  // ---------------- 输入 ----------------
  _bindInput() {
    const c = this.canvas;
    const toLocal = (e) => {
      const r = c.getBoundingClientRect();
      const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
      return { x: (cx / r.width) * this.W, y: (cy / r.height) * this.H };
    };
    const onMove = (e) => {
      const p = toLocal(e);
      if (Math.abs(p.x - this.target.x) > 6) this._aimMoved = true;
      this.target = p;
    };
    c.addEventListener("pointermove", onMove);
    c.addEventListener("pointerdown", (e) => {
      onMove(e);
      this.audio && this.audio.resume();
      if (this.state === STATE.TUTORIAL && this.tutorial.waitingForStart) {
        this._beginRealGame();
      }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "p" || e.key === "P") this.togglePause();
      if (e.key === "m" || e.key === "M") this.ui.toggleMute();
      if (this.state === STATE.TUTORIAL && (e.key === " " || e.key === "Enter") && this.tutorial.waitingForStart) {
        this._beginRealGame();
      }
    });
  }

  // ---------------- 状态切换 ----------------
  showMenu() {
    this.state = STATE.MENU;
    this.ui.showMenu();
  }

  startTutorial() {
    this._resetWorld();
    this.state = STATE.TUTORIAL;
    this.ui.hideAllPanels();
    this.ui.setHUDVisible(true);
    this.ui.hideTutorial();
    this.tutorial.start();
  }

  _beginRealGame() {
    this._resetWorld();
    this.state = STATE.PLAYING;
    this.ui.hideAllPanels();
    this.ui.hideTutorial();
    this.ui.setHUDVisible(true);
    // 从教程完成进入实战：记录教程已完成（下次直接开打）
    if (this.save) {
      const o = this.save.load();
      if (!o.tutorialDone) { o.tutorialDone = true; this.save.save(o); }
    }
    this._startLevel(1);
    this.audio && this.audio.startBgm("bgm");
  }

  startGame() {
    this.audio && this.audio.resume();
    // 首次游玩先进入交互式教程（真实战场演示，非几何占位）
    const o = this.save ? this.save.load() : {};
    if (!o.tutorialDone) {
      this.startTutorial();
      return;
    }
    this._beginRealGame();
  }

  togglePause() {
    if (this.state === STATE.PLAYING) {
      this.state = STATE.PAUSED;
      this.audio && this.audio.stopBgm();
      this.ui.showPause();
    } else if (this.state === STATE.PAUSED) {
      this.state = STATE.PLAYING;
      this.audio && this.audio.startBgm("bgm");
      this.ui.hidePause();
    }
  }

  quitToMenu() {
    this.state = STATE.MENU;
    this.audio && this.audio.stopBgm();
    this.ui.showMenu();
  }

  _startLevel(n) {
    this.level = n;
    const lvl = getLevel(n);
    this.levelRunner = new LevelRunner(lvl, GAME_CONFIG.meteors);
    if (lvl.isBoss) {
      this.ui.showBanner(this.i18n.t("hud.boss") + " !", "#ff6b81");
    } else {
      this.ui.showBanner(this.i18n.t("hud.level") + " " + n, "#39e6ff");
    }
    this.sdk && this.sdk.track("level", { level: n });
  }

  // ---------------- 生成 ----------------
  _spawnMeteor(opts = {}) {
    const params = spawnMeteorParams(getLevel(Math.max(1, this.level)), GAME_CONFIG.meteors);
    if (opts.x != null) params.x = opts.x;
    if (opts.vy != null) params.vy = opts.vy;
    const x = opts.x != null ? opts.x : rand(80, this.W - 80);
    const m = {
      x, y: GAME_CONFIG.world.spawnTop,
      vx: params.vx, vy: params.vy,
      r: params.r, type: params.type,
      hp: params.hp, maxHp: params.maxHp, spin: params.spin,
      angle: rand(0, TAU), hitFlash: 0,
    };
    this.meteors.push(m);
    return m;
  }

  _spawnBoss(level) {
    const cfg = GAME_CONFIG.boss;
    this.boss = {
      x: this.W / 2, y: -cfg.radius,
      vy: cfg.speed, hoverY: 150,
      r: cfg.radius, hp: cfg.hp, maxHp: cfg.hp,
      spin: 0.25, attackTimer: cfg.attackInterval,
      minions: cfg.minions, hitFlash: 0,
    };
    this.audio && this.audio.play("warning", { volume: 0.6 });
  }

  _spawnMinion(x, y, vy) {
    const params = spawnMeteorParams(getLevel(this.level), GAME_CONFIG.meteors);
    this.meteors.push({
      x, y, vx: rand(-30, 30), vy,
      r: Math.min(params.r, 38), type: params.type,
      hp: 1, maxHp: 1, spin: params.spin, angle: rand(0, TAU), hitFlash: 0,
    });
  }

  _spawnPowerup(x, y) {
    const types = GAME_CONFIG.powerups.types;
    const type = types[Math.floor(Math.random() * types.length)];
    this.powerups.push({
      x, y, vy: rand(GAME_CONFIG.powerups.fallSpeed[0], GAME_CONFIG.powerups.fallSpeed[1]),
      r: GAME_CONFIG.powerups.radius, type, angle: 0,
    });
  }

  _tutSpawnMeteor() {
    const m = this._spawnMeteor({ x: this.W / 2, vy: 55 });
    m._tut = true;
  }
  _tutSpawnPowerup() {
    const p = { x: this.W / 2, y: GAME_CONFIG.world.spawnTop,
      vy: 70, r: GAME_CONFIG.powerups.radius, type: "rapid", angle: 0, _tut: true };
    this.powerups.push(p);
  }

  // ---------------- 射击 ----------------
  _fire() {
    const p = this.player;
    const rate = p.buffs.rapid > 0 ? GAME_CONFIG.player.rapidFireRate : GAME_CONFIG.player.fireRate;
    if (p.fireCD > 0) return;
    p.fireCD = rate;
    p.recoil = 7;
    const tipX = p.x + Math.cos(p.aimAngle) * 42;
    const tipY = p.y + Math.sin(p.aimAngle) * 42;
    const angles = p.buffs.multi > 0 ? GAME_CONFIG.player.multishotAngles : [0];
    for (const off of angles) {
      const a = p.aimAngle + (off * Math.PI) / 180;
      this.bullets.push({
        x: tipX, y: tipY,
        vx: Math.cos(a) * GAME_CONFIG.player.bulletSpeed,
        vy: Math.sin(a) * GAME_CONFIG.player.bulletSpeed,
        r: GAME_CONFIG.player.bulletRadius, dmg: GAME_CONFIG.player.bulletDamage,
      });
    }
    this.effects.muzzle(tipX, tipY, p.aimAngle, this.images.explosion);
    this.audio && this.audio.play("laser", { volume: 0.25, rate: 0.95 + Math.random() * 0.1 });
  }

  // ---------------- 击杀 / 伤害 ----------------
  _killMeteor(m, idx) {
    const tint = m.type === "molten" ? "255,150,60" : m.type === "icy" ? "120,210,255" : "200,120,255";
    this.effects.explosion(m.x, m.y, { scale: m.r / 36, tint, shake: m.r / 14, img: this.images.explosion });
    this.audio && this.audio.play("explosion", { volume: clamp(m.r / 50, 0.3, 0.8) });
    // 连击与计分
    this.comboTimer = GAME_CONFIG.combo.window;
    this.combo = Math.min(GAME_CONFIG.combo.max, this.combo + GAME_CONFIG.combo.step);
    const mult = 1 + this.combo;
    this.score += Math.round(GAME_CONFIG.meteors.scoreBase * mult * (m.r / 30));
    this.kills++;
    // 掉落增益
    if (Math.random() < GAME_CONFIG.powerups.dropChance) this._spawnPowerup(m.x, m.y);
    if (m._tut) this._tutMeteorKilled = true;
    this.meteors.splice(idx, 1);
  }

  _damageEarth(m, idx) {
    if (this.state === STATE.TUTORIAL) {
      // 引导中不扣血，移除并重来
      this.meteors.splice(idx, 1);
      if (m._tut) setTimeout(() => this._tutSpawnMeteor(), 600);
      return;
    }
    this.effects.explosion(m.x, this.earthLineY, { scale: 0.8, tint: "255,90,90", shake: 10, img: this.images.explosion });
    this.effects.addShake(12);
    if (this.earthShield > 0) {
      this.earthShield--;
      this.effects.shieldHit(m.x, this.earthLineY);
      this.audio && this.audio.play("shield", { volume: 0.5 });
    } else {
      const dmg = m.r > GAME_CONFIG.meteors.radius[1] * 0.82
        ? GAME_CONFIG.meteors.earthDamage.large
        : m.r > GAME_CONFIG.meteors.radius[1] * 0.6
        ? GAME_CONFIG.meteors.earthDamage.medium
        : GAME_CONFIG.meteors.earthDamage.small;
      this.earthHP = Math.max(0, this.earthHP - dmg);
      this.audio && this.audio.play("hit", { volume: 0.6 });
      this.combo = 0;
      if (this.earthHP <= 0) this._gameOver();
    }
    this.meteors.splice(idx, 1);
  }

  _applyPowerup(type) {
    const cfg = GAME_CONFIG.powerups;
    if (type === "shield") this.earthShield = cfg.shieldHits;
    else if (type === "rapid") this.player.buffs.rapid = cfg.duration.rapid;
    else if (type === "multi") this.player.buffs.multi = cfg.duration.multi;
    else if (type === "repair") this.earthHP = Math.min(this.earthMaxHP, this.earthHP + cfg.repairAmount);
    else if (type === "bomb") this._detonateBomb();
    this.audio && this.audio.play("powerup", { volume: 0.6 });
  }

  _detonateBomb() {
    [...this.meteors].forEach((m, i) => {
      this.effects.explosion(m.x, m.y, { scale: m.r / 30, tint: "120,220,255", img: this.images.explosion });
      this.score += 40;
    });
    this.meteors.length = 0;
    this.effects.addShake(18);
    this.audio && this.audio.play("explosion", { volume: 0.9 });
  }

  // ---------------- 结束 ----------------
  _gameOver() {
    this.state = STATE.GAMEOVER;
    this.audio && this.audio.stopBgm();
    this.audio && this.audio.play("gameover", { volume: 0.7 });
    this._saveBest();
    this.sdk && this.sdk.track("fail", { score: this.score, level: this.level });
    this.ui.showGameOver({ score: this.score, best: this.best, level: this.level });
  }

  _win() {
    this.state = STATE.WIN;
    this.audio && this.audio.stopBgm();
    this.audio && this.audio.play("levelup", { volume: 0.8 });
    this._saveBest();
    this.sdk && this.sdk.track("win", { score: this.score, level: this.level });
    this.ui.showWin({ score: this.score, best: this.best, level: this.level });
  }

  _saveBest() {
    if (this.score > this.best) this.best = this.score;
    if (this.save) {
      const o = this.save.load();
      o.best = this.best;
      this.save.save(o);
    }
  }

  // ---------------- 主循环 ----------------
  start() {
    this.last = performance.now();
    this.acc = 0;
    const STEP = 1 / 60;
    const frame = (now) => {
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (dt > 0.1) dt = 0.1;
      if (this.state === STATE.PLAYING || this.state === STATE.TUTORIAL) {
        this.acc += dt;
        while (this.acc >= STEP) { this.update(STEP); this.acc -= STEP; }
      }
      this.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  update(dt) {
    const p = this.player;
    // 瞄准与移动
    p.aimAngle = this._computeAim();
    const dx = this.target.x - p.x;
    p.x = clamp(p.x + clamp(dx, -GAME_CONFIG.player.moveSpeed * dt, GAME_CONFIG.player.moveSpeed * dt), GAME_CONFIG.player.minX, GAME_CONFIG.player.maxX);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - 40 * dt);
    if (p.fireCD > 0) p.fireCD -= dt;
    if (p.buffs.rapid > 0) p.buffs.rapid = Math.max(0, p.buffs.rapid - dt);
    if (p.buffs.multi > 0) p.buffs.multi = Math.max(0, p.buffs.multi - dt);
    if (this.state === STATE.PLAYING || this.state === STATE.TUTORIAL) this._fire();

    // 子弹
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -60 || b.x < -60 || b.x > this.W + 60) this.bullets.splice(i, 1);
    }

    // 陨石
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      updateMeteor(m, dt);
      if (m.y - m.r > this.earthLineY) { this._damageEarth(m, i); continue; }
    }

    // BOSS
    if (this.boss) {
      updateBoss(this.boss, dt, { spawnMinion: (x, y, vy) => this._spawnMinion(x, y, vy) });
      if (this.boss.hitFlash > 0) this.boss.hitFlash = Math.max(0, this.boss.hitFlash - dt * 4);
      if (this.boss.y - this.boss.r > this.earthLineY) {
        // BOSS 撞地：重创地球
        this.effects.explosion(this.boss.x, this.earthLineY, { scale: 2.4, tint: "255,90,60", shake: 24, img: this.images.explosion });
        this.earthHP = Math.max(0, this.earthHP - GAME_CONFIG.boss.earthDamage);
        this.audio && this.audio.play("hit", { volume: 0.9 });
        this.boss = null;
        this.levelRunner.notifyBossDead();
        if (this.earthHP <= 0) this._gameOver();
      }
    }

    // 增益胶囊
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.y += pu.vy * dt; pu.angle += dt;
      if (pu.y - pu.r > this.earthLineY) { this.powerups.splice(i, 1); if (pu._tut) this._tutPowerupGot = true; }
    }

    // 碰撞：子弹 vs 陨石 / BOSS / 胶囊
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let consumed = false;
      for (let j = this.meteors.length - 1; j >= 0; j--) {
        const m = this.meteors[j];
        if (circleHit(b.x, b.y, b.r, m.x, m.y, m.r)) {
          m.hp -= b.dmg; m.hitFlash = 1;
          this.effects.explosion(b.x, b.y, { scale: 0.35, tint: "180,240,255", img: this.images.explosion });
          this.audio && this.audio.play("hit", { volume: 0.18 });
          if (m.hp <= 0) this._killMeteor(m, j);
          consumed = true; break;
        }
      }
      if (!consumed && this.boss && circleHit(b.x, b.y, b.r, this.boss.x, this.boss.y, this.boss.r)) {
        this.boss.hp -= b.dmg; this.boss.hitFlash = 1;
        this.effects.explosion(b.x, b.y, { scale: 0.4, tint: "255,160,80", img: this.images.explosion });
        if (this.boss.hp <= 0) {
          this.effects.explosion(this.boss.x, this.boss.y, { scale: 3.2, tint: "255,140,60", shake: 26, img: this.images.explosion });
          this.audio && this.audio.play("explosion", { volume: 1 });
          this.score += 2000;
          this.boss = null;
          this.levelRunner.notifyBossDead();
        }
        consumed = true;
      }
      if (!consumed) {
        for (let j = this.powerups.length - 1; j >= 0; j--) {
          const pu = this.powerups[j];
          if (circleHit(b.x, b.y, b.r, pu.x, pu.y, pu.r)) {
            this._applyPowerup(pu.type);
            this.effects.pickup(pu.x, pu.y, "120,220,255");
            this.ui.flashPowerup(pu.type);
            if (pu._tut) this._tutPowerupGot = true;
            this.powerups.splice(j, 1);
            consumed = true; break;
          }
        }
      }
      if (consumed) this.bullets.splice(i, 1);
    }

    // 连击衰减
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.combo = 0; }

    // 特效
    this.effects.update(dt);

    // 关卡推进
    if (this.state === STATE.PLAYING) {
      const aliveCount = this.meteors.length + (this.boss ? 1 : 0);
      this.levelRunner.update(dt, {
        spawnMeteor: () => this._spawnMeteor(),
        spawnBoss: (lvl) => this._spawnBoss(lvl),
        spawnMinion: (x, y, vy) => this._spawnMinion(x, y, vy),
      }, aliveCount);
      if (this.levelRunner.done) {
        if (this.level >= WIN_LEVEL) { this._win(); }
        else { this._startLevel(this.level + 1); this.audio && this.audio.play("levelup", { volume: 0.5 }); }
      }
    } else if (this.state === STATE.TUTORIAL) {
      this.tutorial.update(dt);
    }

    // HUD
    this.ui.updateHUD({
      score: this.score, best: this.best, earthHP: this.earthHP, earthMax: this.earthMaxHP,
      level: this.level, combo: this.combo, shield: this.earthShield,
      boss: this.boss ? this.boss.hp / this.boss.maxHp : 0,
    });
  }

  _computeAim() {
    const p = this.player;
    let ang = Math.atan2(this.target.y - p.y, this.target.x - p.x);
    // 只允许朝上半区
    if (Math.sin(ang) > -0.08) {
      ang = this.target.x < p.x ? -Math.PI + 0.14 : -0.14;
    }
    return ang;
  }

  // ---------------- 渲染 ----------------
  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const t = performance.now() / 1000;
    ctx.clearRect(0, 0, this.W, this.H);

    // 屏幕震动
    let sx = 0, sy = 0;
    if (this.effects.shake > 0.2) {
      sx = rand(-this.effects.shake, this.effects.shake);
      sy = rand(-this.effects.shake, this.effects.shake);
    }
    ctx.save();
    ctx.translate(sx, sy);

    drawBackground(ctx, this.images, t, this.W, this.H);
    drawEarthField(ctx, this.earthLineY, this.earthHP / this.earthMaxHP, t, this.W);

    // 陨石
    for (const m of this.meteors) drawMeteor(ctx, this.images, m, t);
    // BOSS
    if (this.boss) drawBoss(ctx, this.images, this.boss, t);
    // 增益胶囊
    for (const pu of this.powerups) drawPowerup(ctx, this.images, pu, t);
    // 玩家
    if (this.state !== STATE.MENU && this.state !== STATE.LOADING) {
      drawPlayer(ctx, this.images.ship, this.player, t, this.player.aimAngle);
    }
    // 子弹（能量弹）
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of this.bullets) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3);
      g.addColorStop(0, "rgba(200,250,255,1)");
      g.addColorStop(0.5, "rgba(80,200,255,0.8)");
      g.addColorStop(1, "rgba(40,120,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 3, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // 特效
    this.effects.render(ctx);

    ctx.restore();

    // 引导提示
    if (this.state === STATE.TUTORIAL) this._renderTutorialHint(ctx, t);
  }

  _renderTutorialHint(ctx, t) {
    // 在准星位置画一个脉冲环，强调“瞄准即射击”
    const p = this.player;
    const tx = this.target.x, ty = this.target.y;
    ctx.save();
    ctx.strokeStyle = "rgba(57,230,255,0.8)";
    ctx.lineWidth = 3;
    const r = 18 + 6 * Math.sin(t * 5);
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx, ty, r + 8, 0, TAU); ctx.globalAlpha = 0.4; ctx.stroke();
    ctx.restore();
  }
}
