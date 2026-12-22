/* bel-live.js - penggerak Bel yang "hidup": pose, ekspresi, dan aksi saling menyatu, tanpa patah di antara keduanya.
 *
 * Cara kerja (singkat):
 *  1. Setiap sendi (lengan, lengan bawah, torso, ...) punya PEGAS yang mengejar sudut targetnya. Mengganti pose hanya
 *     mengganti target, jadi lengan tidak pernah melompat. Lengan atas memimpin, lengan bawah menyusul dan sedikit melampaui.
 *  2. Lapisan "hidup" (napas, goyang gagang, kedip, melirik, goyang lengan) selalu menyala di atas pose apa pun.
 *  3. Aksi (wave, jump, flexPump, coinToss, talk) punya amplop bobot: naik halus saat mulai, turun halus saat berhenti.
 *     Fase gerakannya terus berjalan selama amplop turun, jadi tidak berhenti di tengah ayunan.
 *  4. Ekspresi tidak ditukar, tapi di-crossfade (opacity). Ganti bentuk mata diselipkan di dalam sebuah kedipan.
 *  5. Kilau, koin, dan "Z" muncul dengan membesar (sedikit memantul) dan menghilang dengan memudar.
 *
 * BelMotion = matematika murni (tanpa DOM): bisa diuji, dan angkanya bisa dipakai ulang di react-native-svg / Reanimated.
 * createBel() = pembungkus DOM: menulis style.transform / opacity / display ke SVG rig (physiq-bel-rig.svg).
 */
import { TAU, clamp, lerp, rng, spring, stepSpring, ease1, EASE, kf, createTicker, prefersReducedMotion } from '../motion/physiq-motion.js';

/* ---------- data ---------- */

/** arms = [lengan kiri atas, kiri bawah, kanan atas, kanan bawah] dalam derajat, sama persis dengan bel-rig.css. */
export const POSES = {
  idle:  { arms: [0, 0, 0, 0],           fx: ['s1'],                    expr: 'idle',       actions: [] },
  cheer: { arms: [67, 76, -67, -76],     fx: ['s1', 's2', 's3', 's4'],  expr: 'happy',      actions: ['jump'] },
  flex:  { arms: [0, 0, -27, -131],      fx: ['s5', 's6', 's7'],        expr: 'effort', actions: ['flexPump'] },
  sleep: { arms: [0, 0, 0, 0],           fx: ['z1', 'z2'],              expr: 'sleepy',     actions: [], sleepy: true },
  coin:  { arms: [0, 0, -42, -111],      fx: ['s2', 's3'],              expr: 'idle',       actions: ['coinToss'], coin: true },
  wave:  { arms: [0, 0, -62, -101],      fx: ['s2'],                    expr: 'happy',      actions: ['wave'] },
};

export const EXPRESSIONS = {
  idle:       { eye: 'open',  mouth: 'smile', brow: null,         sweat: 0 },
  happy:      { eye: 'happy', mouth: 'open',  brow: null,         sweat: 0 },
  determined: { eye: 'open',  mouth: 'smile', brow: 'determined', sweat: 0 },
  effort:     { eye: 'open',  mouth: 'grit',  brow: 'determined', sweat: 1 },
  sleepy:     { eye: 'sleep', mouth: 'flat',  brow: null,         sweat: 0 },
  surprised:  { eye: 'wide',  mouth: 'o',     brow: 'raised',     sweat: 0 },
  talk:       { eye: 'open',  mouth: 'open',  brow: null,         sweat: 0 },
  cheeky:     { eye: 'happy', mouth: 'smirk', brow: null,         sweat: 0 },
};

const VARIANTS = {
  eye:   ['open', 'happy', 'sleep', 'closed', 'wide'],
  mouth: ['smile', 'open', 'flat', 'o', 'smirk', 'grit'],
  brow:  ['determined', 'raised'],
};

/** period = detik per siklus; attack/release = kecepatan pegas amplop (rad/detik): makin kecil makin lambat dan lembut. */
const ACTIONS = {
  wave:     { period: 1.2,  attack: 6.5, release: 7 },
  jump:     { period: 1.1,  attack: 14,  release: 9 },
  flexPump: { period: 2.4,  attack: 7,   release: 6 },
  coinToss: { period: 1.8,  attack: 8,   release: 7 },
  talk:     { period: 0.6,  attack: 18,  release: 14 },
};
const ACTION_ALIAS = { 'flex-pump': 'flexPump', 'coin-toss': 'coinToss' };
const normAction = (n) => ACTION_ALIAS[n] || n;

const FX_NAMES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 'z1', 'z2'];
const PART_NAMES = [
  'shadow', 'root', 'squash', 'leg-l', 'leg-r', 'torso', 'handle', 'face', 'eyes', 'eye-l', 'eye-r',
  'eye-l-open', 'eye-r-open', 'mouth-open', 'sweat', 'arm-l', 'arm-l-fore', 'arm-r', 'arm-r-fore',
  'coin', 'fx-puff-l', 'fx-puff-r', ...FX_NAMES.map((n) => 'fx-' + n),
];
/** Bagian yang tampil/hilang lewat opacity (display disetel otomatis oleh renderer). */
const FADE_PARTS = new Set(['shadow', 'sweat', 'coin', 'fx-puff-l', 'fx-puff-r', ...FX_NAMES.map((n) => 'fx-' + n)]);

/* ---------- kurva keyframe (kf dan EASE dari physiq-motion.js) ---------- */
// lompat (1,1 d): disalin dari keyframe bel-jump-* pada bel-rig.css
const J = {
  y:     [[0, 0], [.14, 0], [.40, -26, 'out'], [.62, 0, 'in'], [1, 0]],
  sx:    [[0, 1], [.14, 1.10], [.24, .93], [.40, .97], [.62, .96], [.68, 1.12], [.80, .98], [.90, 1], [1, 1]],
  sy:    [[0, 1], [.14, .88], [.24, 1.10], [.40, 1.04], [.62, 1.06], [.68, .86], [.80, 1.02], [.90, 1], [1, 1]],
  arm:   [[0, 0], [.14, -14], [.40, 8], [.62, 4], [.70, -6], [1, 0]],
  leg:   [[0, 0], [.14, 0], [.40, -10], [.62, 6], [1, 0]],
  shS:   [[0, 1], [.14, 1.06], [.40, .78], [.62, 1], [1, 1]],
  shO:   [[0, 1], [.14, 1], [.40, .55], [.62, 1], [1, 1]],
  puffO: [[0, 0], [.62, 0], [.68, .75], [.92, 0], [1, 0]],
  puffX: [[0, 0], [.62, 0], [.68, 1], [.92, 8], [1, 8]],
  puffY: [[0, 0], [.68, 0], [.92, -2], [1, -2]],
};
// lempar koin (1,8 d)
const C = {
  fore: [[0, 0], [.10, -24], [.28, -24], [.46, 0], [1, 0]],
  y:    [[0, 0], [.10, 0], [.24, -34, 'out'], [.34, -42], [.44, -34], [.54, -18, 'in'], [.68, 0, 'in'], [.74, 2], [.82, -2], [1, 0]],
  rot:  [[0, 0], [.10, 0], [.24, -8], [.34, 8], [.44, -6], [.54, 4], [.68, 0], [1, 0]],
  land: [[0, 0], [.68, 0], [.74, 1], [.82, 0], [1, 0]],
};
const Z = { o: [[0, 0], [.25, 1], [1, 0, 'out']], x: [[0, 0], [.25, 0], [1, 5, 'out']], y: [[0, 0], [.25, -4], [1, -18, 'out']] };

/* ---------- inti gerak (tanpa DOM) ---------- */

export class BelMotion {
  constructor({ seed = 7, speed = 1, reduceMotion = false } = {}) {
    this.rand = rng(seed);
    this.t = 0;
    this.speed = speed;
    this.reduced = !!reduceMotion;
    this.poseName = 'idle';
    this.pose = POSES.idle;

    // sendi lengan: pegas yang mengejar target pose
    this.armKeys = ['L', 'Lf', 'R', 'Rf'];
    this.arm = { L: spring(0), Lf: spring(0), R: spring(0), Rf: spring(0) };
    this.armTarget = { L: 0, Lf: 0, R: 0, Rf: 0 };
    this.armGoal = { L: 0, Lf: 0, R: 0, Rf: 0 };    // target yang sudah dihaluskan
    this.lean = spring(0);        // torso condong menyeimbangkan lengan yang terangkat
    this.handle = spring(0);      // gagang: lambat, berayun sisa (zeta rendah)
    this.kick = spring(0);        // "napas siap" kecil tiap pose berganti
    this.look = spring(0);        // arah lirik -1..1
    this.sleepW = 0;              // 0..1: seberapa "tidur" (napas lebih dalam dan pelan)
    this.loopsW = reduceMotion ? 0 : 1;   // 0..1: bobot semua gerak berulang (napas, kedip, kilau). 0 = diam

    // aksi
    this.act = {};
    for (const k of Object.keys(ACTIONS)) this.act[k] = { on: false, sp: spring(0), phase: 0, count: 0, cycles: 0, then: null, resolve: null, prev: 0, amp: 1 };

    // ekspresi
    this.expr = 'idle';
    this.target = { eye: 'open', mouth: 'smile', brow: null, sweat: 0 };
    this.vw = { eye: {}, mouth: {}, brow: {}, sweat: 0 };       // bobot tampilan tiap varian (0..1), dibaca renderer
    this.vsp = { eye: {}, mouth: {}, brow: {} };                // pegas kritis di balik bobot itu: mulai pelan, tanpa "pop"
    for (const slot of Object.keys(VARIANTS)) for (const v of VARIANTS[slot]) { this.vsp[slot][v] = spring(0); this.vw[slot][v] = 0; }
    this.vsp.eye.open.x = 1; this.vsp.mouth.smile.x = 1; this.vw.eye.open = 1; this.vw.mouth.smile = 1;
    this.exprQueue = null;        // {at, name}
    this.eyeSwap = { t: 99, pending: null, at: 0 };   // kedip penyela saat bentuk mata berganti

    // kedip dan lirik
    this.blink = { t: 99, next: 1.6 + this.rand() * 2, second: false };
    this.lookNext = 2.5;
    this.lookTarget = 0;
    this.speakAmp = 1;

    // kilau, koin, Z
    this.fx = {};
    FX_NAMES.forEach((n, i) => {
      this.fx[n] = { on: false, w: 0, s: spring(0), period: 1.8 * (0.85 + 0.4 * this.rand()), phase: this.rand(), rotPhase: this.rand() };
      if (n === 's1') { this.fx[n].on = true; this.fx[n].w = 1; this.fx[n].s.x = 1; }
    });
    this.coin = { on: false, w: 0, s: spring(0) };

    // keluaran frame
    this.P = {};
    for (const n of PART_NAMES) this.P[n] = { x: 0, y: 0, r: 0, sx: 1, sy: 1, o: undefined };
    this.pendingSay = null;
    this.compose();
  }

  /* ----- perintah ----- */

  /** Ganti pose. Semua perpindahan berupa pengejaran target, jadi hasilnya selalu menyambung dari keadaan sekarang. */
  set(name, { expr, actions, fx, exprDelay = 0.12, instant = false } = {}) {
    const pose = typeof name === 'string' ? POSES[name] : name;
    if (!pose) throw new Error('Pose tidak dikenal: ' + name);
    this.poseName = typeof name === 'string' ? name : 'custom';
    this.pose = pose;
    [this.armTarget.L, this.armTarget.Lf, this.armTarget.R, this.armTarget.Rf] = pose.arms;
    const fxOn = new Set(fx || pose.fx);
    for (const n of FX_NAMES) this.fx[n].on = fxOn.has(n);
    this.coin.on = !!pose.coin;
    this.sleepTarget = pose.sleepy ? 1 : 0;
    const acts = new Set((actions || pose.actions).map(normAction));
    for (const k of Object.keys(this.act)) {
      const a = this.act[k];
      if (k === 'talk') continue;                    // talk dikendalikan say()
      if (acts.has(k) && !a.on) { a.phase = a.sp.x < 0.02 ? 0 : a.phase; a.count = 0; }
      a.on = acts.has(k);
      if (a.resolve) { a.resolve('interrupted'); a.resolve = null; }
      a.cycles = 0; a.then = null;
    }
    this.setExpression(expr || pose.expr, { delay: instant ? 0 : exprDelay, instant });
    if (!instant) this.kick.v -= 1.4;
    else this.snapToTargets();
  }

  /** Mainkan satu aksi sejumlah siklus lalu (opsional) pindah ke pose lain. Mengembalikan Promise. */
  play(name, { cycles = 1, then = null } = {}) {
    const k = normAction(name);
    const a = this.act[k];
    if (!a) throw new Error('Aksi tidak dikenal: ' + name);
    if (!a.on) { a.phase = a.sp.x < 0.02 ? 0 : a.phase; a.count = 0; }
    a.on = true; a.cycles = cycles; a.then = then;
    return new Promise((res) => { a.resolve = res; });
  }

  stop(name) { const a = this.act[normAction(name)]; if (a) { a.on = false; a.cycles = 0; } }

  /** Lambaikan tangan beberapa kali lalu kembali ke pose lain, semuanya menyambung. */
  greet({ cycles = 3, then = 'idle' } = {}) {
    this.set('wave', { actions: [] });
    return this.play('wave', { cycles, then });
  }

  setExpression(name, { delay = 0, instant = false } = {}) {
    if (!EXPRESSIONS[name]) throw new Error('Ekspresi tidak dikenal: ' + name);
    this.exprQueue = { at: instant ? this.t : this.t + delay, name, instant };
    if (instant) this.applyExpression(true);
  }

  /** Bicara selama ms milidetik (mulut bergerak), lalu kembali ke ekspresi sebelumnya. */
  say(ms = 1200) {
    const prev = this.expr === 'talk' ? (this.pendingSay ? this.pendingSay.prev : 'idle') : this.expr;
    this.pendingSay = { until: this.t + ms / 1000, prev };
    this.setExpression('talk');
    this.act.talk.on = true;
  }

  blinkNow() { this.blink.t = 0; }
  setSpeed(x) { this.speed = clamp(x, 0, 4); }
  setReducedMotion(v) { this.reduced = !!v; }

  snapToTargets() {
    for (const k of this.armKeys) { this.arm[k].x = this.armTarget[k]; this.arm[k].v = 0; this.armGoal[k] = this.armTarget[k]; }
    for (const n of FX_NAMES) { const f = this.fx[n]; f.w = f.on ? 1 : 0; f.s.x = f.w; f.s.v = 0; }
    this.coin.w = this.coin.on ? 1 : 0; this.coin.s.x = this.coin.w; this.coin.s.v = 0;
    this.sleepW = this.sleepTarget || 0;
    for (const k of Object.keys(this.act)) { const a = this.act[k]; a.sp.x = a.on ? 1 : 0; a.sp.v = 0; }
    this.lean.x = 0.03 * (this.arm.L.x + this.arm.R.x); this.lean.v = 0;
    this.handle.v = 0; this.kick.x = 0; this.kick.v = 0;
  }

  /* ----- satu langkah simulasi ----- */

  update(dtReal) {
    const dt = Math.min(Math.max(dtReal, 0), 0.05) * this.speed;
    if (dt <= 0) { this.compose(); return; }
    this.t += dt;
    const t = this.t;
    const rm = this.reduced;
    const fast = rm ? 2.4 : 1;                           // gerak "kurangi gerak": cepat (~150 md) dan tanpa memantul
    const zf = (z) => (rm ? 1 : z);

    this.loopsW = ease1(this.loopsW, rm ? 0 : 1, dt, 5);
    this.sleepW = ease1(this.sleepW, this.sleepTarget || 0, dt, 2.2);

    // ekspresi yang tertunda
    if (this.exprQueue && t >= this.exprQueue.at) this.applyExpression(this.exprQueue.instant);
    if (this.eyeSwap.pending && t >= this.eyeSwap.at) { this.target.eye = this.eyeSwap.pending; this.eyeSwap.pending = null; }
    if (this.pendingSay && t >= this.pendingSay.until) {
      const prev = this.pendingSay.prev; this.pendingSay = null; this.act.talk.on = false; this.setExpression(prev);
    }

    // lengan: atas memimpin, bawah menyusul. Target dihaluskan dulu (ease-in) supaya awal gerakan tidak "tersentak"
    const A = this.arm, T = this.armTarget, S = this.armGoal;
    for (const k of this.armKeys) S[k] = rm ? T[k] : ease1(S[k], T[k], dt, 13);
    // naik/ayun = tegas (15), turun ke posisi santai = lebih rileks (11)
    const om = (x, g, up, down) => (Math.abs(g) < Math.abs(x) ? down : up) * fast;
    stepSpring(A.L, S.L, dt, om(A.L.x, S.L, 15, 11), zf(0.72));
    stepSpring(A.R, S.R, dt, om(A.R.x, S.R, 15, 11), zf(0.72));
    // seret lengan bawah: berlawanan arah dengan kecepatan lengan atas (inersia), dibatasi agar tidak berlebihan
    const dragL = rm ? 0 : clamp(-0.035 * A.L.v, -16, 16);
    const dragR = rm ? 0 : clamp(-0.035 * A.R.v, -16, 16);
    stepSpring(A.Lf, S.Lf + dragL, dt, om(A.Lf.x, S.Lf, 12, 9.5), zf(0.55));
    stepSpring(A.Rf, S.Rf + dragR, dt, om(A.Rf.x, S.Rf, 12, 9.5), zf(0.55));
    stepSpring(this.lean, 0.03 * (A.L.x + A.R.x), dt, 10 * fast, zf(0.6));
    stepSpring(this.kick, 0, dt, 18 * fast, zf(0.4));

    // aksi
    for (const k of Object.keys(ACTIONS)) {
      const cfg = ACTIONS[k], a = this.act[k];
      const wantOn = a.on && !rm;
      stepSpring(a.sp, wantOn ? 1 : 0, dt, (wantOn ? cfg.attack : cfg.release), 1);
      a.prev = a.phase;
      if (a.sp.x > 0.002 || wantOn) a.phase += dt / cfg.period;
      if (wantOn && a.sp.x > 0.6) {
        a.count += dt / cfg.period;
        if (a.cycles && a.count >= a.cycles) {
          a.on = false; a.cycles = 0;
          const next = a.then, res = a.resolve; a.then = null; a.resolve = null;
          if (next) this.set(next);
          if (res) res('done');
        }
      }
      if (a.phase >= 1) { a.phase -= Math.floor(a.phase); if (k === 'talk') this.speakAmp = 0.55 + 0.45 * this.rand(); }
    }
    // gagang ikut tersentak saat mendarat
    const J_ = this.act.jump;
    if (J_.prev < 0.62 && J_.phase >= 0.62 && J_.sp.x > 0.1) this.handle.v += (this.rand() < 0.5 ? -1 : 1) * 40 * J_.sp.x;

    // lapisan hidup
    const L = this.loopsW;
    stepSpring(this.handle, L * 2.5 * Math.sin(TAU * t / 5.2) - 0.8 * this.lean.x, dt, 9 * fast, zf(0.3));

    // kedip
    const b = this.blink;
    if (!rm) {
      b.t += dt;
      b.next -= dt;
      if (b.next <= 0) {
        b.t = 0;
        const dbl = !b.second && this.rand() < 0.15;       // kadang kedip dua kali berturut-turut
        b.second = dbl;
        b.next = dbl ? 0.3 : 2.4 + this.rand() * 3.2;
      }
    }
    // lirik
    if (!rm) {
      this.lookNext -= dt;
      if (this.lookNext <= 0) {
        const opts = [-1, 0, 0, 1];
        this.lookTarget = opts[Math.floor(this.rand() * opts.length)];
        this.lookNext = 1.4 + this.rand() * 2.6;
      }
    }
    const lookGoal = rm || this.sleepW > 0.5 ? 0 : this.lookTarget * (1 - 0.6 * this.act.wave.sp.x);
    stepSpring(this.look, lookGoal, dt, 22, 0.85);
    this.eyeSwap.t += dt;

    // bobot ekspresi
    for (const slot of Object.keys(VARIANTS)) {
      for (const v of VARIANTS[slot]) {
        const sp = this.vsp[slot][v];
        stepSpring(sp, this.target[slot] === v ? 1 : 0, dt, rm ? 40 : 26, 1);     // ~130 md (90%), ~60 md saat kurangi gerak
        this.vw[slot][v] = clamp(sp.x);
      }
    }
    this.vw.sweat = ease1(this.vw.sweat, this.target.sweat, dt, 12);

    // kilau, koin
    for (const n of FX_NAMES) {
      const f = this.fx[n];
      f.w = ease1(f.w, f.on ? 1 : 0, dt, rm ? 20 : 9);
      stepSpring(f.s, f.on ? 1 : 0, dt, f.on ? 17 * fast : 12 * fast, f.on ? zf(0.5) : 1);
    }
    stepSpring(this.coin.s, this.coin.on ? 1 : 0, dt, 14 * fast, this.coin.on ? zf(0.55) : 1);
    this.coin.w = ease1(this.coin.w, this.coin.on ? 1 : 0, dt, rm ? 20 : 10);

    this.compose();
  }

  applyExpression(instant) {
    const q = this.exprQueue; if (!q) return;
    this.exprQueue = null;
    this.expr = q.name;
    const e = EXPRESSIONS[q.name];
    this.target.mouth = e.mouth; this.target.brow = e.brow; this.target.sweat = e.sweat;
    if (e.eye !== this.target.eye) {
      if (instant || this.reduced) { this.target.eye = e.eye; this.eyeSwap.pending = null; }
      else { this.eyeSwap.t = 0; this.eyeSwap.at = this.t + 0.06; this.eyeSwap.pending = e.eye; }   // ganti bentuk mata di dasar kedipan
    }
    if (instant) for (const slot of Object.keys(VARIANTS)) for (const v of VARIANTS[slot]) {
      const on = this.target[slot] === v ? 1 : 0;
      this.vw[slot][v] = on; this.vsp[slot][v].x = on; this.vsp[slot][v].v = 0;
    }
    if (instant) this.vw.sweat = e.sweat;
  }

  /* ----- susun transform semua bagian ----- */

  compose() {
    const P = this.P, t = this.t, L = this.loopsW;
    for (const n of PART_NAMES) { const p = P[n]; p.x = 0; p.y = 0; p.r = 0; p.sx = 1; p.sy = 1; p.o = FADE_PARTS.has(n) ? 1 : undefined; }
    const W = this.act.wave, JP = this.act.jump, F = this.act.flexPump, CT = this.act.coinToss, TK = this.act.talk;
    const wW = W.sp.x, jW = JP.sp.x, fW = F.sp.x, cW = CT.sp.x, tW = TK.sp.x;

    // --- lengan ---
    const sw = 0.5 - 0.5 * Math.cos(TAU * t / 7.2);
    const sw2 = 0.5 - 0.5 * Math.cos(TAU * (t - 0.18) / 7.2);
    const swayK = L * (1 - 0.7 * wW);
    let aL = this.arm.L.x + 3 * sw * swayK, aLf = this.arm.Lf.x + 5 * sw2 * swayK;
    let aR = this.arm.R.x - 3 * sw * swayK, aRf = this.arm.Rf.x - 5 * sw2 * swayK;
    // wave: lengan bawah mengayun, lengan atas ikut sedikit dengan jeda
    const wv = Math.sin(TAU * W.phase);
    aRf += 30 * wW * wv;
    aR  += 4 * wW * Math.sin(TAU * W.phase - 0.9);
    // lompat: lengan ikut berayun, sebanding dengan seberapa terangkat lengannya
    const jd = kf(JP.phase, J.arm) * jW;
    const raiseL = 0.25 + 0.75 * clamp(Math.abs(this.armTarget.L) / 67);
    const raiseR = 0.25 + 0.75 * clamp(Math.abs(this.armTarget.R) / 67);
    aL += jd * raiseL; aR -= jd * raiseR;
    // flex: lengan kanan memompa
    const fp = Math.sin(TAU * F.phase);
    aR += 5.5 * fW * fp; aRf += 10 * fW * Math.sin(TAU * F.phase - 0.5);
    // koin: lengan bawah menjentik
    aRf += kf(CT.phase, C.fore) * cW;
    P['arm-l'].r = aL; P['arm-l-fore'].r = aLf; P['arm-r'].r = aR; P['arm-r-fore'].r = aRf;

    // --- torso, gagang, wajah ---
    const breathe = 0.5 - 0.5 * Math.cos(TAU * t / lerp(6.4, 8.4, this.sleepW));
    const bk = L * breathe;
    const torso = P.torso;
    torso.sx = 1 - lerp(0.01, 0.02, this.sleepW) * bk;
    torso.sy = 1 + lerp(0.02, 0.04, this.sleepW) * bk;
    torso.r = this.lean.x + 1.5 * wW * Math.sin(TAU * W.phase - 1.2) + 0.5 * L * Math.sin(TAU * t / 9.3);
    const fs = 0.5 + 0.5 * fp;
    torso.sx *= 1 + 0.01 * fW * fs; torso.sy *= 1 - 0.01 * fW * fs;
    P.handle.r = this.handle.x;
    P.face.x = this.look.x * 1.2;
    P.eyes.x = this.look.x * 3;

    // --- badan seluruhnya (squash/root) ---
    const sq = P.squash, root = P.root;
    const kk = this.kick.x;
    sq.sx = 1 - 0.5 * kk; sq.sy = 1 + kk;
    const jx = kf(JP.phase, J.sx), jy = kf(JP.phase, J.sy);
    sq.sx *= 1 + (jx - 1) * jW; sq.sy *= 1 + (jy - 1) * jW;
    root.y = kf(JP.phase, J.y) * jW;
    P['leg-l'].r = kf(JP.phase, J.leg) * jW;
    P['leg-r'].r = -kf(JP.phase, J.leg) * jW;
    const sh = P.shadow;
    const shS = 1 + (kf(JP.phase, J.shS) - 1) * jW;
    sh.sx = shS; sh.sy = shS; sh.o = 1 + (kf(JP.phase, J.shO) - 1) * jW;
    const puffO = kf(JP.phase, J.puffO) * jW;
    P['fx-puff-l'].o = puffO; P['fx-puff-l'].x = -kf(JP.phase, J.puffX) * jW; P['fx-puff-l'].y = kf(JP.phase, J.puffY) * jW;
    P['fx-puff-r'].o = puffO; P['fx-puff-r'].x = kf(JP.phase, J.puffX) * jW; P['fx-puff-r'].y = kf(JP.phase, J.puffY) * jW;

    // --- mata: kedip biasa + kedip penyela saat ganti bentuk mata ---
    let blinkAmt = 0;
    const bt = this.blink.t;
    if (bt < 0.17) blinkAmt = bt < 0.06 ? EASE.in(bt / 0.06) : 1 - EASE.out((bt - 0.06) / 0.11);
    const sy = 1 - 0.92 * blinkAmt;
    P['eye-l-open'].sy = sy; P['eye-r-open'].sy = sy;
    const swapT = this.eyeSwap.t;
    if (swapT < 0.16) { const s = 1 - 0.85 * Math.sin(Math.PI * swapT / 0.16); P['eye-l'].sy = s; P['eye-r'].sy = s; }

    // --- mulut bicara ---
    const mouthOpen = P['mouth-open'];
    mouthOpen.sy = 1 - 0.62 * tW * this.speakAmp * Math.abs(Math.sin(Math.PI * TK.phase));

    // --- keringat ---
    const sp = (t / 1.4) % 1;
    // L = 0 ("kurangi gerak"): tetes keringat tetap tampil tetapi diam
    P.sweat.o = this.vw.sweat * lerp(1, kf(sp, [[0, 0], [.15, 1], [1, 0, 'in']]), L);
    P.sweat.y = L * kf(sp, [[0, 0], [.15, 1], [1, 11, 'in']]);

    // --- kilau (twinkle) ---
    for (const n of FX_NAMES) {
      const f = this.fx[n], p = P['fx-' + n];
      p.o = clamp(f.w);
      if (n[0] === 's') {
        const tw = L * (0.5 - 0.5 * Math.cos(TAU * (t / f.period + f.phase)));
        const sc = f.s.x * lerp(1, 0.55, tw);
        p.sx = sc; p.sy = sc;
        p.r = L * 10 * Math.sin(TAU * (t / (f.period * 2.3) + f.rotPhase));
        p.o = clamp(f.w) * lerp(1, 0.45, tw);
      } else {                                  // Z tidur
        const off = n === 'z2' ? 1.0 : 0;
        const zp = ((t - off) / 2.8 % 1 + 1) % 1;
        const zs = n === 'z2' ? 0.6 : 0.25;                    // posisi diam saat gerak dikurangi
        p.o = clamp(f.w) * lerp(0.9, kf(zp, Z.o), L);
        p.x = lerp(kf(zs, Z.x), kf(zp, Z.x), L); p.y = lerp(kf(zs, Z.y), kf(zp, Z.y), L);
      }
    }

    // --- koin ---
    const coin = P.coin;
    const ph = CT.phase;
    coin.y = kf(ph, C.y) * cW;
    coin.r = kf(ph, C.rot) * cW;
    const fl = clamp((ph - 0.10) / 0.58);
    const flip = Math.max(0.12, Math.abs(Math.cos(Math.PI * 3 * fl)));
    const flipW = cW * (ph > 0.10 && ph < 0.68 ? 1 : 0);
    coin.sx = lerp(1, flip, flipW);
    const land = kf(ph, C.land) * cW;
    coin.sx *= 1 + 0.04 * land; coin.sy = 1 - 0.06 * land;
    const cs = Math.max(0, this.coin.s.x);
    coin.sx *= cs; coin.sy *= cs;
    coin.o = clamp(this.coin.w);
    return P;
  }

  /** Salinan keluaran frame (untuk uji, atau diteruskan ke renderer lain). */
  snapshot() {
    const parts = {};
    for (const n of PART_NAMES) { const p = this.P[n]; parts[n] = { x: p.x, y: p.y, r: p.r, sx: p.sx, sy: p.sy, o: p.o }; }
    return { t: this.t, parts, variants: JSON.parse(JSON.stringify({ eye: this.vw.eye, mouth: this.vw.mouth, brow: this.vw.brow })) };
  }
}

/* ---------- pembungkus DOM ---------- */

const f3 = (n) => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 1000) / 1000);

/**
 * Menyalakan satu SVG rig. Mengambil alih data-pose / data-anim / data-expr: atribut itu dilepas supaya
 * aturan CSS (transisi .35 d, keyframe) tidak ikut bermain. Semua gerak ditulis lewat style inline.
 */
export function createBel(svg, opts = {}) {
  const { manual = false, reduceMotion = 'auto', autoPause = true, pose = svg.getAttribute('data-pose') || 'idle', seed, speed } = opts;
  const motion = new BelMotion({ seed, speed, reduceMotion: reduceMotion === 'auto' ? prefersReducedMotion() : !!reduceMotion });
  const startPose = POSES[pose] ? pose : 'idle';
  const startExpr = svg.getAttribute('data-expr');
  for (const a of ['data-pose', 'data-anim', 'data-expr']) svg.removeAttribute(a);
  svg.setAttribute('data-live', startPose);

  const q = (id) => svg.querySelector('#bel-' + id);
  const parts = {};
  for (const n of PART_NAMES) { const el = q(n); if (el) parts[n] = el; }
  for (const el of svg.querySelectorAll('[data-part],[data-fx],[data-variant]')) {
    el.style.transition = 'none';
    el.style.transformBox = 'view-box';
    const pv = el.getAttribute('data-pivot');
    if (pv) { const [x, y] = pv.split(/\s+/); el.style.transformOrigin = x + 'px ' + y + 'px'; }
  }
  const variantEls = [];
  for (const slot of Object.keys(VARIANTS)) {
    for (const v of VARIANTS[slot]) {
      const ids = slot === 'mouth' ? ['mouth-' + v] : [slot + '-l-' + v, slot + '-r-' + v];
      const els = ids.map(q).filter(Boolean);
      if (els.length) variantEls.push({ slot, v, els });
    }
  }
  const lastT = new Map(), lastO = new Map(), lastD = new Map(), lastV = new Map();

  function render() {
    const P = motion.P;
    for (const n in parts) {
      const el = parts[n], p = P[n];
      const tf = 'translate(' + f3(p.x) + 'px,' + f3(p.y) + 'px) rotate(' + f3(p.r) + 'deg) scale(' + f3(p.sx) + ',' + f3(p.sy) + ')';
      if (lastT.get(n) !== tf) { el.style.transform = tf; lastT.set(n, tf); }
      if (p.o !== undefined) {
        const o = f3(clamp(p.o)), d = o > 0.004 ? 'inline' : 'none';
        if (lastO.get(n) !== o) { el.style.opacity = o; lastO.set(n, o); }
        if (lastD.get(n) !== d) { el.style.display = d; lastD.set(n, d); }
      }
    }
    for (const { slot, v, els } of variantEls) {
      const w = f3(motion.vw[slot][v]), key = slot + v, d = w > 0.004 ? 'inline' : 'none';
      if (lastV.get(key) !== w) { for (const el of els) el.style.opacity = w; lastV.set(key, w); }
      if (lastD.get(key) !== d) { for (const el of els) el.style.display = d; lastD.set(key, d); }
    }
  }

  const ticker = createTicker((dt) => { motion.update(dt); render(); }, { manual });
  motion.set(startPose, { instant: true, expr: EXPRESSIONS[startExpr] ? startExpr : undefined });
  motion.update(0);
  render();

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
    set(name, o) { motion.set(name, o); if (manual) render(); return api; },
    play: (n, o) => motion.play(n, o),
    stop: (n) => { motion.stop(n); return api; },
    greet: (o) => motion.greet(o),
    say: (ms) => { motion.say(ms); return api; },
    setExpression(n, o) { motion.setExpression(n, o); return api; },
    blink: () => { motion.blinkNow(); return api; },
    setSpeed: (x) => { motion.setSpeed(x); return api; },
    setReducedMotion: (v) => { motion.setReducedMotion(v); return api; },
    /** Mode manual: majukan simulasi sebesar dt detik lalu gambar. */
    update(dt) { motion.update(dt); render(); return api; },
    render,
    pause() { ticker.stop(); return api; },
    resume() { if (!manual) ticker.start(); return api; },
    destroy() {
      ticker.stop(); io && io.disconnect(); mql && onMql && mql.removeEventListener?.('change', onMql);
      svg.setAttribute('data-pose', motion.poseName); svg.removeAttribute('data-live');
    },
  };
  return api;
}
