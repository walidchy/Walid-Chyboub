// The chart in the corner of a flight and of a jump: the galaxy from above, with the
// hole in the middle, turned so that the way ahead is always up. Everything on it is
// where it is in the scene: each world on its orbit in its own colour, the edge of the
// gravity well, the ship or the suit, and the way it is going. A world still to explore
// stands out; one that has been seen stays as a faint dot.
export const SPAN = 26;
const TAU = Math.PI * 2;

export function makeRadar(canvas, list, well) {
  const c = canvas.getContext('2d'); let size = 0, dpr = 0, back = null;
  // What never changes is drawn once: the light of the bulge and the edge of the well.
  function lay() {
    back = document.createElement('canvas'); back.width = back.height = size * dpr; const b = back.getContext('2d'), m = size / 2, R = m - 1, k = (R - 5) / SPAN; b.scale(dpr, dpr);
    b.beginPath(); b.arc(m, m, R, 0, TAU); b.fillStyle = 'rgba(4,8,20,.74)'; b.fill(); b.save(); b.clip();
    const glow = b.createRadialGradient(m, m, 0, m, m, 17 * k); glow.addColorStop(0, 'rgba(255,186,118,.34)'); glow.addColorStop(.35, 'rgba(255,170,100,.1)'); glow.addColorStop(1, 'rgba(120,150,255,0)'); b.fillStyle = glow; b.fillRect(0, 0, size, size);
    b.lineWidth = 1; for (const w of list) { b.beginPath(); b.arc(m, m, w.L.orbit * k, 0, TAU); b.strokeStyle = 'rgba(190,212,255,.06)'; b.stroke(); }
    b.setLineDash([2, 4]); b.beginPath(); b.arc(m, m, well * k, 0, TAU); b.strokeStyle = 'rgba(255,207,143,.42)'; b.stroke(); b.setLineDash([]); b.restore();
    b.beginPath(); b.arc(m, m, 6 * k, 0, TAU); b.fillStyle = 'rgba(255,190,120,.85)'; b.fill(); b.beginPath(); b.arc(m, m, 2.7 * k, 0, TAU); b.fillStyle = '#04060d'; b.fill();
    b.beginPath(); b.arc(m, m, R, 0, TAU); b.strokeStyle = 'rgba(206,224,255,.2)'; b.stroke();
  }
  // at: where the visitor is. heading: the turn about the vertical, as three.js counts it. path: [x, z, x, z, ...] and how it ends.
  return function draw({ at, heading, seen, target = -1, path = null, end = null }) {
    const now = canvas.clientWidth, sharp = Math.min(2, devicePixelRatio || 1); if (!now) return;
    if (now !== size || sharp !== dpr) { size = now; dpr = sharp; canvas.width = canvas.height = size * dpr; lay(); }
    const m = size / 2, R = m - 6, k = R / SPAN, cos = Math.cos(heading), sin = Math.sin(heading);
    const X = (x, z) => m + (x * cos - z * sin) * k, Y = (x, z) => m + (x * sin + z * cos) * k;
    // Past the edge of the chart a mark waits on its rim.
    const put = (x, z) => { let a = X(x, z) - m, b = Y(x, z) - m; const far = Math.hypot(a, b); if (far > R) a *= R / far, b *= R / far; return [m + a, m + b]; };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(back, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [x, y] = put(at.x, at.z);
    c.save(); c.beginPath(); c.arc(m, m, m - 1, 0, TAU); c.clip(); c.lineCap = 'round';
    if (path?.length > 3) {
      // Where it drifts from here if nothing fires. It fades with time, and warms when it ends in the hole.
      const n = path.length / 2, tone = end === 'horizon' ? '255,190,110' : end === 'world' ? '150,235,190' : '176,212,255'; c.lineWidth = 1.5;
      for (let i = 1; i < n; i++) { c.beginPath(); c.moveTo(X(path[i * 2 - 2], path[i * 2 - 1]), Y(path[i * 2 - 2], path[i * 2 - 1])); c.lineTo(X(path[i * 2], path[i * 2 + 1]), Y(path[i * 2], path[i * 2 + 1])); c.strokeStyle = `rgba(${tone},${(.95 - .75 * i / n).toFixed(2)})`; c.stroke(); }
    }
    if (target >= 0) { const w = list[target], [a, b] = put(w.pos.x, w.pos.z); c.setLineDash([3, 4]); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,207,143,.8)'; c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); c.setLineDash([]); }
    c.restore();
    list.forEach((w, i) => {
      const [a, b] = put(w.pos.x, w.pos.z), old = seen.has(i) && i !== target, r = 1.5 + w.r * .9; c.globalAlpha = old ? .4 : 1; c.fillStyle = w.L.c[1]; c.beginPath(); c.arc(a, b, old ? r * .75 : r, 0, TAU); c.fill();
      if (i === target) { c.lineWidth = 1.4; c.strokeStyle = '#ffcf8f'; c.beginPath(); c.arc(a, b, r + 3.5, 0, TAU); c.stroke(); }
    });
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.strokeStyle = '#04060d'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y - 6.5); c.lineTo(x + 4.6, y + 5); c.lineTo(x, y + 2.6); c.lineTo(x - 4.6, y + 5); c.closePath(); c.stroke(); c.fill();
  };
}
