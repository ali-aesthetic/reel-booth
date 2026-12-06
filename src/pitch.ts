import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/dela-gothic-one/cyrillic-400.css';
import '@fontsource/onest/400.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './style.css';
import './pitch.css';
import QRCode from 'qrcode';
import { brand, templates } from './brand.config';
import { drawTemplate } from './templates';
import { createDemoSource } from './demoSource';

const demo = createDemoSource();
const logo = brand.logo ? Object.assign(new Image(), { src: brand.logo }) : null;
const names = ['Лола', 'Тимур', '', 'Нодира и Азиз', 'Камила', ''];
const tickets = ['0514', '0515', '0516', '0517', '0518', '0519'];

document.querySelectorAll('.brand-word').forEach((n) => (n.textContent = brand.title));
const wrap = document.querySelector('.p-reels')!;
const reels = templates.map((t, i) => {
  const fig = document.createElement('figure');
  const c = document.createElement('canvas');
  c.width = 270;
  c.height = 480;
  const cap = document.createElement('figcaption');
  cap.textContent = `0${i + 1} ${t.name.ru}`;
  fig.append(c, cap);
  wrap.appendChild(fig);
  return { id: t.id, ctx: c.getContext('2d')!, c, i };
});

const visible = new Set<number>();
const io = new IntersectionObserver((es) =>
  es.forEach((e) => {
    const i = Number((e.target as HTMLElement).dataset.i);
    if (e.isIntersecting) visible.add(i);
    else visible.delete(i);
  }),
);
wrap.querySelectorAll('figure').forEach((f, i) => {
  (f as HTMLElement).dataset.i = String(i);
  io.observe(f);
});

const t0 = performance.now();
let frame = 0;
function loop(now: number) {
  const t = (now - t0) / 1000;
  if (frame++ % 2 === 0 && visible.size) {
    demo.draw(t);
    for (const r of reels) {
      if (!visible.has(r.i)) continue;
      // each reel plays a short take on its own clock, so the row never moves in lockstep
      const cycle = 9;
      const local = (t + r.i * 1.5) % cycle;
      const rec = local < 6.6 ? local : null;
      const outro = local >= 6.6 ? Math.min(1, (local - 6.6) / 2.4) : 0;
      drawTemplate(r.id, {
        ctx: r.ctx,
        w: r.c.width,
        h: r.c.height,
        t,
        rec: outro > 0 ? 6.6 : rec,
        outro,
        src: demo.canvas,
        sw: demo.width,
        sh: demo.height,
        mirror: false,
        lang: 'ru',
        ticketNo: tickets[r.i],
        logo,
        caption: names[r.i],
      });
    }
  }
  requestAnimationFrame(loop);
}

const url = location.origin + '/';
document.querySelectorAll('.js-purl').forEach((n) => (n.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '')));
QRCode.toCanvas(document.getElementById('pqr') as HTMLCanvasElement, url, {
  width: 360,
  margin: 1,
  color: { dark: brand.colors.ink, light: brand.colors.paper },
}).catch(() => {});

document.fonts.load(`80px "Dela Gothic One"`, `${brand.title}АБВ`).finally(() => requestAnimationFrame(loop));
