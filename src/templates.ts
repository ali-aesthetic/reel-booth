import { brand, type Lang, type TemplateId } from './brand.config';

/** Everything a template needs to draw one frame. Units are a 720×1280 design grid. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Seconds on the idle clock (always running). */
  t: number;
  /** Seconds into the recording, or null when not recording. */
  rec: number | null;
  /** 0..1 progress of the end card, 0 when not playing. */
  outro: number;
  src: CanvasImageSource | null;
  sw: number;
  sh: number;
  mirror: boolean;
  lang: Lang;
  ticketNo: string;
  logo: HTMLImageElement | null;
  /** Name or short caption the visitor typed. Empty string = none. */
  caption: string;
  /** 0..1 shadow lift for dark rooms. */
  boost?: number;
}

/** Seconds of the opening card at the start of every reel. */
export const INTRO_SECONDS = 0.8;
/** Seconds of the end card. Templates animate in the first 1.4 s, then it holds for the burst. */
export const OUTRO_SECONDS = 2.4;
const OUTRO_ANIM = 1.4;

const W = 720;
const H = 1280;
const C = brand.colors;
const DISPLAY = '"Dela Gothic One", "Arial Black", sans-serif';
const BODY = 'Onest, system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const easeBack = (x: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  const p = clamp(x) - 1;
  return 1 + c3 * p * p * p + c1 * p * p;
};

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${px}px`;
}

/** Draw the camera so it fills the box (like CSS object-fit: cover). */
function drawCover(f: Frame, x: number, y: number, w: number, h: number) {
  const { ctx, src, sw, sh, mirror } = f;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (!src || !sw || !sh) {
    ctx.fillStyle = '#1b1a17';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  if (mirror) {
    ctx.translate(x + w / 2, 0);
    ctx.scale(-1, 1);
    ctx.translate(-(x + w / 2), 0);
  }
  ctx.drawImage(src, dx, dy, dw, dh);
  if (f.boost) {
    // low light: screen the picture over itself to lift the shadows
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.55 * f.boost;
    ctx.drawImage(src, dx, dy, dw, dh);
  }
  ctx.restore();
}

/** Font size that makes `text` fit `maxW`, starting from `size`. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, size: number, maxW: number) {
  ctx.font = `${size}px ${family}`;
  const m = ctx.measureText(text).width;
  if (m <= maxW) return size;
  return Math.floor((size * maxW) / m);
}

function drawLogo(f: Frame, cx: number, cy: number, r: number, ring: string, fill: string) {
  if (!brand.logo) return;
  const { ctx, logo } = f;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = ring;
  ctx.stroke();
  if (logo && logo.complete && logo.naturalWidth) {
    const s = r * 1.3;
    ctx.drawImage(logo, cx - s / 2, cy - s / 2, s, s);
  }
  ctx.restore();
}

/** Six-armed asterisk, used as a separator mark. */
function asterisk(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.36;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Repeating text that slides left. */
function ticker(ctx: CanvasRenderingContext2D, text: string, y: number, speed: number, t: number, x0 = 0, x1 = W) {
  const seg = ctx.measureText(text).width;
  if (seg <= 0) return;
  let x = x0 - ((((t * speed) % seg) + seg) % seg);
  while (x < x1) {
    ctx.fillText(text, x, y);
    x += seg;
  }
}

/** Rounded rectangle path (ctx.roundRect is missing on older iPhones). */
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

const NAME_FONT = `"Dela Gothic One", Onest, "Arial Black", sans-serif`;

/** "№ 0514 · Lola" line under the end-card title. */
function endLines(ctx: CanvasRenderingContext2D, f: Frame, cx: number, y: number, color: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  let yy = y;
  if (f.caption) {
    const s = fitFont(ctx, f.caption, NAME_FONT, 46, 600);
    ctx.font = `${s}px ${NAME_FONT}`;
    ctx.fillText(f.caption, cx, yy);
    yy += 52;
  }
  ctx.font = `700 26px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.fillText(`№ ${f.ticketNo}  ·  ${brand.date}`, cx, yy);
  setSpacing(ctx, 0);
  ctx.restore();
}

function timecode(sec: number) {
  const s = Math.floor(sec);
  const fr = Math.floor((sec - s) * 25);
  return `00:${String(s).padStart(2, '0')}:${String(fr).padStart(2, '0')}`;
}

/* ───────────────────────── AFISHA (poster) ───────────────────────── */
function afisha(f: Frame) {
  const { ctx, t, rec, outro, lang } = f;
  const win = { x: 40, y: 232, w: 640, h: 840 };

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // Misprinted color block behind the photo (riso look)
  ctx.fillStyle = C.signal;
  ctx.fillRect(win.x + 12, win.y + 12, win.w, win.h);
  drawCover(f, win.x, win.y, win.w, win.h);

  // Header line
  ctx.fillStyle = C.ink;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 22px ${MONO}`;
  setSpacing(ctx, 2);
  ctx.textAlign = 'left';
  ctx.fillText(`№ ${f.ticketNo}`, 40, 58);
  ctx.textAlign = 'right';
  ctx.fillText(brand.date, 680, 58);
  setSpacing(ctx, 0);

  // Title: slams in when recording starts
  const slam = rec === null ? 1 : easeBack(rec / 0.5);
  const size = fitFont(ctx, brand.title, DISPLAY, 150, 520);
  ctx.save();
  ctx.translate(36, 206);
  const sc = 1 + (1 - slam) * 0.25;
  ctx.scale(sc, sc);
  ctx.globalAlpha = clamp(slam * 1.5);
  ctx.textAlign = 'left';
  ctx.font = `${size}px ${DISPLAY}`;
  ctx.fillStyle = C.signal;
  ctx.fillText(brand.title, 0, 0);
  ctx.restore();

  // Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  const hs = fitFont(ctx, brand.hashtag, DISPLAY, 58, 500);
  ctx.font = `${hs}px ${DISPLAY}`;
  ctx.fillText(brand.hashtag, 40, 1150);
  ctx.font = `600 28px ${BODY}`;
  ctx.fillText(brand.tagline[lang], 42, 1196);
  ctx.font = `500 18px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.globalAlpha = 0.7;
  ticker(ctx, `${brand.ticker.toUpperCase()}  ·  `, 1246, 40, t, 40, 680);
  ctx.globalAlpha = 1;
  setSpacing(ctx, 0);
  // cover the ticker spill at the edges
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 1220, 40, 40);
  ctx.fillRect(680, 1220, 40, 40);
  drawLogo(f, 628, 1162, 52, C.ink, C.paper);

  // Name label stuck to the photo
  if (f.caption && outro === 0) {
    const inn = rec === null ? 1 : easeBack((rec - 0.35) / 0.4);
    ctx.save();
    ctx.translate(win.x - 8, win.y + win.h - 40);
    ctx.rotate(-0.045);
    ctx.font = `${fitFont(ctx, f.caption, NAME_FONT, 44, 470)}px ${NAME_FONT}`;
    const tw = ctx.measureText(f.caption).width;
    ctx.translate(-(1 - clamp(inn)) * (tw + 80), 0);
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, -58, tw + 44, 76);
    ctx.fillStyle = C.paper;
    ctx.textAlign = 'left';
    ctx.fillText(f.caption, 22, 0);
    ctx.restore();
  }

  // End card: red rises up the photo, title lands on it
  if (outro > 0) {
    const p = easeOut(outro / 0.45);
    const hh = win.h * p;
    ctx.fillStyle = C.signal;
    ctx.fillRect(win.x, win.y + win.h - hh, win.w, hh);
    const q = easeBack((outro - 0.35) / 0.4);
    if (outro > 0.35) {
      ctx.save();
      ctx.translate(W / 2, win.y + win.h / 2);
      ctx.scale(q, q);
      ctx.textAlign = 'center';
      ctx.fillStyle = C.paper;
      const ts = fitFont(ctx, brand.title, DISPLAY, 200, 560);
      ctx.font = `${ts}px ${DISPLAY}`;
      ctx.fillText(brand.title, 0, 40);
      ctx.font = `600 34px ${BODY}`;
      ctx.fillStyle = C.ink;
      ctx.fillText(brand.hashtag, 0, 110);
      ctx.restore();
      endLines(ctx, f, W / 2, win.y + win.h / 2 + 250, C.ink, clamp((outro - 0.55) / 0.25));
    }
  }

  // Rotating stamp on the photo corner
  const scx = 600;
  const scy = 250;
  const sr = 92;
  ctx.save();
  ctx.translate(scx, scy);
  ctx.beginPath();
  ctx.arc(0, 0, sr, 0, Math.PI * 2);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.rotate(t * 0.6);
  ctx.fillStyle = C.paper;
  ctx.font = `700 19px ${MONO}`;
  const ring = `${brand.ticker} • ${brand.date} • `;
  const chars = ring.split('');
  const step = (Math.PI * 2) / chars.length;
  for (let i = 0; i < chars.length; i++) {
    ctx.save();
    ctx.rotate(i * step);
    ctx.translate(0, -sr + 24);
    ctx.textAlign = 'center';
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
  asterisk(ctx, scx, scy, 26, C.signal, -t * 0.9);
}

/* ───────────────────────── CHIPTA (ticket) ───────────────────────── */
function ticketPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cut: number) {
  const r = 14;
  const nr = 20;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(cut - nr, y);
  ctx.arc(cut, y, nr, Math.PI, 0, true);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(cut + nr, y + h);
  ctx.arc(cut, y + h, nr, 0, Math.PI, true);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function seeded(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function chipta(f: Frame) {
  const { ctx, t, rec, outro, lang } = f;
  drawCover(f, 0, 0, W, H);

  // Soft dark base so the ticket reads on any background
  const g = ctx.createLinearGradient(0, 760, 0, H);
  g.addColorStop(0, 'rgba(14,14,12,0)');
  g.addColorStop(1, 'rgba(14,14,12,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 760, W, H - 760);

  // Ticker band
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = C.paper;
  ctx.font = `700 26px ${MONO}`;
  setSpacing(ctx, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const band = `${brand.ticker.toUpperCase()}   ●   ${brand.tagline[lang].toUpperCase()}   ●   ${brand.date}   ●   `;
  ticker(ctx, band, 38, 90, t);
  setSpacing(ctx, 0);
  ctx.textBaseline = 'alphabetic';

  // Ticket slides up when recording starts
  const slide = rec === null ? 0 : (1 - easeBack(rec / 0.7)) * 320;
  const x = 28;
  const y = 1010 + slide;
  const w = 664;
  const h = 232;
  const cut = 498;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ticketPath(ctx, x, y, w, h, cut);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ticketPath(ctx, x, y, w, h, cut);
  ctx.clip();
  ctx.fillStyle = C.second;
  ctx.fillRect(cut, y, x + w - cut, h);
  ctx.restore();

  // Perforation
  ctx.save();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 10]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cut, y + 26);
  ctx.lineTo(cut, y + h - 26);
  ctx.stroke();
  ctx.restore();

  // Main part
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'left';
  const ts = fitFont(ctx, brand.title, DISPLAY, 96, 330);
  ctx.font = `${ts}px ${DISPLAY}`;
  ctx.fillText(brand.title, 56, y + 112);
  if (f.caption) {
    ctx.font = `${fitFont(ctx, f.caption, NAME_FONT, 30, 420)}px ${NAME_FONT}`;
    ctx.fillStyle = C.signal;
    ctx.fillText(f.caption, 58, y + 158);
    ctx.fillStyle = C.ink;
  } else {
    ctx.font = `600 26px ${BODY}`;
    ctx.fillText(brand.tagline[lang], 58, y + 156);
  }
  ctx.font = `500 21px ${MONO}`;
  setSpacing(ctx, 1);
  ctx.fillText(`${brand.date}   ${brand.hashtag}`, 58, y + 198);
  setSpacing(ctx, 0);
  drawLogo(f, 440, y + 62, 32, C.ink, C.paper);

  // Stub
  ctx.fillStyle = C.paper;
  ctx.font = `700 17px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.fillText(lang === 'ru' ? 'БИЛЕТ' : lang === 'uz' ? 'CHIPTA' : 'TICKET', 522, y + 46);
  setSpacing(ctx, 0);
  ctx.font = `48px ${DISPLAY}`;
  ctx.fillText(f.ticketNo, 520, y + 106);
  const rnd = seeded(parseInt(f.ticketNo, 10) + 7);
  let bx = 522;
  while (bx < 670) {
    const bw = 2 + Math.floor(rnd() * 6);
    ctx.fillRect(bx, y + 132, bw, 66);
    bx += bw + 3 + Math.floor(rnd() * 5);
  }

  // End card: the stub gets punched, the picture fades to ink, title lands
  if (outro > 0) {
    const punch = easeBack((outro - 0.1) / 0.25);
    if (outro > 0.1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(596, y + 104, 30 * punch, 0, Math.PI * 2);
      ctx.fillStyle = C.ink;
      ctx.fill();
      ctx.restore();
    }
    const d = easeOut((outro - 0.3) / 0.4);
    ctx.fillStyle = `rgba(14,14,12,${0.82 * d})`;
    ctx.fillRect(0, 72, W, y - 72 - 20);
    if (outro > 0.4) {
      const q = easeBack((outro - 0.4) / 0.4);
      ctx.save();
      ctx.translate(W / 2, 560);
      ctx.scale(q, q);
      ctx.textAlign = 'center';
      ctx.fillStyle = C.paper;
      const s2 = fitFont(ctx, brand.title, DISPLAY, 190, 600);
      ctx.font = `${s2}px ${DISPLAY}`;
      ctx.fillText(brand.title, 0, 0);
      ctx.fillStyle = C.signal;
      ctx.font = `700 36px ${MONO}`;
      ctx.fillText(brand.hashtag, 0, 80);
      ctx.restore();
      endLines(ctx, f, W / 2, 740, C.paper, clamp((outro - 0.6) / 0.25));
    }
  }
}

/* ───────────────────────── KADR (frame) ───────────────────────── */
function kadr(f: Frame) {
  const { ctx, t, rec, outro, lang } = f;
  drawCover(f, 0, 0, W, H);

  const g = ctx.createLinearGradient(0, 0, 0, 220);
  g.addColorStop(0, 'rgba(14,14,12,0.45)');
  g.addColorStop(1, 'rgba(14,14,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 220);
  const g2 = ctx.createLinearGradient(0, 940, 0, H);
  g2.addColorStop(0, 'rgba(14,14,12,0)');
  g2.addColorStop(1, 'rgba(14,14,12,0.6)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 940, W, H - 940);

  // Viewfinder corners
  ctx.strokeStyle = C.paper;
  ctx.lineWidth = 6;
  ctx.lineCap = 'square';
  const L = 54;
  const box = { x0: 36, y0: 96, x1: 684, y1: 1196 };
  const corners: [number, number, number, number][] = [
    [box.x0, box.y0, 1, 1],
    [box.x1, box.y0, -1, 1],
    [box.x0, box.y1, 1, -1],
    [box.x1, box.y1, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * L);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * L, cy);
    ctx.stroke();
  }

  // REC + timecode
  const recOn = rec !== null && Math.floor((rec ?? 0) * 2) % 2 === 0;
  ctx.beginPath();
  ctx.arc(76, 146, 11, 0, Math.PI * 2);
  if (rec !== null) {
    ctx.fillStyle = recOn ? C.signal : 'rgba(255,74,28,0.25)';
    ctx.fill();
  } else {
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.paper;
    ctx.stroke();
  }
  ctx.fillStyle = C.paper;
  ctx.font = `700 24px ${MONO}`;
  setSpacing(ctx, 1);
  ctx.textAlign = 'left';
  ctx.fillText(`REC  ${timecode(rec ?? 0)}`, 98, 155);
  ctx.textAlign = 'right';
  ctx.fillText(brand.date, 664, 155);
  setSpacing(ctx, 0);
  drawLogo(f, 628, 222, 38, C.paper, C.paper);

  // Crossed tapes
  const tin = rec === null ? 1 : easeOut(rec / 0.6);
  ctx.save();
  ctx.translate(360 - (1 - tin) * 900, 930);
  ctx.rotate(0.07);
  ctx.fillStyle = C.second;
  ctx.fillRect(-520, -26, 1040, 52);
  ctx.fillStyle = C.paper;
  ctx.font = `700 22px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ticker(ctx, `${brand.tagline[lang].toUpperCase()}  ·  `, 2, -50, t, -520, 520);
  setSpacing(ctx, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(360 + (1 - tin) * 900, 850);
  ctx.rotate(-0.12);
  ctx.fillStyle = C.signal;
  ctx.fillRect(-520, -44, 1040, 88);
  ctx.fillStyle = C.ink;
  ctx.font = `44px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ticker(ctx, `${brand.hashtag}   `, 4, 110, t, -520, 520);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';

  // Title, bottom left
  const rise = rec === null ? 0 : (1 - easeOut((rec - 0.2) / 0.6)) * 120;
  ctx.save();
  ctx.globalAlpha = rec === null ? 1 : clamp((rec - 0.2) / 0.4);
  const ts = fitFont(ctx, brand.title, DISPLAY, 150, 600);
  ctx.font = `${ts}px ${DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.fillText(brand.title, 46, 1124 + rise);
  ctx.fillStyle = C.paper;
  ctx.fillText(brand.title, 40, 1118 + rise);
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  if (f.caption) {
    ctx.font = `${fitFont(ctx, f.caption, NAME_FONT, 38, 600)}px ${NAME_FONT}`;
    ctx.fillStyle = C.signal;
    ctx.fillText(f.caption, 44, 1170 + rise);
  } else {
    ctx.font = `600 30px ${BODY}`;
    ctx.fillText(brand.tagline[lang], 44, 1166 + rise);
  }
  ctx.restore();

  // End card: flash, then ink card with the title
  if (outro > 0) {
    const flash = outro < 0.2 ? Math.sin((outro / 0.2) * Math.PI) : 0;
    if (flash > 0) {
      ctx.fillStyle = `rgba(239,233,221,${flash})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (outro > 0.15) {
      const d = easeOut((outro - 0.15) / 0.25);
      ctx.fillStyle = `rgba(14,14,12,${d})`;
      ctx.fillRect(0, 0, W, H);
      const q = easeBack((outro - 0.3) / 0.4);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(q, q);
      ctx.textAlign = 'center';
      ctx.fillStyle = C.signal;
      const s2 = fitFont(ctx, brand.title, DISPLAY, 200, 600);
      ctx.font = `${s2}px ${DISPLAY}`;
      ctx.fillText(brand.title, 0, 30);
      ctx.fillStyle = C.paper;
      ctx.font = `700 34px ${MONO}`;
      ctx.fillText(brand.hashtag, 0, 110);
      ctx.restore();
      endLines(ctx, f, W / 2, H / 2 + 230, C.paper, clamp((outro - 0.55) / 0.25));
    }
  }
}

/* ───────────────────────── TABLO (split-flap board) ───────────────────────── */
const FLAP_CHARS = 'ABCDEFGHJKLMNOPRSTUVXYZ0123456789#';

/** One split-flap tile. Before `settle` it flips through random letters. */
function flap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ch: string,
  clock: number,
  settle: number,
  seed: number,
  ink = C.paper,
) {
  rr(ctx, x, y, w, h, Math.max(4, w * 0.1));
  ctx.fillStyle = '#23211d';
  ctx.fill();
  ctx.save();
  rr(ctx, x, y, w, h, Math.max(4, w * 0.1));
  ctx.clip();
  ctx.fillStyle = '#2c2a25';
  ctx.fillRect(x, y, w, h / 2);
  let c = ch;
  let flipping = false;
  if (clock < settle) {
    const k = Math.floor(clock * 22) + seed * 7;
    c = FLAP_CHARS[Math.abs(k * 31 + seed) % FLAP_CHARS.length];
    flipping = true;
  }
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(h * 0.6)}px ${DISPLAY}`;
  ctx.fillText(c, x + w / 2, y + h * 0.54);
  if (flipping) {
    // the falling half-flap
    const ph = (clock * 22) % 1;
    ctx.fillStyle = `rgba(14,14,12,${0.55 * (1 - ph)})`;
    ctx.fillRect(x, y, w, (h / 2) * (1 - ph));
  }
  ctx.restore();
  ctx.fillStyle = C.ink;
  ctx.fillRect(x, y + h / 2 - 1.5, w, 3);
  ctx.textBaseline = 'alphabetic';
}

function flapRow(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxW: number,
  maxTile: number,
  clock: number,
  start: number,
  ink = C.paper,
) {
  const chars = Array.from(text);
  const n = Math.max(1, chars.length);
  const gap = Math.min(10, maxTile * 0.08);
  const tw = Math.min(maxTile, (maxW - gap * (n - 1)) / n);
  const th = tw * 1.32;
  const total = tw * n + gap * (n - 1);
  let x = cx - total / 2;
  chars.forEach((c, i) => {
    if (c !== ' ') flap(ctx, x, y, tw, th, c, clock, start + i * 0.08, i + 3, ink);
    x += tw + gap;
  });
  return th;
}

function tablo(f: Frame) {
  const { ctx, t, rec, outro, lang } = f;
  drawCover(f, 0, 0, W, H);
  // idle: the board re-flips every 6 s; recording: flips once after the opening card
  const clock = rec === null ? t % 6 : rec;

  const boardH = 318;
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, boardH);
  ctx.fillStyle = C.signal;
  ctx.fillRect(0, boardH, W, 8);
  ctx.fillStyle = C.paper;
  ctx.font = `700 18px ${MONO}`;
  setSpacing(ctx, 4);
  ctx.textAlign = 'left';
  ctx.fillText(lang === 'ru' ? 'ПРИБЫТИЕ' : lang === 'uz' ? 'KELISH' : 'ARRIVALS', 40, 52);
  ctx.textAlign = 'right';
  ctx.fillText(brand.date, 680, 52);
  setSpacing(ctx, 0);
  flapRow(ctx, brand.title.toUpperCase(), W / 2, 78, 640, 128, clock, 0.15);
  // ticket row
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(239,233,221,0.6)';
  ctx.font = `700 18px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.fillText(lang === 'ru' ? 'БИЛЕТ №' : lang === 'uz' ? 'CHIPTA №' : 'TICKET №', 40, 276);
  setSpacing(ctx, 0);
  flapRow(ctx, f.ticketNo, 290, 244, 170, 40, clock, 0.6, C.signal);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.paper;
  ctx.font = `700 22px ${MONO}`;
  ctx.fillText(brand.hashtag, 680, 278);

  // bottom board: the visitor's name in tiles, or the tagline
  const by = 1088;
  const g = ctx.createLinearGradient(0, by - 120, 0, by);
  g.addColorStop(0, 'rgba(14,14,12,0)');
  g.addColorStop(1, 'rgba(14,14,12,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, by - 120, W, 120);
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, by, W, H - by);
  if (f.caption) {
    const cap = f.caption.toLocaleUpperCase(lang).slice(0, 14);
    flapRow(ctx, cap, W / 2, by + 34, 650, 76, clock, 0.9);
  } else {
    ctx.fillStyle = C.paper;
    ctx.textAlign = 'center';
    ctx.font = `600 34px ${BODY}`;
    ctx.fillText(brand.tagline[lang], W / 2, by + 92);
  }
  ctx.fillStyle = C.signal;
  ctx.textAlign = 'center';
  ctx.font = `700 20px ${MONO}`;
  setSpacing(ctx, 4);
  ticker(ctx, `${brand.ticker.toUpperCase()}  ●  `, 1250, 50, t);
  setSpacing(ctx, 0);

  if (outro > 0) {
    const grow = easeOut(outro / 0.3);
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, boardH, W, (by - boardH) * grow);
    if (outro > 0.25) {
      const oc = (outro - 0.25) * OUTRO_ANIM;
      flapRow(ctx, brand.title.toUpperCase(), W / 2, 470, 640, 140, oc, 0.05);
      flapRow(ctx, brand.hashtag.toUpperCase(), W / 2, 700, 640, 62, oc, 0.3, C.signal);
      endLines(ctx, f, W / 2, 900, C.paper, clamp((outro - 0.55) / 0.25));
    }
  }
}

/* ───────────────────────── LENTA (film strip) ───────────────────────── */
function lenta(f: Frame) {
  const { ctx, t, rec, outro, lang } = f;
  ctx.fillStyle = '#16140f';
  ctx.fillRect(0, 0, W, H);

  const fr = { x: 92, y: 196, w: 536, h: 884 };
  drawCover(f, fr.x, fr.y, fr.w, fr.h);

  // film burn sweeping across at the start of the take
  if (rec !== null && rec < 0.9) {
    const p = rec / 0.9;
    const cx = fr.x - 200 + p * (fr.w + 400);
    const gr = ctx.createRadialGradient(cx, fr.y + fr.h * 0.4, 20, cx, fr.y + fr.h * 0.4, 420);
    gr.addColorStop(0, `rgba(255,170,60,${0.75 * (1 - p)})`);
    gr.addColorStop(0.5, `rgba(255,74,28,${0.4 * (1 - p)})`);
    gr.addColorStop(1, 'rgba(255,74,28,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(fr.x, fr.y, fr.w, fr.h);
  }

  // rails with sprocket holes; the film runs faster while recording
  const speed = rec === null ? 40 : 150;
  const pitch = 76;
  const off = (t * speed) % pitch;
  for (const rx of [0, W - 72]) {
    ctx.fillStyle = '#0b0a08';
    ctx.fillRect(rx, 0, 72, H);
    ctx.fillStyle = C.paper;
    for (let y = -pitch + off; y < H; y += pitch) {
      rr(ctx, rx + 22, y + 16, 28, 40, 6);
      ctx.fill();
    }
  }
  // edge print on the rails
  ctx.save();
  ctx.fillStyle = C.signal;
  ctx.font = `700 15px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.translate(80, H);
  ctx.rotate(-Math.PI / 2);
  ctx.textBaseline = 'middle';
  ticker(ctx, `${brand.ticker}  ▸  № ${f.ticketNo}  ▸  ${brand.date}  ▸  `, 0, -speed, t, 0, H);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(239,233,221,0.55)';
  ctx.font = `700 15px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.translate(W - 80, 0);
  ctx.rotate(Math.PI / 2);
  ctx.textBaseline = 'middle';
  ticker(ctx, `${brand.hashtag}   ${f.ticketNo}A   `, 0, -speed, t, 0, H);
  ctx.restore();
  setSpacing(ctx, 0);
  ctx.textBaseline = 'alphabetic';

  // frame number above the picture
  ctx.fillStyle = C.signal;
  ctx.font = `700 20px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`▸ ${f.ticketNo}`, fr.x + fr.w, fr.y - 14);

  // kinetic title: letters drop in one by one
  const letters = Array.from(brand.title);
  const ts = fitFont(ctx, brand.title, DISPLAY, 132, fr.w - 20);
  ctx.font = `${ts}px ${DISPLAY}`;
  const widths = letters.map((l) => ctx.measureText(l).width);
  let lx = fr.x;
  ctx.textAlign = 'left';
  letters.forEach((l, i) => {
    const k = rec === null ? 1 : easeBack((rec - i * 0.07) / 0.45);
    const dy = (1 - k) * -160;
    ctx.globalAlpha = clamp(k * 2);
    ctx.fillStyle = C.paper;
    ctx.fillText(l, lx, 158 + dy);
    lx += widths[i];
  });
  ctx.globalAlpha = 1;

  // bottom: name or tagline
  ctx.textAlign = 'left';
  if (f.caption) {
    ctx.fillStyle = C.paper;
    ctx.font = `${fitFont(ctx, f.caption, NAME_FONT, 52, fr.w)}px ${NAME_FONT}`;
    ctx.fillText(f.caption, fr.x, 1160);
  } else {
    ctx.fillStyle = C.paper;
    ctx.font = `600 32px ${BODY}`;
    ctx.fillText(brand.tagline[lang], fr.x, 1156);
  }
  ctx.fillStyle = C.signal;
  ctx.font = `700 24px ${MONO}`;
  setSpacing(ctx, 2);
  ctx.fillText(brand.hashtag, fr.x, 1210);
  setSpacing(ctx, 0);
  drawLogo(f, fr.x + fr.w - 40, 1180, 40, C.paper, C.paper);

  if (outro > 0) {
    // the frame burns out to amber, then to ink
    const burn = easeOut(outro / 0.3);
    const gr = ctx.createRadialGradient(W / 2, fr.y + fr.h / 2, 10, W / 2, fr.y + fr.h / 2, 120 + 700 * burn);
    gr.addColorStop(0, 'rgba(255,214,140,1)');
    gr.addColorStop(0.45, 'rgba(255,74,28,0.95)');
    gr.addColorStop(1, 'rgba(255,74,28,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(fr.x, fr.y, fr.w, fr.h);
    if (outro > 0.22) {
      ctx.fillStyle = `rgba(22,20,15,${easeOut((outro - 0.22) / 0.2)})`;
      ctx.fillRect(fr.x, fr.y, fr.w, fr.h);
      const big = fitFont(ctx, brand.title, DISPLAY, 170, fr.w - 30);
      ctx.font = `${big}px ${DISPLAY}`;
      const ws = letters.map((l) => ctx.measureText(l).width);
      let x = W / 2 - ws.reduce((a, b) => a + b, 0) / 2;
      letters.forEach((l, i) => {
        const k = easeBack(((outro - 0.3) * OUTRO_ANIM - i * 0.07) / 0.4);
        ctx.globalAlpha = clamp(k * 2);
        ctx.fillStyle = C.signal;
        ctx.textAlign = 'left';
        ctx.fillText(l, x, 640 - (1 - k) * 180);
        x += ws[i];
      });
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.fillStyle = C.paper;
      ctx.font = `700 34px ${MONO}`;
      ctx.globalAlpha = clamp((outro - 0.45) / 0.2);
      ctx.fillText(brand.hashtag, W / 2, 720);
      ctx.globalAlpha = 1;
      endLines(ctx, f, W / 2, 830, C.paper, clamp((outro - 0.55) / 0.25));
    }
  }
}

/* ───────────────────────── STIKER (sticker pack) ───────────────────────── */
function starPath(ctx: CanvasRenderingContext2D, r: number, points = 12, inner = 0.78) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * inner;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
}

/** Fill the current path as a die-cut sticker: thick white border plus a soft shadow. */
function dieCut(ctx: CanvasRenderingContext2D, fill: string, border = 14) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.lineJoin = 'round';
  ctx.lineWidth = border * 2;
  ctx.strokeStyle = C.paper;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = fill;
  ctx.fill();
}

function popIn(rec: number | null, at: number) {
  return rec === null ? 1 : easeBack((rec - at) / 0.32);
}

function stiker(f: Frame) {
  const { ctx, t, rec, outro, lang } = f;
  drawCover(f, 0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 820);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  const wob = (i: number) => Math.sin(t * 1.6 + i * 1.9) * 0.025;
  const place = (x: number, y: number, rot: number, s: number, draw: () => void) => {
    if (s <= 0.001) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    draw();
    ctx.restore();
  };

  // title as a die-cut word
  place(56, 262, -0.07 + wob(0), popIn(rec, 0.05), () => {
    const ts = fitFont(ctx, brand.title, DISPLAY, 140, 380);
    ctx.font = `${ts}px ${DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.lineWidth = 30;
    ctx.strokeStyle = C.paper;
    ctx.strokeText(brand.title, 0, 0);
    ctx.restore();
    ctx.fillStyle = C.signal;
    ctx.fillText(brand.title, 0, 0);
  });

  // ticket number on a starburst
  place(598, 178, 0.14 + wob(1), popIn(rec, 0.2), () => {
    starPath(ctx, 104);
    dieCut(ctx, C.second, 10);
    ctx.fillStyle = C.paper;
    ctx.textAlign = 'center';
    ctx.font = `700 22px ${MONO}`;
    ctx.fillText('№', 0, -24);
    ctx.font = `46px ${DISPLAY}`;
    ctx.fillText(f.ticketNo, 0, 28);
  });

  // logo
  if (brand.logo) {
    place(106, 360, 0, popIn(rec, 0.3), () => {
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      dieCut(ctx, C.paper, 8);
      drawLogo(f, 0, 0, 46, C.paper, C.paper);
    });
  }

  // hashtag pill
  place(70, 1000, -0.06 + wob(2), popIn(rec, 0.45), () => {
    const hs = fitFont(ctx, brand.hashtag, DISPLAY, 46, 440);
    ctx.font = `${hs}px ${DISPLAY}`;
    const tw = ctx.measureText(brand.hashtag).width;
    rr(ctx, 0, -50, tw + 56, 80, 40);
    dieCut(ctx, C.signal, 9);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'left';
    ctx.fillText(brand.hashtag, 28, 10);
  });

  // date tag
  place(560, 960, 0.12 + wob(3), popIn(rec, 0.6), () => {
    rr(ctx, -10, -34, 150, 52, 8);
    dieCut(ctx, C.ink, 7);
    ctx.fillStyle = C.paper;
    ctx.font = `700 22px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(brand.date, 2, 0);
  });

  // speech bubble with the name (or the tagline)
  place(360, 1150, 0.03 + wob(4), popIn(rec, 0.75), () => {
    const text = f.caption || brand.tagline[lang];
    const fam = f.caption ? NAME_FONT : BODY;
    const size = fitFont(ctx, text, fam, f.caption ? 50 : 38, 540);
    ctx.font = f.caption ? `${size}px ${fam}` : `700 ${size}px ${fam}`;
    const tw = ctx.measureText(text).width;
    const bw = tw + 70;
    rr(ctx, -bw / 2, -52, bw, 96, 30);
    ctx.moveTo(-bw / 2 + 60, -52);
    ctx.lineTo(-bw / 2 + 40, -96);
    ctx.lineTo(-bw / 2 + 110, -52);
    dieCut(ctx, C.paper, 8);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.fillText(text, 0, 12);
  });

  // little asterisks
  [
    [640, 520, 18, 0.9],
    [70, 640, 14, 1.0],
    [650, 1240, 16, 1.1],
  ].forEach(([x, y, r, at], i) => {
    const s = popIn(rec, at);
    if (s > 0.01) asterisk(ctx, x, y, r * s, i === 1 ? C.second : C.signal, t * (i % 2 ? -1 : 1));
  });

  if (outro > 0) {
    const d = easeOut(outro / 0.25);
    ctx.fillStyle = `rgba(255,74,28,${d})`;
    ctx.fillRect(0, 0, W, H);
    const slap = outro < 0.2 ? 0 : 1 + (1 - easeOut((outro - 0.2) / 0.22)) * 0.9;
    if (slap > 0) {
      place(W / 2, 600, -0.05, slap, () => {
        const ts = fitFont(ctx, brand.title, DISPLAY, 200, 600);
        ctx.font = `${ts}px ${DISPLAY}`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 36;
        ctx.strokeStyle = C.paper;
        ctx.strokeText(brand.title, 0, 0);
        ctx.fillStyle = C.ink;
        ctx.fillText(brand.title, 0, 0);
      });
    }
    place(W / 2, 760, 0.04, popIn((outro - 0.35) * OUTRO_ANIM, 0), () => {
      const hs = fitFont(ctx, brand.hashtag, DISPLAY, 50, 520);
      ctx.font = `${hs}px ${DISPLAY}`;
      const tw = ctx.measureText(brand.hashtag).width;
      rr(ctx, -tw / 2 - 30, -54, tw + 60, 84, 42);
      dieCut(ctx, C.second, 9);
      ctx.fillStyle = C.paper;
      ctx.textAlign = 'center';
      ctx.fillText(brand.hashtag, 0, 8);
    });
    endLines(ctx, f, W / 2, 900, C.ink, clamp((outro - 0.55) / 0.25));
  }
}

/* ───────────────────────── shared: opening card ───────────────────────── */
const introColors: Record<TemplateId, [string, string, string]> = {
  afisha: [C.paper, C.signal, C.ink],
  chipta: [C.second, C.paper, C.signal],
  kadr: [C.ink, C.paper, C.signal],
  tablo: [C.ink, C.paper, C.signal],
  lenta: ['#16140f', C.signal, C.paper],
  stiker: [C.signal, C.ink, C.paper],
};

/** A full-frame card with the title that splits open to reveal the camera. p: 0..1 */
function introCard(f: Frame, id: TemplateId, p: number) {
  const { ctx } = f;
  const [bg, fg, acc] = introColors[id];
  const split = easeIn((p - 0.58) / 0.42);
  const content = () => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const letters = Array.from(brand.title);
    const size = fitFont(ctx, brand.title, DISPLAY, 230, 620);
    ctx.font = `${size}px ${DISPLAY}`;
    const ws = letters.map((l) => ctx.measureText(l).width);
    let x = W / 2 - ws.reduce((a, b) => a + b, 0) / 2;
    ctx.textAlign = 'left';
    letters.forEach((l, i) => {
      const k = easeBack((p * INTRO_SECONDS - i * 0.05) / 0.3);
      ctx.globalAlpha = clamp(k * 2);
      ctx.fillStyle = fg;
      ctx.fillText(l, x, H / 2 + size * 0.32 + (1 - k) * 120);
      x += ws[i];
    });
    ctx.globalAlpha = clamp((p - 0.2) / 0.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = acc;
    ctx.font = `700 28px ${MONO}`;
    setSpacing(ctx, 4);
    ctx.fillText(`№ ${f.ticketNo}`, W / 2, H / 2 - size * 0.55);
    setSpacing(ctx, 0);
    if (f.caption) {
      ctx.font = `${fitFont(ctx, f.caption, NAME_FONT, 44, 600)}px ${NAME_FONT}`;
      ctx.fillText(f.caption, W / 2, H / 2 + size * 0.32 + 90);
    }
    ctx.globalAlpha = 1;
  };
  const dy = split * (H / 2 + 20);
  // each half carries its own clip, so the card tears apart instead of sliding
  ctx.save();
  ctx.translate(0, -dy);
  ctx.beginPath();
  ctx.rect(0, 0, W, H / 2);
  ctx.clip();
  content();
  ctx.restore();
  ctx.save();
  ctx.translate(0, dy);
  ctx.beginPath();
  ctx.rect(0, H / 2, W, H / 2);
  ctx.clip();
  content();
  ctx.restore();
}

function easeIn(x: number) {
  const c = clamp(x);
  return c * c * c;
}

/* ───────────────────────── shared: confetti burst ───────────────────────── */
interface Bit {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  spin: number;
  kind: number;
  color: string;
  size: number;
  phase: number;
}
const burstCache = new Map<string, Bit[]>();
function bitsFor(seed: string): Bit[] {
  let b = burstCache.get(seed);
  if (b) return b;
  const rnd = seeded(parseInt(seed, 10) * 13 + 5);
  const colors = [C.signal, C.second, C.paper, '#FFC24A'];
  b = [];
  for (let i = 0; i < 90; i++) {
    const left = i % 2 === 0;
    const ang = (left ? -72 : -108) * (Math.PI / 180) + (rnd() - 0.5) * 1.1;
    const sp = 900 + rnd() * 1700;
    b.push({
      ox: left ? 40 : W - 40,
      oy: H - 60,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      spin: (rnd() - 0.5) * 14,
      kind: Math.floor(rnd() * 3),
      color: colors[Math.floor(rnd() * colors.length)],
      size: 10 + rnd() * 10,
      phase: rnd() * 6,
    });
  }
  burstCache.set(seed, b);
  return b;
}

/** Two confetti poppers from the bottom corners. sec = seconds since the burst. */
function burst(f: Frame, sec: number) {
  if (sec <= 0 || sec > 2.4) return;
  const { ctx } = f;
  const k = 1.5; // air drag
  const g = 820;
  const drag = (1 - Math.exp(-k * sec)) / k;
  const fade = clamp((2.4 - sec) / 0.5);
  for (const b of bitsFor(f.ticketNo)) {
    // drag slows the shot, gravity pulls down towards a terminal fall speed
    const x = b.ox + b.vx * drag + Math.sin(sec * 3 + b.phase) * 18;
    const y = b.oy + b.vy * drag + (g / k) * (sec - drag);
    if (y > H + 40) continue;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.rotate(b.spin * sec + b.phase);
    ctx.fillStyle = b.color;
    if (b.kind === 0) {
      ctx.scale(1, Math.cos(sec * 9 + b.phase));
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
    } else if (b.kind === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, b.size * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else {
      asterisk(ctx, 0, 0, b.size * 0.45, b.color);
    }
    ctx.restore();
  }
}

const drawers: Record<TemplateId, (f: Frame) => void> = { afisha, chipta, kadr, tablo, lenta, stiker };

/** Seconds into the end card when the confetti fires. */
const BURST_AT = 0.95;

/** Draw one frame of a template, scaled to the canvas size. */
export function drawTemplate(id: TemplateId, f: Frame) {
  const { ctx, w, h } = f;
  ctx.save();
  ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
  ctx.textBaseline = 'alphabetic';
  const raw = f.rec;
  const outroSec = f.outro * OUTRO_SECONDS;
  drawers[id]({
    ...f,
    rec: raw === null ? null : Math.max(0, raw - INTRO_SECONDS),
    outro: f.outro > 0 ? clamp(outroSec / OUTRO_ANIM) : 0,
  });
  if (raw !== null && raw < INTRO_SECONDS && f.outro === 0) introCard(f, id, raw / INTRO_SECONDS);
  if (f.outro > 0) burst(f, outroSec - BURST_AT);
  ctx.restore();
}
