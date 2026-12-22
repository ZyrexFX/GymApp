/* hero-barbell-live.js - penggerak barbell level untuk hero Home.
 *
 *  - Selalu hidup (pelan): kilau bintang berkelip dengan periode dan fase sendiri-sendiri; tiap ~6,4 detik kilau cahaya
 *    menyapu bar dan menyalakan pelat satu per satu saat dilewati. Sama persis dengan SVG di home/animated/.
 *  - Naik level (tier berganti): kolar bergeser keluar, pelat baru tumbuh dan meluncur masuk lalu "duduk" (sedikit memantul),
 *    bar bergetar turun-naik, sapuan cahaya yang lebih kuat, kilau utama pindah dan membesar, kilau baru muncul,
 *    percikan bintang kecil memancar dari pelat baru.
 *  - Pertama kali tampil: pelat dirakit dari dalam ke luar (selang ~90 md).
 *  - "Kurangi gerak": tidak ada kedip, sapuan, getar, atau percikan; pergantian tier berupa fade cepat saja.
 *
 * BarbellMotion = matematika murni (tanpa DOM). createBarbell() menulis atribut ke SVG hero-barbell-rig.svg
 * (hanya atribut presentasi: transform, opacity, fill-opacity, stroke-width), jadi mudah dipindah ke react-native-svg.
 * Tier: level 1-9 = 1, 10-24 = 2, 25-49 = 3, 50+ = 4.
 */
import { TAU, clamp, lerp, rng, spring, stepSpring, ease1, kf, createTicker, prefersReducedMotion } from '../motion/physiq-motion.js';

export const tierOfLevel = (level) => (level >= 50 ? 4 : level >= 25 ? 3 : level >= 10 ? 2 : 1);

const PLATES = [{ x: 96, w: 12 }, { x: 112, w: 11 }, { x: 127, w: 10 }, { x: 141, w: 9 }];
const PLATE_TOP = [15, 21.5, 27, 32];
const COLLAR_X = [110.2, 125.2, 139.2, 152.2];
const SPARKS = {
  1: [[134, 20, 5]],
  2: [[136, 18, 5.5], [22, 26, 3.5]],
  3: [[138, 16, 6], [20, 24, 4], [124, 30, 3]],
  4: [[140, 14, 7], [18, 22, 4.6], [126, 28, 3.2], [30, 10, 3]],
};
const SPARK_PARAMS = [[2.6, -0.3], [3.1, -1.5], [2.3, -0.9], [3.5, -2.4]];     // [periode, fase awal (detik)]
const PEAK = { 1: [0.30, 0.50], 2: [0.36, 0.55], 3: [0.42, 0.60], 4: [0.50, 0.65] };   // fill-opacity puncak [pelat, kolar]
const BASE = { plate: 0.14, collar: 0.3 };
const IDLE_PERIOD = 6.4;
const GLINT = { from: 3, to: 157, len: 14 };

const TW = {
  s: [[0, .5], [.32, 1.12], [.58, .95], [1, .5]],
  r: [[0, -10], [.32, 0], [.58, 6], [1, -10]],
  o: [[0, .3], [.32, 1], [.58, .9], [1, .3]],
};
const PULSE = [[0, 0], [.23, 1, 'out'], [1, 0, 'io']];     // naik 0,32 d, turun 1,1 d (total 1,4 d)
const PULSE_DUR = 1.4;

export class BarbellMotion {
  constructor({ tier = 1, seed = 5, reduceMotion = false, assemble = false, speed = 1 } = {}) {
    this.rand = rng(seed);
    this.t = 0;
    this.speed = speed;
    this.reduced = !!reduceMotion;
    this.tier = clamp(Math.round(tier), 1, 4);
    this.shown = this.tier;
    this.events = [];

    this.plates = PLATES.map((_, i) => ({ on: i < this.tier, pw: spring(i < this.tier ? 1 : 0) }));
    this.collarTarget = COLLAR_X[this.tier - 1];
    this.collar = spring(this.collarTarget);
    this.kick = spring(0);

    this.slots = [0, 1, 2, 3].map((k) => ({
      on: false, w: 0, x: spring(0), y: spring(0), r: spring(0),
      period: SPARK_PARAMS[k][0], phase: SPARK_PARAMS[k][1],
    }));
    this._sparkTargets(this.tier, { snap: true });

    this.pulse = {};                              // id -> {t0, amp}
    this.glint = null;                            // {t0, dur, amp}
    this.nextIdle = 0.6;                          // detik sampai sapuan idle pertama
    this.loopsW = this.reduced ? 0 : 1;
    this.bursts = Array.from({ length: 6 }, () => ({ age: 9, life: 0.8, x: 0, y: 0, vx: 0, vy: 0, s: 1 }));

    this.P = {
      lift: { y: 0 },
      plates: {}, collars: { 'collar-r': { tx: 0, fo: BASE.collar }, 'collar-l': { tx: 0, fo: BASE.collar } },
      glint: { x: 0, o: 0 }, sparks: [0, 1, 2, 3].map(() => ({ x: 0, y: 0, s: 1, rot: 0, o: 0 })), bursts: this.bursts.map(() => ({ x: 0, y: 0, s: 1, o: 0 })),
    };
    for (let i = 1; i <= 4; i++) for (const side of ['r', 'l']) this.P.plates[`p${i}-${side}`] = { tx: 0, sy: 1, o: 1, fo: BASE.plate, sw: 2.6 };

    if (assemble) this.replay();
    this.compose();
  }

  /* ----- perintah ----- */

  after(sec, fn) {
    const e = { at: this.t + sec, fn };
    let i = this.events.length;
    while (i > 0 && this.events[i - 1].at > e.at) i--;
    this.events.splice(i, 0, e);
  }

  /** Ganti tier. animate = false: langsung. Naik beberapa tier sekaligus dimainkan satu per satu (selang 0,55 d). */
  setTier(n, { animate = true } = {}) {
    n = clamp(Math.round(n), 1, 4);
    if (n === this.tier && n === this.shown) return;
    this.events.length = 0;
    this._sparkTargets(this.shown);                         // jangan tinggalkan kilau setengah jalan
    const from = this.shown;
    this.tier = n;
    if (!animate || this.reduced) { this._snap(n, { soft: this.reduced && animate }); return; }
    if (n > from) {
      for (let k = from + 1, i = 0; k <= n; k++, i++) this._stageUp(k, i * 0.55);
    } else {
      for (let k = from, i = 0; k > n; k--, i++) this._stageDown(k, i * 0.45);
    }
  }

  setLevel(level, opts) { this.setTier(tierOfLevel(level), opts); }

  /** Rayakan tanpa ganti tier (mis. setelah quest): sapuan cahaya kuat + percikan dari pelat terluar. */
  celebrate() {
    if (this.reduced) return;
    this.sweep({ amp: 1.6, travel: 0.7 });
    this.burst(this.tier - 1);
    this.kick.v += 30;
  }

  /** Susun ulang dari kosong: pelat muncul dari dalam ke luar, lalu kolar dan kilau. */
  replay() {
    this.events.length = 0;
    const n = this.tier;
    this.plates.forEach((p) => { p.on = false; p.pw.x = 0; p.pw.v = 0; });
    this.collarTarget = COLLAR_X[0]; this.collar.x = COLLAR_X[0]; this.collar.v = 0;
    for (const s of this.slots) { s.on = false; s.w = 0; s.r.x = 0; s.r.v = 0; }
    this.shown = 1;
    for (let i = 0; i < n; i++) this.after(0.1 + 0.09 * i, () => { this.plates[i].on = true; });
    this.after(0.1 + 0.09 * (n - 1) + 0.12, () => { this.collarTarget = COLLAR_X[n - 1]; this.shown = n; });
    this.after(0.1 + 0.09 * (n - 1) + 0.3, () => { this._sparkTargets(n, { pop: true }); this.sweep({ amp: 1, travel: 0.9 }); });
  }

  setSpeed(x) { this.speed = clamp(x, 0, 4); }
  setReducedMotion(v) { this.reduced = !!v; }

  /** Sapuan kilau cahaya sepanjang bar: tiap pelat menyala ketika dilewati. */
  sweep({ amp = 1, travel = 1.2 } = {}) {
    if (this.reduced) return;
    this.glint = { t0: this.t, dur: travel, amp };
    this.plates.forEach((p, i) => {
      if (!p.on) return;
      const w = PLATES[i].w, xr = PLATES[i].x + w / 2, xl = 160 - xr;
      for (const [side, cx] of [['r', xr], ['l', xl]]) this.pulse[`p${i + 1}-${side}`] = { t0: this.t + this._passTime(cx, travel), amp };
    });
    const cr = this.collar.x + 2;
    this.pulse['collar-r'] = { t0: this.t + this._passTime(cr, travel), amp };
    this.pulse['collar-l'] = { t0: this.t + this._passTime(160 - cr, travel), amp };
  }

  _passTime(cx, travel) { return clamp((cx - (GLINT.from + 7)) / (GLINT.to - GLINT.from - GLINT.len), 0, 1) * travel; }

  /** Percikan bintang kecil dari bagian atas pelat ke-index (0-berbasis). */
  burst(index) {
    const x = PLATES[index].x + PLATES[index].w / 2, y = PLATE_TOP[index];
    let n = 0;
    for (const b of this.bursts) {
      const side = n % 2 === 0 ? 1 : -1;
      const ang = (-90 + side * (8 + this.rand() * 52)) * Math.PI / 180;
      const sp = 38 + this.rand() * 28;
      b.age = 0; b.life = 0.7 + this.rand() * 0.25;
      b.x = side === 1 ? x : 160 - x; b.y = y;
      b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp; b.s = 1.8 + this.rand() * 1.4;
      n++;
    }
  }

  /* ----- tahap naik / turun ----- */

  _stageUp(k, delay) {
    this.after(delay, () => {
      this.shown = k;
      this.collarTarget = COLLAR_X[k - 1];
    });
    this.after(delay + 0.10, () => { this.plates[k - 1].on = true; });
    this.after(delay + 0.36, () => {
      if (!this.reduced) {
        this.kick.v += 45;
        this.sweep({ amp: 1.6, travel: 0.75 });
        this.pulse[`p${k}-r`] = { t0: this.t, amp: 1.7 }; this.pulse[`p${k}-l`] = { t0: this.t, amp: 1.7 };
        this.burst(k - 1);
      }
      this._sparkTargets(k, { pop: true });
    });
  }

  _stageDown(k, delay) {
    this.after(delay, () => { this.plates[k - 1].on = false; this.collarTarget = COLLAR_X[k - 2]; this.shown = k - 1; });
    this.after(delay + 0.12, () => { this.kick.v += 18; this._sparkTargets(k - 1); });
  }

  /** soft = true (kurangi gerak): hanya ganti target, pegas cepat membuatnya fade ~150 md tanpa meluncur. */
  _snap(n, { soft = false } = {}) {
    this.shown = n;
    this.plates.forEach((p, i) => { p.on = i < n; if (!soft) { p.pw.x = p.on ? 1 : 0; p.pw.v = 0; } });
    this.collarTarget = COLLAR_X[n - 1];
    if (!soft) { this.collar.x = this.collarTarget; this.collar.v = 0; }
    this._sparkTargets(n, { snap: !soft });
  }

  /** Arahkan slot kilau ke konfigurasi tier. pop: kilau yang baru menyala muncul dari ukuran 0, berselang 0,12 d. snap: langsung. */
  _sparkTargets(tier, { pop = false, snap = false } = {}) {
    const cfg = SPARKS[tier];
    let nth = 0;
    this.slots.forEach((s, k) => {
      const c = cfg[k];
      if (!c) { s.on = false; if (snap) { s.w = 0; s.r.x = 0; s.r.v = 0; } return; }
      s.tx = c[0]; s.ty = c[1]; s.tr = c[2];
      if (!s.on) {
        s.x.x = c[0]; s.y.x = c[1]; s.x.v = s.y.v = 0;
        if (snap) { s.on = true; s.w = 1; s.r.x = c[2]; s.r.v = 0; }
        else {
          s.r.x = 0; s.r.v = 0;
          const d = pop ? 0.12 * nth++ : 0;
          if (d > 0) this.after(d, () => { s.on = true; }); else s.on = true;
        }
      } else if (snap) { s.x.x = c[0]; s.y.x = c[1]; s.r.x = c[2]; s.x.v = s.y.v = s.r.v = 0; }
    });
  }

  /* ----- satu langkah ----- */

  update(dtReal) {
    const dt = Math.min(Math.max(dtReal, 0), 0.05) * this.speed;
    if (dt <= 0) { this.compose(); return; }
    this.t += dt;
    const rm = this.reduced, fast = rm ? 2.4 : 1, zf = (z) => (rm ? 1 : z);
    while (this.events.length && this.events[0].at <= this.t) this.events.shift().fn();

    this.loopsW = ease1(this.loopsW, rm ? 0 : 1, dt, 5);
    for (const p of this.plates) stepSpring(p.pw, p.on ? 1 : 0, dt, (p.on ? 13 : 16) * fast, p.on ? zf(0.55) : 1);
    stepSpring(this.collar, this.collarTarget, dt, 16 * fast, zf(0.6));
    stepSpring(this.kick, 0, dt, 18 * fast, zf(0.35));
    for (const s of this.slots) {
      s.w = ease1(s.w, s.on ? 1 : 0, dt, rm ? 20 : 9);
      if (s.tx !== undefined) {
        stepSpring(s.x, s.tx, dt, 14 * fast, zf(0.6));
        stepSpring(s.y, s.ty, dt, 14 * fast, zf(0.6));
        stepSpring(s.r, s.on ? s.tr : 0, dt, (s.on ? 15 : 14) * fast, s.on ? zf(0.45) : 1);
      }
    }
    if (!rm) {
      this.nextIdle -= dt;
      if (this.nextIdle <= 0) { this.sweep({ amp: 1, travel: 1.2 }); this.nextIdle = IDLE_PERIOD; }
    }
    for (const b of this.bursts) if (b.age < b.life) { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 70 * dt; }
    this.compose();
  }

  /* ----- susun keluaran ----- */

  _env(id) {
    const p = this.pulse[id];
    if (!p) return 0;
    const u = (this.t - p.t0) / PULSE_DUR;
    return u <= 0 || u >= 1 ? 0 : kf(u, PULSE) * p.amp;
  }

  compose() {
    const P = this.P, t = this.t, L = this.loopsW;
    const rm = this.reduced;
    const [pk, pc] = PEAK[this.tier];
    P.lift.y = this.kick.x;

    // pelat
    const D = rm ? 0 : 9;
    this.plates.forEach((pl, i) => {
      const pw = clamp(pl.pw.x, 0, 1.2);
      const w = PLATES[i].w, cxr = PLATES[i].x + w / 2, cxl = 160 - cxr;
      const sy = rm ? 1 : lerp(0.55, 1, pw);
      const o = clamp(pw * 1.8);
      for (const side of ['r', 'l']) {
        const id = `p${i + 1}-${side}`, q = P.plates[id], e = this._env(id);
        q.tx = (side === 'r' ? 1 : -1) * (1 - pw) * D;
        q.sy = sy; q.o = o;
        q.px = side === 'r' ? cxr : cxl;
        q.fo = clamp(BASE.plate + (pk - BASE.plate) * e, 0, 0.8);
        q.sw = 2.6 + 0.7 * clamp((e - 1) / 0.6) * (e > 1 ? 1 : 0);
      }
    });

    // kolar
    const ctx = this.collar.x - COLLAR_X[0];
    P.collars['collar-r'].tx = ctx; P.collars['collar-l'].tx = -ctx;
    for (const id of ['collar-r', 'collar-l']) P.collars[id].fo = clamp(BASE.collar + (pc - BASE.collar) * this._env(id), 0, 0.85);

    // kilau cahaya di bar
    const g = this.glint, G = P.glint;
    if (g && t >= g.t0 && t <= g.t0 + g.dur) {
      const u = (t - g.t0) / g.dur;
      G.x = (GLINT.to - GLINT.from - GLINT.len) * u;
      G.o = 0.95 * kf(u, [[0, 0], [.16, 1], [.88, 1], [1, 0]]);
    } else { G.o = 0; }

    // kilau bintang
    this.slots.forEach((s, k) => {
      const q = P.sparks[k];
      const u = (((t - s.phase) / s.period) % 1 + 1) % 1;
      const sc = lerp(1, kf(u, TW.s), L), rot = lerp(0, kf(u, TW.r), L), op = lerp(1, kf(u, TW.o), L);
      q.x = s.x.x; q.y = s.y.x;
      q.s = Math.max(0, s.r.x) * sc;
      q.rot = rot;
      q.o = clamp(s.w) * op;
    });

    // percikan
    this.bursts.forEach((b, i) => {
      const q = P.bursts[i];
      if (b.age >= b.life) { q.o = 0; return; }
      const u = b.age / b.life;
      q.x = b.x; q.y = b.y;
      q.s = b.s * kf(u, [[0, .3], [.15, 1, 'out'], [1, .25]]);
      q.o = kf(u, [[0, 0], [.1, 1], [.6, .8], [1, 0]]);
    });
    return P;
  }

  snapshot() { return JSON.parse(JSON.stringify({ t: this.t, tier: this.tier, shown: this.shown, P: this.P })); }
}

/* ---------- pembungkus DOM ---------- */

const f3 = (n) => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 1000) / 1000);

export function createBarbell(svg, opts = {}) {
  const { manual = false, reduceMotion = 'auto', autoPause = true, seed, speed } = opts;
  const startTier = opts.tier || (opts.level ? tierOfLevel(opts.level) : 1);
  const motion = new BarbellMotion({ tier: startTier, seed, speed, reduceMotion: reduceMotion === 'auto' ? prefersReducedMotion() : !!reduceMotion, assemble: opts.animate === 'assemble' });
  const q = (id) => svg.querySelector('#bb-' + id);
  const el = {
    lift: q('lift'), glint: q('glint'),
    sparks: ['a', 'b', 'c', 'd'].map((k) => q('sp-' + k)),
    bursts: [1, 2, 3, 4, 5, 6].map((k) => q('bt' + k)),
    plates: {}, collars: { 'collar-r': q('collar-r'), 'collar-l': q('collar-l') },
  };
  for (let i = 1; i <= 4; i++) for (const s of ['r', 'l']) el.plates[`p${i}-${s}`] = q(`p${i}-${s}`);
  const cache = new Map();
  const put = (node, attr, val) => {
    if (!node) return;
    const key = attr + '|' + (node.id || '');
    if (cache.get(key) === val) return;
    cache.set(key, val); node.setAttribute(attr, val);
  };

  function render() {
    const P = motion.P;
    put(el.lift, 'transform', `translate(0 ${f3(P.lift.y)})`);
    for (const id in el.plates) {
      const n = el.plates[id], p = P.plates[id];
      put(n, 'transform', `translate(${f3(p.tx)} 0) translate(${f3(p.px)} 50) scale(1 ${f3(p.sy)}) translate(${f3(-p.px)} -50)`);
      put(n, 'opacity', f3(p.o)); put(n, 'fill-opacity', f3(p.fo)); put(n, 'stroke-width', f3(p.sw));
    }
    for (const id in el.collars) {
      const n = el.collars[id], p = P.collars[id];
      put(n, 'transform', `translate(${f3(p.tx)} 0)`); put(n, 'fill-opacity', f3(p.fo));
    }
    put(el.glint, 'transform', `translate(${f3(P.glint.x)} 0)`); put(el.glint, 'opacity', f3(P.glint.o));
    P.sparks.forEach((s, k) => {
      put(el.sparks[k], 'transform', `translate(${f3(s.x)} ${f3(s.y)}) rotate(${f3(s.rot)}) scale(${f3(s.s)})`);
      put(el.sparks[k], 'opacity', f3(s.o));
    });
    P.bursts.forEach((b, k) => {
      put(el.bursts[k], 'transform', `translate(${f3(b.x)} ${f3(b.y)}) scale(${f3(b.s)})`);
      put(el.bursts[k], 'opacity', f3(b.o));
    });
  }

  const ticker = createTicker((dt) => { motion.update(dt); render(); }, { manual });
  svg.setAttribute('data-tier', String(motion.tier));
  motion.update(0); render();

  let io = null, mql = null, onMql = null, visible = true;
  if (!manual) {
    ticker.start();
    if (autoPause && typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((e) => {
        const now = e[e.length - 1].isIntersecting;
        if (now && !visible) ticker.start();
        if (!now && visible) ticker.stop();
        visible = now;
      });
      io.observe(svg);
    }
    if (reduceMotion === 'auto' && typeof matchMedia === 'function') {
      mql = matchMedia('(prefers-reduced-motion: reduce)');
      onMql = () => motion.setReducedMotion(mql.matches);
      mql.addEventListener?.('change', onMql);
    }
  }
  const api = {
    motion,
    setTier(n, o) { motion.setTier(n, o); svg.setAttribute('data-tier', String(motion.tier)); if (manual) render(); return api; },
    setLevel(l, o) { return api.setTier(tierOfLevel(l), o); },
    celebrate() { motion.celebrate(); return api; },
    replay() { motion.replay(); return api; },
    setSpeed(x) { motion.setSpeed(x); return api; },
    setReducedMotion(v) { motion.setReducedMotion(v); return api; },
    update(dt) { motion.update(dt); render(); return api; },
    render,
    pause() { ticker.stop(); return api; },
    resume() { if (!manual) ticker.start(); return api; },
    destroy() { ticker.stop(); io && io.disconnect(); mql && onMql && mql.removeEventListener?.('change', onMql); },
  };
  return api;
}
