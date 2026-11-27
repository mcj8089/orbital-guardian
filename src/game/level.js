// ============================================================
// 关卡运行时：按关卡配置生成陨石 / BOSS，并判断本关是否清空完成
// api 由 Game 注入：{ spawnMeteor(), spawnBoss(level), spawnMinion(...) }
// ============================================================
export class LevelRunner {
  constructor(level, cfg) {
    this.level = level;
    this.cfg = cfg; // meteors 配置（速度/半径等）
    this.isBoss = level.isBoss;
    this.toSpawn = this.isBoss ? 0 : level.meteors;
    this.timer = 0.6; // 开局短暂停顿
    this.spawnInterval = level.spawnInterval;
    this.bossSpawned = false;
    this.bossActive = false;
    this.done = false;
  }

  update(dt, api, aliveCount) {
    if (this.done) return;
    if (this.isBoss) {
      if (!this.bossSpawned) {
        api.spawnBoss(this.level);
        this.bossSpawned = true;
        this.bossActive = true;
      }
      // BOSS 死亡且场上无残留陨石即过关
      if (!this.bossActive && aliveCount === 0) this.done = true;
      return;
    }
    this.timer -= dt;
    if (this.toSpawn > 0 && this.timer <= 0) {
      api.spawnMeteor();
      this.toSpawn--;
      this.timer = this.spawnInterval;
    }
    if (this.toSpawn === 0 && aliveCount === 0) this.done = true;
  }

  notifyBossDead() {
    this.bossActive = false;
  }
}
