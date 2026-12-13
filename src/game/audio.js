// All game sound. Two ambient drones are CC0 recordings (OpenGameArt);
// every other sound is synthesized here with the Web Audio API, so the
// game needs no large audio files.

import * as THREE from 'three';

export class Sound {
  constructor(camera) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.ctx = this.listener.context;
    this.master = this.listener.getInput();
    this.buffers = {};
    this.loops = {};
    this.volume = 1;
  }

  setVolume(v) { this.volume = v; this.listener.setMasterVolume(v); }
  // Separate level for looping music and ambience (rain, hum, pad).
  setAmbience(v) { this.amb = v; for (const a of Object.values(this.loops)) a.setVolume(a.baseVol * v); }

  async init() {
    const sr = this.ctx.sampleRate;
    const B = (sec, fn, ch = 1) => {
      const b = this.ctx.createBuffer(ch, Math.floor(sec * sr), sr);
      for (let c = 0; c < ch; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < d.length; i++) d[i] = fn(i / sr, i, c);
      }
      return b;
    };
    const rnd = () => Math.random() * 2 - 1;
    // Brown noise (low rumble of a building at night).
    let last = 0;
    this.buffers.room = B(6, () => (last = (last + 0.02 * rnd()) / 1.02) * 2.2, 2);
    // A calm, dark pad used as background music instead of the harsh drones.
    this.buffers.pad = this.padBuffer(sr);
    // Fluorescent tube hum: 100 Hz buzz with harmonics and a little crackle.
    this.buffers.hum = B(4, (t) => 0.2 * Math.sin(2 * Math.PI * 100 * t) + 0.05 * Math.sin(2 * Math.PI * 200 * t));
    // TV static.
    this.buffers.static = B(3, () => rnd() * 0.6);
    // Rain: a soft pink-noise wash, many tiny droplets and a slow gutter drip.
    this.buffers.rain = this.rainBuffer(sr, 8);
    // Fire crackle.
    let fl = 0;
    this.buffers.fire = B(5, () => (fl = fl * 0.97 + rnd() * 0.03) * 4 + (Math.random() < 0.003 ? rnd() : 0) * 0.8);
    // A music box playing "Kagome Kagome", a traditional children's song (public domain).
    this.buffers.musicbox = this.musicBox(sr);
    // Ambient drones (CC0, OpenGameArt "Action game / shmup SFX pack").
    for (const [k, f] of [['droneA', 'AmbientDroneA1.mp3'], ['droneC', 'AmbientDroneC1.mp3'], ['droneE', 'AmbientDroneE1.mp3']]) {
      try {
        const res = await fetch(`assets/audio/${f}`);
        this.buffers[k] = await this.ctx.decodeAudioData(await res.arrayBuffer());
      } catch { /* missing file: play without it */ }
    }
  }

  // Slow, soft minor chord with a breathing swell. 16 s, every partial loops cleanly.
  padBuffer(sr) {
    const sec = 16, n = sec * sr;
    const b = this.ctx.createBuffer(2, n, sr);
    const notes = [55, 82.5, 130.8125, 164.8125, 220.0];
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        let v = 0;
        notes.forEach((f, k) => {
          const det = (c ? 0.0625 : -0.0625) * (k % 2 ? 1 : 0);
          const swell = 0.55 + 0.45 * Math.sin(2 * Math.PI * (t / sec) * (k % 3 + 1) + k);
          v += Math.sin(2 * Math.PI * (f + det) * t) * swell * (k === 0 ? 0.32 : 0.16 / (1 + k * 0.3));
        });
        d[i] = v * 0.5;
      }
    }
    return b;
  }

  // Rain heard from a covered walkway: muffled wash + droplets, looped seamlessly.
  rainBuffer(sr, sec) {
    const n = Math.floor(sec * sr), fade = Math.floor(0.6 * sr);
    const b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(n + fade);
      // Pink noise (Paul Kellet filter), low-passed so it sounds like distant rain, not static.
      let b0 = 0, b1 = 0, b2 = 0, lp1 = 0, lp2 = 0, hp = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
        const pink = (b0 + b1 + b2 + w * 0.1848) * 0.11;
        lp1 += 0.18 * (pink - lp1); lp2 += 0.18 * (lp1 - lp2);
        hp += 0.004 * (lp2 - hp);
        const swell = 0.85 + 0.15 * Math.sin((i / sr) * 0.7 + c);
        d[i] = (lp2 - hp) * 0.9 * swell;
      }
      // Droplets: short soft ticks at random pitches.
      const drops = Math.floor(sec * 140);
      for (let k = 0; k < drops; k++) {
        const at = Math.floor(Math.random() * n), f = 1400 + Math.random() * 2600, a = 0.015 + Math.random() * 0.035, dec = 160 + Math.random() * 220;
        for (let i = 0; i < sr * 0.03 && at + i < d.length; i++) { const t = i / sr; d[at + i] += a * Math.exp(-t * dec) * Math.sin(2 * Math.PI * f * t); }
      }
      // A gutter dripping onto metal, mostly in the left ear.
      let t0 = 0.3;
      while (t0 < sec - 0.2) {
        const at = Math.floor(t0 * sr), f = 900 + Math.random() * 250, a = (c === 0 ? 0.09 : 0.035) * (0.7 + Math.random() * 0.5);
        for (let i = 0; i < sr * 0.12; i++) { const t = i / sr; d[at + i] += a * Math.exp(-t * 28) * Math.sin(2 * Math.PI * f * t * (1 - t * 0.6)); }
        t0 += 0.55 + Math.random() * 0.9;
      }
      // Crossfade the tail into the head so the loop has no click.
      const out = b.getChannelData(c);
      for (let i = 0; i < n; i++) out[i] = d[i];
      for (let i = 0; i < fade; i++) { const x = i / fade; out[i] = d[i] * x + d[n + i] * (1 - x); }
    }
    return b;
  }

  musicBox(sr) {
    // Kagome kagome melody (approximate), slightly detuned to sound wrong.
    const N = { A: 440, C: 523.25, D: 587.33, E: 659.25, G: 392, Gh: 783.99, Ah: 880 };
    const seq = ['D', 'D', 'C', 'D', 'D', 'C', 'D', 'D', 'E', 'D', 'C', 'A', 'C', 'D', 'D', 'C', 'D', 'C', 'A', 'G', 'A', 'C', 'C', 'D', 'C', 'A', 'G', 'A'];
    const beat = 0.42, len = seq.length * beat + 2;
    const b = this.ctx.createBuffer(1, Math.floor(len * sr), sr);
    const d = b.getChannelData(0);
    seq.forEach((n, k) => {
      const f = N[n] * 2 * (1 + (Math.random() - 0.5) * 0.012);
      const start = Math.floor(k * beat * sr);
      for (let i = 0; i < sr * 1.6 && start + i < d.length; i++) {
        const t = i / sr, env = Math.exp(-t * 3.2);
        d[start + i] += env * 0.22 * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.01 * t) + 0.15 * Math.sin(2 * Math.PI * f * 3.98 * t));
      }
    });
    return b;
  }

  // A looping global sound (not positional).
  loop(name, buffer, vol = 0.3, rate = 1) {
    this.stopLoop(name);
    if (!this.buffers[buffer]) return;
    const a = new THREE.Audio(this.listener);
    a.setBuffer(this.buffers[buffer]);
    a.setLoop(true);
    a.baseVol = vol;
    a.setVolume(vol * (this.amb ?? 1));
    a.setPlaybackRate(rate);
    a.play();
    this.loops[name] = a;
    return a;
  }

  stopLoop(name, fade = 0.6) {
    const a = this.loops[name];
    if (!a) return;
    delete this.loops[name];
    const g = a.gain.gain;
    g.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
    setTimeout(() => { try { a.stop(); } catch {} }, fade * 1000 + 50);
  }

  stopAllLoops() { for (const k of Object.keys(this.loops)) this.stopLoop(k, 0.3); }

  // A looping sound attached to an object in 3D space.
  positional(obj, buffer, vol = 1, refDistance = 1.5, rate = 1) {
    if (!this.buffers[buffer]) return null;
    const a = new THREE.PositionalAudio(this.listener);
    a.setBuffer(this.buffers[buffer]);
    a.setRefDistance(refDistance);
    a.setRolloffFactor(1.6);
    a.setLoop(true);
    a.setVolume(vol);
    a.setPlaybackRate(rate);
    obj.add(a);
    a.play();
    return a;
  }

  // ---------- one-shot synthesized effects ----------
  env(gainNode, t0, a, d, peak = 1) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(peak, t0 + a);
    g.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  out(pan = 0) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.master);
    return p;
  }

  noise(dur) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.static;
    src.loop = true;
    src.playbackRate.value = 0.5 + Math.random();
    return src;
  }

  step(surface = 'concrete') {
    const t = this.ctx.currentTime;
    const src = this.noise();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = surface === 'tatami' ? 500 : 900 + Math.random() * 400;
    f.Q.value = 1.2;
    const g = this.ctx.createGain();
    this.env(g, t, 0.005, 0.09, surface === 'tatami' ? 0.12 : 0.22);
    src.connect(f).connect(g).connect(this.out((Math.random() - 0.5) * 0.3));
    src.start(t); src.stop(t + 0.15);
  }

  knock(count = 3, pan = 0, vol = 0.9, gap = 0.32) {
    const t0 = this.ctx.currentTime;
    for (let k = 0; k < count; k++) {
      const t = t0 + k * gap + Math.random() * 0.04;
      const o = this.ctx.createOscillator();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      const g = this.ctx.createGain();
      this.env(g, t, 0.002, 0.22, vol);
      const n = this.noise(); const nf = this.ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 1800;
      const ng = this.ctx.createGain(); this.env(ng, t, 0.001, 0.05, vol * 0.5);
      const o2 = this.out(pan);
      o.connect(g).connect(o2); n.connect(nf).connect(ng).connect(o2);
      o.start(t); o.stop(t + 0.3); n.start(t); n.stop(t + 0.08);
    }
  }

  clack() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(700 + Math.random() * 200, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.05);
    const g = this.ctx.createGain();
    this.env(g, t, 0.001, 0.1, 0.35);
    o.connect(g).connect(this.out());
    o.start(t); o.stop(t + 0.15);
  }

  // Dissonant hit used for scares.
  sting(vol = 0.9) {
    const t = this.ctx.currentTime;
    const o2 = this.out();
    for (const f of [110, 116.5, 233, 466.2, 987]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 1.6);
      const g = this.ctx.createGain();
      this.env(g, t, 0.01, 1.8, vol * 0.18);
      o.connect(g).connect(o2);
      o.start(t); o.stop(t + 2);
    }
    const n = this.noise(); const g = this.ctx.createGain(); this.env(g, t, 0.005, 0.6, vol * 0.5);
    n.connect(g).connect(o2); n.start(t); n.stop(t + 0.7);
  }

  // Jumpscare scream: noise through sweeping formant filters plus detuned saws.
  scream() {
    const t = this.ctx.currentTime;
    const o2 = this.out();
    const n = this.noise();
    for (const [f0, f1] of [[900, 2400], [1800, 3600]]) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 6;
      bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + 0.25);
      bp.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + 1.4);
      const g = this.ctx.createGain(); this.env(g, t, 0.01, 1.4, 2.2);
      n.connect(bp).connect(g).connect(o2);
    }
    for (const f of [330, 349, 523]) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.5, t + 0.2); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 1.3);
      const g = this.ctx.createGain(); this.env(g, t, 0.01, 1.3, 0.12);
      o.connect(g).connect(o2); o.start(t); o.stop(t + 1.4);
    }
    n.start(t); n.stop(t + 1.5);
  }

  heartbeat(vol = 0.5) {
    const t = this.ctx.currentTime;
    for (const dt of [0, 0.28]) {
      const o = this.ctx.createOscillator();
      o.frequency.setValueAtTime(70, t + dt); o.frequency.exponentialRampToValueAtTime(40, t + dt + 0.15);
      const g = this.ctx.createGain(); this.env(g, t + dt, 0.01, 0.18, vol * (dt ? 0.7 : 1));
      o.connect(g).connect(this.out()); o.start(t + dt); o.stop(t + dt + 0.25);
    }
  }

  whisper(dur = 1.6, pan = 0, vol = 0.25) {
    const t = this.ctx.currentTime;
    const n = this.noise();
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
    for (let k = 0; k < 8; k++) bp.frequency.setValueAtTime(1200 + Math.random() * 2600, t + (k * dur) / 8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    for (let k = 0; k < 10; k++) g.gain.linearRampToValueAtTime(Math.random() * vol, t + (k * dur) / 10);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.connect(bp).connect(g).connect(this.out(pan));
    n.start(t); n.stop(t + dur);
  }

  creak(vol = 0.4) {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t);
    for (let k = 1; k < 12; k++) o.frequency.linearRampToValueAtTime(60 + Math.random() * 60, t + k * 0.09);
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 8;
    const g = this.ctx.createGain(); this.env(g, t, 0.05, 1.1, vol);
    o.connect(bp).connect(g).connect(this.out()); o.start(t); o.stop(t + 1.2);
  }

  slam() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    const g = this.ctx.createGain(); this.env(g, t, 0.002, 0.7, 1.2);
    const n = this.noise(); const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const ng = this.ctx.createGain(); this.env(ng, t, 0.001, 0.3, 0.8);
    const o2 = this.out(); o.connect(g).connect(o2); n.connect(lp).connect(ng).connect(o2);
    o.start(t); o.stop(t + 0.8); n.start(t); n.stop(t + 0.4);
  }

  glass() {
    const t = this.ctx.currentTime;
    const o2 = this.out();
    const n = this.noise(); const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const g = this.ctx.createGain(); this.env(g, t, 0.001, 0.8, 1.2);
    n.connect(hp).connect(g).connect(o2); n.start(t); n.stop(t + 0.9);
    for (let k = 0; k < 18; k++) {
      const tt = t + Math.random() * 1.2;
      const o = this.ctx.createOscillator(); o.frequency.value = 3000 + Math.random() * 5000;
      const gg = this.ctx.createGain(); this.env(gg, tt, 0.001, 0.15 + Math.random() * 0.3, 0.08);
      o.connect(gg).connect(o2); o.start(tt); o.stop(tt + 0.5);
    }
  }

  whoosh(dur = 2.2) {
    const t = this.ctx.currentTime;
    const n = this.noise(); const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2500, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.01, t); g.gain.exponentialRampToValueAtTime(1, t + dur);
    n.connect(bp).connect(g).connect(this.out()); n.start(t); n.stop(t + dur);
  }

  // Rubber duck squeak.
  squeak() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(900, t); o.frequency.linearRampToValueAtTime(1500, t + 0.07); o.frequency.linearRampToValueAtTime(1050, t + 0.22);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const g = this.ctx.createGain(); this.env(g, t, 0.01, 0.22, 0.18);
    o.connect(lp).connect(g).connect(this.out()); o.start(t); o.stop(t + 0.3);
  }

  chime(major = true) {
    const t = this.ctx.currentTime;
    const notes = major ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 622.25, 739.99, 987.77];
    notes.forEach((f, k) => {
      const o = this.ctx.createOscillator(); o.frequency.value = f;
      const g = this.ctx.createGain(); this.env(g, t + k * 0.18, 0.01, 2.2, 0.15);
      o.connect(g).connect(this.out()); o.start(t + k * 0.18); o.stop(t + k * 0.18 + 2.4);
    });
  }

  ballBounce(times = 5) {
    const t0 = this.ctx.currentTime;
    let gap = 0.5, vol = 0.6;
    for (let k = 0, t = t0; k < times; k++, t += gap, gap *= 0.72, vol *= 0.75) {
      const o = this.ctx.createOscillator();
      o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.08);
      const g = this.ctx.createGain(); this.env(g, t, 0.002, 0.12, vol);
      o.connect(g).connect(this.out(0.3)); o.start(t); o.stop(t + 0.15);
    }
  }

  giggle(pan = 0) {
    const t0 = this.ctx.currentTime;
    for (let k = 0; k < 5; k++) {
      const t = t0 + k * 0.13;
      const o = this.ctx.createOscillator(); o.type = 'triangle';
      const f = 620 + Math.random() * 120 - k * 25;
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.05); o.frequency.linearRampToValueAtTime(f * 0.9, t + 0.1);
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1;
      const g = this.ctx.createGain(); this.env(g, t, 0.01, 0.1, 0.25);
      o.connect(bp).connect(g).connect(this.out(pan)); o.start(t); o.stop(t + 0.13);
    }
  }

  keys(pan = 0) {
    const t0 = this.ctx.currentTime;
    for (let k = 0; k < 7; k++) {
      const t = t0 + k * 0.07 + Math.random() * 0.05;
      const o = this.ctx.createOscillator(); o.frequency.value = 3200 + Math.random() * 2500;
      const g = this.ctx.createGain(); this.env(g, t, 0.001, 0.12, 0.08);
      o.connect(g).connect(this.out(pan)); o.start(t); o.stop(t + 0.15);
    }
  }
}
