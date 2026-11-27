// ============================================================
// 音频管理器（Web Audio API）
// 全部音效 / BGM 由 gen_audio.py 生成在 assets/audio/，此处负责解码与播放。
// 解码失败或浏览器不支持时静默降级，不影响游戏。
// ============================================================
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffers = {};
    this.muted = false;
    this.bgmSource = null;
    this.ready = false;
  }

  init() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this.ready = true;
      return true;
    } catch (e) {
      this.ctx = null;
      return false;
    }
  }

  // 必须在用户手势后调用（浏览器自动播放策略）
  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  async decode(url) {
    const r = await fetch(url);
    const ab = await r.arrayBuffer();
    return await this.ctx.decodeAudioData(ab);
  }

  async load(urls) {
    if (!this.ready) return;
    for (const [k, url] of Object.entries(urls)) {
      try {
        this.buffers[k] = await this.decode(url);
      } catch (e) {
        /* 忽略单个失败 */
      }
    }
  }

  _playBuffer(buf, { volume = 1, rate = 1, loop = false } = {}) {
    if (!this.ctx || this.muted || !buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(this.master);
    src.playbackRate.value = rate;
    src.start(0);
    return src;
  }

  play(name, opts) {
    if (!this.ready) return;
    this._playBuffer(this.buffers[name], opts);
  }

  startBgm(name = "bgm") {
    if (!this.ready || this.muted) return;
    this.stopBgm();
    const src = this._playBuffer(this.buffers[name], { volume: 0.32, loop: true });
    this.bgmSource = src;
  }

  stopBgm() {
    if (this.bgmSource) {
      try { this.bgmSource.stop(); } catch (e) {}
      this.bgmSource = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (m) this.stopBgm();
  }
}
