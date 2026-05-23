import Phaser from 'phaser';

export class QuizScene extends Phaser.Scene {
  constructor() {
    super({ key: 'QuizScene' });
  }

  init(data) {
    this.stationData = data.station;
    this.score       = data.score || 0;
  }

  create() {
    this.W = this.scale.width;   // 1280
    this.H = this.scale.height;  // 720

    this.typewriterDone  = false;
    this.answered        = false;
    this.optionButtons   = [];
    this.typewriterEvent = null;
    this.podcastSound    = null;
    this._podcastEnded   = false;
    this._optionsShown   = false;

    this.buildBackground();
    this.buildHeader();
    this.buildContentFrame();
    this.buildPodcastArea();
    this.buildStaticElements();
    this.setupSkip();
    this.buildSkipButton();
    if (this.stationData.id >= 2) this.buildKairuAvatar();

    // Podcast already played in GameScene while navigating
    this._podcastEnded = true;

    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  // ─── BACKGROUND ──────────────────────────────────────────────────────────────
  buildBackground() {
    const { W, H } = this;

    // Deep navy base
    const bg = this.add.graphics().setDepth(0);
    bg.fillStyle(0x0a1628, 1);
    bg.fillRect(0, 0, W, H);

    // Subtle horizontal scan-line texture
    bg.fillStyle(0x000000, 0.045);
    for (let y = 0; y < H; y += 3) bg.fillRect(0, y, W, 1);

    // Four-sided vignette using gradient fills
    const v = this.add.graphics().setDepth(1);
    v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.72, 0, 0.72, 0);
    v.fillRect(0, 0, W * 0.22, H);
    v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0.72, 0, 0.72);
    v.fillRect(W * 0.78, 0, W * 0.22, H);
    v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0);
    v.fillRect(0, 0, W, H * 0.18);
    v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.68, 0.68);
    v.fillRect(0, H * 0.82, W, H * 0.18);
  }

  // ─── HEADER ──────────────────────────────────────────────────────────────────
  buildHeader() {
    const { W, stationData } = this;

    const label = this.add.text(
      W / 2, 30,
      `Estación ${stationData.id}  —  ${stationData.name}`,
      { fontFamily: "'Cinzel', serif", fontSize: '19px', color: '#c8740a', letterSpacing: 3 }
    ).setOrigin(0.5).setDepth(3).setAlpha(0);
    this.tweens.add({ targets: label, alpha: 1, duration: 700, delay: 180 });

    const topLine = this.add.graphics().setDepth(2).setAlpha(0);
    topLine.lineStyle(1, 0xc8740a, 0.28);
    topLine.beginPath();
    topLine.moveTo(W * 0.15, 55); topLine.lineTo(W * 0.85, 55);
    topLine.strokePath();
    this.tweens.add({ targets: topLine, alpha: 1, duration: 700, delay: 350 });

    this.scoreDisplay = this.add.text(W - 26, 27, `Puntos: ${this.score}`, {
      fontFamily: "'Cinzel', serif", fontSize: '15px', color: '#c8740a'
    }).setOrigin(1, 0.5).setDepth(5);
  }

  // ─── CONTENT PANEL ───────────────────────────────────────────────────────────
  buildContentFrame() {
    const { W, H } = this;
    const px = W * 0.14, pw = W * 0.72, py = 64, ph = H - 82;
    const frame = this.add.graphics().setDepth(2).setAlpha(0);
    frame.fillStyle(0x0c1a2e, 0.52);
    frame.fillRoundedRect(px, py, pw, ph, 6);
    frame.lineStyle(1, 0x193050, 0.65);
    frame.strokeRoundedRect(px, py, pw, ph, 6);
    this.tweens.add({ targets: frame, alpha: 1, duration: 600, delay: 260 });
  }

  // ─── PODCAST TYPEWRITER AREA ─────────────────────────────────────────────────
  buildPodcastArea() {
    const { W } = this;
    this.podcastText = this.add.text(W / 2, 88, '', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '18px',
      color: '#b4c6d6',
      fontStyle: 'italic',
      wordWrap: { width: W * 0.64 },
      align: 'center',
      lineSpacing: 7
    }).setOrigin(0.5, 0).setDepth(3).setAlpha(0);

    this.tweens.add({
      targets: this.podcastText, alpha: 1, duration: 450, delay: 680,
      onComplete: () => this.startTypewriter()
    });
  }

  // ─── DIVIDER + QUESTION + EXPLANATION + CONTINUE (pre-built, alpha=0) ────────
  buildStaticElements() {
    const { W } = this;

    this.divider = this.add.graphics().setDepth(3).setAlpha(0);

    this.questionText = this.add.text(W / 2, 210, this.stationData.question, {
      fontFamily: "'Cinzel', serif",
      fontSize: '16px',
      color: '#e8d5b0',
      wordWrap: { width: W * 0.64 },
      align: 'center',
      lineSpacing: 5
    }).setOrigin(0.5, 0).setDepth(3).setAlpha(0);

    this.explanationText = this.add.text(W / 2, 560, '', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '15px',
      color: '#a8c8a8',
      fontStyle: 'italic',
      wordWrap: { width: W * 0.62 },
      align: 'center',
      lineSpacing: 4
    }).setOrigin(0.5, 0).setDepth(3).setAlpha(0);

    // Continue button — made interactive only when shown
    this.continueBtn = this.add.text(W / 2, 645, 'Continuar expedición  →', {
      fontFamily: "'Cinzel', serif",
      fontSize: '16px',
      color: '#c8740a',
      letterSpacing: 2
    }).setOrigin(0.5).setDepth(5).setAlpha(0);
  }

  // ─── KAIRU AVATAR (stations 2-4) ─────────────────────────────────────────────
  buildKairuAvatar() {
    const { H } = this;
    const ax = 68, ay = H - 80;

    const g = this.add.graphics().setDepth(4).setAlpha(0);

    // Draw Kairu figure
    g.fillStyle(0xc87040, 1);         // skin
    g.fillCircle(ax, ay - 72, 14);   // head
    g.fillStyle(0x2a5a30, 1);         // tunic
    g.fillRect(ax - 12, ay - 58, 24, 36);
    g.fillStyle(0xc87040, 1);         // arms
    g.fillRect(ax - 22, ay - 56, 10, 24);
    g.fillRect(ax + 12, ay - 56, 10, 24);
    g.fillStyle(0x2a5a30, 1);         // legs
    g.fillRect(ax - 10, ay - 22, 8, 26);
    g.fillRect(ax + 2,  ay - 22, 8, 26);
    // Feathers
    g.fillStyle(0xcc3030, 1);
    g.fillRect(ax - 4, ay - 90, 3, 16);
    g.fillStyle(0xffcc00, 1);
    g.fillRect(ax + 2, ay - 88, 3, 14);
    g.fillStyle(0x3090cc, 1);
    g.fillRect(ax + 7, ay - 85, 3, 12);
    // Necklace
    g.fillStyle(0xffcc00, 1);
    g.fillCircle(ax, ay - 54, 3);

    // Dialogue label
    const phrases = [
      '"El río nos enseña si sabemos escuchar."',
      '"Cada árbol guarda una historia, forastero."',
      '"Esta tierra fue nuestra aula antes que la tuya."',
    ];
    const phrase = phrases[(this.stationData.id - 2) % phrases.length];

    const bubble = this.add.graphics().setDepth(4).setAlpha(0);
    bubble.fillStyle(0xf0e8d0, 0.88);
    bubble.fillRoundedRect(ax - 10, ay - 140, 200, 56, 8);
    bubble.fillTriangle(ax + 10, ay - 84, ax + 28, ay - 84, ax + 18, ay - 74);

    const bubbleText = this.add.text(ax + 90, ay - 112, phrase, {
      fontFamily: "'Crimson Text', serif", fontSize: '13px', color: '#3a2010',
      fontStyle: 'italic', wordWrap: { width: 178 }, align: 'center'
    }).setOrigin(0.5).setDepth(5).setAlpha(0);

    this.tweens.add({ targets: [g, bubble, bubbleText], alpha: 1, duration: 700, delay: 900 });
  }

  // ─── PODCAST AUDIO ────────────────────────────────────────────────────────────

  _startPodcastAudio() {
    const key = `podcast_${this.stationData.id}`;
    const available = this.cache.audio.exists(key);

    if (available) {
      const ctx = this.sound.context;
      const doPlay = () => {
        this.podcastSound = this.sound.add(key, { volume: 1.0 });
        this.podcastSound.once('complete', () => {
          this._podcastEnded = true;
          this._tryShowOptions();
        });
        this.podcastSound.play();
      };

      if (ctx && ctx.state === 'suspended') {
        ctx.resume().then(doPlay).catch(doPlay);
      } else {
        doPlay();
      }
    } else {
      // Fallback: wait for typewriter to finish + 2 s, then show options
      this._startAudioFallback();
    }
  }

  _startAudioFallback() {
    const poll = () => {
      if (this.typewriterDone) {
        this.time.delayedCall(2000, () => {
          this._podcastEnded = true;
          this._tryShowOptions();
        });
      } else {
        this.time.delayedCall(400, poll);
      }
    };
    poll();
  }

  // Called when audio ends (or skip button) — shows options exactly once
  _tryShowOptions() {
    if (this._optionsShown) return;
    this._optionsShown = true;
    // Complete typewriter instantly if still animating
    if (!this.typewriterDone) this.completeTypewriter();
    this.showQuestionAndOptions();
  }

  // Detiene el audio y muestra las opciones ya (botón saltar / segunda partida)
  _skipNarration() {
    if (this.podcastSound) {
      this.podcastSound.stop();
      this.podcastSound.destroy();
      this.podcastSound = null;
    }
    this._podcastEnded = true;
    this._tryShowOptions();
  }

  // ─── SKIP NARRATION BUTTON ───────────────────────────────────────────────────
  buildSkipButton() {
    const { W, H } = this;
    const btn = this.add.text(W - 18, H - 16, 'Saltar narración  →', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '14px',
      color: '#2a5070',
      backgroundColor: '#04080f',
      padding: { x: 10, y: 6 }
    }).setOrigin(1, 1).setDepth(8).setAlpha(0.55).setInteractive({ useHandCursor: true });

    btn.on('pointerover', () => { btn.setColor('#6aa0c0').setAlpha(1); });
    btn.on('pointerout',  () => { btn.setColor('#2a5070').setAlpha(0.55); });
    btn.on('pointerdown', () => {
      btn.disableInteractive();
      btn.setAlpha(0.2);
      this._skipNarration();
    });
  }

  // ─── SKIP TYPEWRITER (SPACE only — no longer triggers options) ───────────────
  setupSkip() {
    this.input.keyboard.on('keydown-SPACE', () => {
      if (!this.typewriterDone) this.completeTypewriter();
    });
  }

  // ─── TYPEWRITER ───────────────────────────────────────────────────────────────
  startTypewriter() {
    const full = this.stationData.podcast;
    this.typewriterIndex = 0;
    this.typewriterEvent = this.time.addEvent({
      delay: 25,
      callback: () => {
        this.typewriterIndex++;
        this.podcastText.setText(full.substring(0, this.typewriterIndex));
        if (this.typewriterIndex >= full.length) {
          this.typewriterEvent.destroy();
          this.typewriterEvent = null;
          this.completeTypewriter();
        }
      },
      repeat: full.length - 1
    });
  }

  completeTypewriter() {
    if (this.typewriterDone) return;
    if (this.typewriterEvent) { this.typewriterEvent.destroy(); this.typewriterEvent = null; }
    this.typewriterDone = true;
    this.podcastText.setText(this.stationData.podcast);
    // Podcast already ended (played in GameScene) — typewriter is now the trigger
    this._tryShowOptions();
  }

  // ─── QUESTION + OPTIONS (dynamic layout) ─────────────────────────────────────
  showQuestionAndOptions() {
    const { W } = this;

    // Divider placed just below podcast text (min 195)
    const divY = Math.max(this.podcastText.y + this.podcastText.height + 14, 195);
    this.divider.lineStyle(1, 0xc8740a, 0.30);
    this.divider.beginPath();
    this.divider.moveTo(W * 0.20, divY); this.divider.lineTo(W * 0.80, divY);
    this.divider.strokePath();
    this.tweens.add({ targets: this.divider, alpha: 1, duration: 430 });

    // Question
    const qY = divY + 18;
    this.questionText.setY(qY);
    this.tweens.add({ targets: this.questionText, alpha: 1, duration: 430, delay: 80 });

    // Options below question
    const optW = W * 0.66;
    const optH = 54;
    const optGap = 10;
    const optStartY = qY + this.questionText.height + 20;

    this.stationData.options.forEach((text, i) => {
      const cy = optStartY + i * (optH + optGap) + optH / 2;
      const btn = this.buildOptionBtn(W / 2, cy, optW, optH, ['A','B','C','D'][i], text, i);
      this.optionButtons.push(btn);
      this.tweens.add({
        targets: [btn.bg, btn.border, btn.letter, btn.label],
        alpha: 1, duration: 340, delay: 210 + i * 110, ease: 'Power2'
      });
    });

    // Reposition static bottom elements
    const optEnd = optStartY + 4 * (optH + optGap) - optGap;
    this.explanationText.setY(optEnd + 18);
    this.continueBtn.setY(optEnd + 88);
  }

  // ─── OPTION BUTTON ────────────────────────────────────────────────────────────
  buildOptionBtn(x, y, w, h, letter, text, index) {
    const hw = w / 2, hh = h / 2;

    const bg     = this.add.graphics().setDepth(3).setAlpha(0);
    const border = this.add.graphics().setDepth(3).setAlpha(0);

    const redrawBg = () => {
      bg.clear();
      bg.fillStyle(0x0b1a2e, 0.88);
      bg.fillRoundedRect(x - hw, y - hh, w, h, 5);
    };

    const redrawBorder = (color = 0x1d3a58, alpha = 0.75, lw = 1.5) => {
      border.clear();
      border.lineStyle(lw, color, alpha);
      border.strokeRoundedRect(x - hw, y - hh, w, h, 5);
    };

    redrawBg();
    redrawBorder();

    const letterObj = this.add.text(x - hw + 22, y, `${letter}.`, {
      fontFamily: "'Cinzel', serif", fontSize: '15px', color: '#c8740a'
    }).setOrigin(0, 0.5).setDepth(4).setAlpha(0);

    const labelObj = this.add.text(x - hw + 58, y, text, {
      fontFamily: "'Crimson Text', serif",
      fontSize: '18px',
      color: '#adc0d0',
      wordWrap: { width: w - 76 }
    }).setOrigin(0, 0.5).setDepth(4).setAlpha(0);

    const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(6);

    zone.on('pointerover', () => {
      if (this.answered) return;
      redrawBorder(0xc8740a, 0.90, 1.5);
      labelObj.setColor('#e8d5b0');
      letterObj.setColor('#ffaa40');
    });
    zone.on('pointerout', () => {
      if (this.answered) return;
      redrawBorder();
      labelObj.setColor('#adc0d0');
      letterObj.setColor('#c8740a');
    });
    zone.on('pointerdown', () => {
      if (this.answered || !this.typewriterDone) return;
      this.selectOption(index);
    });

    return { bg, border, letter: letterObj, label: labelObj, zone, redrawBorder };
  }

  // ─── SELECT OPTION ────────────────────────────────────────────────────────────
  selectOption(index) {
    if (this.answered) return;
    this.answered = true;
    this.optionButtons.forEach(b => b.zone.disableInteractive());

    const correct   = this.stationData.correct;
    const isCorrect = index === correct;

    if (isCorrect) {
      this.applyCorrectFeedback(index);
    } else {
      this.applyWrongFeedback(index, correct);
    }

    // Dim options that are neither selected nor correct
    this.optionButtons.forEach((b, i) => {
      if (i !== index && i !== correct) {
        this.tweens.add({
          targets: [b.bg, b.border, b.letter, b.label],
          alpha: 0.22, duration: 400
        });
      }
    });

    this.time.delayedCall(500, () => {
      this.explanationText
        .setText((isCorrect ? '✓  ' : '✗  ') + this.stationData.explanation)
        .setColor(isCorrect ? '#7ac87a' : '#c07272');
      this.tweens.add({ targets: this.explanationText, alpha: 1, duration: 500 });
    });

    this.time.delayedCall(1100, () => this.showContinueButton());
  }

  // ─── CORRECT FEEDBACK ────────────────────────────────────────────────────────
  applyCorrectFeedback(index) {
    const btn = this.optionButtons[index];
    btn.redrawBorder(0x28882a, 1.0, 2);
    btn.letter.setColor('#88ee88');
    btn.label.setColor('#88ee88');

    this.score += 100;
    this.scoreDisplay.setText(`Puntos: ${this.score}`);

    // Subtle gold + amber particle burst
    for (let i = 0; i < 20; i++) {
      const px = this.W / 2 + (Math.random() - 0.5) * 620;
      const py = this.H * 0.46 + (Math.random() - 0.5) * 280;
      const g  = this.add.graphics().setDepth(10);
      g.fillStyle(Math.random() > 0.5 ? 0xffcc44 : 0xc8740a, 1);
      g.fillCircle(px, py, 2 + Math.random() * 4);
      this.tweens.add({
        targets: g,
        y: `-=${55 + Math.random() * 75}`,
        alpha: 0,
        duration: 800 + Math.random() * 500,
        delay: Math.random() * 250,
        ease: 'Power2',
        onComplete: () => g.destroy()
      });
    }
  }

  // ─── WRONG FEEDBACK ──────────────────────────────────────────────────────────
  applyWrongFeedback(selectedIndex, correctIndex) {
    const wrong = this.optionButtons[selectedIndex];
    const good  = this.optionButtons[correctIndex];

    wrong.redrawBorder(0x882828, 1.0, 2);
    wrong.letter.setColor('#ee8888');
    wrong.label.setColor('#ee8888');

    good.redrawBorder(0x28882a, 1.0, 2);
    good.letter.setColor('#88ee88');
    good.label.setColor('#88ee88');

    this.cameras.main.shake(280, 0.009);
  }

  // ─── CONTINUE BUTTON ─────────────────────────────────────────────────────────
  showContinueButton() {
    const { W } = this;
    const btn      = this.continueBtn;
    const targetY  = btn.y;

    // Thin decorative line above
    const sep = this.add.graphics().setDepth(4).setAlpha(0);
    sep.lineStyle(1, 0xc8740a, 0.20);
    sep.beginPath();
    sep.moveTo(W * 0.33, targetY - 26); sep.lineTo(W * 0.67, targetY - 26);
    sep.strokePath();
    this.tweens.add({ targets: sep, alpha: 1, duration: 380 });

    // Wire up interaction here (prevents accidental clicks before shown)
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => btn.setColor('#ffaa40'));
    btn.on('pointerout',  () => btn.setColor('#c8740a'));
    btn.on('pointerdown', () => this.exitQuiz());

    // Slide up + fade in
    btn.setY(targetY + 18).setAlpha(0);
    this.tweens.add({ targets: btn, y: targetY, alpha: 1, duration: 420, ease: 'Back.Out' });
  }

  // ─── EXIT — resumes GameScene with score ─────────────────────────────────────
  exitQuiz() {
    // Stop podcast if somehow still playing (shouldn't happen, but safe)
    if (this.podcastSound) {
      this.podcastSound.stop();
      this.podcastSound.destroy();
      this.podcastSound = null;
    }
    this.cameras.main.fadeOut(520, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.resume('GameScene', { score: this.score });
      this.scene.stop();
    });
  }

  // Safety cleanup if scene is stopped unexpectedly
  shutdown() {
    if (this.podcastSound) {
      this.podcastSound.stop();
      this.podcastSound.destroy();
      this.podcastSound = null;
    }
  }
}
