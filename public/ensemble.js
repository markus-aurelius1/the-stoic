// Original Stoic phrase generator. Sample selection and tuning adapted from
// Onde Orchestra.c (MIT, copyright 2026 Onde contributors, see NOTICES.txt).
// Frame counts, including the swung subdivisions, live on the audio thread.
const chords = [
  [38, 50, 57, 62, 65, 69, 72, 76],
  [34, 53, 57, 62, 65, 69, 72, 74],
  [41, 48, 57, 60, 64, 67, 72, 77],
  [36, 48, 55, 62, 64, 67, 72, 74],
  [43, 50, 58, 62, 65, 69, 74, 77],
  [33, 52, 55, 60, 64, 67, 72, 76],
];
const routes = [
  [1, 2, 4, 5],
  [2, 3, 4, 0],
  [3, 1, 5, 0],
  [0, 1, 2, 5],
  [1, 3, 5, 0],
  [0, 2, 4, 1],
];
const modes = [
  // BPM, probability of a note, harp share, cello, percussion
  [74, 0.71, 0.22, 0.52, 0],
  [56, 0.51, 0.83, 0.7, 0],
  [42, 0.29, 0.72, 1, 0],
  [78, 0.66, 0.07, 0.16, 1],
  [63, 0.56, 0, 0, 0],
];
class Ensemble extends AudioWorkletProcessor {
  constructor({ processorOptions: { notes, mode, seed } }) {
    super();
    this.notes = notes;
    this.mode = mode;
    this.style = modes[mode];
    this.seed = seed;
    this.voices = Array.from({ length: 24 }, () => ({ left: 0 }));
    this.motif = new Uint8Array(8);
    this.step = 0;
    this.remaining = 0;
    this.chord = mode === 1 ? 2 : 0;
    this.density = 0.55;
    this.live = true;
    this.beat = (60 * sampleRate) / this.style[0];
    this.port.onmessage = ({ data }) => {
      if (data === "stop") this.live = false;
      else this.density = data;
    };
  }
  rand() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  play(instrument, key, amp, pan, life, delay = 0) {
    let best,
      dist = 13,
      voice;
    for (let i = 0; i < this.notes.length; i++) {
      const s = this.notes[i],
        d = Math.abs(s.root - key);
      if (s.instrument === instrument && d < dist) {
        best = s;
        dist = d;
      }
    }
    for (let i = 0; i < this.voices.length; i++)
      if (!this.voices[i].left) {
        voice = this.voices[i];
        break;
      }
    if (!voice || !best) return;
    const bowed = instrument === "Cello";
    voice.samples = best.samples;
    voice.at = 0;
    voice.rate = 2 ** ((key - best.root + (this.rand() - 0.5) * 0.055) / 12);
    voice.left = voice.life = Math.floor(
      Math.min(life * sampleRate, (voice.samples.length - 3) / voice.rate),
    );
    voice.delay = Math.floor(delay * sampleRate);
    voice.rise = sampleRate * (bowed ? 1.1 : 0.006);
    voice.release = Math.min(
      voice.life * 0.46,
      sampleRate * (bowed ? 1.8 : 1.1),
    );
    voice.l = amp * Math.sqrt(0.5 - pan * 0.5);
    voice.r = amp * Math.sqrt(0.5 + pan * 0.5);
  }
  advance() {
    const step = this.step++,
      slot = step % 8,
      bar = Math.floor(step / 8);
    const style = this.style,
      slow = this.mode === 2,
      lofi = style[4];
    if (!slot) {
      if (bar % 4 === 0) {
        let index = 2 + Math.floor(this.rand() * 2);
        for (let i = 0; i < 8; i++) {
          index = Math.min(
            7,
            Math.max(
              2,
              index +
                (this.rand() < 0.5 ? -1 : 1) * (this.rand() < 0.8 ? 1 : 2),
            ),
          );
          this.motif[i] = index;
        }
        this.beat =
          (60 * sampleRate) / (style[0] + (this.rand() - 0.5) * (lofi ? 0 : 3));
      }
      if (bar && (!slow || bar % 2 === 0))
        this.chord =
          bar % 16 === 15 ? 0 : routes[this.chord][Math.floor(this.rand() * 4)];
    }
    const chord = chords[this.chord],
      seconds = this.beat / sampleRate;
    const tide = 0.8 + 0.18 * Math.cos(bar * 0.48);
    if (!slot) {
      if (style[3])
        this.play(
          "Cello",
          chord[0] + (chord[0] < 38 ? 12 : 0),
          style[3] * 0.41 * tide,
          -0.22,
          seconds * 5.1,
        );
      if (!slow || bar % 2 === 0)
        this.play(
          this.mode === 1 ? "Harp" : "Piano",
          chord[1],
          0.55,
          -0.15,
          seconds * 4.6,
        );
      if (!slow && this.rand() < 0.76)
        this.play("Piano", chord[2], 0.29, 0.19, seconds * 3.8, 0.055);
    }
    if (
      (slot === 0 && bar % 2 === 0) ||
      this.rand() < style[1] * (0.38 + this.density * 1.1) * tide
    ) {
      const i =
        this.rand() > 0.22 ? this.motif[slot] : 2 + Math.floor(this.rand() * 6);
      const harp = this.rand() < style[2];
      this.play(
        harp ? "Harp" : "Piano",
        chord[i],
        (0.31 + this.rand() * 0.22) * (slot % 2 ? 0.72 : 1),
        this.rand() * 0.8 - 0.4,
        seconds * (lofi ? 1.7 : 3.8),
        0.015 + this.rand() * 0.036,
      );
    }
    if (lofi) {
      if (slot === 0 || slot === 5 || (slot === 4 && this.rand() < 0.5))
        this.kick = 1;
      if (slot === 2 || slot === 6) this.snare = 1;
      this.brush = 0.5 + this.rand() * 0.5;
    }
    this.remaining +=
      this.beat * (slot % 2 ? (lofi ? 0.427 : 0.497) : lofi ? 0.573 : 0.503);
  }
  process(_, [[l, r]]) {
    if (!this.live) return false;
    for (let j = 0; j < l.length; j++) {
      if (this.remaining-- <= 0) this.advance();
      let a = 0,
        b = 0;
      for (let i = 0; i < this.voices.length; i++) {
        const v = this.voices[i];
        if (!v.left) continue;
        if (v.delay > 0) {
          v.delay--;
          continue;
        }
        const k = v.at | 0,
          x = v.samples[k] + (v.samples[k + 1] - v.samples[k]) * (v.at - k);
        const env = Math.min(1, (v.life - v.left) / v.rise, v.left / v.release);
        const out = x * env * env * (3 - 2 * env);
        a += out * v.l;
        b += out * v.r;
        v.left--;
        v.at += v.rate;
      }
      if (this.mode === 3) {
        let drum = 0;
        if (this.kick > 0.0001) {
          const age = 1 - this.kick;
          drum = 0.18 * Math.sin(39 * age + 17 * age * age) * this.kick;
          this.kick *= 0.99976;
        }
        if (this.snare > 0.0001 || this.brush > 0.0001) {
          drum +=
            (this.rand() - 0.5) *
            (0.075 * (this.snare || 0) + 0.024 * this.brush);
          this.snare = (this.snare || 0) * 0.99956;
          this.brush *= 0.9984;
        }
        a += drum;
        b += drum;
      }
      l[j] = a;
      r[j] = b;
    }
    return true;
  }
}
registerProcessor("stoic-ensemble", Ensemble);
