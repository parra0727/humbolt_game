import Phaser from 'phaser';
import { AudioManager } from '../utils/AudioManager.js';
import { Boat } from '../objects/Boat.js';
import { River } from '../objects/River.js';
import { Environment } from '../objects/Environment.js';
import { ParticleSystem } from '../objects/Particles.js';
import { stations } from '../data/stations.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;

    // State
    this.score = 0;
    this.cameraX = 0;
    this.stationsVisited = new Set();
    this.currentStationIndex = 0;
    this.quizActive = false;
    this.paused = false;
    this.stormActive = false;
    this.stormTimer = 0;
    this.eventCooldown = 0;
    this.time_ms = 0;

    // Enable lights system (WebGL only) — bright daylight ambient
    this.lightsEnabled = false;
    try {
      if (this.sys.game.renderer.type === Phaser.WEBGL) {
        this.lights.enable();
        this.lights.setAmbientColor(0xffffff);
        this.lightsEnabled = true;
      }
    } catch (e) { /* Canvas fallback */ }

    // Audio
    this.audio = new AudioManager();
    this.audio.init();
    this.audio.resume();
    this.audio.startAmbience();
    // (podcast audio is loaded by BootScene and played via Phaser sound in QuizScene)

    // Systems
    this.env = new Environment(this);
    this.river = new River(this);
    this.particles = new ParticleSystem(this);
    this.boat = new Boat(this);

    // Station markers
    this.createStationMarkers();

    // UI layer
    this.createUI();

    // Storm overlay graphics
    this.stormOverlay = this.add.graphics().setDepth(85);

    // Input
    this.pauseKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.mapKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.pauseKey.on('down', () => this.togglePause());

    // Registry counters for cross-scene data
    this.registry.set('species', 0);
    this.registry.set('notes', 0);
    this.registry.set('eventsWitnessed', 0);

    // Species collectibles
    this.collectibles = [];
    this.collectibleSpawnTimer = 0;
    this.initCollectibles();

    // Diary UI
    this.diaryOpen = false;
    this.diaryItems = [];
    this.createDiaryUI();

    // Kairu
    this.kairuCinematicDone = false;

    // Schedule random events
    this.scheduleNextEvent();

    // Podcast sequence state
    this._currentPodcast = null;
    this._activeStationIdx = 0;

    // Fade in from black
    this.cameras.main.fadeIn(1200);

    // Show intro quote in parallel, start station sequence right after fade settles
    this.showIntroText();
    this.time.delayedCall(800, () => this._startStationSequence(0));
  }

  createStationMarkers() {
    this.stationMarkers = [];
    for (const station of stations) {
      const markerData = { station, worldX: station.x };
      this.stationMarkers.push(markerData);
      const glow = this.add.image(0, 0, 'station_glow').setDepth(30).setAlpha(0).setScale(1.5);
      markerData.glowSprite = glow;
    }
  }

  createUI() {
    const W = this.scale.width;
    const H = this.scale.height;

    // Score
    this.scoreLabel = this.add.text(W - 20, 20, 'Puntos: 0', {
      fontFamily: "'Cinzel', serif",
      fontSize: '16px',
      color: '#c8740a'
    }).setOrigin(1, 0).setDepth(100);

    // Station progress dots
    this.progressDots = [];
    for (let i = 0; i < 4; i++) {
      const dot = this.add.graphics().setDepth(100);
      dot.fillStyle(0x1a3a5a);
      dot.fillCircle(0, 0, 8);
      dot.lineStyle(1.5, 0x3a6a9a);
      dot.strokeCircle(0, 0, 8);
      dot.setPosition(W / 2 - 60 + i * 40, 30);
      this.progressDots.push(dot);
    }

    // World distance indicator
    this.distanceText = this.add.text(20, 20, '⚓ Iniciando expedición...', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '15px',
      color: '#4a7a9a'
    }).setDepth(100);

    // Controls hint (fades out)
    this.controlsHint = this.add.text(W / 2, H - 28,
      '→ / D : remar (presionar)  |  ← / A : frenar (mantener)  |  ↑↓ / WS : trayectoria', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '14px',
      color: '#2a5a7a'
    }).setOrigin(0.5).setDepth(100);

    this.tweens.add({
      targets: this.controlsHint,
      alpha: 0,
      duration: 1500,
      delay: 6000,
      ease: 'Power2'
    });

    // Minimap
    this.createMinimap();

    // Storm warning text
    this.stormWarning = this.add.text(W / 2, 90, '', {
      fontFamily: "'Cinzel', serif",
      fontSize: '20px',
      color: '#ff8844',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(100).setAlpha(0);
  }

  createMinimap() {
    const W = this.scale.width;
    const mapW = 200;

    this.minimapGfx = this.add.graphics().setDepth(100);
    this.minimapX = W / 2 - mapW / 2;
    this.minimapY = this.scale.height - 24;
    this.minimapW = mapW;

    // Draw static minimap frame
    const mg = this.minimapGfx;
    mg.fillStyle(0x050d1a, 0.8);
    mg.fillRoundedRect(this.minimapX - 5, this.minimapY - 5, mapW + 10, 30, 4);
    mg.lineStyle(1, 0x2a4a6a, 0.8);
    mg.strokeRoundedRect(this.minimapX - 5, this.minimapY - 5, mapW + 10, 30, 4);

    // Station dots on minimap
    const maxWorld = stations[stations.length - 1].x + 2000;
    this.minimapMaxWorld = maxWorld;
    for (const s of stations) {
      const px = this.minimapX + (s.x / maxWorld) * mapW;
      mg.fillStyle(0xc8740a, 0.7);
      mg.fillTriangle(px, this.minimapY + 18, px - 4, this.minimapY + 10, px + 4, this.minimapY + 10);
    }
  }

  showIntroText() {
    const W = this.scale.width;
    const H = this.scale.height;

    const introText = this.add.text(W / 2, H * 0.38, '"El río te esperaba desde antes de nacer."', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '22px',
      color: '#c8a060',
      fontStyle: 'italic'
    }).setOrigin(0.5).setAlpha(0).setDepth(95);

    this.tweens.add({
      targets: introText, alpha: 1, duration: 1200, delay: 200, ease: 'Power2',
      onComplete: () => this.tweens.add({
        targets: introText, alpha: 0, duration: 1000, delay: 2000,
        onComplete: () => introText.destroy()
      })
    });
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.paused) {
      this.showPauseOverlay();
    } else {
      this.hidePauseOverlay();
    }
  }

  showPauseOverlay() {
    const W = this.scale.width;
    const H = this.scale.height;
    this.pauseOverlay = this.add.graphics().setDepth(200);
    this.pauseOverlay.fillStyle(0x000000, 0.6);
    this.pauseOverlay.fillRect(0, 0, W, H);
    this.pauseText = this.add.text(W / 2, H / 2, 'PAUSA', {
      fontFamily: "'Cinzel', serif",
      fontSize: '48px',
      color: '#c8740a'
    }).setOrigin(0.5).setDepth(201);
    const sub = this.add.text(W / 2, H / 2 + 60, 'Presiona ESPACIO para continuar', {
      fontFamily: "'Crimson Text', serif",
      fontSize: '18px',
      color: '#7a9ab8'
    }).setOrigin(0.5).setDepth(201);
    this.pauseSubText = sub;
  }

  hidePauseOverlay() {
    if (this.pauseOverlay) { this.pauseOverlay.destroy(); this.pauseOverlay = null; }
    if (this.pauseText) { this.pauseText.destroy(); this.pauseText = null; }
    if (this.pauseSubText) { this.pauseSubText.destroy(); this.pauseSubText = null; }
  }

  scheduleNextEvent() {
    const delay = 15000 + Math.random() * 25000;
    this.time.delayedCall(delay, () => {
      if (!this.quizActive && !this.stormActive) {
        this.triggerRandomEvent();
      }
      this.scheduleNextEvent();
    });
  }

  triggerRandomEvent() {
    const roll = Math.random();
    if (roll < 0.25) {
      this.startStorm();
      this.showNarration('El cielo se cierra. El Orinoco muestra su carácter.');
    } else if (roll < 0.45) {
      this.particles.spawnBirdFlock();
      this.showNarration('Una bandada de garzas cruza el horizonte como una nube viva.');
    } else if (roll < 0.65) {
      this.particles.spawnMorphoButterflies();
      this.showNarration('Mariposas Morpho. Azul imposible sobre el verde eterno.');
    } else if (roll < 0.8) {
      this.particles.spawnCaiman();
      this.showNarration('Un caimán nos observa desde la orilla, inmóvil como una roca.');
    }
    // else: peaceful silence
  }

  startStorm() {
    if (this.stormActive) return;
    this.stormActive = true;
    this.stormDuration = 12000 + Math.random() * 8000;
    this.stormElapsed = 0;

    this.particles.startRain();
    this.audio.startRain();
    this.boat.setStormMode(true);
    this.river.setStormMode(true);

    // Warning
    this.stormWarning.setText('⚡ ¡Tormenta en el Orinoco!');
    this.tweens.add({ targets: this.stormWarning, alpha: 1, duration: 300 });
    this.time.delayedCall(3000, () => {
      this.tweens.add({ targets: this.stormWarning, alpha: 0, duration: 800 });
    });

    // Schedule lightning
    this.lightningTimer = this.time.addEvent({
      delay: 2000 + Math.random() * 3000,
      callback: () => {
        if (this.stormActive) {
          this.particles.createLightning();
          this.audio.playThunder();
          this.lightningTimer.delay = 2500 + Math.random() * 4000;
        }
      },
      loop: true
    });
  }

  stopStorm() {
    if (!this.stormActive) return;
    this.stormActive = false;
    this.particles.stopRain();
    this.audio.stopRain();
    this.boat.setStormMode(false);
    this.river.setStormMode(false);
    if (this.lightningTimer) this.lightningTimer.destroy();
    this.stormOverlay.clear();
  }

  checkStationProximity() {
    const worldX = this.boat.getWorldX();
    for (const marker of this.stationMarkers) {
      if (this.stationsVisited.has(marker.station.id)) { marker.glowSprite.setAlpha(0); continue; }
      const dist = marker.worldX - worldX;
      if (dist > 0 && dist < 600) {
        const alpha = 1 - dist / 600;
        const screenX = this.scale.width * 0.5 + (marker.worldX - worldX - 300) * 0.8;
        const screenY = this.scale.height - 130;
        marker.glowSprite.setPosition(screenX, screenY).setAlpha(alpha);
      } else {
        marker.glowSprite.setAlpha(0);
      }
    }
  }

  // ── KAIRU CINEMATIC (Station 2) ─────────────────────────────────────────────

  playKairuCinematic(onDone) {
    const W = this.scale.width;
    const H = this.scale.height;

    // Kairu canoe — drawn with Graphics primitives
    const canoe = this.add.graphics().setDepth(60);
    const figure = this.add.graphics().setDepth(61);
    const bubble = this.add.graphics().setDepth(62);
    const bubbleText = this.add.text(0, 0, '', {
      fontFamily: "'Crimson Text', serif", fontSize: '15px', color: '#e8d5b0',
      wordWrap: { width: 220 }, align: 'center'
    }).setOrigin(0.5).setDepth(63).setAlpha(0);

    const drawKairu = (x, y) => {
      canoe.clear();
      figure.clear();
      // Canoe hull
      canoe.fillStyle(0x5a3010, 1);
      canoe.fillEllipse(x, y + 8, 120, 22);
      canoe.fillStyle(0x7a4818, 1);
      canoe.fillEllipse(x, y + 4, 110, 14);
      // Figure sitting
      figure.fillStyle(0xc87040, 1);  // skin
      figure.fillCircle(x + 10, y - 22, 10);  // head
      figure.fillStyle(0x2a5a30, 1);  // clothing
      figure.fillRect(x + 2, y - 14, 14, 16);
      // Paddle
      figure.fillStyle(0x7a5210, 1);
      figure.fillRect(x + 20, y - 20, 3, 30);
      figure.fillEllipse(x + 21, y + 12, 8, 14);
      // Feather in hair
      figure.fillStyle(0xcc3030, 1);
      figure.fillRect(x + 13, y - 32, 2, 10);
    };

    // Start off-screen right
    let kairuX = W + 100;
    const kairuY = H - 115;
    drawKairu(kairuX, kairuY);

    // Tween in from right
    this.tweens.addCounter({
      from: W + 100, to: W * 0.62,
      duration: 2200, ease: 'Power2',
      onUpdate: (tw) => {
        kairuX = tw.getValue();
        drawKairu(kairuX, kairuY);
      },
      onComplete: () => {
        // Speech bubble
        const bx = kairuX - 20, by = kairuY - 60;
        bubble.fillStyle(0xf0e8d0, 0.95);
        bubble.fillRoundedRect(bx - 125, by - 38, 250, 76, 10);
        bubble.fillStyle(0xf0e8d0, 0.95);
        bubble.fillTriangle(bx + 30, by + 38, bx + 50, by + 38, bx + 40, by + 52);
        bubbleText.setPosition(bx, by).setText(
          '"Forastero... el río tiene memoria.\nYo te mostraré sus secretos."'
        ).setColor('#3a2010').setAlpha(0);
        this.tweens.add({ targets: bubbleText, alpha: 1, duration: 600 });

        // After reading time, clear and continue
        this.time.delayedCall(3200, () => {
          this.tweens.add({
            targets: [bubbleText, bubble], alpha: 0, duration: 700,
            onComplete: () => {
              // Kairu glides off-screen left
              this.tweens.addCounter({
                from: kairuX, to: -150,
                duration: 1800, ease: 'Power2.In',
                onUpdate: (tw) => { kairuX = tw.getValue(); drawKairu(kairuX, kairuY); },
                onComplete: () => {
                  canoe.destroy(); figure.destroy(); bubble.destroy(); bubbleText.destroy();
                  this.kairuCinematicDone = true;
                  onDone();
                }
              });
            }
          });
        });
      }
    });
  }

  // ── STATION SEQUENCE ────────────────────────────────────────────────────────

  _startStationSequence(idx) {
    if (idx >= stations.length) { this.time.delayedCall(1000, () => this.endGame()); return; }
    this._activeStationIdx = idx;
    this._showStationIntro(stations[idx], () => this._playCurrentPodcast(stations[idx]));
  }

  _showStationIntro(station, onDone) {
    const W = this.scale.width;
    const H = this.scale.height;

    const overlay = this.add.graphics().setDepth(200);
    overlay.fillStyle(0x000000, 0.78);
    overlay.fillRect(0, 0, W, H);

    const titleTxt = this.add.text(W / 2, H / 2 - 36,
      `ESTACIÓN ${station.id}  —  ${station.name.toUpperCase()}`,
      { fontFamily: "'Cinzel', serif", fontSize: '24px', color: '#c8740a', letterSpacing: 4 }
    ).setOrigin(0.5).setAlpha(0).setDepth(201);

    const subTxt = this.add.text(W / 2, H / 2 + 14,
      '— Escucha la narración mientras navegas —',
      { fontFamily: "'Crimson Text', serif", fontSize: '16px', color: '#7a9ab8', fontStyle: 'italic' }
    ).setOrigin(0.5).setAlpha(0).setDepth(201);

    const all = [overlay, titleTxt, subTxt];
    this.tweens.add({
      targets: [titleTxt, subTxt], alpha: 1, duration: 900, ease: 'Power2',
      onComplete: () => this.time.delayedCall(2200, () =>
        this.tweens.add({
          targets: all, alpha: 0, duration: 800, ease: 'Power2',
          onComplete: () => { all.forEach(e => e.destroy()); onDone(); }
        })
      )
    });
  }

  _playCurrentPodcast(station) {
    if (this._currentPodcast) { this._currentPodcast.stop(); this._currentPodcast.destroy(); this._currentPodcast = null; }
    const key = `podcast_${station.id}`;
    if (!this.cache.audio.exists(key)) {
      // No audio file — trigger quiz after a short navigation window
      this.time.delayedCall(8000, () => { if (!this.quizActive) this.triggerStation(station); });
      return;
    }
    const sound = this.sound.add(key, { volume: 1.0 });
    this._currentPodcast = sound;
    sound.once('complete', () => {
      this._currentPodcast = null;
      if (!this.quizActive) this.triggerStation(station);
    });
    sound.play();
  }

  _showEntertainmentMessage(completedIdx, onDone) {
    const facts = [
      { title: '¿Sabías que...', body: 'El Orinoco y el Amazonas están conectados por el canal Casiquiare. Humboldt fue el primero en confirmarlo científicamente en 1800.' },
      { title: 'El río te cuenta', body: 'Humboldt recopiló más de 60.000 plantas en toda su vida. Sólo en el Orinoco descubrió cientos de especies desconocidas para Europa.' },
      { title: 'Dato de expedición', body: 'Los pueblos indígenas como los Yanomami llevan milenios navegando el Orinoco. Su conocimiento del río supera al de cualquier mapa europeo.' },
    ];
    const { title, body } = facts[completedIdx % facts.length];
    const W = this.scale.width;
    const H = this.scale.height;

    const overlay = this.add.graphics().setDepth(200);
    overlay.fillStyle(0x020a14, 0.85);
    overlay.fillRect(0, 0, W, H);

    const titleTxt = this.add.text(W / 2, H / 2 - 45, title,
      { fontFamily: "'Cinzel', serif", fontSize: '20px', color: '#c8740a' }
    ).setOrigin(0.5).setAlpha(0).setDepth(201);

    const bodyTxt = this.add.text(W / 2, H / 2 + 10, body,
      { fontFamily: "'Crimson Text', serif", fontSize: '17px', color: '#c8d8e8',
        wordWrap: { width: W * 0.58 }, align: 'center', fontStyle: 'italic' }
    ).setOrigin(0.5).setAlpha(0).setDepth(201);

    const continueTxt = this.add.text(W / 2, H / 2 + 105, 'Continuando la expedición...',
      { fontFamily: "'Crimson Text', serif", fontSize: '13px', color: '#4a6a80' }
    ).setOrigin(0.5).setAlpha(0).setDepth(201);

    const all = [overlay, titleTxt, bodyTxt, continueTxt];
    this.tweens.add({
      targets: [titleTxt, bodyTxt], alpha: 1, duration: 900, ease: 'Power2',
      onComplete: () => {
        this.time.delayedCall(2000, () =>
          this.tweens.add({ targets: continueTxt, alpha: 1, duration: 600 })
        );
        this.time.delayedCall(4000, () =>
          this.tweens.add({
            targets: all, alpha: 0, duration: 900, ease: 'Power2',
            onComplete: () => { all.forEach(e => e.destroy()); onDone(); }
          })
        );
      }
    });
  }

  // ── QUIZ TRIGGER ─────────────────────────────────────────────────────────────

  triggerStation(station) {
    this.quizActive = true;

    // Station 2: Kairu cinematic before quiz (only first time)
    if (station.id === 2 && !this.kairuCinematicDone) {
      this.playKairuCinematic(() => this._launchStation(station));
      return;
    }

    this._launchStation(station);
  }

  _launchStation(station) {
    // Ambient crossfade DOWN before quiz starts
    this.audio.lowerAmbient(1.2);

    // Stop storm if active
    if (this.stormActive) this.stopStorm();

    // Cinematic zoom-in
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 1.15,
      duration: 1200,
      ease: 'Power2'
    });

    // Fog cover transition
    const W = this.scale.width;
    const H = this.scale.height;
    const fogCover = this.add.image(W / 2, H / 2, 'fog_cover').setAlpha(0).setDepth(150);

    this.tweens.add({
      targets: fogCover,
      alpha: 0.95,
      duration: 1000,
      ease: 'Power2',
      onComplete: () => {
        // Update progress dot
        const dotIndex = stations.findIndex(s => s.id === station.id);
        if (dotIndex >= 0 && this.progressDots[dotIndex]) {
          const dot = this.progressDots[dotIndex];
          dot.clear();
          dot.fillStyle(0xc8740a);
          dot.fillCircle(0, 0, 8);
          dot.lineStyle(2, 0xffaa40);
          dot.strokeCircle(0, 0, 8);
        }

        // One-shot handler: runs when GameScene resumes after quiz ends
        this.events.once('resume', (sys, data) => {
          const newScore = (data && data.score !== undefined) ? data.score : this.score;
          this.score = newScore;
          this.scoreLabel.setText(`Puntos: ${this.score}`);
          this.quizActive = false;
          this.audio.restoreAmbient(1.5);
          this.tweens.add({ targets: this.cameras.main, zoom: 1, duration: 1000, ease: 'Power2' });
          fogCover.destroy();
          this.stationsVisited.add(station.id);
          const nextIdx = stations.findIndex(s => s.id === station.id) + 1;
          if (nextIdx >= stations.length) {
            this.time.delayedCall(2000, () => this.endGame());
          } else {
            this.time.delayedCall(1200, () =>
              this._showEntertainmentMessage(nextIdx - 1, () =>
                this._startStationSequence(nextIdx)
              )
            );
          }
        });

        // Pause GameScene (freezes update + tweens) then show quiz
        this.tweens.killTweensOf(this.cameras.main);
        this.scene.pause();
        this.scene.launch('QuizScene', { station, score: this.score });
      }
    });
  }

  updateMinimap() {
    const worldX = this.boat.getWorldX();
    const px = this.minimapX + (worldX / this.minimapMaxWorld) * this.minimapW;
    // Boat dot on minimap (draw over static frame)
    // We redraw only the boat indicator each frame
    // Use a dedicated graphics object
    if (!this.minimapBoatDot) {
      this.minimapBoatDot = this.add.graphics().setDepth(101);
    }
    this.minimapBoatDot.clear();
    this.minimapBoatDot.fillStyle(0x88ffff, 1);
    this.minimapBoatDot.fillCircle(px, this.minimapY + 10, 4);
    // Progress bar
    this.minimapBoatDot.fillStyle(0x2a5a7a, 0.6);
    this.minimapBoatDot.fillRect(this.minimapX, this.minimapY + 15, this.minimapW, 3);
    this.minimapBoatDot.fillStyle(0x4a9aba, 0.8);
    this.minimapBoatDot.fillRect(this.minimapX, this.minimapY + 15,
      Math.min(px - this.minimapX, this.minimapW), 3);
  }

  updateStormEffect(dt) {
    if (!this.stormActive) {
      this.stormOverlay.clear();
      return;
    }
    this.stormElapsed += dt;
    if (this.stormElapsed >= this.stormDuration) {
      this.stopStorm();
      return;
    }

    // Darkening overlay
    const intensity = Math.min(this.stormElapsed / 2000, 1) *
                      (1 - Math.max(0, (this.stormElapsed - this.stormDuration + 2000) / 2000));
    this.stormOverlay.clear();
    this.stormOverlay.fillStyle(0x000818, intensity * 0.35);
    this.stormOverlay.fillRect(0, 0, this.scale.width, this.scale.height);
  }

  // ── COLLECTIBLES ────────────────────────────────────────────────────────────

  initCollectibles() {
    // Pre-seed a handful spread along the river
    const W = this.scale.width;
    const H = this.scale.height;
    const types = [
      { kind: 'plant',     color: 0x3ab870, label: 'Planta amazónica',    icon: '🌿' },
      { kind: 'butterfly', color: 0x4a90d9, label: 'Morpho azul',         icon: '🦋' },
      { kind: 'note',      color: 0xe8c060, label: 'Nota de campo',       icon: '📓' },
    ];
    for (let i = 0; i < 18; i++) {
      const t = types[i % types.length];
      const worldX = 1000 + i * 950 + Math.random() * 400;
      const screenY = H - 90 - Math.random() * 60;
      this.spawnCollectible(worldX, screenY, t);
    }
  }

  spawnCollectible(worldX, screenY, type) {
    const g = this.add.graphics().setDepth(45);
    this.drawCollectibleGfx(g, type);
    const item = { worldX, screenY, type, gfx: g, collected: false, floatPhase: Math.random() * Math.PI * 2 };
    this.collectibles.push(item);
  }

  drawCollectibleGfx(g, type) {
    g.clear();
    if (type.kind === 'plant') {
      g.fillStyle(0x1a5c30, 1);
      g.fillEllipse(0, 0, 22, 14);
      g.fillStyle(type.color, 0.9);
      g.fillEllipse(-5, -3, 16, 10);
      g.fillEllipse( 5, -3, 16, 10);
    } else if (type.kind === 'butterfly') {
      g.fillStyle(type.color, 0.85);
      g.fillEllipse(-7,  -4, 16, 10);
      g.fillEllipse( 7,  -4, 16, 10);
      g.fillEllipse(-6,   4, 12,  8);
      g.fillEllipse( 6,   4, 12,  8);
      g.fillStyle(0x111111, 1);
      g.fillRect(-1, -6, 2, 12);
    } else {
      g.fillStyle(0x7a5210, 1);
      g.fillRoundedRect(-9, -11, 18, 22, 2);
      g.fillStyle(type.color, 0.9);
      g.fillRoundedRect(-8, -10, 16, 20, 2);
      g.fillStyle(0x8b6914, 1);
      for (let l = 0; l < 3; l++) g.fillRect(-5, -6 + l * 5, 10, 1);
    }
  }

  updateCollectibles(dt) {
    const boatWorldX = this.boat.getWorldX();
    const boatScreenX = this.boat.getScreenX();
    const boatY = this.boat.getScreenY();
    const W = this.scale.width;
    const time = this.time_ms * 0.001;

    for (const item of this.collectibles) {
      if (item.collected) { item.gfx.setVisible(false); continue; }

      const relX = item.worldX - boatWorldX;
      const screenX = boatScreenX + relX;

      // Outside visible range — hide
      if (screenX < -80 || screenX > W + 80) {
        item.gfx.setVisible(false);
        continue;
      }

      // Float bob
      const floatY = item.screenY + Math.sin(time * 1.8 + item.floatPhase) * 5;
      item.gfx.setVisible(true).setPosition(screenX, floatY);

      // Butterfly wing flap — redraw each frame
      if (item.type.kind === 'butterfly') {
        item.gfx.clear();
        const flap = Math.abs(Math.sin(time * 6 + item.floatPhase));
        item.gfx.fillStyle(item.type.color, 0.85);
        item.gfx.fillEllipse(-7 * flap, -4, 16 * flap, 10);
        item.gfx.fillEllipse( 7 * flap, -4, 16 * flap, 10);
        item.gfx.fillEllipse(-6 * flap,  4, 12 * flap,  8);
        item.gfx.fillEllipse( 6 * flap,  4, 12 * flap,  8);
        item.gfx.fillStyle(0x111111, 1);
        item.gfx.fillRect(-1, -6, 2, 12);
      }

      // Collect on proximity
      const dx = screenX - boatScreenX;
      const dy = floatY - boatY;
      if (Math.sqrt(dx * dx + dy * dy) < 48) {
        this.collectItem(item);
      }
    }
  }

  collectItem(item) {
    item.collected = true;

    // Increment registry
    if (item.type.kind === 'note') {
      this.registry.set('notes', this.registry.get('notes') + 1);
    } else {
      this.registry.set('species', this.registry.get('species') + 1);
    }

    // Track for diary
    const already = this.diaryItems.find(d => d.label === item.type.label);
    if (!already) {
      this.diaryItems.push({ label: item.type.label, icon: item.type.icon, kind: item.type.kind });
      this.updateDiaryBadge();
    }

    // Scale-out tween + particles
    this.tweens.add({
      targets: item.gfx,
      scaleX: 0, scaleY: 0,
      duration: 320, ease: 'Back.In',
      onComplete: () => item.gfx.setVisible(false)
    });

    // Floating +1 label
    const W = this.scale.width;
    const label = this.add.text(item.gfx.x, item.gfx.y - 10, `+1 ${item.type.label}`, {
      fontFamily: "'Crimson Text', serif", fontSize: '14px', color: '#e8c860'
    }).setOrigin(0.5).setDepth(95).setAlpha(0);
    this.tweens.add({
      targets: label, y: label.y - 40, alpha: 1,
      duration: 280, ease: 'Power2',
      onComplete: () => this.tweens.add({
        targets: label, alpha: 0, duration: 700, delay: 600,
        onComplete: () => label.destroy()
      })
    });

    // Mini burst
    for (let i = 0; i < 8; i++) {
      const pg = this.add.graphics().setDepth(94);
      pg.fillStyle(item.type.color, 0.9);
      pg.fillCircle(item.gfx.x, item.gfx.y, 3 + Math.random() * 3);
      const angle = (i / 8) * Math.PI * 2;
      this.tweens.add({
        targets: pg,
        x: pg.x + Math.cos(angle) * (20 + Math.random() * 20),
        y: pg.y + Math.sin(angle) * (20 + Math.random() * 20),
        alpha: 0, duration: 500,
        onComplete: () => pg.destroy()
      });
    }
  }

  // ── DIARY UI ────────────────────────────────────────────────────────────────

  createDiaryUI() {
    const W = this.scale.width;
    const H = this.scale.height;

    // Book icon button (bottom-right)
    const btnBg = this.add.graphics().setDepth(105);
    btnBg.fillStyle(0x0a1628, 0.88);
    btnBg.fillRoundedRect(W - 56, H - 56, 44, 44, 6);
    btnBg.lineStyle(1.5, 0xc8740a, 0.7);
    btnBg.strokeRoundedRect(W - 56, H - 56, 44, 44, 6);

    this.diaryBookIcon = this.add.text(W - 34, H - 34, '📓', { fontSize: '22px' })
      .setOrigin(0.5).setDepth(106);

    this.diaryBadge = this.add.text(W - 18, H - 56, '0', {
      fontFamily: "'Cinzel', serif", fontSize: '10px', color: '#ffcc44',
      backgroundColor: '#c8740a', padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(107).setAlpha(0);

    const zone = this.add.zone(W - 56, H - 56, 44, 44)
      .setOrigin(0).setInteractive({ useHandCursor: true }).setDepth(108);
    zone.on('pointerdown', () => this.toggleDiary());

    // Diary panel (hidden initially)
    this.diaryPanel = this.add.container(0, 0).setDepth(200).setVisible(false);
  }

  updateDiaryBadge() {
    const count = this.diaryItems.length;
    this.diaryBadge.setText(String(count)).setAlpha(count > 0 ? 1 : 0);
  }

  toggleDiary() {
    if (this.diaryOpen) {
      this.closeDiary();
    } else {
      this.openDiary();
    }
  }

  openDiary() {
    this.diaryOpen = true;
    const W = this.scale.width;
    const H = this.scale.height;

    // Clear and rebuild panel contents
    this.diaryPanel.removeAll(true);
    this.diaryPanel.setVisible(true);

    const panelW = 380, panelH = 320;
    const px = W - panelW - 20, py = H - panelH - 70;

    const bg = this.add.graphics();
    bg.fillStyle(0x060e1c, 0.96);
    bg.fillRoundedRect(px, py, panelW, panelH, 8);
    bg.lineStyle(1.5, 0xc8740a, 0.7);
    bg.strokeRoundedRect(px, py, panelW, panelH, 8);
    this.diaryPanel.add(bg);

    const title = this.add.text(px + panelW / 2, py + 18, 'Diario de Expedición', {
      fontFamily: "'Cinzel', serif", fontSize: '14px', color: '#c8740a'
    }).setOrigin(0.5);
    this.diaryPanel.add(title);

    const sep = this.add.graphics();
    sep.lineStyle(1, 0xc8740a, 0.25);
    sep.beginPath(); sep.moveTo(px + 16, py + 34); sep.lineTo(px + panelW - 16, py + 34);
    sep.strokePath();
    this.diaryPanel.add(sep);

    if (this.diaryItems.length === 0) {
      const empty = this.add.text(px + panelW / 2, py + panelH / 2,
        'Aún no has recolectado nada.\nNavegas y el río te sorprenderá...', {
        fontFamily: "'Crimson Text', serif", fontSize: '15px', color: '#4a7a9a',
        fontStyle: 'italic', align: 'center', wordWrap: { width: panelW - 32 }
      }).setOrigin(0.5);
      this.diaryPanel.add(empty);
    } else {
      this.diaryItems.slice(0, 8).forEach((item, i) => {
        const iy = py + 48 + i * 32;
        const iconT = this.add.text(px + 20, iy, item.icon, { fontSize: '16px' });
        const nameT = this.add.text(px + 44, iy + 1, item.label, {
          fontFamily: "'Crimson Text', serif", fontSize: '15px', color: '#a8c0d0'
        });
        this.diaryPanel.add([iconT, nameT]);
      });
    }

    const closeBtn = this.add.text(px + panelW - 14, py + 10, '✕', {
      fontFamily: "'Cinzel', serif", fontSize: '14px', color: '#4a7a9a'
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeDiary());
    this.diaryPanel.add(closeBtn);

    // Close on outside click
    this._diaryOutsideZone = this.add.zone(0, 0, W, H).setOrigin(0).setDepth(199)
      .setInteractive();
    this._diaryOutsideZone.on('pointerdown', (ptr) => {
      if (ptr.x < px || ptr.x > px + panelW || ptr.y < py || ptr.y > py + panelH) {
        this.closeDiary();
      }
    });

    this.diaryPanel.setAlpha(0);
    this.tweens.add({ targets: this.diaryPanel, alpha: 1, duration: 250, ease: 'Power2' });
  }

  closeDiary() {
    this.diaryOpen = false;
    this.tweens.add({
      targets: this.diaryPanel, alpha: 0, duration: 200,
      onComplete: () => this.diaryPanel.setVisible(false)
    });
    if (this._diaryOutsideZone) { this._diaryOutsideZone.destroy(); this._diaryOutsideZone = null; }
  }

  // ── CINEMATIC EVENT NARRATION ────────────────────────────────────────────────

  showNarration(text) {
    const W = this.scale.width;
    const H = this.scale.height;
    const existing = this.children.getByName('narration_text');
    if (existing) existing.destroy();

    this.registry.set('eventsWitnessed', this.registry.get('eventsWitnessed') + 1);

    const nt = this.add.text(W / 2, H * 0.78, `"${text}"`, {
      fontFamily: "'Crimson Text', serif",
      fontSize: '17px',
      color: '#c8a060',
      fontStyle: 'italic',
      wordWrap: { width: W * 0.65 },
      align: 'center',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5).setAlpha(0).setDepth(96).setName('narration_text');

    this.tweens.add({
      targets: nt, alpha: 1, duration: 900, ease: 'Power2',
      onComplete: () => this.tweens.add({
        targets: nt, alpha: 0, duration: 1200, delay: 4500,
        onComplete: () => nt.destroy()
      })
    });
  }

  updateDistanceLabel() {
    if (this._activeStationIdx < stations.length) {
      const station = stations[this._activeStationIdx];
      const phase = this.quizActive ? 'Respondiendo...' : 'Escuchando narración...';
      this.distanceText.setText(`🎙 Estación ${station.id}: ${station.name}  —  ${phase}`);
    } else {
      this.distanceText.setText('⚓ Completando la expedición...');
    }
  }

  endGame() {
    this.cameras.main.fade(1500, 0, 0, 0);
    this.time.delayedCall(1500, () => {
      this.scene.start('EndScene', {
        score: this.score,
        maxScore: stations.length * 100,
        species: this.registry.get('species'),
        notes: this.registry.get('notes'),
        eventsWitnessed: this.registry.get('eventsWitnessed')
      });
    });
  }

  update(time, delta) {
    if (this.paused || this.quizActive) return;

    this.time_ms += delta;

    // Boat physics
    this.boat.update(delta, this.cameraX);

    // Camera follows boat world position
    this.cameraX = this.boat.getWorldX();

    // Environment parallax
    this.env.update(this.cameraX, delta);

    // River animation
    this.river.update(this.cameraX, delta);

    // Particles
    const dayNight = this.env.getDayNightValue();
    this.particles.update(delta, this.cameraX, dayNight);

    // Collectibles
    this.updateCollectibles(delta);

    // Station proximity check
    this.checkStationProximity();

    // Storm
    this.updateStormEffect(delta);

    // Update UI
    this.updateMinimap();
    this.updateDistanceLabel();

    // Ambient light shifts day→night (WebGL only)
    if (this.lightsEnabled) {
      try {
        const ambR = Math.floor(Phaser.Math.Linear(255, 40,  dayNight));
        const ambG = Math.floor(Phaser.Math.Linear(255, 60,  dayNight));
        const ambB = Math.floor(Phaser.Math.Linear(255, 120, dayNight));
        this.lights.setAmbientColor(Phaser.Display.Color.GetColor(ambR, ambG, ambB));
      } catch (e) {}
    }
  }

  shutdown() {
    if (this.env) this.env.destroy();
    if (this.river) this.river.destroy();
    if (this.particles) this.particles.destroy();
    if (this.boat) this.boat.destroy();
  }
}
