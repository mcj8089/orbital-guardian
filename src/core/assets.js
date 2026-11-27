// ============================================================
// 素材清单与预加载
// 所有素材路径都是字面量字符串，方便 build_web.py 在打包时把文件内联成 data URI。
// ============================================================

export const ASSETS = {
  // 场景 / 角色 / 单位 / 特效 / BOSS
  bgSpace: "assets/images/bg-space.jpg",
  ship: "assets/images/ship.png",
  meteorMolten: "assets/images/meteor-molten.png",
  meteorIcy: "assets/images/meteor-icy.png",
  meteorIron: "assets/images/meteor-iron.png",
  boss: "assets/images/boss.png",
  explosion: "assets/images/explosion.png",
  emblem: "assets/images/emblem.png",
  powerups: "assets/images/powerups.png", // 一行 5 个：shield/rapid/multi/repair/bomb
  uiButton: "assets/images/ui-button.png",
  hud: "assets/images/hud.png",
  shareCard: "assets/images/share-card.jpg",
  // 音频
  audio: {
    laser: "assets/audio/sfx-laser.wav",
    explosion: "assets/audio/sfx-explosion.wav",
    hit: "assets/audio/sfx-hit.wav",
    shield: "assets/audio/sfx-shield.wav",
    powerup: "assets/audio/sfx-powerup.wav",
    levelup: "assets/audio/sfx-levelup.wav",
    gameover: "assets/audio/sfx-gameover.wav",
    click: "assets/audio/sfx-click.wav",
    warning: "assets/audio/sfx-warning.wav",
    bgm: "assets/audio/sfx-bgmusic.wav",
  },
};

// 图片键名列表
export const IMAGE_KEYS = [
  "bgSpace", "ship", "meteorMolten", "meteorIcy", "meteorIron",
  "boss", "explosion", "emblem", "powerups", "uiButton", "hud", "shareCard",
];

/**
 * 预加载所有图片，progress(0..1) 回调。
 * 返回 { key: HTMLImageElement }
 */
export function preloadImages(onProgress) {
  let done = 0;
  const total = IMAGE_KEYS.length;
  const out = {};
  return new Promise((resolve) => {
    if (total === 0) return resolve(out);
    IMAGE_KEYS.forEach((key) => {
      const img = new Image();
      img.onload = img.onerror = () => {
        done++;
        if (onProgress) onProgress(done / total);
        if (done >= total) resolve(out);
      };
      img.src = ASSETS[key];
      out[key] = img;
    });
  });
}
