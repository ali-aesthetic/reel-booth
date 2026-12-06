/**
 * A drawn stand-in for the camera: a cut-paper person waving under string lights.
 * Used in demo mode (no camera, or camera blocked) and in the template thumbnails.
 */
const W = 720;
const H = 1280;

const bulbs = Array.from({ length: 11 }, (_, i) => i / 10);
const dots = Array.from({ length: 16 }, (_, i) => {
  const r = Math.sin(i * 91.7) * 0.5 + 0.5;
  const q = Math.sin(i * 37.3) * 0.5 + 0.5;
  return { x: r * W, y: 120 + q * 700, s: 30 + ((i * 13) % 50), sp: 0.15 + q * 0.3, hue: i % 3 };
});

export function createDemoSource() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  function draw(t: number) {
    // Evening sky
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#13262a');
    bg.addColorStop(0.55, '#2b2a22');
    bg.addColorStop(1, '#5a3a1e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Out-of-focus lights
    for (const d of dots) {
      const x = (d.x + t * d.sp * 20) % (W + 100) - 50;
      const y = d.y + Math.sin(t * d.sp + d.x) * 12;
      const col = d.hue === 0 ? '255,180,90' : d.hue === 1 ? '255,90,50' : '240,230,210';
      const gr = ctx.createRadialGradient(x, y, 0, x, y, d.s);
      gr.addColorStop(0, `rgba(${col},0.38)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x, y, d.s, 0, Math.PI * 2);
      ctx.fill();
    }

    // String of bulbs
    ctx.strokeStyle = 'rgba(20,18,14,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const sag = (u: number) => 210 + Math.sin(u * Math.PI) * 120 + Math.sin(t * 0.8) * 4;
    for (let u = 0; u <= 1.001; u += 0.02) {
      const x = -20 + u * (W + 40);
      if (u === 0) ctx.moveTo(x, sag(u));
      else ctx.lineTo(x, sag(u));
    }
    ctx.stroke();
    bulbs.forEach((u, i) => {
      const x = -20 + u * (W + 40);
      const y = sag(u) + 14;
      const on = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.7);
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 34);
      gr.addColorStop(0, `rgba(255,214,140,${0.9 * on})`);
      gr.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,236,200,${on})`;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    // Person
    const sway = Math.sin(t * 1.3) * 16;
    const bob = Math.sin(t * 2.6) * 6;
    const cx = 340 + sway;
    const body = '#1d1915';
    const rim = 'rgba(255,170,90,0.9)';

    // waving arm (behind the body)
    const wave = Math.sin(t * 6) * 0.35;
    const sx = cx + 150;
    const sy = 1010 + bob;
    const ex = sx + 70;
    const ey = sy - 170;
    const hx = ex + Math.sin(wave) * 120;
    const hy = ey - Math.cos(wave) * 120;
    ctx.lineCap = 'round';
    ctx.strokeStyle = body;
    ctx.lineWidth = 78;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(hx, hy, 54, 0, Math.PI * 2);
    ctx.fill();

    // shoulders
    ctx.beginPath();
    ctx.moveTo(cx - 290, H);
    ctx.bezierCurveTo(cx - 280, 1060 + bob, cx - 200, 980 + bob, cx - 70, 960 + bob);
    ctx.lineTo(cx + 70, 960 + bob);
    ctx.bezierCurveTo(cx + 200, 980 + bob, cx + 280, 1060 + bob, cx + 290, H);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 285, H - 30);
    ctx.bezierCurveTo(cx - 275, 1060 + bob, cx - 200, 985 + bob, cx - 80, 966 + bob);
    ctx.stroke();

    // neck + head
    ctx.fillStyle = body;
    ctx.fillRect(cx - 52, 860 + bob, 104, 120);
    ctx.beginPath();
    ctx.ellipse(cx, 740 + bob, 128, 156, Math.sin(t * 1.3) * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, 740 + bob, 128, 156, Math.sin(t * 1.3) * 0.05, Math.PI * 0.62, Math.PI * 1.3);
    ctx.stroke();
  }

  return { canvas, draw, width: W, height: H };
}
