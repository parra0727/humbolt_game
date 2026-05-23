import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const W = this.scale.width;
    const H = this.scale.height;

    // Loading bar UI
    this.add.rectangle(W / 2, H / 2, 500, 2, 0x1a3a5a);
    this.loadBar = this.add.rectangle(W / 2 - 250, H / 2, 0, 2, 0xc8740a).setOrigin(0, 0.5);

    this.add.text(W / 2, H / 2 - 30, 'HUMBOLDT EN EL ORINOCO', {
      fontFamily: 'serif', fontSize: '22px', color: '#c8740a'
    }).setOrigin(0.5);

    this.statusText = this.add.text(W / 2, H / 2 + 20, 'Preparando expedición...', {
      fontFamily: 'serif', fontSize: '13px', color: '#4a7a9a'
    }).setOrigin(0.5);

    // Generate all textures synchronously (canvas, no loader pipeline)
    this.generateAllTextures();

    // Podcast audio — loaded via Phaser loader so they're available in any scene
    this.statusText.setText('Cargando audios del podcast...');
    this.load.on('progress', (v) => {
      this.loadBar.width = 500 * v;
      this.statusText.setText(`Cargando audios... ${Math.round(v * 100)}%`);
    });
    this.load.on('complete', () => {
      this.loadBar.width = 500;
      this.statusText.setText('¡Expedición lista!');
    });
    this.load.on('loaderror', (file) => {
      // Missing audio files are non-fatal — fallback timer will activate in QuizScene
      console.warn(`Audio no encontrado: ${file.key} — el juego continúa sin ese archivo.`);
    });

    this.load.audio('podcast_1', '/audio/estacion1.mp3');
    this.load.audio('podcast_2', '/audio/estacion2.mp3');
    this.load.audio('podcast_3', '/audio/estacion3.mp3');
    this.load.audio('podcast_4', '/audio/estacion4.mp3');
  }

  create() {
    this.scene.start('MenuScene');
  }

  generateAllTextures() {
    this.genSkyTextures();
    this.genMountainTexture();
    this.genJungleTextures();
    this.genWaterTextures();
    this.genBoatTexture();
    this.genParticleTextures();
    this.genUITextures();
    this.genEnvironmentTextures();
  }

  // ─── SKY ────────────────────────────────────────────────────────────────────

  genSkyTextures() {
    // Day sky — vibrant tropical blue
    const gd = this.make.graphics({ add: false });
    for (let y = 0; y < 720; y++) {
      const t = y / 720;
      const r = Phaser.Math.Linear(18,  90, t);
      const g = Phaser.Math.Linear(80, 175, t);
      const b = Phaser.Math.Linear(160, 220, t);
      gd.fillStyle(Phaser.Display.Color.GetColor(~~r, ~~g, ~~b));
      gd.fillRect(0, y, 1280, 1);
    }
    // Thin warm horizon glow
    for (let y = 580; y < 720; y++) {
      const t = (y - 580) / 140;
      gd.fillStyle(Phaser.Display.Color.GetColor(
        ~~Phaser.Math.Linear(90, 160, t),
        ~~Phaser.Math.Linear(175, 200, t),
        ~~Phaser.Math.Linear(220, 180, t)
      ), 0.35 * t);
      gd.fillRect(0, y, 1280, 1);
    }
    gd.generateTexture('sky_day', 1280, 720);
    gd.destroy();

    // Night sky
    const gn = this.make.graphics({ add: false });
    for (let y = 0; y < 720; y++) {
      const t = y / 720;
      const r = Phaser.Math.Linear(2, 10, t);
      const g = Phaser.Math.Linear(4, 16, t);
      const b = Phaser.Math.Linear(18, 32, t);
      gn.fillStyle(Phaser.Display.Color.GetColor(~~r, ~~g, ~~b));
      gn.fillRect(0, y, 1280, 1);
    }
    // Stars
    for (let i = 0; i < 220; i++) {
      const bri = ~~(130 + Math.random() * 125);
      gn.fillStyle(Phaser.Display.Color.GetColor(bri, bri, bri));
      gn.fillRect(~~(Math.random() * 1280), ~~(Math.random() * 380), 1, 1);
    }
    gn.generateTexture('sky_night', 1280, 720);
    gn.destroy();

    // Cloud
    const gc = this.make.graphics({ add: false });
    gc.fillStyle(0xffffff, 0.12);
    gc.fillEllipse(80, 35, 160, 50);
    gc.fillEllipse(50, 45, 80, 38);
    gc.fillEllipse(115, 42, 90, 32);
    gc.generateTexture('cloud', 200, 80);
    gc.destroy();
  }

  // ─── TERRAIN ────────────────────────────────────────────────────────────────

  genMountainTexture() {
    const g = this.make.graphics({ add: false });
    const pts = [{ x: 0, y: 300 }];
    let x = 0;
    while (x < 1280) {
      pts.push({ x, y: 300 - (80 + Math.random() * 170) });
      x += 50 + Math.random() * 90;
    }
    pts.push({ x: 1280, y: 300 });
    g.fillStyle(0x07111c);
    g.fillPoints(pts, true);
    g.generateTexture('mountains', 1280, 300);
    g.destroy();
  }

  genJungleTextures() {
    // Back jungle
    const gb = this.make.graphics({ add: false });
    const bpts = [{ x: 0, y: 250 }];
    let x = 0;
    while (x < 1280) {
      const h = 100 + Math.random() * 130;
      bpts.push({ x: x, y: 250 - h });
      bpts.push({ x: x + 15, y: 250 - h - 18 });
      bpts.push({ x: x + 30, y: 250 - h + 8 });
      x += 28 + Math.random() * 30;
    }
    bpts.push({ x: 1280, y: 250 });
    gb.fillStyle(0x0d2b1e);
    gb.fillPoints(bpts, true);
    gb.generateTexture('jungle_back', 1280, 250);
    gb.destroy();

    // Mid jungle
    const gm = this.make.graphics({ add: false });
    const mpts = [{ x: 0, y: 200 }];
    x = 0;
    while (x < 1280) {
      const h = 80 + Math.random() * 100;
      mpts.push({ x: x, y: 200 - h });
      mpts.push({ x: x + 18, y: 200 - h - 14 });
      mpts.push({ x: x + 36, y: 200 - h + 6 });
      x += 32 + Math.random() * 38;
    }
    mpts.push({ x: 1280, y: 200 });
    gm.fillStyle(0x091c12);
    gm.fillPoints(mpts, true);
    gm.generateTexture('jungle_mid', 1280, 200);
    gm.destroy();
  }

  // ─── WATER ──────────────────────────────────────────────────────────────────

  genWaterTextures() {
    const gw = this.make.graphics({ add: false });
    // Brighter tropical river — teal-green
    for (let y = 0; y < 300; y++) {
      const t = y / 300;
      const r = Phaser.Math.Linear(20,  12, t);
      const g = Phaser.Math.Linear(80,  55, t);
      const b = Phaser.Math.Linear(110, 80, t);
      gw.fillStyle(Phaser.Display.Color.GetColor(~~r, ~~g, ~~b));
      gw.fillRect(0, y, 1280, 1);
    }
    // Sky reflection strip at top of water
    gw.fillStyle(0x40a0c8, 0.18);
    gw.fillRect(0, 0, 1280, 30);
    // Shimmer lines — brighter
    gw.lineStyle(1, 0x40b0d0, 0.4);
    for (let y = 8; y < 300; y += 14) {
      gw.beginPath();
      for (let wx = 0; wx <= 1280; wx += 16) {
        const wy = y + Math.sin(wx * 0.04) * 3;
        if (wx === 0) gw.moveTo(wx, wy); else gw.lineTo(wx, wy);
      }
      gw.strokePath();
    }
    gw.generateTexture('water', 1280, 300);
    gw.destroy();

    // Shimmer strip
    const gs = this.make.graphics({ add: false });
    gs.fillStyle(0x1a5080, 0.12);
    gs.fillRect(0, 0, 1280, 8);
    gs.generateTexture('water_shimmer', 1280, 8);
    gs.destroy();
  }

  // ─── BOAT ───────────────────────────────────────────────────────────────────

  genBoatTexture() {
    const g = this.make.graphics({ add: false });
    // Hull body
    g.fillStyle(0x3d2005);
    g.fillPoints([
      { x: 0, y: 24 }, { x: 10, y: 34 }, { x: 100, y: 34 },
      { x: 115, y: 24 }, { x: 105, y: 14 }, { x: 5, y: 14 }
    ], true);
    // Rim highlight
    g.lineStyle(1.5, 0x6a4010, 1);
    g.strokePoints([
      { x: 0, y: 24 }, { x: 10, y: 34 }, { x: 100, y: 34 }, { x: 115, y: 24 }
    ], false);
    // Interior dark
    g.fillStyle(0x2a1500);
    g.fillEllipse(57, 25, 80, 10);
    // Humboldt figure
    g.fillStyle(0x7a5030);
    g.fillRect(42, 5, 11, 17);   // torso
    g.fillStyle(0x503520);
    g.fillRect(40, 20, 15, 8);   // coat
    g.fillStyle(0x8a6040);
    g.fillCircle(47, 2, 6);      // head
    // Hat
    g.fillStyle(0x1a1008);
    g.fillRect(40, -5, 16, 6);
    g.fillRect(38, -2, 20, 3);
    // Paddle
    g.fillStyle(0x6b4020);
    g.fillRect(25, 12, 4, 28);
    g.fillEllipse(27, 42, 13, 7);
    // Torch pole
    g.fillStyle(0x7a5020);
    g.fillRect(76, 0, 4, 18);
    // Flame
    g.fillStyle(0xff8800);
    g.fillEllipse(78, -4, 10, 14);
    g.fillStyle(0xffcc00);
    g.fillEllipse(78, -6, 6, 8);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(78, -8, 2);
    g.generateTexture('boat', 120, 50);
    g.destroy();
  }

  // ─── PARTICLES ──────────────────────────────────────────────────────────────

  genParticleTextures() {
    // Raindrop
    const gr = this.make.graphics({ add: false });
    gr.fillStyle(0x6ab0d8, 0.7);
    gr.fillRect(0, 0, 2, 10);
    gr.generateTexture('raindrop', 2, 10);
    gr.destroy();

    // Firefly (soft glow)
    const gf = this.make.graphics({ add: false });
    gf.fillStyle(0xeeff88, 0.2);
    gf.fillCircle(8, 8, 8);
    gf.fillStyle(0xeeff88, 0.6);
    gf.fillCircle(8, 8, 5);
    gf.fillStyle(0xffffff, 1);
    gf.fillCircle(8, 8, 2);
    gf.generateTexture('firefly', 16, 16);
    gf.destroy();

    // Fog blob
    const gfog = this.make.graphics({ add: false });
    for (let r = 32; r > 0; r -= 4) {
      gfog.fillStyle(0xaaccdd, 0.012);
      gfog.fillCircle(32, 32, r);
    }
    gfog.generateTexture('fog', 64, 64);
    gfog.destroy();

    // Morpho butterfly
    const gm = this.make.graphics({ add: false });
    gm.fillStyle(0x1060df, 0.9);
    gm.fillEllipse(8, 10, 16, 22);
    gm.fillEllipse(22, 10, 16, 22);
    gm.fillStyle(0x0838af, 0.8);
    gm.fillEllipse(10, 28, 12, 14);
    gm.fillEllipse(20, 28, 12, 14);
    // White spots
    gm.fillStyle(0xffffff, 0.3);
    gm.fillCircle(10, 8, 3);
    gm.fillCircle(20, 8, 3);
    // Body
    gm.fillStyle(0x111111);
    gm.fillRect(14, 3, 2, 36);
    gm.generateTexture('morpho', 30, 42);
    gm.destroy();

    // Caiman body
    const gc = this.make.graphics({ add: false });
    gc.fillStyle(0x0a1a0a);
    gc.fillEllipse(50, 18, 100, 24);
    gc.fillRect(80, 12, 40, 12);
    // Scales texture hint
    gc.fillStyle(0x0f2510, 0.6);
    for (let i = 0; i < 8; i++) {
      gc.fillEllipse(12 + i * 12, 18, 10, 6);
    }
    // Eyes (red glow)
    gc.fillStyle(0xff3300, 0.9);
    gc.fillCircle(28, 13, 4);
    gc.fillCircle(42, 13, 4);
    gc.fillStyle(0xff8800, 0.6);
    gc.fillCircle(28, 13, 2);
    gc.fillCircle(42, 13, 2);
    gc.generateTexture('caiman_body', 130, 36);
    gc.destroy();

    // Star particle (drawn as polygon, not fillStar)
    const gst = this.make.graphics({ add: false });
    gst.fillStyle(0xffdd88, 1);
    const starPts = [];
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI * 2) / 10 - Math.PI / 2;
      const radius = i % 2 === 0 ? 8 : 4;
      starPts.push({ x: 8 + Math.cos(angle) * radius, y: 8 + Math.sin(angle) * radius });
    }
    gst.fillPoints(starPts, true);
    gst.generateTexture('star_particle', 16, 16);
    gst.destroy();

    // Lightning flash (full screen)
    const gl = this.make.graphics({ add: false });
    gl.fillStyle(0xddeeff, 1);
    gl.fillRect(0, 0, 1280, 720);
    gl.generateTexture('lightning_flash', 1280, 720);
    gl.destroy();
  }

  // ─── UI ─────────────────────────────────────────────────────────────────────

  genUITextures() {
    // Quiz panel
    const gp = this.make.graphics({ add: false });
    gp.fillStyle(0x050d1a, 0.94);
    gp.fillRoundedRect(0, 0, 820, 520, 18);
    gp.lineStyle(1.5, 0xc8740a, 0.5);
    gp.strokeRoundedRect(0, 0, 820, 520, 18);
    // Corner ornaments
    gp.lineStyle(1, 0xc8740a, 0.3);
    gp.strokeRect(12, 12, 30, 30);
    gp.strokeRect(778, 12, 30, 30);
    gp.strokeRect(12, 478, 30, 30);
    gp.strokeRect(778, 478, 30, 30);
    gp.generateTexture('quiz_panel', 820, 520);
    gp.destroy();

    // Option button normal
    const go = this.make.graphics({ add: false });
    go.fillStyle(0x0a1e32, 0.88);
    go.fillRoundedRect(0, 0, 700, 56, 10);
    go.lineStyle(1, 0x254a6a, 0.7);
    go.strokeRoundedRect(0, 0, 700, 56, 10);
    go.generateTexture('option_btn', 700, 56);
    go.destroy();

    // Option button hover
    const goh = this.make.graphics({ add: false });
    goh.fillStyle(0x163050, 0.95);
    goh.fillRoundedRect(0, 0, 700, 56, 10);
    goh.lineStyle(2, 0xc8740a, 1);
    goh.strokeRoundedRect(0, 0, 700, 56, 10);
    // Glow inner edge
    goh.lineStyle(1, 0xffaa40, 0.3);
    goh.strokeRoundedRect(2, 2, 696, 52, 9);
    goh.generateTexture('option_btn_hover', 700, 56);
    goh.destroy();

    // Correct flash
    const gco = this.make.graphics({ add: false });
    gco.fillStyle(0x00ff88, 0.18);
    gco.fillRect(0, 0, 1280, 720);
    gco.generateTexture('flash_correct', 1280, 720);
    gco.destroy();

    // Wrong flash
    const gwr = this.make.graphics({ add: false });
    gwr.fillStyle(0xff2200, 0.18);
    gwr.fillRect(0, 0, 1280, 720);
    gwr.generateTexture('flash_wrong', 1280, 720);
    gwr.destroy();

    // Fog cover (quiz transition)
    const gfc = this.make.graphics({ add: false });
    gfc.fillStyle(0x050d1a, 1);
    gfc.fillRect(0, 0, 1280, 720);
    gfc.generateTexture('fog_cover', 1280, 720);
    gfc.destroy();

    // Station glow marker
    const gsg = this.make.graphics({ add: false });
    gsg.fillStyle(0xc8740a, 0.08);
    gsg.fillCircle(32, 32, 32);
    gsg.fillStyle(0xc8740a, 0.25);
    gsg.fillCircle(32, 32, 20);
    gsg.fillStyle(0xc8740a, 0.7);
    gsg.fillCircle(32, 32, 10);
    gsg.fillStyle(0xffcc80, 1);
    gsg.fillCircle(32, 32, 5);
    gsg.generateTexture('station_glow', 64, 64);
    gsg.destroy();

    // Map marker (triangle)
    const gmk = this.make.graphics({ add: false });
    gmk.fillStyle(0xc8740a);
    gmk.fillTriangle(16, 0, 32, 32, 0, 32);
    gmk.lineStyle(1, 0xffaa40, 0.7);
    gmk.strokeTriangle(16, 0, 32, 32, 0, 32);
    gmk.generateTexture('map_marker', 32, 32);
    gmk.destroy();
  }

  // ─── ENVIRONMENT ────────────────────────────────────────────────────────────

  genEnvironmentTextures() {
    // Vignette overlay
    const gv = this.make.graphics({ add: false });
    for (let i = 0; i < 120; i++) {
      const a = Math.pow(i / 120, 2) * 0.85;
      gv.fillStyle(0x000000, a);
      gv.fillRect(0, 720 - i, 1280, 1);
      gv.fillRect(0, i, 1280, 1);
    }
    gv.generateTexture('vignette', 1280, 720);
    gv.destroy();

    // Compass rose (for menu)
    const gcomp = this.make.graphics({ add: false });
    const cx = 80, cy = 80, cr = 70;
    // Outer ring
    gcomp.lineStyle(1, 0xc8740a, 0.4);
    gcomp.strokeCircle(cx, cy, cr);
    gcomp.lineStyle(1, 0xc8740a, 0.15);
    gcomp.strokeCircle(cx, cy, cr - 8);
    // Cardinal lines
    gcomp.lineStyle(1, 0xc8740a, 0.35);
    for (let a = 0; a < 360; a += 30) {
      const rad = (a * Math.PI) / 180;
      const inner = a % 90 === 0 ? cr - 20 : cr - 10;
      gcomp.beginPath();
      gcomp.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
      gcomp.lineTo(cx + Math.cos(rad) * cr, cy + Math.sin(rad) * cr);
      gcomp.strokePath();
    }
    // N arrow
    gcomp.fillStyle(0xc8740a, 0.9);
    gcomp.fillTriangle(cx, cy - cr + 14, cx - 6, cy, cx + 6, cy);
    gcomp.fillStyle(0x405060, 0.7);
    gcomp.fillTriangle(cx, cy + cr - 14, cx - 6, cy, cx + 6, cy);
    // Center dot
    gcomp.fillStyle(0xc8740a, 1);
    gcomp.fillCircle(cx, cy, 4);
    gcomp.fillStyle(0x050d1a, 1);
    gcomp.fillCircle(cx, cy, 2);
    gcomp.generateTexture('compass', 160, 160);
    gcomp.destroy();

    // Horizontal ornament line
    const gorn = this.make.graphics({ add: false });
    gorn.lineStyle(1, 0xc8740a, 0.6);
    gorn.beginPath();
    gorn.moveTo(0, 4);
    gorn.lineTo(200, 4);
    gorn.strokePath();
    gorn.fillStyle(0xc8740a, 0.8);
    gorn.fillCircle(0, 4, 3);
    gorn.fillCircle(200, 4, 3);
    gorn.fillCircle(100, 4, 5);
    gorn.generateTexture('ornament_line', 200, 8);
    gorn.destroy();
  }
}
