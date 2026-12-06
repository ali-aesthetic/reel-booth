// Renders the booth's three music beds from code: no samples, no recordings, no borrowed melodies.
// node scripts/make-music.mjs  ->  public/music/{bozor,neon,kech}.mp3 (needs ffmpeg on PATH)
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const SR = 44100;
const OUT = join(process.cwd(), 'public', 'music');
mkdirSync(OUT, { recursive: true });

/* ───────── tiny DSP kit ───────── */
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const noise = () => rnd() * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

class Bus {
  constructor(sec) {
    this.n = Math.ceil(sec * SR);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
  }
  add(t0, buf, gain = 1, pan = 0) {
    const s = Math.round(t0 * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < buf.length; i++) {
      const j = (s + i) % this.n; // wrap tails around, so the loop is seamless
      this.L[j] += buf[i] * gl;
      this.R[j] += buf[i] * gr;
    }
  }
}

function onePoleLP(buf, hz) {
  const a = Math.exp((-2 * Math.PI * hz) / SR);
  let y = 0;
  for (let i = 0; i < buf.length; i++) buf[i] = y = (1 - a) * buf[i] + a * y;
  return buf;
}
function onePoleHP(buf, hz) {
  const a = Math.exp((-2 * Math.PI * hz) / SR);
  let lp = 0;
  for (let i = 0; i < buf.length; i++) {
    lp = (1 - a) * buf[i] + a * lp;
    buf[i] -= lp;
  }
  return buf;
}
/** State-variable band-pass with resonance. */
function bandpass(buf, hz, q) {
  const f = 2 * Math.sin((Math.PI * hz) / SR);
  let lo = 0,
    band = 0;
  for (let i = 0; i < buf.length; i++) {
    const hi = buf[i] - lo - band / q;
    band += f * hi;
    lo += f * band;
    buf[i] = band;
  }
  return buf;
}

/* ───────── instruments ───────── */
function kick(len = 0.42, top = 140, low = 46, punch = 1) {
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = low + (top - low) * Math.exp(-t * 32);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.exp(-t * (5.5 / len));
    b[i] = Math.sin(ph) * env + (i < 90 ? noise() * 0.35 * punch * (1 - i / 90) : 0);
  }
  return b;
}
function hat(len = 0.05, bright = 7000) {
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = noise() * Math.exp((-i / SR) * (4 / len));
  return onePoleHP(onePoleHP(b, bright), bright);
}
function clap() {
  const n = Math.floor(0.3 * SR);
  const b = new Float32Array(n);
  for (const off of [0, 0.011, 0.022]) {
    const s = Math.floor(off * SR);
    for (let i = 0; i < n - s; i++) {
      const t = i / SR;
      b[s + i] += noise() * Math.exp(-t * (off === 0.022 ? 14 : 90));
    }
  }
  return bandpass(b, 1500, 1.2);
}
function snare(len = 0.22, tone = 190) {
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    b[i] = noise() * Math.exp(-t * 18) * 0.7 + Math.sin(2 * Math.PI * tone * t) * Math.exp(-t * 30) * 0.6;
  }
  return onePoleHP(b, 300);
}
/** Frame drum: a low "dum" or a slapped "tak". */
function doira(kind) {
  const n = Math.floor(0.35 * SR);
  const b = new Float32Array(n);
  if (kind === 'dum') {
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (2 * Math.PI * (95 + 40 * Math.exp(-t * 40))) / SR;
      b[i] = Math.sin(ph) * Math.exp(-t * 11) + noise() * 0.08 * Math.exp(-t * 60);
    }
    return b;
  }
  for (let i = 0; i < n; i++) b[i] = noise() * Math.exp((-i / SR) * 45);
  const ring = bandpass(Float32Array.from(b), 2300, 9);
  const body = bandpass(Float32Array.from(b), 700, 3);
  for (let i = 0; i < n; i++) b[i] = ring[i] * 1.4 + body[i] * 0.9 + (i < 60 ? noise() * 0.3 : 0);
  // jingles on the frame
  for (let i = 0; i < n; i++) b[i] += noise() * 0.05 * Math.exp((-i / SR) * 14) * (Math.sin(i * 0.9) > 0 ? 1 : 0.3);
  return b;
}
/** Plucked string (Karplus-Strong), dutar-like. */
function pluck(midi, len = 0.9, bright = 0.5, decay = 0.996) {
  const f = mtof(midi);
  const p = Math.max(2, Math.round(SR / f));
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  const ring = new Float32Array(p);
  for (let i = 0; i < p; i++) ring[i] = noise() * (0.5 + bright * 0.5);
  onePoleLP(ring, 2000 + bright * 6000);
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const cur = ring[idx];
    const nxt = ring[(idx + 1) % p];
    ring[idx] = decay * (0.5 * (cur + nxt));
    b[i] = cur;
    idx = (idx + 1) % p;
  }
  const fadeN = Math.min(n, 800);
  for (let i = 0; i < fadeN; i++) b[n - 1 - i] *= i / fadeN;
  return b;
}
/** Saw with a filter sweep: bass or stab. */
function saw(midi, len, cutoff, env = 0.25, detune = 0) {
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  const voices = detune ? [-detune, 0, detune] : [0];
  for (const d of voices) {
    const f = mtof(midi + d);
    let ph = rnd();
    for (let i = 0; i < n; i++) {
      ph += f / SR;
      if (ph >= 1) ph -= 1;
      b[i] += (2 * ph - 1) / voices.length;
    }
  }
  // decaying filter, then amp envelope with a soft release
  const out = new Float32Array(n);
  let y1 = 0,
    y2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fc = cutoff * (0.25 + 0.75 * Math.exp(-t / env));
    const a = Math.exp((-2 * Math.PI * fc) / SR);
    y1 = (1 - a) * b[i] + a * y1;
    y2 = (1 - a) * y1 + a * y2;
    const amp = Math.min(1, t / 0.004) * Math.min(1, (len - t) / 0.03);
    out[i] = y2 * amp;
  }
  return out;
}
/** FM electric piano. */
function epiano(midi, len = 1.6, vel = 1) {
  const f = mtof(midi);
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const idx = 1.6 * vel * Math.exp(-t * 3.2);
    const mod = Math.sin(2 * Math.PI * f * t) * idx;
    const amp = Math.min(1, t / 0.003) * Math.exp(-t * 1.6) * Math.min(1, (len - t) / 0.08);
    b[i] = Math.sin(2 * Math.PI * f * t + mod) * amp + Math.sin(2 * Math.PI * f * 2 * t) * 0.08 * amp * Math.exp(-t * 6);
  }
  return b;
}
function pad(midis, len, cutoff = 1800) {
  const n = Math.floor(len * SR);
  const b = new Float32Array(n);
  for (const m of midis) {
    const s = saw(m, len, cutoff, 999, 0.08);
    for (let i = 0; i < n; i++) b[i] += s[i] / midis.length;
  }
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    b[i] *= Math.min(1, t / 0.25) * Math.min(1, (len - t) / 0.3);
  }
  return b;
}

/** Schroeder reverb on a stereo bus (in place, wet amount). */
function reverb(bus, wet = 0.2, size = 1) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size));
  const aps = [225, 556];
  for (const [ch, spread] of [
    [bus.L, 0],
    [bus.R, 23],
  ]) {
    const n = ch.length;
    const out = new Float32Array(n);
    for (const d0 of combs) {
      const d = d0 + spread;
      const buf = new Float32Array(d);
      let k = 0,
        lp = 0;
      // run twice around the loop so the tail wraps into the start
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n; i++) {
          const y = buf[k];
          lp = y * 0.7 + lp * 0.3;
          buf[k] = ch[i] + lp * 0.8;
          if (pass === 1) out[i] += y / combs.length;
          k = (k + 1) % d;
        }
      }
    }
    for (const d0 of aps) {
      const d = d0 + spread;
      const buf = new Float32Array(d);
      let k = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[k];
        const x = out[i];
        buf[k] = x + y * 0.5;
        out[i] = y - x * 0.5;
        k = (k + 1) % d;
      }
    }
    for (let i = 0; i < n; i++) ch[i] += out[i] * wet;
  }
}

function mixdown(buses, gains) {
  const n = buses[0].n;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  buses.forEach((b, k) => {
    for (let i = 0; i < n; i++) {
      L[i] += b.L[i] * gains[k];
      R[i] += b.R[i] * gains[k];
    }
  });
  return { L, R };
}

/** Sidechain: duck a bus on every beat. */
function duck(bus, beat, depth = 0.6) {
  for (let i = 0; i < bus.n; i++) {
    const ph = ((i / SR) % beat) / beat;
    const g = 1 - depth * Math.exp(-ph * 9);
    bus.L[i] *= g;
    bus.R[i] *= g;
  }
}

function writeTrack(name, { L, R }) {
  // soft limit + normalise
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const pre = 1.6 / peak;
  const data = new Int16Array(L.length * 2);
  let p2 = 0;
  const lim = (x) => Math.tanh(x * pre);
  for (let i = 0; i < L.length; i++) p2 = Math.max(p2, Math.abs(lim(L[i])), Math.abs(lim(R[i])));
  const g = 0.89 / p2; // about -1 dBFS
  for (let i = 0; i < L.length; i++) {
    data[i * 2] = Math.round(lim(L[i]) * g * 32767);
    data[i * 2 + 1] = Math.round(lim(R[i]) * g * 32767);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.byteLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.byteLength, 40);
  const wav = join(OUT, `${name}.wav`);
  writeFileSync(wav, Buffer.concat([header, Buffer.from(data.buffer)]));
  // same loudness for every track: -14 LUFS, peaks under -1.5 dBTP
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', String(SR), '-c:a', 'libmp3lame', '-b:a', '128k', join(OUT, `${name}.mp3`)]);
  rmSync(wav);
  console.log('wrote', name, (L.length / SR).toFixed(2), 's');
}

/* ───────── 1. BOZOR: frame drum, plucked strings, a Hijaz-flavoured riff ───────── */
function bozor() {
  seed = 11;
  const bpm = 104;
  const beat = 60 / bpm;
  const bars = 8;
  const len = bars * 4 * beat;
  const drums = new Bus(len);
  const bass = new Bus(len);
  const lead = new Bus(len);
  const s16 = beat / 4;
  for (let bar = 0; bar < bars; bar++) {
    const t = bar * 4 * beat;
    // doira: dum . . tak | . tak dum . | dum . . tak | . tak tak tak
    const pat = ['D', '', '', 'T', '', 'T', 'D', '', 'D', '', '', 'T', '', 'T', 't', 'T'];
    pat.forEach((p, i) => {
      if (!p) return;
      const swing = i % 2 ? s16 * 0.12 : 0;
      drums.add(t + i * s16 + swing, doira(p === 'D' ? 'dum' : 'tak'), p === 't' ? 0.35 : p === 'T' ? 0.55 : 0.9, p === 'D' ? 0 : 0.25);
    });
    drums.add(t, kick(0.38, 120, 48, 0.4), 0.55);
    drums.add(t + 2 * beat, kick(0.38, 120, 48, 0.4), 0.45);
    for (let i = 0; i < 8; i++) drums.add(t + i * 2 * s16 + s16 * 2 * 0.5, hat(0.035, 8000), 0.12, -0.3);
    // bass: D ostinato with a turn to C at the end of every 2nd bar
    const root = bar % 2 === 1 ? [38, 38, 36, 36] : [38, 38, 38, 45];
    root.forEach((m, i) => bass.add(t + i * beat, saw(m, beat * 0.9, 900, 0.12), 0.5));
  }
  // riff in D Hijaz (D Eb F# G A Bb C), two 2-bar phrases, the second answering
  const A = [
    [0, 62, 2], [2, 63, 1], [3, 66, 1], [4, 67, 2], [6, 69, 2],
    [8, 70, 1], [9, 69, 1], [10, 67, 1], [11, 66, 1], [12, 67, 2], [14, 66, 1], [15, 63, 1],
    [16, 62, 4], [20, 69, 2], [22, 70, 2], [24, 69, 1], [25, 67, 1], [26, 66, 2], [28, 63, 2], [30, 62, 2],
  ];
  const B = [
    [0, 74, 2], [2, 72, 1], [3, 70, 1], [4, 69, 2], [6, 67, 2],
    [8, 66, 1], [9, 67, 1], [10, 69, 2], [12, 70, 1], [13, 69, 1], [14, 67, 2],
    [16, 66, 2], [18, 63, 2], [20, 66, 1], [21, 67, 1], [22, 66, 1], [23, 63, 1], [24, 62, 6],
  ];
  const phrase = (notes, at, oct = 0) =>
    notes.forEach(([st, m, d]) => {
      const tt = at + st * s16 * 2; // 8th notes
      lead.add(tt, pluck(m + oct, Math.max(0.4, d * beat * 0.6), 0.85, 0.995), 0.42, 0.15);
      // tremolo pick on long notes, like a dutar
      if (d >= 2) lead.add(tt + s16, pluck(m + oct, 0.3, 0.3, 0.993), 0.18, 0.15);
    });
  phrase(A, 0);
  phrase(B, 4 * 4 * beat);
  // drone fifth under everything
  for (let bar = 0; bar < bars; bar += 2) lead.add(bar * 4 * beat, pad([50, 57], 8 * beat, 900), 0.16, -0.2);
  reverb(lead, 0.28, 1.1);
  reverb(drums, 0.12, 0.8);
  return mixdown([drums, bass, lead], [0.85, 0.38, 1.05]);
}

/* ───────── 2. NEON: four-on-the-floor synth pop ───────── */
function neon() {
  seed = 23;
  const bpm = 118;
  const beat = 60 / bpm;
  const bars = 8;
  const len = bars * 4 * beat;
  const drums = new Bus(len);
  const bass = new Bus(len);
  const syn = new Bus(len);
  const chords = [
    [57, 60, 64, 67], // Am7
    [53, 57, 60, 64], // Fmaj7
    [48, 52, 55, 59], // Cmaj7
    [55, 59, 62, 65], // G7
  ];
  for (let bar = 0; bar < bars; bar++) {
    const t = bar * 4 * beat;
    const ch = chords[bar % 4];
    for (let i = 0; i < 4; i++) {
      drums.add(t + i * beat, kick(0.36, 150, 44, 1), 1);
      drums.add(t + i * beat + beat / 2, hat(0.12, 6500), 0.22, 0.2);
      drums.add(t + i * beat + beat / 4, hat(0.03, 9000), 0.08, -0.25);
      drums.add(t + i * beat + (3 * beat) / 4, hat(0.03, 9000), 0.08, -0.25);
    }
    drums.add(t + beat, clap(), 0.5);
    drums.add(t + 3 * beat, clap(), 0.5);
    for (let i = 0; i < 8; i++) bass.add(t + i * (beat / 2) + beat / 4, saw(ch[0] - 24 + (i === 7 ? 12 : 0), beat * 0.4, 1400, 0.08), 0.5);
    syn.add(t, pad(ch, 4 * beat, 2200), 0.5);
    // 16th arp, up and down
    const arp = [0, 1, 2, 3, 2, 1, 2, 3];
    for (let i = 0; i < 16; i++) syn.add(t + i * (beat / 4), pluck(ch[arp[i % 8]] + 12, 0.25, 0.8, 0.99), 0.2, i % 2 ? 0.35 : -0.35);
  }
  duck(syn, beat, 0.65);
  duck(bass, beat, 0.5);
  reverb(syn, 0.22, 1.2);
  return mixdown([drums, bass, syn], [0.75, 0.6, 0.75]);
}

/* ───────── 3. KECH: slow, warm, dusty keys ───────── */
function kech() {
  seed = 37;
  const bpm = 84;
  const beat = 60 / bpm;
  const bars = 6;
  const len = bars * 4 * beat;
  const drums = new Bus(len);
  const bass = new Bus(len);
  const keys = new Bus(len);
  const dust = new Bus(len);
  const prog = [
    [50, 53, 57, 60, 64], // Dm9
    [43, 53, 57, 59, 64], // G13
    [48, 52, 55, 59, 62], // Cmaj9
    [45, 55, 58, 61, 65], // A7(b9)
  ];
  const sw = (beat / 4) * 0.22; // swing
  for (let bar = 0; bar < bars; bar++) {
    const t = bar * 4 * beat;
    const ch = prog[bar % 4];
    drums.add(t, kick(0.5, 100, 42, 0.3), 0.8);
    drums.add(t + 2.5 * beat + sw, kick(0.5, 100, 42, 0.3), 0.55);
    drums.add(t + beat, snare(0.25, 180), 0.45);
    drums.add(t + 3 * beat, snare(0.25, 180), 0.45);
    for (let i = 0; i < 8; i++) drums.add(t + i * (beat / 2) + (i % 2 ? sw : 0), hat(0.04, 5500), i % 2 ? 0.07 : 0.11, 0.3);
    bass.add(t, saw(ch[0] - 12, 1.8 * beat, 380, 0.4), 0.7);
    bass.add(t + 2.5 * beat + sw, saw(ch[0] - 12, 1.3 * beat, 380, 0.4), 0.55);
    // keys: chord, then a soft re-strike
    ch.slice(1).forEach((m, i) => keys.add(t + i * 0.012, epiano(m, 3.4 * beat, 0.9), 0.28, (i - 2) * 0.15));
    ch.slice(2).forEach((m, i) => keys.add(t + 2.5 * beat + sw + i * 0.01, epiano(m + 12, 1.2 * beat, 0.5), 0.1, 0.2));
  }
  // vinyl dust: sparse clicks over a low hiss
  const hiss = new Float32Array(Math.floor(len * SR));
  for (let i = 0; i < hiss.length; i++) hiss[i] = noise() * 0.005;
  onePoleLP(hiss, 3500);
  dust.add(0, hiss, 1);
  for (let k = 0; k < len * 5; k++) {
    const c = new Float32Array(60).map((_, i) => noise() * Math.exp(-i / 8));
    dust.add(rnd() * len, onePoleHP(c, 1500), 0.08 + rnd() * 0.12, rnd() * 2 - 1);
  }
  reverb(keys, 0.3, 1.3);
  const mix = mixdown([drums, bass, keys, dust], [0.7, 0.6, 1, 1]);
  onePoleLP(mix.L, 9000);
  onePoleLP(mix.R, 9000);
  return mix;
}

writeTrack('bozor', bozor());
writeTrack('neon', neon());
writeTrack('kech', kech());
