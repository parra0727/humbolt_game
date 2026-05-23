import Phaser from 'phaser';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    this._t = 0;
    this._scrollX = 0;
    this._elements = [];

    this._buildScene(W, H);
    this._buildLeftPanel(W, H);
    this._playCinematicIntro(W, H);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // CINEMATIC INTRO  (~9s before menu appears)
  // ─────────────────────────────────────────────────────────────────────────────

  _playCinematicIntro(W, H) {
    // Solid black cover sits above everything
    const cover = this.add.graphics().setDepth(300);
    cover.fillStyle(0x000000, 1);
    cover.fillRect(0, 0, W, H);

    const makeText = (str, y, size, color, italic) => this.add.text(W / 2, y, str, {
      fontFamily: italic ? "'Crimson Text', serif" : "'Cinzel', serif",
      fontSize: size,
      color,
      fontStyle: italic ? 'italic' : 'normal',
      align: 'center'
    }).setOrigin(0.5).setAlpha(0).setDepth(310);

    // "1800. Río Orinoco. América del Sur."
    const loc = makeText('1800.  Río Orinoco.  América del Sur.', H / 2, '22px', '#8ab0c8', true);

    // Pulsing glow ring for title reveal
    const glow = this.add.graphics().setDepth(308).setAlpha(0);
    glow.fillStyle(0xc8740a, 0.08);
    glow.fillEllipse(W / 2, H / 2, 600, 120);

    const bigTitle = makeText('HUMBOLDT EN EL ORINOCO', H / 2 - 18, '52px', '#c8740a', false);
    const bigSub   = makeText('Una expedición científica por el río más misterioso del mundo', H / 2 + 46, '17px', '#5a9ab8', true);

    // Sequence timeline
    // t=0.5s: location text fade in
    this.time.delayedCall(300, () => {
      this.tweens.add({ targets: loc, alpha: 1, duration: 1400, ease: 'Power2' });
    });

    // t=3.5s: location text fades out
    this.time.delayedCall(3200, () => {
      this.tweens.add({ targets: loc, alpha: 0, duration: 900, ease: 'Power2' });
    });

    // t=4.5s: glow ring + big title fade in
    this.time.delayedCall(4400, () => {
      this.tweens.add({ targets: glow, alpha: 1, duration: 1000, ease: 'Power2',
        onComplete: () => this.tweens.add({
          targets: glow, alpha: { from: 0.6, to: 1 },
          duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.InOut'
        })
      });
      this.tweens.add({ targets: bigTitle, alpha: 1, duration: 1200, ease: 'Power2', delay: 100 });
      this.tweens.add({ targets: bigSub,   alpha: 1, duration: 1000, ease: 'Power2', delay: 500 });
    });

    // t=7.5s: cover + cinematic elements fade out, menu animates in
    this.time.delayedCall(7400, () => {
      this.tweens.add({
        targets: [cover, loc, glow, bigTitle, bigSub],
        alpha: 0, duration: 1100, ease: 'Power2',
        onComplete: () => {
          cover.destroy(); loc.destroy(); glow.destroy();
          bigTitle.destroy(); bigSub.destroy();
        }
      });
      // Kick off the menu panel entrance right as cover fades
      this.time.delayedCall(400, () => this._buildAnimateIn());
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // BACKGROUND SCENE (right 65% is open river, left has dark overlay)
  // ─────────────────────────────────────────────────────────────────────────────

  _buildScene(W, H) {
    // Sky
    this.bgSky = this.add.image(W / 2, H / 2, 'sky_night')
      .setDisplaySize(W, H).setDepth(0);

    // Parallax layers
    this.lMountains = this.add.tileSprite(0, H - 295, W, 300, 'mountains')
      .setOrigin(0, 0).setDepth(1).setTint(0x182030);

    this.lJungleBack = this.add.tileSprite(0, H - 235, W, 250, 'jungle_back')
      .setOrigin(0, 0).setDepth(2).setTint(0x203530);

    this.lJungleMid = this.add.tileSprite(0, H - 188, W, 200, 'jungle_mid')
      .setOrigin(0, 0).setDepth(3).setTint(0x182820);

    this.lWater = this.add.tileSprite(0, H - 145, W, 300, 'water')
      .setOrigin(0, 0).setDepth(4);

    // Bottom bank
    const bank = this.add.graphics().setDepth(5);
    bank.fillStyle(0x030a06);
    bank.fillRect(0, H - 55, W, 60);
    bank.fillStyle(0x050f08);
    for (let x = 0; x < W; x += 13) {
      const bh = 8 + Math.sin(x * 0.17) * 6 + Math.cos(x * 0.09) * 4;
      bank.fillRect(x, H - 55 - ~~bh, 15, ~~bh + 2);
    }

    // Top overhang
    const top = this.add.graphics().setDepth(6);
    top.fillStyle(0x010505);
    top.fillRect(0, 0, W, 28);
    top.fillStyle(0x030c06);
    for (let x = 0; x < W; x += 10) {
      const th = 16 + Math.sin(x * 0.2) * 9 + Math.cos(x * 0.1) * 5;
      top.fillRect(x, 28, 12, ~~th);
    }

    // Fog over river
    this._fogItems = [];
    for (let i = 0; i < 22; i++) {
      const f = this.add.image(
        Math.random() * W, H - 110 + Math.random() * 70, 'fog'
      ).setAlpha(0.05 + Math.random() * 0.07).setScale(4 + Math.random() * 6).setDepth(7);
      this._fogItems.push({ img: f, speed: 0.1 + Math.random() * 0.25 });
      this.tweens.add({
        targets: f, alpha: { from: f.alpha * 0.4, to: f.alpha },
        duration: 3000 + Math.random() * 6000, yoyo: true, repeat: -1, ease: 'Sine.InOut'
      });
    }

    // Fireflies
    this._fireflies = [];
    for (let i = 0; i < 50; i++) {
      const ff = this.add.image(
        Math.random() * W, H * 0.2 + Math.random() * H * 0.65, 'firefly'
      ).setAlpha(0).setScale(0.4 + Math.random() * 0.7).setDepth(8);
      this.tweens.add({
        targets: ff, alpha: 0.5 + Math.random() * 0.4,
        duration: 600 + Math.random() * 800, delay: Math.random() * 4000,
        yoyo: true, repeat: -1, ease: 'Sine.InOut'
      });
      this._fireflies.push({
        img: ff, baseX: ff.x, baseY: ff.y,
        rx: 15 + Math.random() * 40, ry: 8 + Math.random() * 20,
        spd: 0.2 + Math.random() * 0.5, ph: Math.random() * Math.PI * 2
      });
    }

    // Drifting boat
    this._boat = this.add.image(-80, H - 100, 'boat')
      .setScale(1.3).setAlpha(0.6).setDepth(18).setTint(0xc0a080);
    this.tweens.add({
      targets: this._boat, x: W + 100, duration: 28000,
      repeat: -1, ease: 'Linear',
      onRepeat: () => { this._boat.x = -80; }
    });
    this.tweens.add({
      targets: this._boat, y: H - 95,
      duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut'
    });

    // ── LEFT PANEL DARK OVERLAY ──────────────────────────────────────────────
    // Gradient: solid black left → transparent right at ~55% width
    const PANEL_W = 720;
    const overlay = this.add.graphics().setDepth(10);

    // Draw gradient manually as vertical strips
    for (let x = 0; x < PANEL_W; x++) {
      const t = x / PANEL_W;
      // Cubic ease out: solid until 60%, then fade
      const alpha = t < 0.6 ? 0.92 : 0.92 * Math.pow(1 - (t - 0.6) / 0.4, 1.5);
      overlay.fillStyle(0x020a12, alpha);
      overlay.fillRect(x, 0, 1, H);
    }

    // Subtle horizontal scan lines (very faint — scientific graph paper feel)
    const grid = this.add.graphics().setDepth(11);
    grid.lineStyle(1, 0x1a4a6a, 0.06);
    for (let y = 0; y < H; y += 40) {
      grid.beginPath();
      grid.moveTo(0, y);
      grid.lineTo(PANEL_W, y);
      grid.strokePath();
    }
    grid.lineStyle(1, 0x1a4a6a, 0.04);
    for (let x = 0; x < PANEL_W; x += 60) {
      grid.beginPath();
      grid.moveTo(x, 0);
      grid.lineTo(x, H);
      grid.strokePath();
    }

    // Right edge accent line
    const edgeLine = this.add.graphics().setDepth(12);
    edgeLine.lineStyle(1, 0xc8740a, 0.5);
    edgeLine.beginPath();
    edgeLine.moveTo(PANEL_W, 0);
    edgeLine.lineTo(PANEL_W, H);
    edgeLine.strokePath();

    // Vignette
    this.add.image(W / 2, H / 2, 'vignette').setDisplaySize(W, H).setDepth(9).setAlpha(0.8);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEFT PANEL — MAIN UI
  // ─────────────────────────────────────────────────────────────────────────────

  _buildLeftPanel(W, H) {
    const LX = 80;   // left margin
    const CX = 360;  // center of left panel

    // ── EXPEDITION ID (top) ───────────────────────────────────────────────────
    const expLabel = this.add.text(LX, 38, 'EXPEDICIÓN CIENTÍFICA  //  ORINOCO, VENEZUELA', {
      fontFamily: "'Cinzel', serif",
      fontSize: '11px',
      color: '#4a7a9a',
      letterSpacing: 3
    }).setDepth(15).setAlpha(0);

    const topLine = this.add.graphics().setDepth(15).setAlpha(0);
    topLine.lineStyle(1, 0xc8740a, 0.4);
    topLine.beginPath();
    topLine.moveTo(LX, 58);
    topLine.lineTo(640, 58);
    topLine.strokePath();
    // Diamond on the line
    topLine.fillStyle(0xc8740a, 0.7);
    topLine.fillRect(LX - 4, 54, 8, 8);

    this._elements.push({ obj: expLabel, delay: 0 });
    this._elements.push({ obj: topLine,  delay: 100 });

    // ── COORDINATES ───────────────────────────────────────────────────────────
    const coords = this.add.text(LX, 70, '6°08\'N   67°33\'W   •   AÑO 1800', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '13px',
      color: '#c8740a',
      fontStyle: 'italic'
    }).setDepth(15).setAlpha(0);
    this._elements.push({ obj: coords, delay: 150 });

    // ── MAIN TITLE ────────────────────────────────────────────────────────────
    // Large shadow
    const titleShadow = this.add.text(LX + 2, H * 0.23 + 2, 'HUMBOLDT', {
      fontFamily: "'Cinzel', serif",
      fontSize: '110px',
      color: '#000000',
      alpha: 0.5
    }).setDepth(15).setAlpha(0);

    // Gold title
    const title = this.add.text(LX, H * 0.23, 'HUMBOLDT', {
      fontFamily: "'Cinzel', serif",
      fontSize: '110px',
      color: '#c8740a',
      stroke: '#040e18',
      strokeThickness: 3
    }).setDepth(16).setAlpha(0);

    this._elements.push({ obj: titleShadow, delay: 250 });
    this._elements.push({ obj: title,       delay: 280 });

    // Animate title subtle breathing
    this.tweens.add({
      targets: [title, titleShadow],
      y: '-=5', duration: 4000,
      yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: 2000
    });

    // ── SUBTITLE ─────────────────────────────────────────────────────────────
    const subtitleLine = this.add.graphics().setDepth(15).setAlpha(0);
    subtitleLine.lineStyle(1, 0x3a6a8a, 0.5);
    subtitleLine.beginPath();
    subtitleLine.moveTo(LX, H * 0.23 + 124);
    subtitleLine.lineTo(LX + 520, H * 0.23 + 124);
    subtitleLine.strokePath();

    const subtitle = this.add.text(LX, H * 0.23 + 132, 'EN EL ORINOCO', {
      fontFamily: "'Cinzel', serif",
      fontSize: '26px',
      color: '#5a9ab8',
      letterSpacing: 12
    }).setDepth(15).setAlpha(0);

    this._elements.push({ obj: subtitleLine, delay: 500 });
    this._elements.push({ obj: subtitle,     delay: 550 });

    // ── COMPASS ROSE ─────────────────────────────────────────────────────────
    const compassBg = this.add.graphics().setDepth(14).setAlpha(0);
    compassBg.fillStyle(0x000000, 0.3);
    compassBg.fillCircle(590, H * 0.34, 72);

    const compass = this.add.image(590, H * 0.34, 'compass')
      .setScale(0.85).setAlpha(0).setDepth(15);
    this.tweens.add({
      targets: compass, angle: 360, duration: 60000, repeat: -1, ease: 'Linear'
    });

    this._elements.push({ obj: compassBg, delay: 600 });
    this._elements.push({ obj: compass,   delay: 620 });

    // ── DESCRIPTION ──────────────────────────────────────────────────────────
    const descLabel = this.add.text(LX, H * 0.57, '// MISIÓN', {
      fontFamily: "'Cinzel', serif", fontSize: '11px', color: '#c8740a', letterSpacing: 4
    }).setDepth(15).setAlpha(0);

    const desc = this.add.text(LX, H * 0.57 + 22,
      'Navega el río más misterioso de Sudamérica\njunto a Alexander von Humboldt. Explora la selva,\nobserva su fauna y descubre el conocimiento\nancestral que cambió la ciencia para siempre.', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '17px',
      color: '#7aabcc',
      lineSpacing: 6
    }).setDepth(15).setAlpha(0);

    this._elements.push({ obj: descLabel, delay: 700 });
    this._elements.push({ obj: desc,      delay: 750 });

    // ── STAT BARS ────────────────────────────────────────────────────────────
    const statsY = H * 0.76;
    const stats = [
      { label: '4  ESTACIONES', pct: 1.0 },
      { label: 'FAUNA AMAZÓNICA', pct: 0.75 },
      { label: 'HECHOS REALES', pct: 0.9 },
    ];
    stats.forEach((s, i) => {
      const sy = statsY + i * 22;
      const barW = 180;

      const lbl = this.add.text(LX, sy, s.label, {
        fontFamily: "'Cinzel', serif", fontSize: '10px', color: '#3a6a8a', letterSpacing: 2
      }).setDepth(15).setAlpha(0);

      const barBg = this.add.graphics().setDepth(15).setAlpha(0);
      barBg.fillStyle(0x0a2030, 0.8);
      barBg.fillRect(LX + 175, sy + 3, barW, 5);
      barBg.fillStyle(0xc8740a, 0.8);
      barBg.fillRect(LX + 175, sy + 3, barW * s.pct, 5);

      this._elements.push({ obj: lbl,   delay: 900 + i * 80 });
      this._elements.push({ obj: barBg, delay: 920 + i * 80 });
    });

    // ── PLAY BUTTON ──────────────────────────────────────────────────────────
    this._playBtn = this._buildPlayButton(LX, H * 0.88, W, H);

    // ── BOTTOM LINE ──────────────────────────────────────────────────────────
    const botLine = this.add.graphics().setDepth(15).setAlpha(0);
    botLine.lineStyle(1, 0xc8740a, 0.3);
    botLine.beginPath();
    botLine.moveTo(LX, H - 38);
    botLine.lineTo(640, H - 38);
    botLine.strokePath();

    const controls = this.add.text(LX, H - 28, 'A D  ←→  Remar     W S  ↑↓  Navegar     Espacio  Pausa', {
      fontFamily: "'Crimson Text', serif", fontSize: '12px', color: '#2a5570'
    }).setDepth(15).setAlpha(0);

    this._elements.push({ obj: botLine,  delay: 1200 });
    this._elements.push({ obj: controls, delay: 1220 });
  }

  _buildPlayButton(lx, y, W, H) {
    const BTN_W = 320, BTN_H = 56;
    const container = this.add.container(lx + BTN_W / 2, y).setDepth(20);

    // Outer pulse ring
    const pulse = this.add.graphics();
    pulse.lineStyle(1, 0xc8740a, 0.15);
    pulse.strokeRect(-BTN_W / 2 - 6, -BTN_H / 2 - 6, BTN_W + 12, BTN_H + 12);

    // Background fill
    const bg = this.add.graphics();
    bg.fillStyle(0xc8740a, 0.1);
    bg.fillRect(-BTN_W / 2, -BTN_H / 2, BTN_W, BTN_H);
    bg.lineStyle(1.5, 0xc8740a, 0.9);
    bg.strokeRect(-BTN_W / 2, -BTN_H / 2, BTN_W, BTN_H);

    // Corner accents (like a UI frame)
    bg.lineStyle(2, 0xffcc80, 0.6);
    const C = 12;
    const HW = BTN_W / 2, HH = BTN_H / 2;
    bg.beginPath(); bg.moveTo(-HW, -HH + C); bg.lineTo(-HW, -HH); bg.lineTo(-HW + C, -HH); bg.strokePath();
    bg.beginPath(); bg.moveTo( HW, -HH + C); bg.lineTo( HW, -HH); bg.lineTo( HW - C, -HH); bg.strokePath();
    bg.beginPath(); bg.moveTo(-HW, HH - C);  bg.lineTo(-HW, HH);  bg.lineTo(-HW + C, HH);  bg.strokePath();
    bg.beginPath(); bg.moveTo( HW, HH - C);  bg.lineTo( HW, HH);  bg.lineTo( HW - C, HH);  bg.strokePath();

    // Text
    const txt = this.add.text(0, 0, '▶    INICIAR EXPEDICIÓN', {
      fontFamily: "'Cinzel', serif",
      fontSize: '18px',
      color: '#e8a840'
    }).setOrigin(0.5);

    container.add([pulse, bg, txt]);
    container.setAlpha(0);
    container.setSize(BTN_W, BTN_H);
    container.setInteractive();

    // Pulse animation
    this.tweens.add({
      targets: pulse, alpha: { from: 0.3, to: 1 },
      duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut'
    });

    // Hover
    container.on('pointerover', () => {
      bg.clear();
      bg.fillStyle(0xc8740a, 0.25);
      bg.fillRect(-HW, -HH, BTN_W, BTN_H);
      bg.lineStyle(2, 0xffcc80, 1);
      bg.strokeRect(-HW, -HH, BTN_W, BTN_H);
      bg.lineStyle(2, 0xffffff, 0.5);
      bg.beginPath(); bg.moveTo(-HW, -HH + C); bg.lineTo(-HW, -HH); bg.lineTo(-HW + C, -HH); bg.strokePath();
      bg.beginPath(); bg.moveTo( HW, -HH + C); bg.lineTo( HW, -HH); bg.lineTo( HW - C, -HH); bg.strokePath();
      bg.beginPath(); bg.moveTo(-HW, HH - C);  bg.lineTo(-HW, HH);  bg.lineTo(-HW + C, HH);  bg.strokePath();
      bg.beginPath(); bg.moveTo( HW, HH - C);  bg.lineTo( HW, HH);  bg.lineTo( HW - C, HH);  bg.strokePath();
      txt.setColor('#ffffff');
      this.tweens.add({ targets: container, scaleX: 1.03, scaleY: 1.03, duration: 100 });
    });

    container.on('pointerout', () => {
      bg.clear();
      bg.fillStyle(0xc8740a, 0.1);
      bg.fillRect(-HW, -HH, BTN_W, BTN_H);
      bg.lineStyle(1.5, 0xc8740a, 0.9);
      bg.strokeRect(-HW, -HH, BTN_W, BTN_H);
      bg.lineStyle(2, 0xffcc80, 0.6);
      bg.beginPath(); bg.moveTo(-HW, -HH + C); bg.lineTo(-HW, -HH); bg.lineTo(-HW + C, -HH); bg.strokePath();
      bg.beginPath(); bg.moveTo( HW, -HH + C); bg.lineTo( HW, -HH); bg.lineTo( HW - C, -HH); bg.strokePath();
      bg.beginPath(); bg.moveTo(-HW, HH - C);  bg.lineTo(-HW, HH);  bg.lineTo(-HW + C, HH);  bg.strokePath();
      bg.beginPath(); bg.moveTo( HW, HH - C);  bg.lineTo( HW, HH);  bg.lineTo( HW - C, HH);  bg.strokePath();
      txt.setColor('#e8a840');
      this.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 100 });
    });

    container.on('pointerdown', () => this._startGame());

    this.input.keyboard.once('keydown-SPACE', () => this._startGame());
    this.input.keyboard.once('keydown-ENTER', () => this._startGame());

    this._elements.push({ obj: container, delay: 1050 });
    return container;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STAGGERED ENTRANCE
  // ─────────────────────────────────────────────────────────────────────────────

  _buildAnimateIn() {
    for (const { obj, delay } of this._elements) {
      if (!obj || !obj.setAlpha) continue;
      this.tweens.add({
        targets: obj, alpha: 1, y: obj.y - 6,
        duration: 700, delay, ease: 'Power2',
        onStart: () => { obj.y += 6; }
      });
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // UPDATE LOOP
  // ─────────────────────────────────────────────────────────────────────────────

  update(time, delta) {
    this._t += delta * 0.001;
    this._scrollX += delta * 0.022;

    // Parallax
    this.lMountains.tilePositionX  = this._scrollX * 0.07;
    this.lJungleBack.tilePositionX = this._scrollX * 0.16;
    this.lJungleMid.tilePositionX  = this._scrollX * 0.30;
    this.lWater.tilePositionX      = this._scrollX * 0.70;
    this.lWater.tilePositionY      = Math.sin(this._t * 1.1) * 3;

    // Fog drift
    for (const f of this._fogItems) {
      f.img.x += f.speed * 0.12;
      if (f.img.x > this.scale.width + 150) f.img.x = -150;
    }

    // Fireflies
    for (const ff of this._fireflies) {
      ff.img.x = ff.baseX + Math.cos(this._t * ff.spd + ff.ph) * ff.rx;
      ff.img.y = ff.baseY + Math.sin(this._t * ff.spd * 1.3 + ff.ph) * ff.ry;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // TRANSITION
  // ─────────────────────────────────────────────────────────────────────────────

  _startGame() {
    if (this._starting) return;
    this._starting = true;

    // Unlock WebAudio during the user gesture — must happen before any async delay
    if (this.sound.context && this.sound.context.state === 'suspended') {
      this.sound.context.resume();
    }

    if (this._playBtn) this._playBtn.removeInteractive();

    this.tweens.add({
      targets: this._playBtn, scaleX: 1.06, scaleY: 1.06,
      duration: 120, yoyo: true,
      onComplete: () => {
        this.cameras.main.fade(900, 0, 0, 0);
        this.time.delayedCall(900, () => this.scene.start('GameScene'));
      }
    });
  }
}
