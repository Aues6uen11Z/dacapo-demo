import { useEffect, useRef } from "react";
import { useApp } from "@/store/app";

/*
 * A slender plume of night-sky light emerging from behind the circular run/stop button
 * inside the header of the Running card. It takes zero layout space of its own:
 *   - root sits right under the button centre, so the circular button naturally caps it
 *     (no pointy arrow nose);
 *   - the ribbon curves gently S-wise to the left and dissolves into drifting stardust;
 *   - three asymmetric, arched crystal plumes fan upward on one side only, like swept
 *     feathers of light rather than a symmetric arrowhead.
 */

const TAU = Math.PI * 2;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = seeded(1207);
const NOISE = Array.from({ length: 256 }, () => rand());
const noise = (x: number) => {
  const i = Math.floor(x), f = x - i;
  return lerp(NOISE[i & 255], NOISE[(i + 1) & 255], f * f * (3 - 2 * f));
};
const STARS = Array.from({ length: 165 }, () => {
  const m = rand();
  return { s: rand(), v: (rand() * 2 - 1) * 0.84, mag: m * m * m, tw: 1.4 + rand() * 4.2, ph: rand() * TAU, tint: rand() };
});

/** Single-sided arched crystal plumes fanning gently upward from behind the button (never symmetric, never an arrow). */
const PLUMES = [
  { a: 11, len: 52, w: 2.9, bow: 0.11, root: 0.08 },
  { a: 23, len: 38, w: 2.35, bow: 0.13, root: 0.05 },
  { a: 36, len: 25, w: 1.85, bow: 0.14, root: 0.03 },
];
const bladeShape = (v: number) => (v < 0.26 ? smooth(0, 0.26, v) : Math.pow(1 - (v - 0.26) / 0.74, 1.2));

type Stop = [offset: number, rgb: string, alpha: number];
interface Palette {
  ribbon: Stop[];
  halo: string; haloAlpha: number; haloRadius: number;
  bladeFill: [string, number, string, number];
  bladeLine: [string, number, string, number];
  dust: string[];
  shard: string;
  glow: boolean;
}
const LIGHT: Palette = {
  ribbon: [
    [0, "255,214,246", 0.9],
    [0.14, "242,118,218", 0.92],
    [0.32, "160,88,238", 0.88],
    [0.58, "98,62,202", 0.78],
    [0.82, "86,56,186", 0.34],
    [1, "86,56,186", 0],
  ],
  halo: "234,102,212", haloAlpha: 0.22, haloRadius: 21,
  bladeFill: ["248,130,222", 0.3, "168,128,248", 0.06],
  bladeLine: ["226,76,198", 0.82, "140,94,234", 0.42],
  dust: ["rgb(228,84,200)", "rgb(242,138,220)", "rgb(142,96,240)", "rgb(182,150,252)"],
  shard: "rgb(112,74,210)",
  glow: false,
};
const DARK: Palette = {
  ribbon: [
    [0, "255,228,250", 0.95],
    [0.14, "248,130,226", 0.95],
    [0.32, "172,102,250", 0.9],
    [0.58, "110,74,224", 0.82],
    [0.82, "92,62,202", 0.38],
    [1, "92,62,202", 0],
  ],
  halo: "248,122,228", haloAlpha: 0.36, haloRadius: 24,
  bladeFill: ["255,168,238", 0.34, "186,148,255", 0.08],
  bladeLine: ["255,242,255", 0.9, "214,192,255", 0.5],
  dust: ["rgb(255,255,255)", "rgb(255,194,242)", "rgb(206,180,255)", "rgb(186,226,255)"],
  shard: "rgb(150,118,255)",
  glow: true,
};

interface Dust {
  x: number; y: number; vx: number; vy: number;
  age: number; ttl: number; size: number;
  kind: number; tone: number; tw: number; ph: number; rot: number; vr: number;
}
interface Tip { x: number; y: number; dx: number; dy: number }

/**
 * `anchor` is the button centre measured from the right edge (`x`) and top edge (`y`) of the canvas.
 */
export function StarTrail({ active, pulseKey, anchor }: { active: boolean; pulseKey: string; anchor: { x: number; y: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;
  const live = useRef({ active, pulseKey, burst: 0, flare: -1 });
  const wake = useRef(() => {});
  const reduced = useApp((s) => s.reduceMotion);

  useEffect(() => {
    const st = live.current;
    if (st.active !== active) {
      st.burst = active ? 10 : 24;
      st.flare = active ? 0.12 : -1;
    } else if (active && pulseKey && st.pulseKey !== pulseKey) {
      st.burst = 14;
      st.flare = 0;
    }
    st.active = active;
    st.pulseKey = pulseKey;
    wake.current();
  }, [active, pulseKey]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let still = reduced || motionQuery.matches;
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0;
    let time = 6.2, flow = 0, u = 0, emit = 0, flareAt = -10;
    const dust: Dust[] = [];
    const tips: Tip[] = [];
    if (live.current.active) live.current.flare = 0.12;

    // Cubic S-curve starting right beneath the button centre so the button disc caps its head cleanly.
    const spine = () => {
      const a = anchorRef.current;
      const cx = W - a.x, cy = a.y;
      const reach = Math.min(138, Math.max(88, cx - 102));
      const tx = cx - reach;
      const wave = Math.sin(time * 0.9) * 1.4;
      return {
        x0: cx, y0: cy + 2,
        x1: lerp(cx, tx, 0.34), y1: cy + 5.5 + wave * 0.35,
        x2: lerp(cx, tx, 0.68), y2: cy - 3.6 + wave * 0.65,
        x3: tx, y3: cy + 1.2 + wave,
      };
    };
    type Spine = ReturnType<typeof spine>;
    const point = (f: Spine, s: number) => {
      const k = 1 - s, k2 = k * k, s2 = s * s;
      const x = k2 * k * f.x0 + 3 * k2 * s * f.x1 + 3 * k * s2 * f.x2 + s2 * s * f.x3;
      const y = k2 * k * f.y0 + 3 * k2 * s * f.y1 + 3 * k * s2 * f.y2 + s2 * s * f.y3;
      const dx = 3 * k2 * (f.x1 - f.x0) + 6 * k * s * (f.x2 - f.x1) + 3 * s2 * (f.x3 - f.x2);
      const dy = 3 * k2 * (f.y1 - f.y0) + 6 * k * s * (f.y2 - f.y1) + 3 * s2 * (f.y3 - f.y2);
      const l = Math.hypot(dx, dy) || 1;
      // Since dx < 0 (leftward), (-dy, dx)/l points upward (negative screen y).
      return { x, y, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l };
    };
    // Broad behind the button (where the button covers the centre), then tapering into a fine wisp.
    const half = (q: number) => 6.2 * (0.55 + 0.45 * smooth(0, 0.14, q)) * Math.pow(1 - q, 0.72) * (1 + 0.06 * Math.sin(q * 8 - time * 1.7));
    const rag = (q: number, side: number) => {
      const r = smooth(0.32, 0.95, q);
      if (r <= 0) return 1;
      const n = (noise(q * 15 + side * 29.3 - time * 0.55) - 0.44) * 1.3 + (noise(q * 37 + side * 9.7 - time) - 0.5) * 0.55;
      return Math.max(0, 1 + r * n);
    };
    const star4 = (x: number, y: number, r: number, rot: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 ? r * 0.2 : r, a = rot + (i * Math.PI) / 4;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
    };

    const drawDust = (pal: Palette) => {
      if (!dust.length) return;
      if (pal.glow) ctx.globalCompositeOperation = "lighter";
      for (const d of dust) {
        const p = d.age / d.ttl;
        const env = smooth(0, 0.14, p) * (1 - smooth(0.48, 1, p));
        const tw = d.kind === 2 ? 0.32 + 0.68 * Math.pow(Math.abs(Math.sin(time * d.tw + d.ph)), 2) : 0.74 + 0.26 * Math.sin(time * d.tw + d.ph);
        ctx.globalAlpha = clamp(env * tw);
        ctx.fillStyle = d.kind === 3 ? pal.shard : pal.dust[d.tone];
        if (d.kind === 0) {
          ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, TAU); ctx.fill();
        } else if (d.kind === 2) {
          star4(d.x, d.y, d.size * (0.62 + 0.38 * tw), d.rot); ctx.fill();
        } else {
          ctx.save();
          ctx.translate(d.x, d.y);
          if (d.kind === 1) {
            ctx.rotate(d.rot);
            ctx.beginPath(); ctx.moveTo(0, -d.size); ctx.lineTo(d.size * 0.66, 0); ctx.lineTo(0, d.size); ctx.lineTo(-d.size * 0.66, 0); ctx.closePath(); ctx.fill();
          } else {
            ctx.rotate(Math.atan2(d.vy, d.vx) + d.rot);
            ctx.beginPath(); ctx.moveTo(-d.size / 2, 0); ctx.lineTo(0, -0.7); ctx.lineTo(d.size / 2, 0); ctx.lineTo(0, 0.7); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const render = () => {
      const pal = document.documentElement.classList.contains("dark") ? DARK : LIGHT;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (W < 150 || H < 28) return;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const g = u;
      if (g > 0.004) {
        const a = clamp(g * 1.55);
        const fl = time < flareAt ? 0 : Math.exp(-(time - flareAt) * 4.4);
        const f = spine(), end = point(f, g);

        // Contained halo around the button (fits well inside the card edges).
        const br = pal.haloRadius * (1 + 0.35 * fl);
        const halo = ctx.createRadialGradient(f.x0, f.y0 - 1, 6, f.x0, f.y0 - 1, br);
        halo.addColorStop(0, `rgba(${pal.halo},${Math.min(1, pal.haloAlpha * (1 + fl))})`);
        halo.addColorStop(1, `rgba(${pal.halo},0)`);
        ctx.globalAlpha = a;
        ctx.fillStyle = halo;
        ctx.fillRect(f.x0 - br, f.y0 - 1 - br, br * 2, br * 2);

        // One-sided arched crystal plumes rising above the ribbon like swept wing feathers.
        tips.length = 0;
        ctx.globalAlpha = a * smooth(0.18, 0.85, g);
        PLUMES.forEach((b, i) => {
          const root = point(f, b.root * g);
          const spread = Math.pow(g, 1.2) * (1 + 0.2 * fl);
          const ang = ((b.a * spread + Math.sin(time * 0.95 + i * 1.7) * 1.4) * Math.PI) / 180;
          const c = Math.cos(ang), s = Math.sin(ang);
          const dx = root.tx * c + root.nx * s, dy = root.ty * c + root.ny * s;
          // Perpendicular pointing toward the upper side of each plume.
          const px = -dy, py = dx;
          const len = b.len * lerp(0.35, 1, g), M = 14;
          const centre = (v: number, reach: number) => {
            // Graceful upward arch that curves back horizontally toward its tip.
            const arch = Math.sin(Math.PI * Math.pow(v, 0.78)) * len * b.bow;
            return [root.x + dx * len * reach * v + px * arch, root.y + dy * len * reach * v + py * arch];
          };
          const outline = (wide: number, reach: number) => {
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            for (let j = 1; j <= M; j++) {
              const v = j / M, w = bladeShape(v) * b.w * wide, [x, y] = centre(v, reach);
              ctx.lineTo(x + px * w, y + py * w);
            }
            for (let j = M - 1; j >= 1; j--) {
              const v = j / M, w = bladeShape(v) * b.w * wide * 0.38, [x, y] = centre(v, reach);
              ctx.lineTo(x - px * w, y - py * w);
            }
            ctx.closePath();
          };
          const [tipX, tipY] = centre(1, 1);
          const fill = ctx.createLinearGradient(root.x, root.y, tipX, tipY);
          fill.addColorStop(0, `rgba(${pal.bladeFill[0]},${pal.bladeFill[1]})`);
          fill.addColorStop(1, `rgba(${pal.bladeFill[2]},${pal.bladeFill[3]})`);
          const line = ctx.createLinearGradient(root.x, root.y, tipX, tipY);
          line.addColorStop(0, `rgba(${pal.bladeLine[0]},${pal.bladeLine[1]})`);
          line.addColorStop(1, `rgba(${pal.bladeLine[2]},${pal.bladeLine[3]})`);
          outline(1, 1);
          ctx.fillStyle = fill; ctx.fill();
          ctx.strokeStyle = line; ctx.lineWidth = 0.8; ctx.stroke();
          ctx.globalAlpha *= 0.5;
          ctx.lineWidth = 0.55;
          outline(0.5, 0.84); ctx.stroke();
          ctx.globalAlpha = a * smooth(0.18, 0.85, g);
          tips.push({ x: tipX, y: tipY, dx, dy });
        });

        // Flowing S-ribbon of night sky.
        const N = 60;
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const q = i / N, p = point(f, q * g), h = half(q) * rag(q, 0);
          ctx.lineTo(p.x + p.nx * h, p.y + p.ny * h);
        }
        for (let i = N; i >= 0; i--) {
          const q = i / N, p = point(f, q * g), h = half(q) * rag(q, 1) * 0.88;
          ctx.lineTo(p.x - p.nx * h, p.y - p.ny * h);
        }
        ctx.closePath();
        const body = ctx.createLinearGradient(f.x0, 0, end.x, 0);
        for (const [offset, rgb, alpha] of pal.ribbon) body.addColorStop(offset, `rgba(${rgb},${alpha})`);
        ctx.globalAlpha = a;
        ctx.fillStyle = body;
        ctx.fill();

        // Drifting stars inside the S-ribbon.
        if (pal.glow) ctx.globalCompositeOperation = "lighter";
        for (const st of STARS) {
          const q = (st.s + flow) % 1;
          const vis = smooth(0.12, 0.26, q) * (1 - smooth(0.78, 0.98, q));
          if (vis < 0.01) continue;
          const span = half(q) * Math.min(rag(q, 0), rag(q, 1) * 0.88);
          if (span < 0.5) continue;
          const p = point(f, q * g), off = st.v * span * 0.86;
          const tw = 0.45 + 0.55 * Math.sin(time * st.tw + st.ph);
          const x = p.x + p.nx * off, y = p.y + p.ny * off, r = 0.32 + st.mag * 0.72;
          ctx.globalAlpha = a * vis * (0.32 + 0.68 * st.mag) * (0.32 + 0.68 * tw);
          ctx.fillStyle = st.tint < 0.72 ? "#fff" : st.tint < 0.87 ? "#c8ecff" : "#ffd8f6";
          if (r < 0.65) ctx.fillRect(x - r, y - r, r * 2, r * 2);
          else { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
          if (st.mag > 0.86) { star4(x, y, r * (2 + 1.35 * tw), 0); ctx.fill(); }
        }
        ctx.globalCompositeOperation = "source-over";

        // Soft luminous thread curving out from behind the button.
        ctx.globalAlpha = a * 0.85;
        ctx.beginPath();
        for (let i = 4; i <= 32; i++) {
          const q = i / N, p = point(f, q * g), h = half(q) * 0.32;
          ctx.lineTo(p.x + p.nx * h, p.y + p.ny * h);
        }
        const core = ctx.createLinearGradient(f.x0 - 12, 0, point(f, (32 / N) * g).x, 0);
        core.addColorStop(0, "rgba(255,255,255,0.88)");
        core.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = core; ctx.lineWidth = 0.95; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      drawDust(pal);
    };

    const spawn = (mode: number) => {
      if (dust.length >= 56 || W < 150) return;
      const R = Math.random, g = Math.max(u, 0.25), f = spine();
      let x = 0, y = 0, vx = 0, vy = 0, kind = -1, size = 0, ttl = 0.9 + R() * 1.1;
      if (mode === 1 && !tips.length) mode = 0;
      if (mode === 0) {
        const q = 0.18 + R() * 0.76, p = point(f, q * g), side = R() < 0.68 ? 1 : -1;
        const h = half(q) * rag(q, side > 0 ? 0 : 1);
        const along = 7 + R() * 15, lift = (2 + R() * 5.5) * side;
        x = p.x + p.nx * h * side; y = p.y + p.ny * h * side;
        vx = p.tx * along + p.nx * lift; vy = p.ty * along + p.ny * lift;
      } else if (mode === 1) {
        const tip = tips[(R() * tips.length) | 0], speed = 8 + R() * 15;
        x = tip.x; y = tip.y; vx = tip.dx * speed + (R() - 0.5) * 4; vy = tip.dy * speed + (R() - 0.5) * 4;
      } else if (mode === 2) {
        const q = 0.72 + R() * 0.28, p = point(f, q * g), speed = 10 + R() * 15;
        x = p.x + (R() - 0.5) * 3; y = p.y + (R() - 0.5) * half(q) * 2;
        vx = p.tx * speed; vy = p.ty * speed + (R() - 0.5) * 5;
        kind = 3; size = 2 + R() * 2.3; ttl = 0.7 + R() * 0.9;
      } else {
        const th = Math.PI * (0.68 + R() * 0.64), speed = 14 + R() * 26;
        x = f.x0 + Math.cos(th) * 16; y = f.y0 + Math.sin(th) * 16;
        vx = Math.cos(th) * speed; vy = Math.sin(th) * speed;
      }
      if (kind < 0) {
        const pick = R();
        kind = pick < 0.52 ? 0 : pick < 0.82 ? 1 : 2;
        size = kind === 0 ? 0.55 + R() * 0.65 : kind === 1 ? 1 + R() * 0.95 : 1.8 + R() * 1.5;
      }
      dust.push({ x, y, vx, vy, age: 0, ttl, size, kind, tone: (R() * 4) | 0, tw: 5 + R() * 8, ph: R() * TAU, rot: kind === 2 ? (R() - 0.5) * 0.45 : kind === 3 ? (R() - 0.5) * 0.7 : R() * TAU, vr: kind === 1 ? (R() - 0.5) * 2.6 : 0 });
    };

    const tick = (now: number) => {
      raf = 0;
      const st = live.current, app = useApp.getState();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!app.settingsOpen && !app.update.phase) {
        time += dt;
        if (st.flare >= 0) { flareAt = time + st.flare; st.flare = -1; }
        const fl = time < flareAt ? 0 : Math.exp(-(time - flareAt) * 4.4);
        flow += dt * 0.13 * (1 + 2 * fl);
        u += ((st.active ? 1 : 0) - u) * (1 - Math.exp(-dt * (st.active ? 5.5 : 7)));
        for (; st.burst > 0; st.burst--) {
          const pick = Math.random();
          spawn(st.active ? (pick < 0.58 ? 3 : 1) : pick < 0.75 ? 0 : 2);
        }
        if (st.active) {
          emit += dt * 11 * u;
          for (; emit >= 1; emit--) {
            const pick = Math.random();
            spawn(pick < 0.54 ? 0 : pick < 0.78 ? 1 : 2);
          }
        }
        const drag = Math.exp(-dt * 1.05);
        for (let i = dust.length - 1; i >= 0; i--) {
          const d = dust[i];
          d.age += dt;
          if (d.age >= d.ttl) { dust.splice(i, 1); continue; }
          d.vx = (d.vx + Math.sin(time * 1.8 + d.ph) * 5 * dt) * drag;
          d.vy = (d.vy + Math.cos(time * 1.5 + d.ph * 1.6) * 4.5 * dt) * drag;
          d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
        }
        render();
      }
      if (st.active || u > 0.004 || dust.length) raf = requestAnimationFrame(tick);
      else { u = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    };
    const settle = () => {
      cancelAnimationFrame(raf);
      raf = 0; dust.length = 0; time = 6.2; flareAt = -10;
      live.current.burst = 0; live.current.flare = -1;
      u = live.current.active ? 1 : 0;
      render();
    };
    const kick = () => {
      if (still) settle();
      else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = box.width; H = box.height;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      if (still || raf) render();
      kick();
    };
    const onMotion = () => { still = reduced || motionQuery.matches; kick(); };

    wake.current = kick;
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    motionQuery.addEventListener("change", onMotion);
    resize();
    return () => {
      wake.current = () => {};
      cancelAnimationFrame(raf);
      observer.disconnect();
      motionQuery.removeEventListener("change", onMotion);
    };
  }, [reduced]);

  return <canvas ref={ref} aria-hidden="true" data-star-trail className="pointer-events-none absolute inset-0 size-full" />;
}
