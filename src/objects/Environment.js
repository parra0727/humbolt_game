import Phaser from 'phaser';

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.W = scene.scale.width;
    this.H = scene.scale.height;
    this.time = 0;
    this.dayNightCycle = 0; // 0=day, 1=night
    this.events = [];
    this.activeEvent = null;
    this.layers = {};
    this.create();
  }

  create() {
    this.createParallaxLayers();
    this.createForegroundElements();
    this.createSkySystem();
  }

  createSkySystem() {
    const { W, H } = this;
    this.skyDay = this.scene.add.image(W / 2, H / 2, 'sky_day')
      .setDisplaySize(W, H).setDepth(0).setAlpha(1);
    this.skyNight = this.scene.add.image(W / 2, H / 2, 'sky_night')
      .setDisplaySize(W, H).setDepth(0).setAlpha(0);   // starts fully transparent

    // Clouds
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      const c = this.scene.add.image(
        Math.random() * W * 2,
        40 + Math.random() * 180,
        'cloud'
      ).setAlpha(0.3 + Math.random() * 0.3).setDepth(1)
       .setScale(1 + Math.random() * 2);
      this.clouds.push({ img: c, speed: 0.05 + Math.random() * 0.1 });
    }
  }

  createParallaxLayers() {
    const { W, H } = this;

    // Layer 2: mountains
    this.layers.mountains = this.scene.add.tileSprite(0, H - 320, W, 300, 'mountains')
      .setOrigin(0, 0).setDepth(2);

    // Layer 3: jungle back
    this.layers.jungleBack = this.scene.add.tileSprite(0, H - 260, W, 250, 'jungle_back')
      .setOrigin(0, 0).setDepth(3);

    // Layer 4: jungle mid
    this.layers.jungleMid = this.scene.add.tileSprite(0, H - 210, W, 200, 'jungle_mid')
      .setOrigin(0, 0).setDepth(4);

    // Layer 5: foreground vegetation (procedural)
    this.foreVeg = this.scene.add.graphics().setDepth(5);

    // Layer 6 is water (River.js)
  }

  createForegroundElements() {
    const { W, H } = this;

    // Draw foreground vegetation strips
    this.drawForeVeg();

    // Top foliage strip
    this.topFoliage = this.scene.add.graphics().setDepth(90);
    this.drawTopFoliage();
  }

  drawForeVeg() {
    const { W, H } = this;
    const g = this.foreVeg;
    g.clear();
    // Bottom bank vegetation
    g.fillStyle(0x051808);
    g.fillRect(0, H - 75, W, 80);
    // Irregular top edge
    g.fillStyle(0x071f0c);
    for (let x = 0; x < W; x += 15) {
      const bh = 15 + Math.sin(x * 0.15) * 10 + Math.random() * 8;
      g.fillRect(x, H - 75 - bh, 18, bh + 5);
    }
  }

  drawTopFoliage() {
    const g = this.topFoliage;
    g.clear();
    const { W } = this;
    g.fillStyle(0x040f08);
    g.fillRect(0, 0, W, 40);
    g.fillStyle(0x071508);
    for (let x = 0; x < W; x += 12) {
      const h = 20 + Math.sin(x * 0.2) * 12 + Math.cos(x * 0.08) * 8;
      g.fillRect(x, 40, 15, -h);
    }
    // Vignette top
    for (let y = 0; y < 80; y++) {
      const a = (1 - y / 80) * 0.7;
      g.fillStyle(0x000000, a);
      g.fillRect(0, y, W, 1);
    }
  }

  update(cameraX, dt) {
    this.time += dt * 0.001;

    // Parallax scroll — faster multipliers for visible motion
    const speeds = [0.12, 0.28, 0.50, 0.80];
    const keys = ['mountains', 'jungleBack', 'jungleMid'];
    keys.forEach((k, i) => {
      if (this.layers[k]) this.layers[k].tilePositionX = cameraX * speeds[i];
    });

    // Cloud movement
    for (const c of this.clouds) {
      c.img.x -= c.speed * 0.5;
      if (c.img.x < -200) c.img.x = this.W + 200;
    }

    // Day/night cycle — starts at FULL DAY (0), reaches night at worldX ~14000
    // sin(0)=0 was causing it to start at 0.5 (half-night). Now linear.
    this.dayNightCycle = Phaser.Math.Clamp(cameraX / 14000, 0, 1);
    this.skyNight.setAlpha(this.dayNightCycle);
    this.skyDay.setAlpha(1);   // always show day sky; night fades in on top

    // Tint parallax layers — white at day, blue-dark at night
    const nr = ~~Phaser.Math.Linear(255, 60,  this.dayNightCycle);
    const ng = ~~Phaser.Math.Linear(255, 90,  this.dayNightCycle);
    const nb = ~~Phaser.Math.Linear(255, 140, this.dayNightCycle);
    const tintColor = Phaser.Display.Color.GetColor(nr, ng, nb);
    for (const k of keys) {
      if (this.layers[k]) this.layers[k].setTint(tintColor);
    }
  }

  getDayNightValue() {
    return this.dayNightCycle;
  }

  destroy() {
    for (const k of Object.keys(this.layers)) this.layers[k].destroy();
    this.foreVeg.destroy();
    this.topFoliage.destroy();
    this.skyDay.destroy();
    this.skyNight.destroy();
    this.clouds.forEach(c => c.img.destroy());
  }
}
