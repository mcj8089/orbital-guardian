// ============================================================
// DOM UI 层：HUD、菜单、玩法说明、暂停、结算、分享面板、引导提示
// 结算/胜利弹框按钮规则：偶数一排 2 个，奇数一个 100% 宽大按钮
// ============================================================
export class UI {
  constructor(deps) {
    this.i18n = deps.i18n;
    this.audio = deps.audio;
    this.share = deps.share;
    this.game = deps.game;

    this.el = {};
    const ids = [
      "loading", "loadBar", "loadPct",
      "menu", "btnPlay", "btnHowto", "btnSound", "menuBest",
      "howto", "btnHowtoClose",
      "hud", "hudScore", "hudBest", "hudLevel", "hudCombo", "hudComboWrap",
      "earthBar", "hudShield", "bossBar", "bossBarFill",
      "pause", "btnResume", "btnQuit",
      "gameover", "goScore", "goBest", "goWave", "btnRetry", "btnShareGo",
      "win", "winScore", "winBest", "winWave", "btnRetryWin", "btnShareWin",
      "sharePanel", "shareGrid", "btnCopyLink", "btnCloseShare", "shareCardImg",
      "banner", "tutorialTip", "muteToast",
      "adOverlay", "brand",
    ];
    ids.forEach((id) => (this.el[id] = document.getElementById(id)));

    this._lastHud = "";
    this._bindButtons();
  }

  // ---------------- 按钮绑定 ----------------
  _bindButtons() {
    const bind = (id, fn) => {
      const el = this.el[id];
      if (!el) return;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.audio && this.audio.play("click", { volume: 0.4 });
        fn(e);
      });
    };
    bind("btnPlay", () => this.game.startGame());
    bind("btnHowto", () => this.showHowto());
    bind("btnSound", () => this.toggleMute());
    bind("btnHowtoClose", () => { this.el.howto.classList.remove("show"); this.showMenu(); });
    bind("btnResume", () => this.game.togglePause());
    bind("btnQuit", () => this.game.quitToMenu());
    bind("btnRetry", () => this.game.startGame());
    bind("btnRetryWin", () => this.game.startGame());
    bind("btnShareGo", () => this.openShare());
    bind("btnShareWin", () => this.openShare());
    bind("btnCloseShare", () => this.closeShare());
    bind("btnCopyLink", async () => {
      const ok = await this.share.copyLink();
      this.toast(ok ? this.i18n.t("share.copied") : this.share.getLink());
    });
  }

  // ---------------- 加载 ----------------
  setProgress(p) {
    if (this.el.loadBar) this.el.loadBar.style.width = Math.round(p * 100) + "%";
    if (this.el.loadPct) this.el.loadPct.textContent = Math.round(p * 100) + "%";
  }
  hideLoading() {
    if (this.el.loading) {
      this.el.loading.classList.add("done");
      setTimeout(() => this.el.loading && this.el.loading.remove(), 700);
      this.el.loading = null;
    }
  }

  // ---------------- 菜单 ----------------
  showMenu() {
    this.hideAllPanels();
    this.setHUDVisible(false);
    this.hideTutorial();
    this.el.menu.classList.add("show");
    const best = (this.game.best || 0);
    if (this.el.menuBest) this.el.menuBest.textContent = this.i18n.t("menu.best") + " · " + best;
  }

  showHowto() {
    this.el.menu.classList.remove("show");
    this.el.howto.classList.add("show");
  }

  // ---------------- 面板通用 ----------------
  hideAllPanels() {
    ["menu", "howto", "pause", "gameover", "win", "sharePanel"].forEach(
      (k) => this.el[k] && this.el[k].classList.remove("show")
    );
  }

  showPause() { this.el.pause.classList.add("show"); }
  hidePause() { this.el.pause.classList.remove("show"); }

  _fillEndDialog(data, { scoreId, bestId, waveId }) {
    if (this.el[scoreId]) this.el[scoreId].textContent = data.score;
    if (this.el[bestId]) this.el[bestId].textContent = data.best;
    if (this.el[waveId]) this.el[waveId].textContent = data.level;
  }

  showGameOver(data) {
    this.hideAllPanels();
    this._fillEndDialog(data, { scoreId: "goScore", bestId: "goBest", waveId: "goWave" });
    this.el.gameover.classList.add("show");
  }

  showWin(data) {
    this.hideAllPanels();
    this._fillEndDialog(data, { scoreId: "winScore", bestId: "winBest", waveId: "winWave" });
    this.el.win.classList.add("show");
  }

  // ---------------- HUD ----------------
  setHUDVisible(v) {
    if (this.el.hud) this.el.hud.classList.toggle("show", !!v);
  }

  updateHUD(h) {
    // 用简单字符串做脏检查，避免每帧重排 DOM
    const sig = `${h.score}|${h.best}|${h.level}|${h.combo}|${h.shield}|${Math.round(h.earthHP)}|${h.boss}`;
    if (sig === this._lastHud) return;
    this._lastHud = sig;
    this.el.hudScore.textContent = h.score;
    this.el.hudBest.textContent = h.best;
    this.el.hudLevel.textContent = h.level;
    // 连击
    if (h.combo > 0) {
      this.el.hudComboWrap.classList.add("show");
      this.el.hudCombo.textContent = "x" + (1 + h.combo);
    } else {
      this.el.hudComboWrap.classList.remove("show");
    }
    // 地球血条
    const pct = Math.max(0, Math.min(1, h.earthHP / h.earthMax));
    this.el.earthBar.style.width = (pct * 100).toFixed(1) + "%";
    this.el.earthBar.classList.toggle("low", pct < 0.35);
    // 护盾层数
    if (h.shield > 0) {
      this.el.hudShield.classList.add("show");
      this.el.hudShield.textContent = "◈ ".repeat(Math.min(3, h.shield));
    } else {
      this.el.hudShield.classList.remove("show");
    }
    // BOSS 血条
    if (h.boss > 0) {
      this.el.bossBar.classList.add("show");
      this.el.bossBarFill.style.width = (h.boss * 100).toFixed(1) + "%";
    } else {
      this.el.bossBar.classList.remove("show");
    }
  }

  flashPowerup(type) {
    const map = { shield: "power.shield", rapid: "power.rapid", multi: "power.multi", repair: "power.repair", bomb: "power.bomb" };
    if (map[type]) this.toast(this.i18n.t(map[type]));
  }

  // ---------------- 横幅 / 提示 ----------------
  showBanner(text, color) {
    const b = this.el.banner;
    if (!b) return;
    b.textContent = text;
    b.style.color = color || "#39e6ff";
    b.classList.remove("show");
    void b.offsetWidth; // 重启动画
    b.classList.add("show");
  }

  setTutorial(text) {
    if (!this.el.tutorialTip) return;
    if (!text) { this.el.tutorialTip.classList.remove("show"); return; }
    this.el.tutorialTip.textContent = text;
    this.el.tutorialTip.classList.add("show");
  }
  hideTutorial() { this.setTutorial(null); }

  toast(text) {
    const t = this.el.muteToast;
    if (!t) return;
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove("show"), 1600);
  }

  // ---------------- 静音 ----------------
  toggleMute() {
    const audio = this.audio;
    if (!audio) return false;
    const m = !audio.muted;
    audio.setMuted(m);
    const btn = this.el.btnSound;
    if (btn) btn.textContent = m ? this.i18n.t("menu.unmute") : this.i18n.t("menu.mute");
    this.toast(m ? this.i18n.t("menu.unmute") : this.i18n.t("menu.mute"));
    return m;
  }

  // ---------------- 分享面板 ----------------
  openShare() {
    const g = this.game;
    const panel = this.el.sharePanel;
    if (!panel || !g) return;
    // 构建平台按钮
    const grid = this.el.shareGrid;
    grid.innerHTML = "";
    for (const p of this.share.SHARE_PLATFORMS || []) {
      const b = document.createElement("button");
      b.className = "share-btn";
      b.style.setProperty("--pc", p.color);
      b.innerHTML = `<span class="share-emoji">${p.emoji}</span><span class="share-name">${p.label}</span>`;
      b.addEventListener("click", async (e) => {
        e.stopPropagation();
        this.audio && this.audio.play("click", { volume: 0.4 });
        const r = await this.share.share(p, g.score);
        if (r.type === "card") this.showShareCard(r.card);
      });
      grid.appendChild(b);
    }
    panel.classList.add("show");
  }

  closeShare() { this.el.sharePanel.classList.remove("show"); }

  showShareCard(dataUrl) {
    const img = this.el.shareCardImg;
    if (img) {
      img.src = dataUrl;
      img.classList.add("show");
      img.parentElement.classList.add("has-card");
    }
  }
}
