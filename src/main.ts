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
import { brand, templates, texts, type Lang, type TemplateId, type TextKey } from './brand.config';
import { drawTemplate, OUTRO_SECONDS, type Frame } from './templates';
import { createDemoSource } from './demoSource';
import { ReelRecorder } from './recorder';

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

/* ───────── state ───────── */
type Phase = 'home' | 'starting' | 'ready' | 'countdown' | 'recording' | 'outro' | 'making' | 'preview';

function detectLang(): Lang {
  const saved = store.get('booth-lang') as Lang | null;
  if (saved && brand.langs.includes(saved)) return saved;
  const q = params.get('lang') as Lang | null;
  if (q && brand.langs.includes(q)) return q;
  const n = (navigator.language || '').toLowerCase();
  if (n.startsWith('ru')) return 'ru';
  if (n.startsWith('uz')) return 'uz';
  if (n.startsWith('en') && brand.langs.includes('en')) return brand.defaultLang;
  return brand.defaultLang;
}

const state = {
  lang: detectLang(),
  tpl: (store.get('booth-tpl') as TemplateId) || templates[0].id,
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
};
if (!templates.some((t) => t.id === state.tpl)) state.tpl = templates[0].id;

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
  rec: $<HTMLButtonElement>('.js-rec'),
  prog: $<SVGCircleElement>('.rec-prog'),
  minTick: $<SVGLineElement>('.rec-min'),
  count: $('.js-count'),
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
  $$('.js-ticket').forEach((n) => (n.textContent = state.ticket));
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
  renderPicker();
  el.tplName.textContent = tplName(state.tpl);
  updateHint();
  document.title = `${brand.title} · ${tx('kicker')}`;
}

const tplName = (id: TemplateId) => templates.find((t) => t.id === id)!.name[state.lang];

/* ───────── template picker ───────── */
const thumbs: { id: TemplateId; ctx: CanvasRenderingContext2D; c: HTMLCanvasElement }[] = [];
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
      thumbs.push({ id: t.id, ctx: c.getContext('2d')!, c });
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

/* ───────── screens ───────── */
function show(screen: 'home' | 'booth' | 'preview') {
  el.home.hidden = screen !== 'home';
  el.booth.hidden = screen !== 'booth';
  el.preview.hidden = screen !== 'preview';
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
    const video: MediaTrackConstraints = { facingMode: state.facing, width: { ideal: 1280 }, height: { ideal: 720 } };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      if ((e as DOMException).name === 'NotAllowedError') throw e;
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    }
    state.stream = stream;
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
  state.stream?.getTracks().forEach((t) => t.stop());
  state.stream = null;
  camVideo.srcObject = null;
}

function showPerm(kind: 'denied' | 'error') {
  el.permTitle.textContent = kind === 'denied' ? tx('deniedTitle') : tx('camError');
  el.permBody.textContent = tx('deniedBody');
  el.perm.hidden = false;
}

async function enterBooth() {
  state.phase = 'starting';
  show('booth');
  el.demoBadge.hidden = !state.demo;
  el.tplName.textContent = tplName(state.tpl);
  resetRecUi();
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

/* ───────── recording ───────── */
const recorder = new ReelRecorder();
let countTimer = 0;

function updateHint() {
  let h = '';
  if (state.phase === 'ready') h = tx('hint');
  else if (state.phase === 'recording') {
    const rec = (performance.now() - state.recStart) / 1000;
    h = rec < brand.minSeconds ? tx('min') : tx('stopHint');
  }
  el.hint.textContent = h;
  el.booth.dataset.phase = state.phase;
}

function resetRecUi() {
  el.prog.style.strokeDashoffset = `${RING}`;
  el.timer.innerHTML = `${mmss(0)} <span>/ ${mmss(brand.maxSeconds)}</span>`;
  el.count.textContent = '';
  el.count.classList.remove('go');
  el.making.hidden = true;
}

function onRecTap() {
  if (state.phase === 'ready') return countdown();
  if (state.phase === 'countdown') return cancelCountdown();
  if (state.phase === 'recording') {
    const rec = (performance.now() - state.recStart) / 1000;
    if (rec < brand.minSeconds) {
      el.hint.classList.remove('nudge');
      void el.hint.offsetWidth;
      el.hint.classList.add('nudge');
      return;
    }
    beginOutro();
  }
}

function countdown() {
  state.phase = 'countdown';
  state.ticket = newTicket();
  applyTicket();
  updateHint();
  let n = 3;
  const tick = () => {
    if (state.phase !== 'countdown') return;
    if (n === 0) {
      el.count.textContent = '';
      startRecording();
      return;
    }
    el.count.textContent = String(n);
    el.count.classList.remove('go');
    void el.count.offsetWidth;
    el.count.classList.add('go');
    n--;
    countTimer = window.setTimeout(tick, 800);
  };
  tick();
}

function cancelCountdown() {
  clearTimeout(countTimer);
  state.phase = 'ready';
  el.count.textContent = '';
  updateHint();
}

function startRecording() {
  const fps = 30;
  const vstream = el.stage.captureStream(fps);
  const tracks = [...vstream.getVideoTracks()];
  if (state.stream && !state.demo) tracks.push(...state.stream.getAudioTracks());
  recorder.start(new MediaStream(tracks));
  state.recStart = performance.now();
  state.phase = 'recording';
  updateHint();
}

function beginOutro() {
  state.phase = 'outro';
  state.outroStart = performance.now();
  updateHint();
}

async function finishRecording() {
  state.phase = 'making';
  el.making.hidden = false;
  updateHint();
  const blob = await recorder.stop();
  if (state.url) URL.revokeObjectURL(state.url);
  state.blob = blob;
  state.url = URL.createObjectURL(blob);
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `${brand.fileName}-${state.ticket}.${ext}`;
  state.file = new File([blob], name, { type: blob.type });
  el.save.href = state.url;
  el.save.download = name;
  $$('.js-size').forEach((n) => (n.textContent = `${ext.toUpperCase()} · ${(blob.size / 1e6).toFixed(1)} MB`));
  el.format.hidden = ext === 'mp4';
  el.video.src = state.url;
  el.video.muted = true;
  setSound(false);
  el.making.hidden = true;
  state.phase = 'preview';
  show('preview');
  el.video.play().catch(() => {});
}

function applyTicket() {
  $$('.js-ticket').forEach((n) => (n.textContent = state.ticket));
}

/* ───────── preview + share ───────── */
function setSound(on: boolean) {
  el.video.muted = !on;
  el.sound.setAttribute('aria-pressed', String(on));
  el.sound.classList.toggle('on', on);
}

function canShareFile() {
  if (!state.file || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [state.file] });
  } catch {
    return false;
  }
}

function openSheet() {
  const can = canShareFile();
  el.share.hidden = !can;
  el.noShare.hidden = can;
  $('.js-sheet-body').hidden = !can;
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
  }, 220);
}

async function doShare() {
  if (!state.file) return;
  try {
    await navigator.share({ files: [state.file], title: brand.title, text: brand.hashtag });
  } catch (e) {
    if ((e as DOMException).name !== 'AbortError') {
      el.noShare.hidden = false;
    }
  }
}

let toastTimer = 0;
function toast(msg: string) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.toast.hidden = true), 2200);
}

/* ───────── render loop ───────── */
const t0 = performance.now();
let deskTplIdx = 0;
let lastDeskSwap = 0;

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
  };
}

function loop(now: number) {
  const t = (now - t0) / 1000;
  const homeOn = !el.home.hidden && !el.phone.hidden;
  const boothOn = !el.booth.hidden && !el.phone.hidden;
  const deskOn = !el.desk.hidden;
  const needDemo = homeOn || deskOn || (boothOn && (state.demo || !state.stream));
  if (needDemo) demoSrc.draw(t);

  if (homeOn) {
    for (const th of thumbs) drawTemplate(th.id, frameFor(th.ctx, th.c.width, th.c.height, t, false));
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
    const f = frameFor(stageCtx, el.stage.width, el.stage.height, t, true);
    if (state.phase === 'recording' || state.phase === 'outro' || state.phase === 'making') {
      const rec = (now - state.recStart) / 1000;
      f.rec = rec;
      if (state.phase === 'recording') {
        const p = Math.min(1, rec / brand.maxSeconds);
        el.prog.style.strokeDashoffset = `${RING * (1 - p)}`;
        el.timer.innerHTML = `${mmss(Math.min(rec, brand.maxSeconds))} <span>/ ${mmss(brand.maxSeconds)}</span>`;
        el.rec.classList.toggle('can-stop', rec >= brand.minSeconds);
        if (rec >= brand.minSeconds && el.hint.textContent === tx('min')) updateHint();
        if (rec >= brand.maxSeconds) beginOutro();
      }
      if (state.phase === 'outro' || state.phase === 'making') {
        const o = (now - state.outroStart) / 1000 / OUTRO_SECONDS;
        f.outro = Math.min(1, o);
        if (state.phase === 'outro' && o >= 1.08) finishRecording();
      }
    }
    drawTemplate(state.tpl, f);
  }
  requestAnimationFrame(loop);
}

/* ───────── events ───────── */
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-lang]');
  if (b) {
    state.lang = b.dataset.lang as Lang;
    store.set('booth-lang', state.lang);
    applyText();
  }
});
$('.js-open').addEventListener('click', enterBooth);
$('.js-close').addEventListener('click', () => {
  clearTimeout(countTimer);
  if (state.phase === 'recording' || state.phase === 'outro') void recorder.stop();
  stopCamera();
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
  if (state.phase === 'recording' || state.phase === 'outro') return;
  const i = templates.findIndex((t) => t.id === state.tpl);
  selectTpl(templates[(i + 1) % templates.length].id);
});
$('.js-perm-retry').addEventListener('click', enterBooth);
$('.js-perm-demo').addEventListener('click', useDemo);
$('.js-retake').addEventListener('click', async () => {
  el.video.pause();
  closeSheet();
  state.phase = 'ready';
  show('booth');
  resetRecUi();
  el.rec.classList.remove('can-stop');
  if (!state.demo && !state.stream) await startCamera();
  updateHint();
});
el.sound.addEventListener('click', () => setSound(el.video.muted));
$('.js-share-open').addEventListener('click', openSheet);
$('.js-sheet-close').addEventListener('click', closeSheet);
el.sheetBack.addEventListener('click', closeSheet);
el.share.addEventListener('click', doShare);
el.save.addEventListener('click', () => setTimeout(() => toast(tx('saved')), 300));
$('.js-desk-demo').addEventListener('click', () => {
  deskPhone = true;
  layout();
});
el.deskBack.addEventListener('click', () => {
  deskPhone = false;
  stopCamera();
  state.phase = 'home';
  show('home');
  layout();
});
window.addEventListener('resize', layout);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !el.sheet.hidden) closeSheet();
});

/* ───────── boot ───────── */
async function boot() {
  applyText();
  layout();
  show('home');
  const url = location.origin + location.pathname;
  $$('.js-url').forEach((n) => (n.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '')));
  QRCode.toCanvas($<HTMLCanvasElement>('#qr'), url, {
    width: 220,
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
