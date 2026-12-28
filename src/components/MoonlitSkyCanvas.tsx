import { useEffect, useRef } from 'react';

interface MoonlitSkyCanvasProps {
  breathDurationSec: number;
  heartColor: string;
}

interface Star {
  x: number;
  y: number;
  r: number;
  base: number;
  speed: number;
  phase: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  life: number;
  maxLife: number;
}

function createStars(count: number): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < count; i += 1) {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7 + 13) % 233280) / 233280;
    const r3 = ((seed * 17 + 29) % 233280) / 233280;
    stars.push({
      x: r1,
      y: r2 * 0.85,
      r: 0.6 + r3 * 1.6,
      base: 0.35 + r3 * 0.55,
      speed: 0.6 + r1 * 1.8,
      phase: r2 * Math.PI * 2,
    });
  }
  return stars;
}

function spawnMeteor(w: number, h: number): Meteor {
  const fromRight = Math.random() > 0.25;
  return {
    x: fromRight ? w * (0.45 + Math.random() * 0.6) : w * (0.05 + Math.random() * 0.4),
    y: h * (Math.random() * 0.45),
    vx: -(240 + Math.random() * 180),
    vy: 130 + Math.random() * 100,
    len: 70 + Math.random() * 80,
    alpha: 0.85,
    life: 0,
    maxLife: 0.9 + Math.random() * 0.7,
  };
}

function drawMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, breathPulse: number): void {
  const haloR = radius * (1.85 + breathPulse * 0.22);
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, haloR);
  halo.addColorStop(0, `rgba(186, 230, 253, ${0.42 + breathPulse * 0.14})`);
  halo.addColorStop(0.5, `rgba(56, 189, 248, ${0.18 + breathPulse * 0.08})`);
  halo.addColorStop(1, 'rgba(12, 53, 89, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(cx - radius * 0.22, cy - radius * 0.2, radius * 0.08, cx, cy, radius);
  body.addColorStop(0, '#f0f9ff');
  body.addColorStop(0.55, '#bae6fd');
  body.addColorStop(0.88, '#7dd3fc');
  body.addColorStop(1, '#38bdf8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle translucent lunar maria craters
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const craters = [
    [-0.28, -0.22, 0.22, 0.1],
    [0.24, -0.1, 0.26, 0.08],
    [-0.1, 0.26, 0.3, 0.09],
    [0.32, 0.34, 0.18, 0.07],
    [-0.42, 0.15, 0.16, 0.06],
  ];
  for (const [ox, oy, rr, a] of craters) {
    ctx.fillStyle = `rgba(14, 116, 144, ${a})`;
    ctx.beginPath();
    ctx.arc(cx + ox * radius, cy + oy * radius, rr * radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function MoonlitSkyCanvas({ breathDurationSec, heartColor }: MoonlitSkyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const breathRef = useRef(breathDurationSec);
  const colorRef = useRef(heartColor);
  breathRef.current = breathDurationSec;
  colorRef.current = heartColor;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStars(130);
    let meteors: Meteor[] = [];
    let spawnTimer = 0.8;
    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      const w = canvas.clientWidth || 800;
      const h = canvas.clientHeight || 540;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#020b18');
      sky.addColorStop(0.5, '#082947');
      sky.addColorStop(1, '#124e70');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * s.speed + s.phase);
        ctx.fillStyle = `rgba(224, 242, 254, ${s.base * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const breathPhase = (Math.sin((elapsed * Math.PI * 2) / Math.max(2.2, breathRef.current)) + 1) / 2;
      const moonR = Math.min(w, h) * 0.27;
      drawMoon(ctx, w * 0.33, h * 0.42, moonR, breathPhase);

      spawnTimer -= dt;
      if (spawnTimer <= 0 && meteors.length < 4) {
        meteors.push(spawnMeteor(w, h));
        spawnTimer = 1.4 + Math.random() * 2.2;
      }

      meteors = meteors.filter((m) => m.life < m.maxLife);
      for (const m of meteors) {
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const fade = Math.sin((m.life / m.maxLife) * Math.PI);
        const norm = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / norm) * m.len;
        const ty = m.y - (m.vy / norm) * m.len;
        const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
        grad.addColorStop(0, `rgba(240, 249, 255, ${m.alpha * fade})`);
        grad.addColorStop(0.35, `rgba(125, 211, 252, ${0.55 * fade})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  );
}
