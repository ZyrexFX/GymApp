/* physiq-motion.js - bantuan gerak bersama untuk bel-live.js dan hero-barbell-live.js. Tanpa dependensi. */

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

/** Pengacak deterministik (mulberry32): seed sama, urutan sama. Dipakai agar kedip/lirik bisa diuji ulang. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pegas teredam. Sebuah nilai MENGEJAR targetnya, bukan melompat ke sana. Karena itu pergantian pose selalu
 * mulus, dan nilai yang sedang bergerak tetap membawa kecepatannya ketika targetnya berubah.
 *   omega: seberapa cepat mengejar (rad/detik). Dengan zeta = 1 nilai menetap dalam kira-kira 4,7 / omega detik.
 *   zeta:  1 = mulus tanpa memantul; di bawah 1 = melampaui target sedikit lalu menetap (follow-through).
 * Padanan di Reanimated / physics spring: stiffness = omega^2, damping = 2 * zeta * omega, mass = 1.
 */
export function spring(x = 0) { return { x, v: 0 }; }
export function stepSpring(s, target, dt, omega, zeta = 1) {
  const n = Math.max(1, Math.ceil(dt / 0.004));   // langkah kecil agar stabil di frame rate berapa pun
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (-2 * zeta * omega * s.v - omega * omega * (s.x - target)) * h;
    s.x += s.v * h;
  }
  return s.x;
}

/** Penghalusan eksponensial untuk bobot 0..1 (opacity, crossfade): tanpa overshoot. k = laju (1/detik). */
export const ease1 = (x, target, dt, k) => x + (target - x) * (1 - Math.exp(-k * dt));

/** Kurva keyframe kecil. pts = [[t, nilai, easing?], ...]; easing berlaku pada segmen yang BERAKHIR di titik itu. */
export const EASE = { io: (u) => u * u * (3 - 2 * u), out: (u) => 1 - (1 - u) * (1 - u), in: (u) => u * u, lin: (u) => u };
export function kf(p, pts) {
  if (p <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (p <= pts[i][0]) {
      const [t0, v0] = pts[i - 1];
      const [t1, v1, e = 'io'] = pts[i];
      return lerp(v0, v1, EASE[e]((p - t0) / (t1 - t0)));
    }
  }
  return pts[pts.length - 1][1];
}

/** Loop requestAnimationFrame dengan batas langkah waktu. manual = true: panggil step(dt) sendiri (uji, ekspor). */
export function createTicker(onFrame, { manual = false } = {}) {
  let raf = 0;
  let last = 0;
  let running = false;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    onFrame(dt);
  };
  const resetClock = () => { last = 0; };            // waktu tab yang tertidur tidak ikut diintegrasi
  return {
    start() {
      if (manual || running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
      document.addEventListener('visibilitychange', resetClock);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', resetClock);
    },
    step(dt) { onFrame(dt); },
    get running() { return running; },
  };
}

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
