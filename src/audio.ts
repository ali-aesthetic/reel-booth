import { music, musicLevel, type MusicId } from './brand.config';

/** ?mute=1 silences the speakers (for testing). The recording mix is not affected. */
export const SPEAKERS_MUTED = new URLSearchParams(location.search).get('mute') === '1';

type AC = typeof AudioContext;
let ctx: AudioContext | null = null;
let out: GainNode | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor: AC | undefined = window.AudioContext || (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    out = ctx.createGain();
    out.gain.value = SPEAKERS_MUTED ? 0 : 1;
    out.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from inside a tap. iPhones only start audio after a user gesture. */
export function unlockAudio() {
  const c = audio();
  if (!c || !out) return;
  if (c.state === 'suspended') void c.resume().catch(() => {});
  try {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(out);
    s.start(0);
  } catch {
    /* ignore */
  }
}

/* ───────── music files ───────── */
const buffers = new Map<MusicId, Promise<AudioBuffer | null>>();

export function loadMusic(id: MusicId): Promise<AudioBuffer | null> {
  const item = music.find((m) => m.id === id);
  const c = audio();
  if (!item?.file || !c) return Promise.resolve(null);
  let p = buffers.get(id);
  if (!p) {
    p = fetch(item.file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then(
        (ab) =>
          new Promise<AudioBuffer>((res, rej) => {
            // callback form: older Safari has no promise version; newer browsers also return a promise
            const maybe = c.decodeAudioData(ab, res, rej) as Promise<AudioBuffer> | undefined;
            maybe?.catch?.(() => {});
          }),
      )
      .catch(() => {
        buffers.delete(id);
        return null;
      });
    buffers.set(id, p);
  }
  return p;
}

/* ───────── short listen on the home screen ───────── */
let previewSrc: AudioBufferSourceNode | null = null;
let previewGain: GainNode | null = null;
let previewTimer = 0;

export function stopPreview() {
  clearTimeout(previewTimer);
  if (previewSrc && previewGain && ctx) {
    const now = ctx.currentTime;
    previewGain.gain.cancelScheduledValues(now);
    previewGain.gain.setValueAtTime(previewGain.gain.value, now);
    previewGain.gain.linearRampToValueAtTime(0, now + 0.25);
    const s = previewSrc;
    setTimeout(() => s.stop(), 300);
  }
  previewSrc = null;
  previewGain = null;
}

/** Plays the first seconds of a track through the speaker. Resolves when it ends. */
export async function previewMusic(id: MusicId, seconds = 6, onEnd?: () => void) {
  stopPreview();
  const c = audio();
  if (!c || !out) return;
  const buf = await loadMusic(id);
  if (!buf) return;
  const src = c.createBufferSource();
  const g = c.createGain();
  src.buffer = buf;
  src.connect(g).connect(out);
  const now = c.currentTime;
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(0.8, now + 0.15);
  g.gain.setValueAtTime(0.8, now + seconds - 0.6);
  g.gain.linearRampToValueAtTime(0, now + seconds);
  src.start(now);
  src.stop(now + seconds + 0.05);
  previewSrc = src;
  previewGain = g;
  previewTimer = window.setTimeout(() => {
    if (previewSrc === src) {
      previewSrc = null;
      onEnd?.();
    }
  }, seconds * 1000);
}

/* ───────── countdown ticks ───────── */
export function tick(go = false) {
  const c = audio();
  if (!c || !out || c.state !== 'running') return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(go ? 1320 : 880, now);
  if (go) o.frequency.exponentialRampToValueAtTime(1760, now + 0.08);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(go ? 0.22 : 0.16, now + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, now + (go ? 0.28 : 0.12));
  o.connect(g).connect(out);
  o.start(now);
  o.stop(now + 0.3);
}

/* ───────── recording mix: voice + music, never to the speaker ───────── */
export class Mix {
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private mic: MediaStreamAudioSourceNode | null = null;
  track: MediaStreamTrack | null = null;

  /** Returns the audio track to record, or null if there is nothing to record. */
  start(micStream: MediaStream | null, buf: AudioBuffer | null): MediaStreamTrack | null {
    const micTrack = micStream?.getAudioTracks()[0] ?? null;
    const c = audio();
    if (!c || !buf) {
      // no music: record the mic as it is
      this.track = micTrack;
      return micTrack;
    }
    try {
      const dest = c.createMediaStreamDestination();
      if (micTrack) {
        this.mic = c.createMediaStreamSource(new MediaStream([micTrack]));
        this.mic.connect(dest);
      }
      this.src = c.createBufferSource();
      this.src.buffer = buf;
      this.src.loop = true;
      this.gain = c.createGain();
      const now = c.currentTime;
      this.gain.gain.setValueAtTime(0, now);
      this.gain.gain.linearRampToValueAtTime(musicLevel, now + 0.35);
      this.src.connect(this.gain).connect(dest);
      this.src.start(now);
      this.track = dest.stream.getAudioTracks()[0] ?? micTrack;
    } catch {
      this.track = micTrack;
    }
    return this.track;
  }

  fadeOut(sec: number) {
    if (!this.gain || !ctx) return;
    const now = ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(0, now + sec);
  }

  stop() {
    try {
      this.src?.stop();
    } catch {
      /* already stopped */
    }
    this.src?.disconnect();
    this.gain?.disconnect();
    this.mic?.disconnect();
    this.src = this.gain = this.mic = null;
  }
}
