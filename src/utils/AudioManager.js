export class AudioManager {
  constructor() {
    this.ctx = null;
    this.gainNode = null;
    this.masterGain = null;
    this.sources = {};
    this.podcast = null;
    this.podcastGain = null;
    this.initialized = false;
    this.ambientGain = null;
  }

  init() {
    if (this.initialized) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.4;
      this.ambientGain.connect(this.masterGain);

      this.podcastGain = this.ctx.createGain();
      this.podcastGain.gain.value = 0.9;
      this.podcastGain.connect(this.masterGain);

      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not available:', e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  createRiverSound() {
    if (!this.initialized) return;
    const bufferSize = 4096;
    const node = this.ctx.createScriptProcessor(bufferSize, 1, 1);
    let phase = 0;
    node.onaudioprocess = (e) => {
      const out = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        // Brownian noise for river
        phase += (Math.random() * 2 - 1) * 0.1;
        phase = Math.max(-1, Math.min(1, phase));
        out[i] = phase * 0.3 + (Math.random() * 2 - 1) * 0.05;
      }
    };
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 400;
    filter.Q.value = 0.5;

    node.connect(filter);
    filter.connect(this.ambientGain);
    this.sources.river = { node, filter };
  }

  createBirdSounds() {
    if (!this.initialized) return;
    const scheduleBird = () => {
      const delay = 3 + Math.random() * 8;
      setTimeout(() => {
        if (!this.initialized) return;
        this.playChirp();
        scheduleBird();
      }, delay * 1000);
    };
    scheduleBird();
  }

  playChirp() {
    if (!this.initialized) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const freq = 1200 + Math.random() * 800;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, this.ctx.currentTime + 0.1);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.8, this.ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(this.ambientGain);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.35);
  }

  createRainSound() {
    if (!this.initialized) return;
    const bufferSize = 4096;
    const node = this.ctx.createScriptProcessor(bufferSize, 1, 1);
    node.onaudioprocess = (e) => {
      const out = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        out[i] = (Math.random() * 2 - 1) * 0.4;
      }
    };
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1000;
    const gainNode = this.ctx.createGain();
    gainNode.gain.value = 0;
    node.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ambientGain);
    this.sources.rain = { node, filter, gainNode };
    return gainNode;
  }

  startRain() {
    if (!this.sources.rain) this.createRainSound();
    if (this.sources.rain) {
      this.sources.rain.gainNode.gain.linearRampToValueAtTime(0.6, this.ctx.currentTime + 2);
    }
  }

  stopRain() {
    if (this.sources.rain) {
      this.sources.rain.gainNode.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 3);
    }
  }

  playThunder() {
    if (!this.initialized) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + 1.5);
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.8, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.8);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 200;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 2);
  }

  async loadPodcast() {
    try {
      const audio = new Audio('/audio/estacion1.mpeg');
      audio.crossOrigin = 'anonymous';
      const source = this.ctx.createMediaElementSource(audio);
      source.connect(this.podcastGain);
      this.podcast = audio;
      return true;
    } catch (e) {
      console.warn('Podcast file not found, continuing without it.');
      return false;
    }
  }

  playPodcast() {
    if (this.podcast) {
      this.podcast.currentTime = 0;
      this.podcast.play().catch(() => {});
    }
  }

  pausePodcast() {
    if (this.podcast) this.podcast.pause();
  }

  startAmbience() {
    this.createRiverSound();
    this.createBirdSounds();
  }

  setMasterVolume(v) {
    if (this.masterGain) this.masterGain.gain.value = v;
  }

  // Baja el ambiente -20% con interpolación suave (llama cuando empieza un quiz)
  lowerAmbient(fadeSec = 1.2) {
    if (!this.initialized || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
    this.ambientGain.gain.linearRampToValueAtTime(0.32, now + fadeSec); // 0.4 * 0.8
  }

  // Restaura el ambiente a nivel base (llama cuando termina el quiz)
  restoreAmbient(fadeSec = 1.5) {
    if (!this.initialized || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
    this.ambientGain.gain.linearRampToValueAtTime(0.4, now + fadeSec);
  }
}
