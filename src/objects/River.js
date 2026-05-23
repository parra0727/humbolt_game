import Phaser from 'phaser';

export class River {
  constructor(scene) {
    this.scene = scene;
    this.W = scene.scale.width;
    this.H = scene.scale.height;
    this.time = 0;
    this.waveGraphics = null;
    this.shimmerLines = [];
    this.create();
  }

  create() {
    const { W, H } = this;

    // Base water tile
    this.waterBase = this.scene.add.tileSprite(0, H - 140, W, 300, 'water')
      .setOrigin(0, 0)
      .setDepth(20);

    // Wave graphics overlay
    this.waveGraphics = this.scene.add.graphics().setDepth(21);

    // Shimmer reflections
    for (let i = 0; i < 8; i++) {
      const line = this.scene.add.tileSprite(
        0,
        H - 130 + i * 16,
        W, 8,
        'water_shimmer'
      ).setOrigin(0, 0).setDepth(22).setAlpha(0.15 + Math.random() * 0.1);
      this.shimmerLines.push({ sprite: line, speed: 0.5 + Math.random() * 1.5, phase: Math.random() * Math.PI * 2 });
    }

    // Fog over water
    this.waterFog = this.scene.add.graphics().setDepth(23);
  }

  update(cameraX, dt) {
    this.time += dt * 0.001;
    const { W, H } = this;

    // Scroll water base
    this.waterBase.tilePositionX = cameraX * 0.9;

    // Animate shimmer lines
    for (const s of this.shimmerLines) {
      s.sprite.tilePositionX = cameraX * 0.9 + Math.sin(this.time * 0.8 + s.phase) * 20;
      s.sprite.setAlpha(0.08 + Math.abs(Math.sin(this.time * s.speed + s.phase)) * 0.12);
    }

    // Draw animated waves — brighter, more visible
    this.waveGraphics.clear();
    const wY = H - 135;

    for (let row = 0; row < 5; row++) {
      this.waveGraphics.lineStyle(1.5, 0x40a0c0, 0.25 + row * 0.06);
      this.waveGraphics.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const y = wY + row * 20 + Math.sin((x + cameraX) * 0.03 + this.time * 1.5 + row * 0.8) * 4
                + Math.sin((x + cameraX) * 0.07 + this.time * 0.9 + row) * 2;
        if (x === 0) this.waveGraphics.moveTo(x, y);
        else this.waveGraphics.lineTo(x, y);
      }
      this.waveGraphics.strokePath();
    }

    // Surface glints — brighter specular highlights
    this.waveGraphics.lineStyle(2, 0x90d8f0, 0.5);
    for (let i = 0; i < 8; i++) {
      const glintX = ((cameraX * 0.5 + i * 180 + Math.sin(this.time + i) * 40) % (W + 100)) - 50;
      const glintY = H - 118 + i * 12 + Math.sin(this.time * 0.7 + i * 1.3) * 5;
      const glintLen = 30 + Math.sin(this.time * 2 + i) * 18;
      this.waveGraphics.beginPath();
      this.waveGraphics.moveTo(glintX, glintY);
      this.waveGraphics.lineTo(glintX + glintLen, glintY);
      this.waveGraphics.strokePath();
    }

    // Water fog — lighter color so it doesn't darken the scene
    this.waterFog.clear();
    for (let i = 0; i < 3; i++) {
      const fogX = ((this.time * 20 * (i + 1) * 0.3) % (W + 200)) - 100;
      const alpha = 0.04 + Math.sin(this.time * 0.4 + i) * 0.015;
      this.waterFog.fillStyle(0x80c0d8, alpha);
      this.waterFog.fillEllipse(fogX, H - 100, 300, 50);
    }
  }

  setStormMode(active) {
    if (active) {
      this.scene.tweens.add({
        targets: this.waterBase,
        alpha: 0.7,
        duration: 1000
      });
    } else {
      this.scene.tweens.add({
        targets: this.waterBase,
        alpha: 1,
        duration: 2000
      });
    }
  }

  destroy() {
    this.waterBase.destroy();
    this.waveGraphics.destroy();
    this.shimmerLines.forEach(s => s.sprite.destroy());
    this.waterFog.destroy();
  }
}
