// ============================================================
// 新手引导（交互式真实操作演示，非几何占位）
// 不另开黑屏，而是直接在主战场里用真实精灵做引导：
//   1) 提示移动瞄准 -> 2) 生成一颗慢速陨石让玩家击碎 -> 3) 生成增益胶囊让玩家拾取
//   4) 提示点击开始。Game 通过 api 注入实体与读取状态。
// ============================================================
export class Tutorial {
  constructor(api) {
    this.api = api; // { spawnMeteor, spawnPowerup, setPrompt(key), getState() }
    this.step = -1;
    this.timer = 0;
  }

  start() {
    this.step = 0;
    this.timer = 0;
    this.api.setPrompt("tutorial.aim");
  }

  update(dt) {
    if (this.step < 0) return;
    const s = this.api.getState();
    this.timer += dt;
    if (this.step === 0) {
      if (s.aimMoved || this.timer > 3.2) {
        this.step = 1; this.timer = 0;
        this.api.spawnMeteor();
        this.api.setPrompt("tutorial.shoot");
      }
    } else if (this.step === 1) {
      if (s.meteorKilled) {
        this.step = 2; this.timer = 0;
        this.api.spawnPowerup();
        this.api.setPrompt("tutorial.power");
      }
    } else if (this.step === 2) {
      if (s.powerupGot) {
        this.step = 3; this.timer = 0;
        this.api.setPrompt("tutorial.start");
      }
    }
  }

  get waitingForStart() { return this.step === 3; }
  get active() { return this.step >= 0 && this.step < 3; }
}
