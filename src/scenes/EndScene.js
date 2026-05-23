import Phaser from 'phaser';

export class EndScene extends Phaser.Scene {
  constructor() {
    super({ key: 'EndScene' });
  }

  init(data) {
    this.finalScore      = data.score          || 0;
    this.maxScore        = data.maxScore        || 400;
    this.speciesCount    = data.species         || 0;
    this.notesCount      = data.notes           || 0;
    this.eventsWitnessed = data.eventsWitnessed || 0;
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;

    this._buildEndBackground(W, H);
    this._buildEndUI(W, H);

    this.cameras.main.fadeIn(1200, 0, 0, 0);
  }

  _buildEndBackground(W, H) {
    this.sky   = this.add.image(W / 2, H / 2, 'sky_night').setDisplaySize(W, H).setDepth(0);
    this.water = this.add.tileSprite(0, H - 120, W, 300, 'water').setOrigin(0, 0).setDepth(1);
    this.add.tileSprite(0, H - 200, W, 250, 'jungle_back').setOrigin(0, 0).setTint(0x203040).setDepth(2);

    for (let i = 0; i < 15; i++) {
      const f = this.add.image(Math.random() * W, H - 110 + Math.random() * 60, 'fog')
        .setAlpha(0.06 + Math.random() * 0.05).setScale(3 + Math.random() * 4).setDepth(3);
      this.tweens.add({ targets: f, x: f.x + 140, duration: 9000 + Math.random() * 7000, yoyo: true, repeat: -1 });
    }

    for (let i = 0; i < 35; i++) {
      const ff = this.add.image(Math.random() * W, H * 0.25 + Math.random() * H * 0.55, 'firefly')
        .setAlpha(0).setScale(0.3 + Math.random() * 0.6).setDepth(4);
      this.tweens.add({ targets: ff, alpha: 0.7, duration: 600 + Math.random() * 700,
        delay: Math.random() * 3000, yoyo: true, repeat: -1 });
    }

    // Drifting boat center
    const boat = this.add.image(W * 0.5, H - 108, 'boat').setScale(1.5).setDepth(5);
    this.tweens.add({ targets: boat, y: H - 103, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // Scroll water continuously
    this.time.addEvent({ delay: 16, loop: true,
      callback: () => { if (this.water) this.water.tilePositionX += 0.3; }
    });

    // Kairu figure (bottom-left, primitive drawn)
    this._drawKairuEnd(W, H);
  }

  _drawKairuEnd(W, H) {
    const ax = 100, ay = H - 60;
    const g = this.add.graphics().setDepth(6).setAlpha(0);
    g.fillStyle(0xc87040, 1); g.fillCircle(ax, ay - 70, 13);
    g.fillStyle(0x2a5a30, 1); g.fillRect(ax - 11, ay - 57, 22, 34);
    g.fillStyle(0xc87040, 1);
    g.fillRect(ax - 21, ay - 55, 10, 22);
    g.fillRect(ax + 11, ay - 55, 10, 22);
    g.fillStyle(0x2a5a30, 1);
    g.fillRect(ax - 9, ay - 23, 8, 25); g.fillRect(ax + 1, ay - 23, 8, 25);
    g.fillStyle(0xcc3030, 1); g.fillRect(ax - 4, ay - 88, 3, 16);
    g.fillStyle(0xffcc00, 1); g.fillRect(ax + 2, ay - 86, 3, 14);
    g.fillStyle(0x3090cc, 1); g.fillRect(ax + 7, ay - 83, 3, 12);
    this.tweens.add({ targets: g, alpha: 1, duration: 1000, delay: 2800 });
  }

  _buildEndUI(W, H) {
    const pct       = Math.round((this.finalScore / this.maxScore) * 100);
    const correct   = Math.round(this.finalScore / 100);

    const titles = [
      { min: 100, label: 'Naturalista del Orinoco',  color: '#c8740a' },
      { min: 75,  label: 'Explorador Magistral',     color: '#c8a030' },
      { min: 50,  label: 'Viajero Científico',       color: '#7a9ab8' },
      { min: 0,   label: 'Aprendiz del Orinoco',     color: '#8080a0' },
    ];
    const title   = titles.find(t => pct >= t.min);
    const delayed = [];

    // ── TITLE ────────────────────────────────────────────────────────────────
    const push = (obj, delay) => { delayed.push({ obj, delay }); return obj; };

    push(this.add.text(W / 2, 54, 'EXPEDICIÓN COMPLETADA', {
      fontFamily: "'Cinzel', serif", fontSize: '34px', color: '#c8740a',
      stroke: '#050d1a', strokeThickness: 3
    }).setOrigin(0.5).setAlpha(0).setDepth(10), 400);

    push(this.add.text(W / 2, 98, '— Río Orinoco, 1800 —', {
      fontFamily: "'Crimson Text', serif", fontSize: '17px', color: '#7a9ab8', fontStyle: 'italic'
    }).setOrigin(0.5).setAlpha(0).setDepth(10), 600);

    // ── SCORE CIRCLE (left column) ───────────────────────────────────────────
    const cx = W * 0.28, cy = 290, r = 78;
    const scoreGfx = this.add.graphics().setDepth(10).setAlpha(0);
    scoreGfx.lineStyle(5, 0x1a3a5a, 0.6); scoreGfx.strokeCircle(cx, cy, r);
    scoreGfx.lineStyle(5, 0xc8740a, 1);
    const a0 = -Math.PI / 2, a1 = a0 + (pct / 100) * Math.PI * 2;
    scoreGfx.beginPath();
    for (let a = a0; a <= a1; a += 0.04) {
      const sx = cx + Math.cos(a) * r, sy = cy + Math.sin(a) * r;
      if (a === a0) scoreGfx.moveTo(sx, sy); else scoreGfx.lineTo(sx, sy);
    }
    scoreGfx.strokePath();
    push(scoreGfx, 700);

    push(this.add.text(cx, cy - 14, `${this.finalScore}`, {
      fontFamily: "'Cinzel', serif", fontSize: '40px', color: '#c8740a'
    }).setOrigin(0.5).setAlpha(0).setDepth(11), 800);

    push(this.add.text(cx, cy + 28, 'puntos', {
      fontFamily: "'Crimson Text', serif", fontSize: '15px', color: '#7a9ab8'
    }).setOrigin(0.5).setAlpha(0).setDepth(11), 820);

    push(this.add.text(cx, cy + 56, `${pct}%  precisión`, {
      fontFamily: "'Cinzel', serif", fontSize: '12px', color: '#4a7a9a', letterSpacing: 2
    }).setOrigin(0.5).setAlpha(0).setDepth(11), 850);

    // ── TITLE / GRADE (center) ───────────────────────────────────────────────
    push(this.add.text(W / 2, 175, title.label, {
      fontFamily: "'Cinzel', serif", fontSize: '28px', color: title.color,
      stroke: '#050d1a', strokeThickness: 2
    }).setOrigin(0.5).setAlpha(0).setDepth(10), 650);

    // ── STAT PANEL (right column) ────────────────────────────────────────────
    const stats = [
      { icon: '✓', label: `Respuestas correctas`, val: `${correct} / 4`      },
      { icon: '🌿', label: 'Especies recolectadas', val: String(this.speciesCount)    },
      { icon: '📓', label: 'Notas de campo',        val: String(this.notesCount)      },
      { icon: '⚡', label: 'Eventos presenciados',  val: String(this.eventsWitnessed) },
    ];
    const rx = W * 0.62, ry0 = 210;
    stats.forEach((s, i) => {
      const sy = ry0 + i * 52;
      const row = this.add.graphics().setDepth(10).setAlpha(0);
      row.fillStyle(0x0c1a2e, 0.7); row.fillRoundedRect(rx - 10, sy - 14, 290, 42, 5);
      row.lineStyle(1, 0x1d3a58, 0.8); row.strokeRoundedRect(rx - 10, sy - 14, 290, 42, 5);
      push(row, 900 + i * 90);
      push(this.add.text(rx + 10, sy + 7, `${s.icon}  ${s.label}`, {
        fontFamily: "'Crimson Text', serif", fontSize: '15px', color: '#7a9ab8'
      }).setOrigin(0, 0.5).setAlpha(0).setDepth(11), 920 + i * 90);
      push(this.add.text(rx + 268, sy + 7, s.val, {
        fontFamily: "'Cinzel', serif", fontSize: '15px', color: '#c8740a'
      }).setOrigin(1, 0.5).setAlpha(0).setDepth(11), 940 + i * 90);
    });

    // ── KAIRU TYPEWRITER PHRASE ──────────────────────────────────────────────
    const kairuPhrases = [
      '"El río recuerda a quienes lo respetan. Tú lo has respetado."',
      '"Has aprendido más que muchos que vinieron antes."',
      '"El Orinoco siempre tendrá algo nuevo que enseñarte."',
    ];
    const kairuPhrase = kairuPhrases[Math.min(correct, kairuPhrases.length - 1)];
    const kairuLabel = this.add.text(W / 2, 440, '', {
      fontFamily: "'Crimson Text', serif", fontSize: '17px', color: '#c8a060',
      fontStyle: 'italic', wordWrap: { width: 620 }, align: 'center'
    }).setOrigin(0.5).setDepth(10).setAlpha(0);
    push(kairuLabel, 1800);

    // Typewriter after fade-in
    this.time.delayedCall(2600, () => {
      let idx = 0;
      const tw = this.time.addEvent({
        delay: 28,
        repeat: kairuPhrase.length - 1,
        callback: () => { idx++; kairuLabel.setText(kairuPhrase.substring(0, idx)); }
      });
    });

    push(this.add.text(W / 2, 490, '— Kairu, guía del Orinoco', {
      fontFamily: "'Crimson Text', serif", fontSize: '13px', color: '#c8740a'
    }).setOrigin(0.5).setAlpha(0).setDepth(10), 2000);

    // ── HUMBOLDT QUOTE ───────────────────────────────────────────────────────
    push(this.add.text(W / 2, 542,
      '"La naturaleza es una totalidad viviente,\nno una colección de objetos."', {
      fontFamily: "'Crimson Text', serif", fontSize: '16px', color: '#5a8aaa',
      fontStyle: 'italic', align: 'center'
    }).setOrigin(0.5).setAlpha(0).setDepth(10), 2200);

    push(this.add.text(W / 2, 584, '— Alexander von Humboldt', {
      fontFamily: "'Crimson Text', serif", fontSize: '13px', color: '#c8740a'
    }).setOrigin(0.5).setAlpha(0).setDepth(10), 2300);

    // ── BUTTONS ──────────────────────────────────────────────────────────────
    const makeBtn = (x, label, color, hoverColor) => {
      const btn = this.add.text(x, H - 60, label, {
        fontFamily: "'Cinzel', serif", fontSize: '16px', color,
        backgroundColor: '#070f1c', padding: { x: 18, y: 11 }
      }).setOrigin(0.5).setAlpha(0).setDepth(10).setInteractive({ useHandCursor: true });
      btn.on('pointerover', () => btn.setColor(hoverColor));
      btn.on('pointerout',  () => btn.setColor(color));
      btn.on('pointerdown', () => {
        this.cameras.main.fade(800, 0, 0, 0);
        this.time.delayedCall(800, () => this.scene.start('MenuScene'));
      });
      return btn;
    };

    push(makeBtn(W / 2 - 120, '↺  Explorar de nuevo', '#c8740a', '#ffaa40'), 2400);
    push(makeBtn(W / 2 + 120, '⌂  Menú principal',    '#7a9ab8', '#aad0f0'), 2450);

    // Animate all in
    for (const { obj, delay } of delayed) {
      this.tweens.add({ targets: obj, alpha: 1, duration: 600, delay, ease: 'Power2' });
    }
  }
}
