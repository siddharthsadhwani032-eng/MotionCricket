/**
 * MOTION CRICKET 3D — Procedural Web Audio API Sound Engine
 * Synthesizes stadium ambience, crowd roars, bat crack, pitch bounce, stumps,
 * footsteps, and broadcast announcement chimes with zero external audio files.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.volumes = { crowd: 0.65, sfx: 0.85, announcements: 0.75 };
      this.ambienceGain = null;
      this.masterCrowd = null;
      this.masterSfx = null;
      this.masterAnn = null;
      this.noiseBuffer = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterCrowd = this.ctx.createGain();
        this.masterSfx = this.ctx.createGain();
        this.masterAnn = this.ctx.createGain();

        this.masterCrowd.gain.value = this.volumes.crowd;
        this.masterSfx.gain.value = this.volumes.sfx;
        this.masterAnn.gain.value = this.volumes.announcements;

        this.masterCrowd.connect(this.ctx.destination);
        this.masterSfx.connect(this.ctx.destination);
        this.masterAnn.connect(this.ctx.destination);

        this._buildNoiseBuffer();
        this._startStadiumAmbience();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setVolumes({ crowd, sfx, announcements }) {
      if (typeof crowd === 'number') {
        this.volumes.crowd = Math.max(0, Math.min(1, crowd));
        if (this.masterCrowd) this.masterCrowd.gain.value = this.volumes.crowd;
      }
      if (typeof sfx === 'number') {
        this.volumes.sfx = Math.max(0, Math.min(1, sfx));
        if (this.masterSfx) this.masterSfx.gain.value = this.volumes.sfx;
      }
      if (typeof announcements === 'number') {
        this.volumes.announcements = Math.max(0, Math.min(1, announcements));
        if (this.masterAnn) this.masterAnn.gain.value = this.volumes.announcements;
      }
    }

    _buildNoiseBuffer() {
      const length = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 1.4;
      }
      this.noiseBuffer = buffer;
    }

    _startStadiumAmbience() {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.5;

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.14;

      src.connect(filter);
      filter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.masterCrowd);
      src.start();
    }

    playFootstep() {
      if (!this.ctx || this.volumes.sfx <= 0) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playBounce(intensity = 0.6) {
      if (!this.ctx || this.volumes.sfx <= 0) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170 + intensity * 70, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
      gain.gain.setValueAtTime(0.28 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    playBatImpact(quality = 0.85, isEdge = false) {
      if (!this.ctx || this.volumes.sfx <= 0) return;
      const now = this.ctx.currentTime;

      if (isEdge) {
        // Thin wooden snick
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 3200;
        bp.Q.value = 3.5;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.45, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        src.connect(bp); bp.connect(g); g.connect(this.masterSfx);
        src.start(now); src.stop(now + 0.07);
        return;
      }

      // Authentic English willow knock + sweet-spot crack
      const osc = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 210 + quality * 130;
      osc.frequency.setValueAtTime(baseFreq * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.09);
      g1.gain.setValueAtTime(0.55 * (0.4 + quality * 0.6), now);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g1); g1.connect(this.masterSfx);
      osc.start(now); osc.stop(now + 0.12);

      // Woody transient snap
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + quality * 900;
      bp.Q.value = 1.6;
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.42 * quality, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      snap.connect(bp); bp.connect(g2); g2.connect(this.masterSfx);
      snap.start(now); snap.stop(now + 0.06);
    }

    playWhoosh() {
      if (!this.ctx || this.volumes.sfx <= 0) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(980, now + 0.11);
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(bp); bp.connect(g); g.connect(this.masterSfx);
      src.start(now); src.stop(now + 0.24);
    }

    playStumps() {
      if (!this.ctx || this.volumes.sfx <= 0) return;
      const now = this.ctx.currentTime;
      [0, 0.045, 0.11].forEach((offset, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(720 + idx * 190, now + offset);
        osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.09);
        g.gain.setValueAtTime(0.22, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
        osc.connect(g); g.connect(this.masterSfx);
        osc.start(now + offset); osc.stop(now + offset + 0.12);
      });
    }

    playCrowdReaction(type = 'cheer') {
      if (!this.ctx || !this.noiseBuffer || this.volumes.crowd <= 0) return;
      const now = this.ctx.currentTime;
      const profiles = {
        light: { dur: 1.4, peak: 0.28, freq: 650 },
        cheer: { dur: 2.6, peak: 0.52, freq: 880 },
        four: { dur: 3.4, peak: 0.72, freq: 980 },
        six: { dur: 4.5, peak: 0.95, freq: 1120 },
        wicket: { dur: 3.6, peak: 0.85, freq: 720 },
        suspense: { dur: 1.6, peak: 0.36, freq: 520 },
        victory: { dur: 5.2, peak: 1.0, freq: 1050 },
      };
      const p = profiles[type] || profiles.cheer;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(p.freq * 0.75, now);
      filter.frequency.linearRampToValueAtTime(p.freq * 1.15, now + p.dur * 0.35);
      filter.frequency.linearRampToValueAtTime(p.freq * 0.8, now + p.dur);
      filter.Q.value = 0.65;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(p.peak, now + 0.25);
      gain.gain.setValueAtTime(p.peak * 0.82, now + p.dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterCrowd);
      src.start(now);
      src.stop(now + p.dur + 0.1);
    }

    playAnnouncement(event = 'four') {
      if (!this.ctx || this.volumes.announcements <= 0) return;
      const now = this.ctx.currentTime;
      const chords = {
        four: [523.25, 659.25, 783.99],
        six: [523.25, 659.25, 783.99, 1046.5],
        wicket: [392.0, 311.13, 261.63],
        victory: [523.25, 659.25, 783.99, 1046.5, 1318.5],
        over: [440, 554.37],
      };
      const notes = chords[event] || chords.over;
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.08;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        g.connect(this.masterAnn);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    }
  }

  global.MC_SOUND = new SoundEngine();
})(window);
