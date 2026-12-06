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
}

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
  ctx.font = `600 26px ${BODY}`;
  ctx.fillText(brand.tagline[lang], 58, y + 156);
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
  ctx.font = `600 30px ${BODY}`;
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.fillText(brand.tagline[lang], 44, 1166 + rise);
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
    }
  }
}

const drawers: Record<TemplateId, (f: Frame) => void> = { afisha, chipta, kadr };

/** Draw one frame of a template, scaled to the canvas size. */
export function drawTemplate(id: TemplateId, f: Frame) {
  const { ctx, w, h } = f;
  ctx.save();
  ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
  ctx.textBaseline = 'alphabetic';
  drawers[id](f);
  ctx.restore();
}

export const OUTRO_SECONDS = 1.4;
