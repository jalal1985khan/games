import { GAME } from './game.js';
import { rng } from './noise.js';

// Brush-lettered title, painted on a canvas so it stays original and sharp at any size
export function drawLogo(cv) {
  const W = (cv.width = 1500), H = (cv.height = 900), c = cv.getContext('2d'), r = rng(12);
  const stroke = (x, y, len, th, col) => { // dry-brush streak
    c.fillStyle = col; c.beginPath(); c.moveTo(x, y);
    const n = 14;
    for (let i = 0; i <= n; i++) c.lineTo(x + (len * i) / n, y - th / 2 + (r() - 0.5) * th * 0.35);
    c.lineTo(x + len + 20 + r() * 50, y - th * 0.3 + r() * th * 0.3);
    for (let i = n; i >= 0; i--) c.lineTo(x + (len * i) / n, y + th / 2 + (r() - 0.5) * th * 0.35);
    c.lineTo(x - 20 - r() * 50, y + (r() - 0.5) * th); c.fill();
  };
  c.translate(W / 2, H / 2); c.rotate(-0.14); c.translate(-W / 2, -H / 2);
  const splash = (x0, y0, w, h, n, col) => {
    for (let i = 0; i < n; i++) { const y = y0 + (i / (n - 1)) * h; stroke(x0 + (r() - 0.5) * 90, y, w + (r() - 0.5) * 130, 26 + r() * 30, col); }
    for (let i = 0; i < 46; i++) { c.fillStyle = col; const e = r() < 0.5; c.beginPath(); c.ellipse(e ? x0 - r() * 100 : x0 + w + r() * 110, y0 + r() * h, 3 + r() * 14, 1 + r() * 3.5, -0.1, 0, 7); c.fill(); }
  };
  splash(330, 110, 760, 300, 15, '#0a0a0b'); splash(230, 390, 1080, 220, 12, '#0a0a0b');
  for (let i = 0; i < 5; i++) stroke(150 + r() * 80, 610 + i * 7, 1050 + r() * 120, 5, '#ffd60a');
  for (let i = 0; i < 6; i++) stroke(395 + (r() - 0.5) * 50, 668 + i * 14, 760 + (r() - 0.5) * 60, 20 + r() * 8, '#ffd60a');
  const word = (t, x, y, size, col, sx = 1) => {
    c.save(); c.translate(x, y); c.transform(sx, 0, -0.16, 1, 0, 0);
    c.font = `${size}px "Permanent Marker", "Barlow Condensed", sans-serif`; c.textAlign = 'center';
    c.lineJoin = 'round'; c.strokeStyle = '#0a0a0b'; c.lineWidth = 34; c.strokeText(t, 0, 0);
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 9; c.fillText(t, 0, 0); c.strokeText(t, 0, 0);
    c.restore();
  };
  const [one, two, three] = GAME.logo; word(one, 720, 385, one.length > 3 ? 285 : 360, '#fff', 1.02); word(two, two.length > 4 ? 520 : 470, 600, 205, '#ffd60a', 0.98); word(three, two.length > 4 ? 1085 : 1010, 595, three.length > 4 ? 172 : 185, '#fff', 0.98);
  c.fillStyle = '#0a0a0b'; c.font = 'italic 700 74px "Barlow Condensed", sans-serif'; c.textAlign = 'center';
  c.fillText('RIDE  •  RACE  •  EXPLORE', 778, 728);
}
