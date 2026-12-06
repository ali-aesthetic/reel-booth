import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/dela-gothic-one/latin-ext-400.css';
import '@fontsource/dela-gothic-one/cyrillic-400.css';
import '@fontsource/onest/400.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './style.css';
import QRCode from 'qrcode';
import {
  brand,
  captions,
  defaultMusic,
  music,
  templates,
  texts,
  type Lang,
  type MusicId,
  type TemplateId,
  type TextKey,
} from './brand.config';
import { drawTemplate, OUTRO_SECONDS, type Frame } from './templates';
import { createDemoSource } from './demoSource';
import { ReelRecorder } from './recorder';
import { loadMusic, Mix, previewMusic, SPEAKERS_MUTED, stopPreview, tick, unlockAudio } from './audio';

/* ───────── helpers ───────── */
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll(sel)) as T[];
const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};
const newTicket = () => String(Math.floor(100 + Math.random() * 9800)).padStart(4, '0');
const mmss = (s: number) => `00:${String(Math.floor(s)).padStart(2, '0')}`;
const params = new URLSearchParams(location.search);
const buzz = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* not supported (iPhone) */
  }
};
const ua = navigator.userAgent;
const isIOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);

/* ───────── state ───────── */
type Phase = 'home' | 'starting' | 'ready' | 'countdown' | 'recording' | 'outro' | 'making' | 'preview';

function detectLang(): Lang {
  const q = params.get('lang') as Lang | null;
  if (q && brand.langs.includes(q)) return q;
  const saved = store.get('booth-lang') as Lang | null;
  if (saved && brand.langs.includes(saved)) return saved;
  const n = (navigator.language || '').toLowerCase();
  if (n.startsWith('ru')) return 'ru';
  if (n.startsWith('uz')) return 'uz';
  return brand.defaultLang;
}

const state = {
  lang: detectLang(),
  tpl: (store.get('booth-tpl') as TemplateId) || templates[0].id,
  music: (store.get('booth-music') as MusicId) || defaultMusic,
  caption: (store.get('booth-name') || '').slice(0, 22),
  phase: 'home' as Phase,
  demo: params.get('demo') === '1',
  facing: 'user' as 'user' | 'environment',
  stream: null as MediaStream | null,
  recStart: 0,
  outroStart: 0,
  ticket: newTicket(),
  blob: null as Blob | null,
  url: '',
  file: null as File | null,
  lowLight: 0,
  app: 'ig' as 'ig' | 'tt' | 'tg',
};
if (!templates.some((t) => t.id === state.tpl)) state.tpl = templates[0].id;
if (!music.some((m) => m.id === state.music)) state.music = defaultMusic;

const isDesktop = () => !matchMedia('(pointer: coarse)').matches && window.innerWidth >= 900;
let deskPhone = false;

/* ───────── DOM ───────── */
const el = {
  desk: $('#desk'),
  phone: $('#phone'),
  home: $('#home'),
  booth: $('#booth'),
  preview: $('#preview'),
  stage: $<HTMLCanvasElement>('#stage'),
  picker: $('.picker'),
  tracks: $('.js-tracks'),
  name: $<HTMLInputElement>('.js-name'),
  rec: $<HTMLButtonElement>('.js-rec'),
  prog: $<SVGCircleElement>('.rec-prog'),
  minTick: $<SVGLineElement>('.rec-min'),
  count: $('.js-count'),
  countN: $('.js-count-n'),
  flash: $('.js-flash'),
  hint: $('.js-hint'),
  timer: $('.js-timer'),
  tplName: $('.js-tpl-name'),
  demoBadge: $('.js-demo-badge'),
  perm: $('.js-perm'),
  permTitle: $('.js-perm-title'),
  permBody: $('.js-perm-body'),
  making: $('.js-making'),
  video: $<HTMLVideoElement>('.js-video'),
  sound: $<HTMLButtonElement>('.js-sound'),
  sheet: $('.js-sheet'),
  sheetBack: $('.js-sheet-back'),
  share: $<HTMLButtonElement>('.js-share'),
  save: $<HTMLAnchorElement>('.js-save'),
  noShare: $('.js-noshare'),
  format: $('.js-format'),
  capText: $('.js-cap-text'),
  copy: $<HTMLButtonElement>('.js-copy'),
  copyLabel: $('.js-copy-label'),
  steps: $('.js-steps'),
  toast: $('.js-toast'),
  deskCanvas: $<HTMLCanvasElement>('#deskCanvas'),
  deskCap: $('.js-desk-cap'),
  deskBack: $('.js-desk-back'),
};
const stageCtx = el.stage.getContext('2d')!;
const camVideo = document.createElement('video');
camVideo.playsInline = true;
camVideo.muted = true;
camVideo.setAttribute('playsinline', '');
camVideo.setAttribute('webkit-playsinline', '');

const demoSrc = createDemoSource();
let logoImg: HTMLImageElement | null = null;
if (brand.logo) {
  logoImg = new Image();
  logoImg.src = brand.logo;
}

const RING = 2 * Math.PI * 46;
el.prog.style.strokeDasharray = `${RING}`;
el.prog.style.strokeDashoffset = `${RING}`;
const minAngle = (brand.minSeconds / brand.maxSeconds) * 360;
el.minTick.setAttribute('transform', `rotate(${minAngle} 50 50)`);

/* ───────── text ───────── */
const tx = (k: TextKey) => texts[state.lang][k];

function applyText() {
  document.documentElement.lang = state.lang;
  $$('[data-t]').forEach((n) => (n.textContent = tx(n.dataset.t as TextKey)));
  $$('[data-aria]').forEach((n) => n.setAttribute('aria-label', tx(n.dataset.aria as TextKey)));
  $$('.js-date').forEach((n) => (n.textContent = brand.date));
  applyTicket();
  $$('.brand-word').forEach((n) => (n.textContent = brand.title));
  const heroB = tx('heroB').replace(/(\d+)/, '<b>$1</b>');
  $$('.js-heroB').forEach((n) => (n.innerHTML = heroB));
  $('.desk-strip-text').textContent = `${brand.ticker} — ${brand.tagline[state.lang]} — ${brand.date} — `.repeat(8);
  $$('.langs').forEach((g) => {
    g.innerHTML = brand.langs
      .map(
        (l) =>
          `<button type="button" class="lang${l === state.lang ? ' on' : ''}" data-lang="${l}" aria-pressed="${l === state.lang}">${l.toUpperCase()}</button>`,
      )
      .join('');
  });
  el.name.placeholder = tx('namePh');
  $('.js-pick-count').textContent = String(templates.length);
  renderPicker();
  renderTracks();
  renderSteps();
  el.tplName.textContent = tplName(state.tpl);
  updateHint();
  document.title = `${brand.title} · ${tx('kicker')}`;
}

const tplName = (id: TemplateId) => templates.find((t) => t.id === id)!.name[state.lang];

/* ───────── template picker ───────── */
const thumbs: { id: TemplateId; ctx: CanvasRenderingContext2D; c: HTMLCanvasElement; el: HTMLElement }[] = [];
const thumbsVisible = new Set<TemplateId>();
const io =
  'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          const id = (e.target as HTMLElement).dataset.id as TemplateId;
          if (e.isIntersecting) thumbsVisible.add(id);
          else thumbsVisible.delete(id);
        });
      })
    : null;

function renderPicker() {
  if (!thumbs.length) {
    templates.forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.setAttribute('role', 'radio');
      b.dataset.id = t.id;
      const c = document.createElement('canvas');
      c.width = 270;
      c.height = 480;
      b.appendChild(c);
      const lab = document.createElement('span');
      lab.className = 'card-label';
      lab.innerHTML = `<i>0${i + 1}</i><span></span>`;
      b.appendChild(lab);
      b.addEventListener('click', () => selectTpl(t.id));
      el.picker.appendChild(b);
      thumbs.push({ id: t.id, ctx: c.getContext('2d')!, c, el: b });
      if (io) io.observe(b);
      else thumbsVisible.add(t.id);
    });
  }
  $$('.card', el.picker).forEach((b) => {
    const id = b.dataset.id as TemplateId;
    const on = id === state.tpl;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    $('.card-label span', b).textContent = tplName(id);
  });
}

function selectTpl(id: TemplateId) {
  state.tpl = id;
  store.set('booth-tpl', id);
  renderPicker();
  el.tplName.textContent = tplName(id);
}

/* ───────── music picker ───────── */
let previewing: MusicId | null = null;

function renderTracks() {
  el.tracks.innerHTML = music
    .map((m) => {
      const on = m.id === state.music;
      const eq = m.file ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' : '';
      return `<button type="button" role="radio" class="track${on ? ' on' : ''}${previewing === m.id ? ' playing' : ''}" data-music="${m.id}" aria-checked="${on}">${eq}<span>${m.name[state.lang]}</span></button>`;
    })
    .join('');
}

function selectMusic(id: MusicId) {
  unlockAudio();
  const again = state.music === id;
  state.music = id;
  store.set('booth-music', id);
  if (id === 'none' || (again && previewing === id)) {
    stopPreview();
    previewing = null;
  } else {
    previewing = id;
    void previewMusic(id, 6, () => {
      previewing = null;
      renderTracks();
    });
  }
  renderTracks();
}

/* ───────── screens ───────── */
function show(screen: 'home' | 'booth' | 'preview') {
  el.home.hidden = screen !== 'home';
  el.booth.hidden = screen !== 'booth';
  el.preview.hidden = screen !== 'preview';
  if (screen !== 'home') {
    stopPreview();
    previewing = null;
  }
}

function layout() {
  const desk = isDesktop();
  document.body.classList.toggle('is-desk', desk);
  document.body.classList.toggle('desk-phone', desk && deskPhone);
  el.desk.hidden = !desk || deskPhone;
  el.phone.hidden = desk && !deskPhone;
  el.deskBack.hidden = !(desk && deskPhone);
}

/* ───────── camera ───────── */
async function startCamera(): Promise<boolean> {
  stopCamera();
  if (state.demo) return true;
  if (!navigator.mediaDevices?.getUserMedia) {
    showPerm('error');
    return false;
  }
  try {
    const video: MediaTrackConstraints = {
      facingMode: state.facing,
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 },
    };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      if ((e as DOMException).name === 'NotAllowedError') throw e;
      // no mic or the mic is busy: film without sound
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    }
    state.stream = stream;
    stream.getVideoTracks()[0]?.addEventListener('ended', onTrackEnded);
    camVideo.srcObject = stream;
    await camVideo.play().catch(() => {});
    el.perm.hidden = true;
    return true;
  } catch (e) {
    const name = (e as DOMException).name;
    showPerm(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
    return false;
  }
}

function stopCamera() {
  state.stream?.getTracks().forEach((t) => {
    t.removeEventListener('ended', onTrackEnded);
    t.stop();
  });
  state.stream = null;
  camVideo.srcObject = null;
  state.lowLight = 0;
}

function onTrackEnded() {
  // the phone took the camera away (call, another app, lock screen)
  if (state.phase === 'recording' || state.phase === 'countdown' || state.phase === 'outro') abortTake();
  if (!el.booth.hidden && !state.demo) {
    stopCamera();
    showPerm('error');
  }
}

function showPerm(kind: 'denied' | 'error') {
  el.permTitle.textContent = kind === 'denied' ? tx('deniedTitle') : tx('camError');
  el.permBody.textContent =
    kind === 'denied' ? (isIOS ? tx('deniedIos') : isAndroid ? tx('deniedAndroid') : tx('deniedBody')) : tx('deniedBody');
  el.perm.hidden = false;
}

/* keep the screen awake while the booth is open */
let wakeLock: { release: () => Promise<void> } | null = null;
async function keepAwake(on: boolean) {
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } })
    .wakeLock;
  try {
    if (on && wl && !wakeLock) wakeLock = await wl.request('screen');
    if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}

async function enterBooth() {
  unlockAudio();
  state.phase = 'starting';
  show('booth');
  el.demoBadge.hidden = !state.demo;
  el.tplName.textContent = tplName(state.tpl);
  resetRecUi();
  updateHint();
  void loadMusic(state.music);
  void keepAwake(true);
  const ok = await startCamera();
  if (ok) state.phase = 'ready';
  updateHint();
}

function useDemo() {
  state.demo = true;
  el.perm.hidden = true;
  el.demoBadge.hidden = false;
  stopCamera();
  state.phase = 'ready';
  updateHint();
}

/* ───────── low light check ───────── */
const probe = document.createElement('canvas');
probe.width = 24;
probe.height = 32;
const probeCtx = probe.getContext('2d', { willReadFrequently: true })!;
let lastProbe = 0;

function checkLight(now: number) {
  if (now - lastProbe < 700 || state.demo || !state.stream || !camVideo.videoWidth) return;
  lastProbe = now;
  try {
    probeCtx.drawImage(camVideo, 0, 0, probe.width, probe.height);
    const d = probeCtx.getImageData(0, 0, probe.width, probe.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const luma = sum / (d.length / 4) / 255;
    // lift the shadows smoothly from luma 0.28 down to 0.1
    const target = Math.max(0, Math.min(1, (0.28 - luma) / 0.18));
    state.lowLight += (target - state.lowLight) * 0.5;
    if (state.phase === 'ready') updateHint();
  } catch {
    /* frame not ready */
  }
}

/* ───────── recording ───────── */
const recorder = new ReelRecorder();
const mix = new Mix();
let countTimer = 0;

function updateHint() {
  let h = '';
  if (state.phase === 'ready') h = state.lowLight > 0.35 ? tx('lowLight') : tx('hint');
  else if (state.phase === 'recording') {
    const rec = (performance.now() - state.recStart) / 1000;
    h = rec < brand.minSeconds ? tx('min') : tx('stopHint');
  }
  el.hint.textContent = h;
  el.hint.classList.toggle('warn', state.phase === 'ready' && state.lowLight > 0.35);
  el.booth.dataset.phase = state.phase;
}

function resetRecUi() {
  el.prog.style.strokeDashoffset = `${RING}`;
  el.timer.innerHTML = `${mmss(0)} <span>/ ${mmss(brand.maxSeconds)}</span>`;
  el.countN.textContent = '';
  el.count.classList.remove('go');
  el.making.hidden = true;
  el.rec.classList.remove('can-stop');
}

function onRecTap() {
  unlockAudio();
  if (state.phase === 'ready') return countdown();
  if (state.phase === 'countdown') return cancelCountdown();
  if (state.phase === 'recording') {
    const rec = (performance.now() - state.recStart) / 1000;
    if (rec < brand.minSeconds) {
      el.hint.classList.remove('nudge');
      void el.hint.offsetWidth;
      el.hint.classList.add('nudge');
      buzz([20, 40, 20]);
      return;
    }
    beginOutro();
  }
}

const COUNT_MS = 850;
function countdown() {
  state.phase = 'countdown';
  updateHint();
  void loadMusic(state.music);
  let n = 3;
  const step = () => {
    if (state.phase !== 'countdown') return;
    if (n === 0) {
      el.countN.textContent = '';
      el.count.classList.remove('go');
      el.flash.classList.remove('on');
      void el.flash.offsetWidth;
      el.flash.classList.add('on');
      tick(true);
      buzz(60);
      void startRecording();
      return;
    }
    el.countN.textContent = String(n);
    el.count.classList.remove('go');
    void el.count.offsetWidth;
    el.count.classList.add('go');
    tick(false);
    buzz(25);
    n--;
    countTimer = window.setTimeout(step, COUNT_MS);
  };
  step();
}

function cancelCountdown() {
  clearTimeout(countTimer);
  state.phase = 'ready';
  el.countN.textContent = '';
  el.count.classList.remove('go');
  updateHint();
}

async function startRecording() {
  const buf = state.music === 'none' ? null : await Promise.race([loadMusic(state.music), new Promise<null>((r) => setTimeout(() => r(null), 400))]);
  if (state.phase !== 'countdown') return;
  const vstream = el.stage.captureStream(30);
  const tracks: MediaStreamTrack[] = [...vstream.getVideoTracks()];
  const audioTrack = mix.start(state.demo ? null : state.stream, buf);
  if (audioTrack) tracks.push(audioTrack);
  recorder.start(new MediaStream(tracks));
  state.recStart = performance.now();
  state.phase = 'recording';
  updateHint();
}

function beginOutro() {
  state.phase = 'outro';
  state.outroStart = performance.now();
  mix.fadeOut(OUTRO_SECONDS * 0.9);
  buzz(30);
  updateHint();
}

/** Stop a take without keeping it (app went to the background, camera lost). */
function abortTake() {
  clearTimeout(countTimer);
  if (state.phase === 'recording' || state.phase === 'outro') void recorder.stop();
  mix.stop();
  state.phase = 'ready';
  resetRecUi();
  updateHint();
}

async function finishRecording() {
  state.phase = 'making';
  updateHint();
  // keep the last frame on screen as a poster, so the handoff has no black flash
  let poster = '';
  try {
    poster = el.stage.toDataURL('image/jpeg', 0.75);
  } catch {
    /* tainted canvas cannot happen here, but be safe */
  }
  const slow = window.setTimeout(() => (el.making.hidden = false), 350);
  const blob = await recorder.stop();
  mix.stop();
  clearTimeout(slow);
  if (state.url) URL.revokeObjectURL(state.url);
  state.blob = blob;
  state.url = URL.createObjectURL(blob);
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `${brand.fileName}-${state.ticket}.${ext}`;
  state.file = new File([blob], name, { type: blob.type || `video/${ext}` });
  el.save.href = state.url;
  el.save.download = name;
  $$('.js-size').forEach((n) => (n.textContent = `${ext.toUpperCase()} · ${(blob.size / 1e6).toFixed(1)} MB`));
  el.format.hidden = ext === 'mp4';
  el.capText.textContent = captionText();
  if (poster) el.video.poster = poster;
  el.video.src = state.url;
  el.video.muted = true;
  setSound(false);
  el.making.hidden = true;
  state.phase = 'preview';
  show('preview');
  el.preview.classList.remove('enter');
  void el.preview.offsetWidth;
  el.preview.classList.add('enter');
  buzz([15, 60, 15]);
  el.video.play().catch(() => {});
}

function applyTicket() {
  $$('.js-ticket').forEach((n) => (n.textContent = state.ticket));
}

/* ───────── preview + share ───────── */
function setSound(on: boolean) {
  el.video.muted = !on || SPEAKERS_MUTED;
  el.sound.setAttribute('aria-pressed', String(on));
  el.sound.classList.toggle('on', on);
  if (on) el.video.play().catch(() => {});
}

function captionText() {
  return captions[state.lang].replace('{no}', state.ticket).replace('{hashtag}', brand.hashtag).trim();
}

function canShareFile() {
  if (!state.file || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [state.file] });
  } catch {
    return false;
  }
}

function renderSteps() {
  const share = canShareFile();
  const first: Record<typeof state.app, [TextKey, TextKey]> = {
    ig: ['igShare', 'igSave'],
    tt: ['ttShare', 'ttSave'],
    tg: ['tgShare', 'tgSave'],
  };
  const items = [tx(first[state.app][share ? 0 : 1]), tx('pasteCaption'), tx('publish')];
  el.steps.innerHTML = items.map((s) => `<li>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</li>`).join('');
  $$('.how-tabs button').forEach((b) => {
    const on = b.dataset.app === state.app;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
}

function openSheet() {
  const can = canShareFile();
  el.share.hidden = !can;
  el.noShare.hidden = can;
  el.sheet.classList.toggle('no-share', !can);
  el.capText.textContent = captionText();
  renderSteps();
  el.sheet.hidden = false;
  el.sheetBack.hidden = false;
  requestAnimationFrame(() => {
    el.sheet.classList.add('up');
    el.sheetBack.classList.add('up');
  });
}

function closeSheet() {
  el.sheet.classList.remove('up');
  el.sheetBack.classList.remove('up');
  setTimeout(() => {
    el.sheet.hidden = true;
    el.sheetBack.hidden = true;
  }, 240);
}

function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => legacyCopy(text),
    );
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text: string) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

let copyTimer = 0;
async function onCopy() {
  const ok = await copyText(captionText());
  if (!ok) return;
  el.copy.classList.add('done');
  el.copyLabel.textContent = tx('copied');
  buzz(15);
  clearTimeout(copyTimer);
  copyTimer = window.setTimeout(() => {
    el.copy.classList.remove('done');
    el.copyLabel.textContent = tx('copyCaption');
  }, 2000);
}

function doShare() {
  if (!state.file) return;
  // copy the caption first (not awaited: the share sheet must open inside this tap)
  void copyText(captionText()).then((ok) => ok && toast(tx('sharedCopied')));
  navigator.share({ files: [state.file] }).catch((e: DOMException) => {
    if (e.name !== 'AbortError') {
      el.noShare.hidden = false;
      el.sheet.classList.add('no-share');
    }
  });
}

let toastTimer = 0;
function toast(msg: string) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.toast.hidden = true), 2600);
}

/* ───────── render loop ───────── */
const t0 = performance.now();
let deskTplIdx = 0;
let lastDeskSwap = 0;
let frameNo = 0;

function frameFor(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, live: boolean): Frame {
  const useCam = live && !state.demo && state.stream && camVideo.videoWidth > 0;
  return {
    ctx,
    w,
    h,
    t,
    rec: null,
    outro: 0,
    src: useCam ? camVideo : demoSrc.canvas,
    sw: useCam ? camVideo.videoWidth : demoSrc.width,
    sh: useCam ? camVideo.videoHeight : demoSrc.height,
    mirror: !!useCam && state.facing === 'user',
    lang: state.lang,
    ticketNo: state.ticket,
    logo: logoImg,
    caption: state.caption,
    boost: useCam ? state.lowLight : 0,
  };
}

function loop(now: number) {
  const t = (now - t0) / 1000;
  frameNo++;
  const homeOn = !el.home.hidden && !el.phone.hidden;
  const boothOn = !el.booth.hidden && !el.phone.hidden;
  const deskOn = !el.desk.hidden;
  const needDemo = homeOn || deskOn || (boothOn && (state.demo || !state.stream));
  if (needDemo) demoSrc.draw(t);

  // thumbnails: only the visible ones, at half rate
  if (homeOn && frameNo % 2 === 0) {
    for (const th of thumbs) {
      if (thumbsVisible.has(th.id)) drawTemplate(th.id, frameFor(th.ctx, th.c.width, th.c.height, t, false));
    }
  }

  if (deskOn) {
    if (t - lastDeskSwap > 4) {
      deskTplIdx = (deskTplIdx + 1) % templates.length;
      lastDeskSwap = t;
    }
    const id = templates[deskTplIdx].id;
    el.deskCap.textContent = `0${deskTplIdx + 1} — ${tplName(id)}`;
    const dctx = el.deskCanvas.getContext('2d')!;
    drawTemplate(id, frameFor(dctx, el.deskCanvas.width, el.deskCanvas.height, t, false));
  }

  if (boothOn) {
    checkLight(now);
    const f = frameFor(stageCtx, el.stage.width, el.stage.height, t, true);
    if (state.phase === 'recording' || state.phase === 'outro' || state.phase === 'making') {
      const rec = (now - state.recStart) / 1000;
      f.rec = rec;
      if (state.phase === 'recording') {
        const p = Math.min(1, rec / brand.maxSeconds);
        el.prog.style.strokeDashoffset = `${RING * (1 - p)}`;
        el.timer.innerHTML = `${mmss(Math.min(rec, brand.maxSeconds))} <span>/ ${mmss(brand.maxSeconds)}</span>`;
        if (rec >= brand.minSeconds && !el.rec.classList.contains('can-stop')) {
          el.rec.classList.add('can-stop');
          buzz(20);
          updateHint();
        }
        if (rec >= brand.maxSeconds) beginOutro();
      }
      if (state.phase === 'outro' || state.phase === 'making') {
        const o = (now - state.outroStart) / 1000 / OUTRO_SECONDS;
        f.outro = Math.min(1, o);
        if (state.phase === 'outro' && o >= 1.04) void finishRecording();
      }
    }
    drawTemplate(state.tpl, f);
  }
  requestAnimationFrame(loop);
}

/* ───────── events ───────── */
document.addEventListener('click', (e) => {
  const target = e.target as Element;
  const b = target.closest<HTMLElement>('[data-lang]');
  if (b) {
    state.lang = b.dataset.lang as Lang;
    store.set('booth-lang', state.lang);
    applyText();
    if (!el.sheet.hidden) el.capText.textContent = captionText();
  }
  const m = target.closest<HTMLElement>('[data-music]');
  if (m) selectMusic(m.dataset.music as MusicId);
  const a = target.closest<HTMLElement>('[data-app]');
  if (a) {
    state.app = a.dataset.app as typeof state.app;
    renderSteps();
  }
});
el.name.value = state.caption;
el.name.addEventListener('input', () => {
  state.caption = el.name.value.replace(/\s+/g, ' ').trimStart().slice(0, 22);
  store.set('booth-name', state.caption.trim());
});
el.name.addEventListener('change', () => {
  state.caption = state.caption.trim();
  el.name.value = state.caption;
});
el.name.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') el.name.blur();
});
$('.js-open').addEventListener('click', () => {
  state.caption = state.caption.trim();
  void enterBooth();
});
$('.js-close').addEventListener('click', () => {
  abortTake();
  stopCamera();
  void keepAwake(false);
  state.phase = 'home';
  el.perm.hidden = true;
  show('home');
});
el.rec.addEventListener('click', onRecTap);
$('.js-flip').addEventListener('click', async () => {
  if (state.demo || state.phase !== 'ready') return;
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  await startCamera();
});
$('.js-next-tpl').addEventListener('click', () => {
  if (state.phase === 'recording' || state.phase === 'outro' || state.phase === 'countdown') return;
  const i = templates.findIndex((t) => t.id === state.tpl);
  selectTpl(templates[(i + 1) % templates.length].id);
  el.tplName.classList.remove('pop');
  void el.tplName.offsetWidth;
  el.tplName.classList.add('pop');
});
$('.js-perm-retry').addEventListener('click', () => void enterBooth());
$('.js-perm-demo').addEventListener('click', useDemo);
$('.js-retake').addEventListener('click', async () => {
  el.video.pause();
  state.ticket = newTicket();
  applyTicket();
  closeSheet();
  state.phase = 'ready';
  show('booth');
  resetRecUi();
  if (!state.demo && !state.stream) await startCamera();
  updateHint();
});
el.sound.addEventListener('click', () => setSound(el.sound.getAttribute('aria-pressed') !== 'true'));
$('.js-share-open').addEventListener('click', openSheet);
$('.js-sheet-close').addEventListener('click', closeSheet);
el.sheetBack.addEventListener('click', closeSheet);
el.share.addEventListener('click', doShare);
el.copy.addEventListener('click', () => void onCopy());
el.save.addEventListener('click', () => setTimeout(() => toast(tx('saved')), 300));
$('.js-desk-demo').addEventListener('click', () => {
  deskPhone = true;
  layout();
});
el.deskBack.addEventListener('click', () => {
  deskPhone = false;
  abortTake();
  stopCamera();
  void keepAwake(false);
  state.phase = 'home';
  show('home');
  layout();
});
window.addEventListener('resize', layout);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !el.sheet.hidden) closeSheet();
});
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) {
    // a take cannot survive the app going to the background
    if (state.phase === 'countdown' || state.phase === 'recording' || state.phase === 'outro') abortTake();
    stopPreview();
    return;
  }
  if (!el.booth.hidden) {
    void keepAwake(true);
    const live = state.stream?.getVideoTracks()[0]?.readyState === 'live';
    if (!state.demo && !live) await startCamera();
  }
});

/* ───────── boot ───────── */
async function boot() {
  applyText();
  layout();
  show('home');
  const url = location.origin + location.pathname;
  $$('.js-url').forEach((n) => (n.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '')));
  QRCode.toCanvas($<HTMLCanvasElement>('#qr'), url, {
    width: 360,
    margin: 1,
    color: { dark: brand.colors.ink, light: brand.colors.paper },
  }).catch(() => {});
  try {
    await Promise.all([
      document.fonts.load(`80px "Dela Gothic One"`, `${brand.title}АБВ`),
      document.fonts.load(`600 30px Onest`, 'Шаҳар'),
      document.fonts.load(`700 24px "JetBrains Mono"`, 'REC 00'),
      document.fonts.load(`500 22px "JetBrains Mono"`, '№ 01'),
    ]);
  } catch {
    /* draw with fallback fonts */
  }
  requestAnimationFrame(loop);
}
boot();
