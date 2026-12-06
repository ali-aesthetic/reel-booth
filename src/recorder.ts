/** Pick the best format this browser can record. MP4 first: it posts to Instagram on iPhone and Android. */
export function pickMime(withAudio: boolean): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const mp4 = withAudio
    ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4']
    : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
  const webm = withAudio
    ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  for (const m of [...mp4, ...webm]) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      /* keep trying */
    }
  }
  return '';
}

export class ReelRecorder {
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  mime = '';

  start(stream: MediaStream) {
    const withAudio = stream.getAudioTracks().length > 0;
    this.mime = pickMime(withAudio);
    this.chunks = [];
    const opts: MediaRecorderOptions = { videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 };
    if (this.mime) opts.mimeType = this.mime;
    try {
      this.rec = new MediaRecorder(stream, opts);
    } catch {
      this.rec = new MediaRecorder(stream);
      this.mime = this.rec.mimeType;
    }
    this.rec.ondataavailable = (e) => {
      if (e.data && e.data.size) this.chunks.push(e.data);
    };
    this.rec.start(250);
  }

  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      const r = this.rec;
      if (!r || r.state === 'inactive') {
        resolve(new Blob(this.chunks, { type: this.baseType() }));
        return;
      }
      r.onstop = () => resolve(new Blob(this.chunks, { type: this.baseType() }));
      r.stop();
    });
  }

  baseType() {
    const m = this.rec?.mimeType || this.mime || 'video/webm';
    return m.split(';')[0];
  }
}
