import Phaser from 'phaser';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.W = scene.scale.width;
    this.H = scene.scale.height;
    this.time = 0;
    this.rainActive = false;
    this.rainParticles = [];
    this.fogParticles = [];
    this.fireflyParticles = [];
    this.morphoParticles = [];
    this.birdGroup = null;
    this.caimanActive = false;
    this.caimanObj = null;
    this.create();
  }

  create() {
    this.createFog();
    this.createFireflies();
    this.createRain();
  }

  createFog() {
    const { W, H } = this;
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * W;
      const y = H - 160 + Math.random() * 120;
      const scale = 2 + Math.random() * 5;
      const fog = this.scene.add.image(x, y, 'fog')
        .setAlpha(0.04 + Math.random() * 0.06)
        .setScale(scale)
        .setDepth(25);
      this.fogParticles.push({
        img: fog,
        baseX: x,
        speed: 0.2 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        drift: 30 + Math.random() * 60
      });
    }
  }

  createFireflies() {
    const { W, H } = this;
    for (let i = 0; i < 40; i++) {
      const ff = this.scene.add.image(
        Math.random() * W,
        H - 200 + Math.random() * 160,
        'firefly'
      ).setAlpha(0).setScale(0.4 + Math.random() * 0.5).setDepth(60);

      this.fireflyParticles.push({
        img: ff,
        x: Math.random() * W,
        y: H - 200 + Math.random() * 160,
        phase: Math.random() * Math.PI * 2,
        speed: 0.3 + Math.random() * 0.7,
        radius: 20 + Math.random() * 50,
        visible: false,
        blinkPhase: Math.random() * Math.PI * 2
      });
    }
  }

  createRain() {
    const { W, H } = this;
    for (let i = 0; i < 300; i++) {
      const rain = this.scene.add.graphics().setDepth(70).setAlpha(0);
      this.rainParticles.push({
        gfx: rain,
        x: Math.random() * (W + 200) - 100,
        y: Math.random() * H,
        speed: 400 + Math.random() * 300,
        angle: 0.15 + Math.random() * 0.1,
        active: false,
        len: 8 + Math.random() * 14
      });
    }
  }

  startRain() {
    this.rainActive = true;
    for (const r of this.rainParticles) {
      r.active = true;
      r.x = Math.random() * (this.W + 200) - 100;
      r.y = Math.random() * this.H;
    }
  }

  stopRain() {
    this.rainActive = false;
    for (const r of this.rainParticles) {
      r.active = false;
      r.gfx.clear().setAlpha(0);
    }
  }

  spawnMorphoButterflies() {
    const { W, H } = this;
    const count = 6 + Math.floor(Math.random() * 8);
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * 200, () => {
        const m = this.scene.add.image(-30, H - 180 + Math.random() * 100, 'morpho')
          .setDepth(65).setAlpha(0.9).setScale(0.7 + Math.random() * 0.5);
        const speed = 120 + Math.random() * 80;
        const targetX = W + 60;
        const startY = m.y;

        this.scene.tweens.add({
          targets: m,
          x: targetX,
          y: startY + Math.sin(i) * 40,
          duration: (targetX + 60) / speed * 1000,
          ease: 'Sine.InOut',
          onComplete: () => m.destroy()
        });

        // Flutter animation
        this.scene.tweens.add({
          targets: m,
          scaleY: m.scaleY * 0.3,
          duration: 120,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.InOut'
        });
      });
    }
  }

  spawnBirdFlock() {
    const { W, H } = this;
    const count = 12 + Math.floor(Math.random() * 15);
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * 80, () => {
        const g = this.scene.add.graphics().setDepth(62);
        const startX = -20;
        const startY = 80 + Math.random() * 200 + (i % 5) * 20;
        let bx = startX, by = startY;
        let time = 0;
        const speed = 250 + Math.random() * 150;
        const flapPhase = Math.random() * Math.PI * 2;

        const update = (delta) => {
          time += delta * 0.001;
          bx += speed * delta * 0.001;
          by += Math.sin(time * 4 + flapPhase) * 0.5;
          const flapAmt = Math.sin(time * 12 + flapPhase);

          g.clear();
          g.fillStyle(0x0a0a0a);
          // Bird silhouette: simple W shape
          g.fillTriangle(bx - 10, by, bx - 3, by - 5 - flapAmt * 5, bx, by);
          g.fillTriangle(bx, by, bx + 3, by - 5 - flapAmt * 5, bx + 10, by);

          if (bx > W + 30) {
            g.destroy();
            this.scene.events.off('update', update);
          }
        };

        this.scene.events.on('update', (t, d) => update(d));
      });
    }
  }

  spawnCaiman() {
    if (this.caimanActive) return;
    this.caimanActive = true;
    const { W, H } = this;

    const caiman = this.scene.add.image(
      W * 0.6 + Math.random() * W * 0.2,
      H - 125,
      'caiman_body'
    ).setDepth(24).setAlpha(0);

    this.scene.tweens.add({
      targets: caiman,
      alpha: 0.85,
      duration: 800,
      ease: 'Power2',
      onComplete: () => {
        this.scene.time.delayedCall(2000 + Math.random() * 1500, () => {
          this.scene.tweens.add({
            targets: caiman,
            alpha: 0,
            y: caiman.y + 20,
            duration: 1200,
            ease: 'Power2',
            onComplete: () => {
              caiman.destroy();
              this.caimanActive = false;
            }
          });
        });
      }
    });

    // Eye ripple
    const eyeRipple = this.scene.add.graphics().setDepth(25);
    const rx = caiman.x;
    const ry = caiman.y - 8;
    let rippleR = 0;

    const rippleUpdate = () => {
      rippleR += 0.5;
      eyeRipple.clear();
      if (rippleR < 20) {
        eyeRipple.lineStyle(1, 0x60a0c0, 0.3 - rippleR * 0.015);
        eyeRipple.strokeCircle(rx, ry, rippleR);
      } else {
        rippleR = 0;
      }
    };
    const rippleTimer = this.scene.time.addEvent({
      delay: 16, callback: rippleUpdate, loop: true
    });

    this.scene.time.delayedCall(4000, () => {
      rippleTimer.destroy();
      eyeRipple.destroy();
    });
  }

  createLightning() {
    const { W, H } = this;
    const flash = this.scene.add.image(W / 2, H / 2, 'lightning_flash')
      .setAlpha(0).setDepth(80);

    // Quick double-flash
    this.scene.tweens.add({
      targets: flash,
      alpha: 0.7,
      duration: 40,
      yoyo: true,
      repeat: 1,
      onComplete: () => {
        this.scene.time.delayedCall(80, () => {
          this.scene.tweens.add({
            targets: flash,
            alpha: 0.4,
            duration: 30,
            yoyo: true,
            onComplete: () => flash.destroy()
          });
        });
      }
    });

    // Bolt graphic
    const bolt = this.scene.add.graphics().setDepth(81);
    const bx = 200 + Math.random() * (W - 400);
    bolt.lineStyle(2, 0xeeeeff, 0.9);
    bolt.beginPath();
    let cy = 0;
    bolt.moveTo(bx, 0);
    while (cy < H - 200) {
      const nx = bx + (Math.random() - 0.5) * 80;
      cy += 30 + Math.random() * 50;
      bolt.lineTo(nx, cy);
    }
    bolt.strokePath();
    this.scene.tweens.add({
      targets: bolt, alpha: 0, duration: 200,
      onComplete: () => bolt.destroy()
    });
  }

  update(dt, cameraX, dayNight) {
    this.time += dt * 0.001;
    const { W, H } = this;

    // Fog movement
    for (const f of this.fogParticles) {
      f.img.x = f.baseX + Math.sin(this.time * f.speed + f.phase) * f.drift - (cameraX * 0.1 % W);
      if (f.img.x > W + 100) f.img.x -= W + 200;
      if (f.img.x < -100) f.img.x += W + 200;
      f.img.y = H - 160 + Math.sin(this.time * 0.3 + f.phase) * 15;
    }

    // Fireflies (visible at night)
    const ffVisibility = dayNight;
    for (const ff of this.fireflyParticles) {
      ff.phase += ff.speed * dt * 0.001;
      ff.img.x = ff.x + Math.cos(ff.phase) * ff.radius;
      ff.img.y = ff.y + Math.sin(ff.phase * 1.3) * ff.radius * 0.5;

      const blink = Math.sin(this.time * 3 + ff.blinkPhase) * 0.5 + 0.5;
      ff.img.setAlpha(ffVisibility * blink * 0.8);
    }

    // Rain
    if (this.rainActive) {
      for (const r of this.rainParticles) {
        if (!r.active) continue;
        r.y += r.speed * dt * 0.001;
        r.x += r.speed * r.angle * dt * 0.001;
        if (r.y > H + 20) {
          r.y = -10;
          r.x = Math.random() * (W + 200) - 100;
        }
        r.gfx.clear();
        r.gfx.lineStyle(1.5, 0x6ab0d8, 0.5);
        r.gfx.beginPath();
        r.gfx.moveTo(r.x, r.y);
        r.gfx.lineTo(r.x + r.len * r.angle, r.y + r.len);
        r.gfx.strokePath();
        r.gfx.setAlpha(1);
      }
    }
  }

  destroy() {
    this.fogParticles.forEach(f => f.img.destroy());
    this.fireflyParticles.forEach(f => f.img.destroy());
    this.rainParticles.forEach(r => r.gfx.destroy());
  }
}
