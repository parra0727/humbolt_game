import Phaser from 'phaser';

export class Boat {
  constructor(scene) {
    this.scene = scene;
    this.W = scene.scale.width;
    this.H = scene.scale.height;

    // Motion state
    this.velocityX = 0;
    this.velocityY = 0;
    this.worldX = 0;
    this.time = 0;
    this.wobble = 0;
    this._baseY = 0;

    // Physics
    this.maxSpeed = 180;
    this.friction = 0.5;        // fraction of velocity kept per second (water drag)
    this.riverCurrent = 15;     // gentle constant forward push (units/sec²)
    this.strokePower = 70;      // velocity impulse added per rowing stroke (units/sec)
    this.brakeForce = 180;      // opposing force while holding back arrow (units/sec²)

    // Stroke timing
    this.strokeCooldown = 0.32; // min seconds between strokes
    this.strokeCooldownTimer = 0;

    // Row animation state
    this.rowAnimPhase = 0;      // 0 = idle, 0..1 while a stroke plays out
    this._strokeBurst = false;  // triggers a splash burst on next splash update

    this.isInStorm = false;
    this.create();
  }

  create() {
    const { H } = this;
    const boatY = H - 110;
    this._baseY = boatY;

    this.container = this.scene.add.container(this.W * 0.25, boatY).setDepth(50);

    // Torch light (WebGL only)
    try {
      if (this.scene.lightsEnabled && this.scene.lights) {
        this.torchLight = this.scene.lights.addLight(
          this.W * 0.25 + 75, boatY - 10, 200, 0xffa030, 1.8
        );
      }
    } catch (e) { this.torchLight = null; }

    // Wake graphics (world space, outside container)
    this.wakeGraphics = this.scene.add.graphics().setDepth(19);

    // Oar graphics — inside container so they follow position and rotation.
    // Added first so the boat sprite renders on top.
    this.oarGraphics = this.scene.add.graphics();
    this.container.add(this.oarGraphics);

    // Boat sprite
    this.boatSprite = this.scene.add.image(0, 0, 'boat').setOrigin(0.5, 0.8);
    this.container.add(this.boatSprite);

    this.createTorchParticles();
    this.createSplashParticles();

    this.cursors = this.scene.input.keyboard.createCursorKeys();
    this.wasd = this.scene.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D
    });
  }

  createTorchParticles() {
    this.torchParticles = [];
    for (let i = 0; i < 12; i++) {
      const p = this.scene.add.graphics().setDepth(55);
      this.torchParticles.push({
        gfx: p,
        life: Math.random(),
        speed: 0.5 + Math.random() * 1.5,
        ox: (Math.random() - 0.5) * 8,
        size: 3 + Math.random() * 6
      });
    }
  }

  createSplashParticles() {
    this.splashParticles = [];
    for (let i = 0; i < 8; i++) {
      const p = this.scene.add.graphics().setDepth(51);
      this.splashParticles.push({
        gfx: p,
        life: Math.random(),
        speed: 0.8 + Math.random() * 1.2,
        ox: (Math.random() - 0.5) * 30 - 45,
        vy: -0.5 - Math.random()
      });
    }
  }

  update(dt, cameraX) {
    this.time += dt * 0.001;
    const dtSec = dt * 0.001;

    // ── Stroke cooldown countdown ────────────────────────────────────
    if (this.strokeCooldownTimer > 0) {
      this.strokeCooldownTimer = Math.max(0, this.strokeCooldownTimer - dtSec);
    }

    // ── Row animation advance ────────────────────────────────────────
    if (this.rowAnimPhase > 0) {
      this.rowAnimPhase += 3.0 * dtSec; // full stroke completes in ~0.33 s
      if (this.rowAnimPhase >= 1) this.rowAnimPhase = 0;
    }

    // ── Input ────────────────────────────────────────────────────────
    // Consume both JustDown flags before the OR so neither leaks to next frame
    const rightArrowJD = Phaser.Input.Keyboard.JustDown(this.cursors.right);
    const dKeyJD       = Phaser.Input.Keyboard.JustDown(this.wasd.right);
    const rowPressed   = rightArrowJD || dKeyJD;

    const brakeDown = this.cursors.left.isDown  || this.wasd.left.isDown;
    const upDown    = this.cursors.up.isDown    || this.wasd.up.isDown;
    const downDown  = this.cursors.down.isDown  || this.wasd.down.isDown;

    // ── Rowing (impulse on keypress) ─────────────────────────────────
    if (rowPressed && this.strokeCooldownTimer <= 0) {
      this.triggerStroke();
    }

    // ── Braking (hold ← / A) ─────────────────────────────────────────
    if (brakeDown) {
      this.velocityX -= this.brakeForce * dtSec;
    }

    // ── Lateral trajectory (↑↓ / WS) ────────────────────────────────
    if (upDown)        this.velocityY -= 60 * dtSec;
    else if (downDown) this.velocityY += 60 * dtSec;

    // ── Storm disturbance ────────────────────────────────────────────
    if (this.isInStorm) {
      this.velocityX += (Math.random() - 0.5) * 20 * dtSec;
      this.velocityY += Math.sin(this.time * 5) * 15 * dtSec;
    }

    // ── River current ────────────────────────────────────────────────
    this.velocityX += this.riverCurrent * dtSec;

    // ── Water drag (frame-rate independent) ──────────────────────────
    const drag = Math.pow(this.friction, dtSec);
    this.velocityX *= drag;
    this.velocityY *= drag;

    // ── Speed limits ─────────────────────────────────────────────────
    this.velocityX = Phaser.Math.Clamp(this.velocityX, -30, this.maxSpeed);
    this.velocityY = Phaser.Math.Clamp(this.velocityY, -60, 60);

    // ── Advance world position ───────────────────────────────────────
    this.worldX += this.velocityX * dtSec;

    this._baseY = Phaser.Math.Clamp(
      this._baseY + this.velocityY * dtSec,
      this.H - 160,
      this.H - 75
    );

    // ── Wave bobbing ─────────────────────────────────────────────────
    this.wobble = Math.sin(this.time * 2.2) * 3 + Math.sin(this.time * 3.7) * 1.5;
    if (this.isInStorm) this.wobble *= 3;

    this.container.y = this._baseY + this.wobble;

    // ── Tilt: speed lean + stroke lean + brake lean + wave wobble ────
    const speedLean  = Phaser.Math.Clamp(this.velocityX * 0.002, -0.08, 0.12);
    const strokeLean = this.rowAnimPhase > 0
      ? Math.sin(this.rowAnimPhase * Math.PI) * 0.15  // leans forward into stroke
      : 0;
    const brakeLean  = brakeDown ? -0.1 : 0;
    const waveWobble = Math.sin(this.time * 2.2) * 0.04;
    this.container.rotation = speedLean + strokeLean + brakeLean + waveWobble;

    // ── Torch light ──────────────────────────────────────────────────
    if (this.torchLight) {
      this.torchLight.x = this.container.x + 55;
      this.torchLight.y = this.container.y - 20;
      this.torchLight.intensity = 1.5 + Math.sin(this.time * 8) * 0.3 + Math.random() * 0.1;
      this.torchLight.radius = 180 + Math.sin(this.time * 5) * 20;
    }

    this.updateTorchParticles();
    this.updateSplashParticles();
    this.updateOars();
    this.updateWake(cameraX);
  }

  // ── Stroke ──────────────────────────────────────────────────────────
  triggerStroke() {
    this.velocityX += this.strokePower;
    this.strokeCooldownTimer = this.strokeCooldown;
    this.rowAnimPhase = 0.01;   // > 0 marks animation as active
    this._strokeBurst = true;   // splash burst on next particle update
  }

  // ── Oar animation ────────────────────────────────────────────────────
  updateOars() {
    this.oarGraphics.clear();
    if (this.rowAnimPhase <= 0) return;

    const phase = this.rowAnimPhase;                 // 0..1
    const alpha = Math.sin(phase * Math.PI) * 0.95; // peaks mid-stroke

    // Oar sweeps from bow (+22) toward stern (-22) during the drive phase
    const sweepX = Phaser.Math.Linear(22, -22, phase);
    // Blade dips deepest at mid-stroke
    const dip = Math.sin(phase * Math.PI) * 14;

    const shaftColor = 0x7a5210; // wood
    const bladeColor = 0x4a8faa; // wet blade

    // Port oar (left side)
    this.oarGraphics.lineStyle(3, shaftColor, alpha);
    this.oarGraphics.beginPath();
    this.oarGraphics.moveTo(sweepX - 8,  -2);
    this.oarGraphics.lineTo(sweepX - 36,  6 + dip);
    this.oarGraphics.strokePath();
    this.oarGraphics.fillStyle(bladeColor, alpha * 0.85);
    this.oarGraphics.fillEllipse(sweepX - 40, 8 + dip, 16, 8);

    // Starboard oar (right side)
    this.oarGraphics.lineStyle(3, shaftColor, alpha);
    this.oarGraphics.beginPath();
    this.oarGraphics.moveTo(sweepX + 8,  -2);
    this.oarGraphics.lineTo(sweepX + 36,  6 + dip);
    this.oarGraphics.strokePath();
    this.oarGraphics.fillStyle(bladeColor, alpha * 0.85);
    this.oarGraphics.fillEllipse(sweepX + 40, 8 + dip, 16, 8);
  }

  updateTorchParticles() {
    const torchWorldX = this.container.x + 58;
    const torchWorldY = this.container.y - 28;

    for (const p of this.torchParticles) {
      p.life += p.speed * 0.025;
      if (p.life > 1) {
        p.life = 0;
        p.ox = (Math.random() - 0.5) * 8;
        p.size = 3 + Math.random() * 6;
        p.speed = 0.5 + Math.random() * 1.5;
      }

      const alpha = Math.sin(p.life * Math.PI) * 0.9;
      const rise  = p.life * 28;
      const sway  = Math.sin(p.life * 4 + this.time * 3 + p.ox) * 5;
      const size  = p.size * (1 - p.life * 0.7);
      const px = torchWorldX + p.ox + sway;
      const py = torchWorldY - rise;

      let r, g, b;
      if      (p.life < 0.3) { r = 255; g = 240; b = 200; }
      else if (p.life < 0.6) { r = 255; g = 140; b = 20;  }
      else                   { r = 180; g = 40;  b = 10;  }

      p.gfx.clear();
      p.gfx.fillStyle(Phaser.Display.Color.GetColor(r, g, b), alpha);
      p.gfx.fillCircle(px, py, size);
    }
  }

  updateSplashParticles() {
    const hullX = this.container.x - 50;
    const hullY = this.container.y + 8;

    // On a rowing stroke, reset particles to a bigger burst
    if (this._strokeBurst) {
      this._strokeBurst = false;
      for (const p of this.splashParticles) {
        p.life  = 0;
        p.ox    = (Math.random() - 0.5) * 40 - 45;
        p.vy    = -1.5 - Math.random() * 1.5;
        p.speed = 1.5 + Math.random();
      }
    }

    for (const p of this.splashParticles) {
      p.life += p.speed * 0.02;
      if (p.life > 1) {
        p.life  = 0;
        p.ox    = (Math.random() - 0.5) * 30 - 45;
        p.vy    = -0.5 - Math.random();
        p.speed = 0.8 + Math.random() * 1.2;
      }

      const alpha = (1 - p.life) * 0.4;
      const px    = hullX + p.ox + this.velocityX * p.life * 0.05;
      const py    = hullY + p.vy * p.life * 20;

      p.gfx.clear();
      if (alpha > 0.02) {
        p.gfx.fillStyle(0x60b0e0, alpha);
        p.gfx.fillCircle(px, py, 2 * (1 - p.life));
      }
    }
  }

  updateWake(cameraX) {
    this.wakeGraphics.clear();
    const wx    = this.container.x;
    const wy    = this.container.y + 10;
    const speed = Math.abs(this.velocityX);
    if (speed < 5) return;

    const wakeLen = Math.min(speed * 1.2, 200);
    const alpha   = Math.min(speed / 100, 0.5);

    this.wakeGraphics.lineStyle(1.5, 0x6ab0d8, alpha * 0.6);
    for (let i = 0; i < 3; i++) {
      const spread = i * 8;
      this.wakeGraphics.beginPath();
      this.wakeGraphics.moveTo(wx - 50, wy + spread);
      this.wakeGraphics.lineTo(wx - 50 - wakeLen, wy + spread + wakeLen * 0.3);
      this.wakeGraphics.strokePath();

      this.wakeGraphics.beginPath();
      this.wakeGraphics.moveTo(wx - 50, wy - spread);
      this.wakeGraphics.lineTo(wx - 50 - wakeLen, wy - spread - wakeLen * 0.3);
      this.wakeGraphics.strokePath();
    }
  }

  setStormMode(active) {
    this.isInStorm = active;
    this.maxSpeed  = active ? 200 : 180;
  }

  shake(intensity = 5, duration = 400) {
    this.scene.tweens.add({
      targets: this.container,
      x: this.container.x + intensity,
      duration: 40,
      yoyo: true,
      repeat: Math.floor(duration / 80),
      ease: 'Sine.InOut'
    });
  }

  getScreenX()   { return this.container.x; }
  getScreenY()   { return this.container.y; }
  getWorldX()    { return this.worldX; }
  getVelocityX() { return this.velocityX; }

  destroy() {
    this.container.destroy(); // also destroys oarGraphics + boatSprite (container children)
    this.wakeGraphics.destroy();
    this.torchParticles.forEach(p => p.gfx.destroy());
    this.splashParticles.forEach(p => p.gfx.destroy());
    if (this.torchLight && this.scene.lights) {
      this.scene.lights.removeLight(this.torchLight);
    }
  }
}
