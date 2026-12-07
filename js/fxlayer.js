// Tam ekran konfeti katmanı (oyunun ve pencerelerin üstünde, dokunmaları engellemez)

export const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const cv = document.createElement("canvas");
cv.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:40";
document.body.appendChild(cv);
const g = cv.getContext("2d");
let parts = [], running = false;

// origin: {x, y} ekran koordinatı; verilmezse ekranın üstünden yağar
export function confetti({ count = 120, colors = ["#ffcf5a", "#ff6b6b", "#7bd389", "#4d9de0", "#9b6dff"], origin = null } = {}) {
  if (reduceMotion) count = Math.ceil(count / 4);
  const w = innerWidth;
  for (let i = 0; i < count; i++) {
    const a = origin ? -Math.PI / 2 + (Math.random() - 0.5) * 1.8 : Math.PI / 2;
    const sp = origin ? 6 + Math.random() * 8 : 1 + Math.random() * 3;
    parts.push({
      x: origin ? origin.x : Math.random() * w,
      y: origin ? origin.y : -20 - Math.random() * 200,
      vx: Math.cos(a) * sp + (origin ? 0 : (Math.random() - 0.5) * 2),
      vy: Math.sin(a) * sp,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      flip: Math.random() * 6, vf: 0.1 + Math.random() * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1,
    });
  }
  if (!running) { running = true; requestAnimationFrame(loop); }
}

function loop() {
  const d = window.devicePixelRatio || 1;
  if (cv.width !== innerWidth * d || cv.height !== innerHeight * d) { cv.width = innerWidth * d; cv.height = innerHeight * d; }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of parts) {
    p.vy += 0.18; p.vx *= 0.99; p.vy = Math.min(p.vy, 6);
    p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.flip += p.vf;
    if (p.y > innerHeight + 30) p.life = 0;
    g.save();
    g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.flip));
    g.fillStyle = p.color;
    g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    g.restore();
  }
  parts = parts.filter(p => p.life > 0);
  if (parts.length) requestAnimationFrame(loop);
  else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
}
