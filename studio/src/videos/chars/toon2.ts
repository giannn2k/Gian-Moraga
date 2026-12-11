// toon2: premium flat-cartoon character construction (our own cast for "The Last Match").
// Construction rules (compare/reports/character.md): shield heads (widest high, straight taper to a narrower U chin
// pushed ~5 % W off-centre), ~3.0 head-heights, single-stroke ink limbs with ink-dot hands, thick-thin plum outline
// weighted away from the light, flat colours with one hard painted shade crescent per part, outlined clothing details.
// Design space 600 x 1000 units, soles at y 975; the caller scales the canvas (Pool sets g.setTransform(k,...)).
// Deterministic: all variation comes from `seed` through rnd(); no Math.random.
import { Pen } from "../lighthouse/toon";
import { drawEgg, eggHandPos, eggHeadBox, type EggSpec, type EggPose } from "./egg";
export { Pen };

export type P2 = [number, number];
export const INK = "#2f1d28";
const WHITE = "#fffdf8";
const MOUTH = "#4a1a26";
const TONGUE = "#e0707a";
const TEAR = "#9fd4ff";

// ---------------------------------------------------------------- small maths
const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const L2 = (a: P2, b: P2, t: number): P2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** deterministic per-seed random in [0, 1) */
export const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
export const mul = (c: string, m: [number, number, number]) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
const quad = (a: P2, k: P2, b: P2, n = 14): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); }
  return out;
};
const ellP = (cx: number, cy: number, rx: number, ry: number, rot = 0, a0 = 0, a1 = 360, n = 40): P2[] => {
  const r = rad(rot), out: P2[] = [];
  const full = a1 - a0 >= 360;
  for (let i = 0; i < (full ? n : n + 1); i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    out.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return out;
};
const rrect = (x0: number, y0: number, x1: number, y1: number, r: number): P2[] => {
  const out: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= 6; i++) out.push([cx + r * Math.cos(rad(a + 15 * i)), cy + r * Math.sin(rad(a + 15 * i))]);
  return out;
};
const scaleP = (pts: P2[], sx: number, c: P2, sy = sx): P2[] => pts.map(([x, y]) => [c[0] + (x - c[0]) * sx, c[1] + (y - c[1]) * sy]);
const shiftP = (pts: P2[], dx: number, dy: number): P2[] => pts.map(([x, y]) => [x + dx, y + dy]);
const rotP = (pts: P2[], a: number, c: P2): P2[] => pts.map(([x, y]) => [c[0] + (x - c[0]) * Math.cos(a) - (y - c[1]) * Math.sin(a), c[1] + (x - c[0]) * Math.sin(a) + (y - c[1]) * Math.cos(a)]);
/** apply a Pen-style rotation [angle, cx, cy, dx, dy] */
const xf = (r: number[] | null, q: P2): P2 => {
  if (!r) return q;
  const a = r[0], c = Math.cos(a), s = Math.sin(a), dx = r[3] ?? 0, dy = r[4] ?? 0;
  return [r[1] + (q[0] - r[1]) * c - (q[1] - r[2]) * s + dx, r[2] + (q[0] - r[1]) * s + (q[1] - r[2]) * c + dy];
};
/** monotone cubic (Fritsch-Carlson) through knots */
const mono = (xs: number[], ys: number[]) => {
  const n = xs.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x: number) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const hgt = xs[i + 1] - xs[i], t = clamp((x - xs[i]) / hgt, 0, 1), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * hgt * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * hgt * m[i + 1];
  };
};
/** closed outline from a half-width profile w(t), t 0 (top y0) .. 1 (bottom y1), x offset off(t).
 *  Runs right side down then left side up (clockwise on screen). Cosine spacing keeps the round ends smooth. */
const profile = (cx: number, y0: number, y1: number, wR: (t: number) => number, wL: (t: number) => number = wR, off: (t: number) => number = () => 0, n = 36): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = (1 - Math.cos((Math.PI * i) / n)) / 2; out.push([cx + off(t) + wR(t), lerp(y0, y1, t)]); }
  for (let i = n - 1; i > 0; i--) { const t = (1 - Math.cos((Math.PI * i) / n)) / 2; out.push([cx + off(t) - wL(t), lerp(y0, y1, t)]); }
  return out;
};
/** keep the part of a closed contour where keep(x,y); the open ends are closed along curve(x). One contiguous run. */
const cut = (pts: P2[], keep: (x: number, y: number) => boolean, curve: (x: number) => number): P2[] => {
  const n = pts.length, ins = pts.map(([x, y]) => keep(x, y));
  const s = ins.findIndex((v, i) => v && !ins[(i + n - 1) % n]);
  if (s < 0) return ins[0] ? pts : [];
  const cross = (a: P2, b: P2): P2 => {
    let t0 = 0, t1 = 1;
    for (let k = 0; k < 18; k++) { const m = (t0 + t1) / 2, q = L2(a, b, m); if (keep(q[0], q[1])) t0 = m; else t1 = m; }
    return L2(a, b, t0);
  };
  const out: P2[] = [cross(pts[(s + n - 1) % n], pts[s])];
  let i = s;
  while (ins[i % n] && i - s < n) { out.push(pts[i % n]); i++; }
  const e1 = cross(pts[i % n], pts[(i - 1) % n]), e0 = out[0];
  out.push(e1);
  for (let k = 1; k < 20; k++) { const x = lerp(e1[0], e0[0], k / 20); out.push([x, curve(x)]); }
  return out;
};
const above = (pts: P2[], c: (x: number) => number) => cut(pts, (x, y) => y < c(x), c);
const below = (pts: P2[], c: (x: number) => number) => cut(pts, (x, y) => y > c(x), c);
const centroid = (pts: P2[]): P2 => { let x = 0, y = 0; for (const q of pts) { x += q[0]; y += q[1]; } return [x / pts.length, y / pts.length]; };

// ---------------------------------------------------------------- pen helpers (all go through Pen.P so p.rot applies)
const trace = (p: Pen, pts: P2[]) => { const g = p.g; pts.forEach((q, i) => { const [x, y] = p.P(q[0], q[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
const fill = (p: Pen, pts: P2[], col: string) => { p.path(pts, true); p.g.fillStyle = col; p.g.fill(); };
const fillAll = (p: Pen, shapes: P2[][], col: string) => { p.g.beginPath(); for (const s of shapes) trace(p, s); p.g.fillStyle = col; p.g.fill("nonzero"); };
const line = (p: Pen, pts: P2[], w: number, col = INK) => p.stroke(pts, w, col);
const closed = (p: Pen, pts: P2[], w: number, col = INK) => { const g = p.g; p.path(pts, true); g.lineJoin = "round"; g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
const clipTo = (p: Pen, shapes: P2[][], fn: () => void) => { const g = p.g; g.save(); g.beginPath(); for (const s of shapes) trace(p, s); g.clip("nonzero"); fn(); g.restore(); };
const dot = (p: Pen, q: P2, r: number, col = INK) => p.dot(q[0], q[1], r, col);
/** dot with an ink ring (buttons, brooch, badge) */
const stud = (p: Pen, q: P2, r: number, col: string, rim: number) => { dot(p, q, r + rim, INK); dot(p, q, r, col); };
/** tapered stroke, width wa at a -> wb at b */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK, bend = 0) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const mid: P2 = [(a[0] + b[0]) / 2 + nx * bend, (a[1] + b[1]) / 2 + ny * bend];
  const c = quad(a, mid, b, 12), L: P2[] = [], R: P2[] = [];
  c.forEach((q, i) => { const w = lerp(wa, wb, i / 12) / 2; L.push([q[0] + nx * w, q[1] + ny * w]); R.push([q[0] - nx * w, q[1] - ny * w]); });
  fill(p, [...L, ...R.reverse()], col);
  dot(p, a, wa / 2, col); dot(p, b, wb / 2, col);
};

/** flat fill + one hard painted crescent on the far side (union of shapes, clip, shifted lit copy) */
const paint = (p: Pen, shapes: P2[][], base: string, shadow: string, light: number, d: number) => {
  clipTo(p, shapes, () => {
    fillAll(p, shapes, shadow);
    const dx = Math.cos(light) * d, dy = Math.sin(light) * d;
    fillAll(p, shapes.map((s) => shiftP(scaleP(s, 1.015, centroid(s)), dx, dy)), base);
  });
};
/** a solid part: painted fill + thick-thin ink. Several shapes are merged into one silhouette (double ring, then fill). */
const part = (p: Pen, shapes: P2[][], base: string, shadow: string, L: Light, d: number, w0: number, k = 0.55) => {
  if (shapes.length > 1) { for (const s of shapes) p.inkRing(s, 2 * w0, L.thick, k, INK); paint(p, shapes, base, shadow, L.dir, d); return; }
  paint(p, shapes, base, shadow, L.dir, d);
  p.inkRing(shapes[0], w0, L.thick, k, INK);
};
type Light = { dir: number; thick: number };
/** thickest outline direction: away from the light, pulled toward the ground */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));

// ---------------------------------------------------------------- specs
export type HairKind = "bun" | "short" | "crop" | "bald" | "bob" | "curly" | "long" | "wig" | "none";
export type HatKind = "none" | "hood" | "harbourcap" | "watchcap" | "flatcap" | "souwester" | "scarf" | "bonnet" | "knitcap" | "newsboy"
  | "bowler" | "tophat" | "helmet" | "visor" | "cloche" | "sailor";
export type PropKind = "match" | "lantern" | "cane" | "rope" | "crate" | "basket" | "hook" | "oars" | "cup" | "roller" | "blueprint" | "blueprint90" | "ledger" | "hose"
  | "jar" | "jarspoon" | "bucket" | "pen" | "bag" | "none";
/** stick-figure body accents (style "stick"): all optional, all outlined */
export type StickWear = {
  coat?: { col: string; shade: string; len: number; sleeve?: number; buttons?: string; collar?: string };
  robe?: { col: string; shade: string; tabs?: boolean };
  apron?: { col: string; shade: string };
  overalls?: { col: string; shade: string; splat?: string[] };
  vest?: { col: string; shade: string };
  scarf?: { col: string; tail?: boolean };
  tie?: { col: string; bow?: boolean };
  garters?: string;
};
export type CharSpec = {
  id: string; seed: number; skin: string;
  /** "full" (default): bean-torso construction; "stick": stick limbs + torso line + optional accents (wear);
   *  "egg": reference-style egg heads + bean cards (egg.ts; drawn from `egg`, the pose is read as an EggPose) */
  style?: "full" | "stick" | "egg"; wear?: StickWear; egg?: EggSpec;
  /** draw the blueprint prop upside down (the accountant's gag) */
  propFlip?: boolean;
  /** w = outer skull width, hh = skull height (units). wide = height fraction of the widest row; crown = top superellipse
   *  exponent (2 round, higher fuller); jaw = chin exponent (higher = broader U); taper = side taper to the chin; chin = x offset ÷ W */
  head: { w: number; hh: number; wide?: number; crown?: number; jaw?: number; taper?: number; chin?: number; tilt?: number };
  /** torso/legs in head-heights; sh/max/bot widths ÷ W; at = height fraction of the widest row; arm length in HH;
   *  stoop = default upper-body lean (deg toward the facing side); sink = head drop into the collar (HH) */
  body: { torso: number; legs: number; sh: number; max: number; at: number; bot: number; nBot?: number; arm?: number; stoop?: number; sink?: number };
  hair: { kind: HairKind; col: string; shade?: string; strand?: string; tufts?: boolean };
  hat?: { kind: HatKind; col: string; shade?: string; band?: string; trim?: string };
  /** top: torso garment. to = fraction of the torso bean it covers (rest is lower); sleeve = sleeve length ÷ arm (0 = bare ink arm) */
  top: { col: string; shade: string; to: number; sleeve: number; sleeveCol?: string; cuff?: string; flare?: number; long?: boolean };
  lower: { kind: "skirt" | "trousers"; col: string; shade?: string; fold?: string };
  boots: { col: string; tall?: boolean };
  shawl?: { col: string; shade: string; brooch?: string };
  toggles?: string; pocket?: boolean; seam?: boolean;
  buttons?: { col: string; n: number; double?: boolean };
  chain?: string; braces?: string; neckerchief?: string; collar?: string; belt?: string;
  apron?: { col: string; shade: string; dress?: boolean };
  vneck?: string; stripes?: [string, string]; ribs?: string; cable?: boolean; tails?: boolean;
  face: { gap?: number; eyeY?: number; mouthY?: number; old?: boolean; specs?: boolean; pencil?: boolean; cigar?: boolean; moustache?: string; beard?: string; chops?: string; stubble?: boolean; lashes?: boolean; pipe?: boolean; brow?: number; small?: boolean; freckles?: boolean };
  prop?: PropKind;
};

// ---------------------------------------------------------------- poses
export type Mode = "stand" | "walk" | "sit" | "carry" | "point" | "hold-match" | "row" | "cheer" | "lantern" | "raise" | "hips" | "shrug" | "wave" | "run" | "laugh"
  /** stick style extras */
  | "hold" | "stuck" | "flee" | "paint" | "drink" | "fall" | "pour" | "lift" | "write" | "climb";
export type Expr = "neutral" | "stern" | "worried" | "determined" | "pained" | "relief" | "smile" | "laugh" | "shock" | "talk"
  | "grief" | "grim" | "smug" | "awe" | "tired" | "strike" | "strain" | "shout" | "grin" | "sour";
export type Viseme = "closed" | "ah" | "ee" | "oo" | "mm";
export type PoseOpts = {
  mode?: Mode; phase?: number; expr?: Expr;
  /** 0 open .. 1 closed */
  blink?: number;
  /** lip-flap override of the mouth (any expression) */
  viseme?: Viseme;
  look?: number; lookY?: number;
  facing?: -1 | 0 | 1;
  /** extra upper-body lean (deg, + = clockwise on screen) and head tilt (deg) */
  tilt?: number; headTilt?: number;
  /** canvas angle the key light comes FROM (default upper-left) */
  light?: number;
  prop?: PropKind | null; flame?: number; lit?: number;
  /** squash (relief / laugh beats): 0.97 = 3 % shorter and wider */
  squash?: number;
  /** seat height (sit/row), design units y */
  seat?: number;
  /** draw the hood up (Ada rain variant) */
  hood?: boolean;
  /** stick style: molasses / water surface y (design units) drawn over the legs; stuck mode defaults to the waist; null = none */
  mire?: number | null;
};

const DEF_LIGHT = rad(-120);

type Rig = {
  W: number; HH: number; u: number; cx: number; f: number; main: number; top: number; chin: number; tt: number; tb: number; hipY: number;
  bodyRot: number[] | null; headRot: number[] | null;
  sh: [P2, P2]; hand: [P2, P2]; bend: [number, number]; front: [boolean, boolean]; armL: number;
  hips: [P2, P2]; knee: [P2 | null, P2 | null]; foot: [P2, P2]; seated: boolean; mode: Mode; halfW: (t: number) => number;
  flip: boolean;
};

const bodyW = (s: CharSpec, W: number) => {
  const B = s.body, nB = B.nBot ?? 2.6;
  const base = mono([0, 0.18, B.at, 1], [B.sh * 0.5 * W * 0.92, B.sh * 0.5 * W, B.max * 0.5 * W, B.bot * 0.5 * W]);
  return (t: number) => {
    let c = 1;
    if (t < 0.14) c = Math.sqrt(1 - ((0.14 - t) / 0.14) ** 2);
    const tb = 0.78; if (t > tb) c *= Math.pow(1 - ((t - tb) / (1 - tb)) ** nB, 1 / nB);
    return Math.max(0, base(t) * c);
  };
};

const clampHands = (sh: [P2, P2], hand: [P2, P2], len: number) => {
  for (const i of [0, 1]) { const d = Math.hypot(hand[i][0] - sh[i][0], hand[i][1] - sh[i][1]); if (d > len) hand[i] = L2(sh[i], hand[i], len / d); }
};
/** joint layout for a pose, before the body/head rotations (which are returned as Pen-style rotations) */
const rig = (s: CharSpec, o: PoseOpts): Rig => {
  const mode = o.mode ?? "stand", ph = o.phase ?? 0, two = Math.PI * 2;
  const W = s.head.w, HH = s.head.hh, u = W / 100, cx = 300, sole = 975;
  const f = o.facing ?? 0, main = f < 0 ? 0 : 1;
  const B = s.body, legL = B.legs * HH, Th = B.torso * HH, armL = (B.arm ?? 1) * HH;
  const seated = mode === "sit" || mode === "row";
  const seat = o.seat ?? (mode === "row" ? sole - 0.62 * legL : sole - 0.5 * legL);
  const walking = mode === "walk" || mode === "run";
  const bob = walking ? (mode === "run" ? 0.03 : 0.012) * 3 * HH * Math.cos(2 * two * ph) : 0;
  const rowDip = mode === "row" ? 0.05 * HH * Math.sin(two * ph) : 0;
  const tb = (seated ? seat : sole - legL) + bob, hipY = tb - 0.1 * HH;
  const chin = tb - Th + (B.sink ?? 0) * HH + rowDip, tt = chin - 0.13 * HH, top = chin - HH;
  const halfW = bodyW(s, W);
  const shY = tt + 0.2 * Th * Math.min(1, 1.2 / B.torso);
  const shX = halfW(0.2) - 5 * u;
  const sh: [P2, P2] = [[cx - shX, shY], [cx + shX, shY]];
  const sd = [-1, 1];
  const hy = shY + 0.9 * armL, ht = clamp((hy - tt) / (tb - tt), 0, 1);
  const hang = (i: number): P2 => [cx + sd[i] * (halfW(ht) + 6 * u), hy];
  let hand: [P2, P2] = [hang(0), hang(1)], bend: [number, number] = [0.5, 0.5], front: [boolean, boolean] = [false, false];
  const m = main, oth = 1 - main, ms = sd[m];
  const onHip = (i: number): P2 => [cx + sd[i] * (halfW(0.55) + 1 * u), tt + 0.52 * Th];
  let tilt = (B.stoop ?? 0) * (f || 1) + (o.tilt ?? 0), headTilt = (s.head.tilt ?? 0) * (f || 1) + (o.headTilt ?? 0);
  switch (mode) {
    case "walk": case "run": {
      const k = mode === "run" ? 1.8 : 1;
      for (const i of [0, 1]) {
        const sw = Math.sin(two * ph + (i ? Math.PI : 0)) * k; // + = hand forward
        hand[i] = [hang(i)[0] - sd[i] * 5 * u * Math.max(0, sw), shY + armL * (0.9 - 0.1 * Math.abs(sw))];
        if (mode === "run") { hand[i] = [sh[i][0] + sd[i] * 14 * u, shY + armL * (0.55 - 0.25 * sw)]; bend[i] = 1.4; }
        front[i] = sw > 0.3;
      }
      tilt += (mode === "run" ? 2.5 : 1.2) * Math.sin(two * ph);
      break;
    }
    case "sit": hand = [[cx - 20 * u, seat - 0.02 * HH], [cx + 20 * u, seat - 0.02 * HH]]; front = [true, true]; bend = [0.8, 0.8]; break;
    case "row": {
      const st = Math.sin(two * ph);
      hand = [[cx - 30 * u, shY + 0.48 * armL + 0.12 * HH * st], [cx + 30 * u, shY + 0.48 * armL + 0.12 * HH * st]];
      front = [true, true]; bend = [1, 1]; headTilt += 3 * st; break;
    }
    case "carry": hand = [[cx - 27 * u, tt + 0.42 * Th], [cx + 27 * u, tt + 0.42 * Th]]; front = [true, true]; bend = [1.1, 1.1]; break;
    case "point":
      hand[m] = [sh[m][0] + ms * 0.97 * armL * Math.cos(rad(12)), shY - 0.97 * armL * Math.sin(rad(12))]; bend[m] = -0.15;
      hand[oth] = onHip(oth); bend[oth] = 1.6; break;
    case "hold-match":
      hand[m] = [cx + ms * 34 * u, chin - 0.03 * HH]; front[m] = true; bend[m] = 1.2;
      break;
    case "cheer": hand = [[sh[0][0] - 0.42 * armL, shY - 0.85 * armL], [sh[1][0] + 0.42 * armL, shY - 0.85 * armL]]; bend = [-0.4, -0.4]; break;
    case "lantern": hand[m] = [sh[m][0] + ms * 16 * u, shY + 0.72 * armL]; bend[m] = 0.9; break;
    case "raise": hand[m] = [sh[m][0] + ms * 0.5 * armL, shY - 0.62 * armL]; bend[m] = 0.6; break;
    case "hips": hand = [onHip(0), onHip(1)]; bend = [1.6, 1.6]; break;
    case "shrug": hand = [[sh[0][0] - 0.72 * armL, shY + 0.32 * armL], [sh[1][0] + 0.72 * armL, shY + 0.32 * armL]]; bend = [0.5, 0.5]; break;
    case "wave": hand[m] = [sh[m][0] + ms * (0.42 + 0.12 * Math.sin(two * ph)) * armL, shY - 0.75 * armL]; bend[m] = 0.5; break;
    case "laugh": hand[m] = [cx + ms * 6 * u, tt + 0.62 * Th]; front[m] = true; bend[m] = 1.3; hand[oth] = onHip(oth); bend[oth] = 1.6; tilt += 10 * (f || 1); break;
  }
  // legs (front view): hip joints inside the bean, ankles above the sole
  const hips: [P2, P2] = [[cx - 13 * u, hipY], [cx + 13 * u, hipY]];
  let knee: [P2 | null, P2 | null] = [null, null];
  let foot: [P2, P2] = [[cx - 18 * u, sole - 4 * u], [cx + 18 * u, sole - 4 * u]];
  if (seated) {
    knee = [[cx - 21 * u, seat + 0.03 * HH], [cx + 21 * u, seat + 0.03 * HH]];
    foot = [[cx - 22 * u, mode === "row" ? sole - 0.1 * legL : sole - 4 * u], [cx + 22 * u, mode === "row" ? sole - 0.1 * legL : sole - 4 * u]];
  } else if (walking) {
    const lift = (mode === "run" ? 0.3 : 0.14) * HH;
    for (const i of [0, 1]) { const up = Math.max(0, Math.sin(two * ph + (i ? 0 : Math.PI))) * lift; foot[i] = [foot[i][0] - sd[i] * up * 0.15, sole - 4 * u - up + bob * 0]; }
  }
  clampHands(sh, hand, armL);
  const bodyRot = tilt ? [rad(tilt), cx, hipY] : null;
  const chinR = xf(bodyRot, [cx, chin]);
  const headRot = [rad(tilt + headTilt), cx, chin, chinR[0] - cx, chinR[1] - chin];
  return { W, HH, u, cx, f, main, top, chin, tt, tb, hipY, bodyRot, headRot, sh, hand, bend, front, armL, hips, knee, foot, seated, mode, halfW, flip: false };
};

/** where a prop attaches: [x, y] of the main hand and of the prop's working point (match flame tip, lantern glass centre,
 *  cane tip), in final design units (600 x 1000, soles at y 975). For side views pass side=true; facing -1 mirrors x. */
export function handPos(spec: CharSpec, pose: PoseOpts, side = false): { left: P2; right: P2; main: P2; prop: P2 } {
  if (spec.style === "egg" && spec.egg) return eggHandPos(spec.egg, (side ? { facing: 1, ...pose } : pose) as unknown as EggPose);
  if (spec.style === "stick") return stickHands(spec, side ? { facing: 1, ...pose } : pose);
  const r = side ? rigSide(spec, pose) : rig(spec, pose);
  const mirror = (q: P2): P2 => (r.flip ? [600 - q[0], q[1]] : q);
  const L = mirror(xf(r.bodyRot, r.hand[0])), R = mirror(xf(r.bodyRot, r.hand[1]));
  const M = mirror(xf(r.bodyRot, r.hand[r.main]));
  const pk = pose.prop ?? defaultProp(spec, pose.mode ?? "stand");
  const off = propOffset(pk, r.u);
  const P = mirror(xf(r.bodyRot, [r.hand[r.main][0] + (side || r.main ? 1 : -1) * off[0] * (side ? 1 : 1), r.hand[r.main][1] + off[1]]));
  return { left: L, right: R, main: M, prop: P };
}
const propOffset = (k: PropKind | null, u: number): P2 => {
  switch (k) {
    case "match": return [2 * u, -21 * u];
    case "lantern": return [0, 30 * u];
    case "cane": return [0, 0];
    case "cup": return [0, -14 * u];
    case "hose": return [30 * u, -10 * u];
    default: return [0, 0];
  }
};
const defaultProp = (s: CharSpec, mode: Mode): PropKind | null =>
  mode === "hold-match" ? "match" : mode === "lantern" || mode === "raise" ? "lantern" : mode === "carry" ? (s.prop === "rope" || s.prop === "basket" ? s.prop : "crate") : mode === "row" ? "oars" : null;

/** the head-top line (design units y) for close-up framing, and the head box */
export function headBox(spec: CharSpec, pose: PoseOpts = {}): { top: number; chin: number; cx: number; w: number; hh: number } {
  if (spec.style === "egg" && spec.egg) return eggHeadBox(spec.egg, pose as unknown as EggPose);
  const r = rig(spec, pose);
  const t = xf(r.headRot, [r.cx, r.top]), c = xf(r.headRot, [r.cx, r.chin]);
  const hatUp = spec.hat && ["harbourcap", "souwester", "newsboy", "hood", "bonnet", "watchcap", "knitcap"].includes(spec.hat.kind) ? 0.12 * r.HH : spec.hair.kind === "bun" ? 0.17 * r.HH : 0.03 * r.HH;
  return { top: t[1] - hatUp, chin: c[1], cx: t[0], w: r.W, hh: r.HH };
}

// ---------------------------------------------------------------- the head
/** shield skull: elliptic crown to the widest row (wide ≈ 0.3 HH), then near-straight taper to a broad U chin offset sideways */
export const skullPts = (s: CharSpec, cx: number, top: number, f: number, side = false): P2[] => {
  const H = s.head, W = H.w, HH = H.hh, tw = H.wide ?? 0.4, nT = H.crown ?? 2.2, nB = H.jaw ?? 2.6, tp = H.taper ?? 0;
  const dir = side ? 1 : f !== 0 ? -Math.sign(f) : rnd(s.seed, 3) < 0.5 ? -1 : 1;
  const ch = (side ? 0.07 : H.chin ?? 0.05) * W;
  const w = (t: number) => {
    if (t < tw) return Math.pow(Math.max(0, 1 - Math.pow((tw - t) / tw, nT)), 1 / nT);
    const q = (t - tw) / (1 - tw);
    return (1 - tp * q) * Math.pow(Math.max(0, 1 - Math.pow(q, nB)), 1 / nB);
  };
  const a = side ? 0.04 : 0.025 * f;
  // profile: a small nose bump on the front edge
  const nose = (t: number) => (side ? 0.09 * Math.exp(-(((t - 0.6) / 0.045) ** 2)) : 0);
  return profile(cx, top, top + HH, (t) => 0.5 * W * (w(t) * (1 + a) + nose(t)), (t) => 0.5 * W * w(t) * (1 - a), (t) => dir * ch * sstep(tw, 1, t) ** 1.3, 56);
};

type HeadG = { p: Pen; s: CharSpec; o: PoseOpts; cx: number; top: number; HH: number; W: number; u: number; f: number; side: boolean;
  skull: P2[]; L: Light; ow: number; cutAt: (x: number) => number };

const hairShade = (s: CharSpec) => s.hair.shade ?? mul(s.hair.col, [0.78, 0.78, 0.84]);
const hatShade = (s: CharSpec) => s.hat?.shade ?? mul(s.hat?.col ?? "#888888", [0.72, 0.72, 0.8]);

/** a side lock: teardrop from the temple, bulging outward, tip curling in (sd = outward side) */
const lock = (x0: number, y0: number, y1: number, w: number, sd: number): P2[] =>
  profile(x0, y0, y1, (t) => (sd > 0 ? 1.15 : 0.7) * w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (1 - 0.35 * t), (t) => (sd > 0 ? 0.7 : 1.15) * w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (1 - 0.35 * t), (t) => -sd * w * 0.5 * t * t, 18);
/** a hair tuft sticking out at a temple (sd = outward side), 3 points */
const tuft = (x0: number, y0: number, sd: number, u: number): P2[] => [
  [x0 - sd * 6 * u, y0 - 6 * u], [x0 + sd * 3 * u, y0 - 7 * u], [x0 + sd * 9 * u, y0 - 2 * u], [x0 + sd * 4 * u, y0 + 2 * u], [x0 + sd * 10 * u, y0 + 7 * u],
  [x0 + sd * 3 * u, y0 + 9 * u], [x0 + sd * 7 * u, y0 + 15 * u], [x0 - sd * 2 * u, y0 + 14 * u], [x0 - sd * 7 * u, y0 + 6 * u]];
/** pieces of hair/hat that sit behind the skull */
const headBehind = (G: HeadG) => {
  const { p, s, cx, top, HH, W, u, f, side, skull, L, ow } = G;
  if (s.face.pencil) {
    const sd = side ? -1 : -(f || 1), x0 = cx + sd * 0.42 * W, y0 = top + 0.42 * HH;
    const a: P2 = [x0 - sd * 0.1 * W, y0 + 0.06 * HH], b: P2 = [x0 + sd * 0.16 * W, y0 - 0.08 * HH];
    line(p, [a, b], 6 * u + 3 * u); line(p, [a, b], 6 * u, "#e8b830");
    line(p, [b, [b[0] + sd * 4 * u, b[1] - 2.5 * u]], 3 * u, "#3a2a20");
  }
  const hc: P2 = [cx, top + 0.5 * HH], hat = s.hat?.kind ?? "none";
  const back = side ? -1 : -(f || 0);
  if (hat === "hood" || G.o.hood) {
    const col = s.hat?.kind === "hood" ? s.hat.col : s.top.col, sh = s.hat?.kind === "hood" ? hatShade(s) : s.top.shade;
    const hood = shiftP(scaleP(skull, 1.2, hc, 1.11), back * 5 * u, -0.03 * HH).map(([x, y]) => [x, y - 0.1 * HH * Math.exp(-(((x - cx - back * 8 * u) / (0.18 * W)) ** 2)) * (y < top + 0.2 * HH ? 1 : 0)] as P2);
    const tip = side ? [[cx - 0.62 * W, top + 0.62 * HH], [cx - 0.42 * W, top + 0.1 * HH]] : null;
    part(p, [hood, ...(tip ? [ellP(cx - 0.42 * W, top + 0.58 * HH, 0.16 * W, 0.3 * HH)] : [])], col, sh, L, 0.13 * W, ow);
    return;
  }
  if (hat === "souwester") {
    const col = s.hat!.col, sh = hatShade(s);
    const brim = side ? ellP(cx - 0.12 * W, top + 0.34 * HH, 0.68 * W, 0.12 * HH, -8) : ellP(cx + back * 4 * u, top + 0.36 * HH, 0.66 * W, 0.2 * HH);
    part(p, [brim], sh, mul(sh, [0.8, 0.8, 0.85]), L, 0.06 * W, ow * 0.9);
  }
  if (hat === "scarf" || hat === "bonnet") {
    const col = s.hat!.col, sh = hatShade(s);
    const k = hat === "bonnet" ? 1.2 : 1.13;
    const b = shiftP(scaleP(skull, k, [cx, top + 0.45 * HH], hat === "bonnet" ? 1.08 : 1.06), back * 5 * u, -0.02 * HH);
    part(p, [b], col, sh, L, 0.12 * W, ow);
  }
  if (s.hair.kind === "bun" && hat === "none") {
    const bx = side ? cx - 0.3 * W : cx + (back || 1) * 0.1 * W, by = top - (side ? 0.0 : 0.04) * HH;
    const bun = ellP(bx, by, 0.17 * W, 0.14 * W, side ? -20 : 0);
    part(p, [bun], s.hair.col, hairShade(s), L, 0.05 * W, ow * 0.85);
    const st = s.hair.strand ?? mul(s.hair.col, [0.6, 0.6, 0.66]);
    p.arc(bx - 2 * u, by + 1 * u, 0.11 * W, 0.08 * W, 200, 300, 1.6 * u, st);
    p.arc(bx + 1 * u, by - 1 * u, 0.08 * W, 0.06 * W, 20, 120, 1.6 * u, st);
    line(p, [[bx + 0.12 * W, by - 0.08 * W], [bx + 0.18 * W, by - 0.12 * W], [bx + 0.2 * W, by - 0.08 * W]], 1.4 * u);
  }
  if (s.hair.kind === "long" || s.hair.kind === "bob") {
    const len = s.hair.kind === "long" ? 0.98 : 0.8;
    const b = profile(cx + back * 3 * u, top - 0.03 * HH, top + len * HH, (t) => 0.55 * W * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.6 + 0.0) / 2 + 0.001), 0.5) * (t > 0.8 ? Math.sqrt(1 - ((t - 0.8) / 0.2) ** 2) : 1), undefined, undefined, 30);
    part(p, [b], hairShade(s), mul(hairShade(s), [0.85, 0.85, 0.9]), L, 0.05 * W, ow * 0.9);
  }
};

/** hair masses and hats in front of the skull; sets G.cutAt (lowest hair/hat line by x, to keep brows clear) */
const headFront = (G: HeadG) => {
  const { p, s, cx, top, HH, W, u, f, side, skull, L, ow } = G;
  const hc: P2 = [cx, top + 0.5 * HH], hat = G.o.hood ? "hood" : s.hat?.kind ?? "none";
  const fx = side ? 1 : f;
  const hcol = s.hair.col, hsh = hairShade(s), strand = s.hair.strand ?? mul(hcol, [0.6, 0.6, 0.68]);
  const w0 = ow * 0.75;
  // ---- hair: an arched hairline of two lobes meeting in a notch at the parting, side locks over the temples ----
  const back = side ? -1 : -(f || 0);
  const lobeCut = (d0: number, d1: number, px: number) => (x: number) => {
    const t = (x - cx) / (0.5 * W);
    if (side) return top + d0 * HH + 0.24 * HH * sstep(0.15, -0.85, t) - 0.02 * HH * sstep(0, 0.8, t) + 0.04 * HH * Math.sin(Math.PI * clamp((t + 0.2) / 1.2, 0, 1));
    let y = top + d0 * HH + d1 * HH * Math.pow(Math.abs(t), 1.7);
    const xl = cx - 0.56 * W, xr = cx + 0.56 * W;
    y += 0.05 * HH * (x < px ? Math.sin(Math.PI * clamp((x - xl) / (px - xl), 0, 1)) : Math.sin(Math.PI * clamp((x - px) / (xr - px), 0, 1)));
    return y;
  };
  const drawHair = (d0: number, d1: number, sideDrop: number, partOff: number, scale = 1.045, clipShapes?: P2[][]) => {
    const px = cx + (side ? 0.3 * W : (partOff + fx * 0.1) * W);
    const big = scaleP(skull, scale, hc, 1.035);
    const c = lobeCut(d0, d1, px);
    const mass = above(big, c);
    const shapes = [mass];
    if (sideDrop > 0) for (const sd of side ? [-1] : [-1, 1]) {
      const near = side ? false : sd === Math.sign(fx);
      const wq = (near ? 0.075 : 0.095) * W;
      const xq = side ? cx - 0.36 * W : cx + sd * (0.5 * W * scale - wq * 0.75);
      const y0 = top + 0.22 * HH, y1 = top + (0.38 + sideDrop) * HH;
      shapes.push(lock(xq, y0, y1, wq, side ? -1 : sd));
    }
    const draw = () => {
      if (mass.length > 2) part(p, shapes, hcol, hsh, L, 0.045 * W, w0);
      // swept strands from the hairline back toward the crown / bun
      const crownPt: P2 = side ? [cx - 0.3 * W, top] : [cx + (back || 0.4) * 0.1 * W, top - 0.02 * HH];
      const xs = side ? [0.1, 0.25, -0.1] : [-0.36, -0.16, 0.14, 0.34].map((k) => k + partOff * 0.5);
      clipTo(p, [mass], () => {
        for (const k of xs) {
          const x0 = cx + k * W, y0 = c(x0) - 0.03 * HH;
          const e = L2([x0, y0], crownPt, 0.75);
          line(p, quad([x0, y0], [(x0 + e[0]) / 2 + (x0 < px ? -1 : 1) * 0.06 * W, (y0 + e[1]) / 2], e, 10), 1.5 * u, strand);
        }
      });
    };
    if (clipShapes) clipTo(p, clipShapes, draw); else draw();
    G.cutAt = (x) => Math.max(c(x), top + 0.2 * HH);
  };
  const kind = s.hair.kind;
  if (hat === "none" || hat === "visor") {
    if (kind === "wig") {
      drawHair(0.16, 0.08, 0, 0, 1.06);
      const rolls: P2[][] = [];
      for (const sd of side ? [-1] : [-1, 1]) for (let i = 0; i < 3; i++) rolls.push(ellP(cx + (side ? -0.42 * W : sd * 0.52 * W), top + (0.34 + i * 0.15) * HH, 0.1 * W, 0.075 * HH));
      part(p, rolls, hcol, hsh, L, 0.03 * W, w0);
      for (const r of rolls) { const c = centroid(r); p.arc(c[0], c[1], 0.05 * W, 0.03 * HH, 200, 340, 1.4 * u, strand); }
    } else if (kind === "bun") drawHair(0.17, 0.2, 0.2, -0.04);
    else if (kind === "short") drawHair(0.2, 0.12, 0.11, -0.12);
    else if (kind === "crop") drawHair(0.17, 0.08, 0.06, 0.1);
    else if (kind === "bob" || kind === "long") drawHair(0.24, 0.12, 0.3, 0.12, 1.06);
    else if (kind === "curly") {
      const c = lobeCut(0.26, 0.1, cx), big = scaleP(skull, 1.06, hc, 1.04), mass = above(big, c);
      const bumps: P2[][] = [];
      for (let i = 0; i < 9; i++) { const a = rad(-180 + (180 * i) / 8), x = cx + 0.5 * W * 1.02 * Math.cos(a), y = top + 0.32 * HH + 0.34 * HH * Math.sin(a); bumps.push(ellP(x, y, 0.1 * W, 0.09 * W)); }
      part(p, [mass, ...bumps], hcol, hsh, L, 0.07 * W, w0);
      for (let i = 0; i < 5; i++) { const x = cx + (i - 2) * 0.17 * W, y = top + 0.1 * HH + (i % 2) * 0.06 * HH; p.arc(x, y, 0.05 * W, 0.04 * W, 200, 340, 1.5 * u, strand); }
      G.cutAt = (x) => c(x) + 2 * u;
    } else if (kind === "bald") {
      const shapes: P2[][] = [];
      for (const sd of side ? [-1] : [-1, 1]) { shapes.push(lock(cx + (side ? -0.4 * W : sd * 0.46 * W), top + 0.22 * HH, top + 0.6 * HH, 0.1 * W, side ? -1 : sd)); }
      part(p, shapes, hcol, hsh, L, 0.03 * W, w0);
      if (!side) line(p, quad([cx - 3 * u, top + 2 * u], [cx + 2 * u, top - 5 * u], [cx + 8 * u, top - 1 * u]), 1.5 * u);
      G.cutAt = () => top + 0.18 * HH;
    }
  } else if (s.hair.tufts && kind !== "none" && kind !== "bald") {
    // tufts under a hat break the circle at the temples
    const shapes: P2[][] = [];
    for (const sd of side ? [-1] : [-1, 1]) shapes.push(tuft(cx + (side ? -0.4 * W : sd * 0.48 * W), top + 0.36 * HH, side ? -1 : sd, u));
    part(p, shapes, hcol, hsh, L, 0.02 * W, w0 * 0.9);
  }
  if (hat === "hood") drawHair(0.17, 0.2, 0, -0.04, 1.0, [scaleP(skull, 1.0, hc)]);
  if (hat === "none") return;
  // ---- hats ----
  const yb0 = top + 0.3 * HH;
  const col = G.o.hood && s.hat?.kind !== "hood" ? s.top.col : s.hat!.col, sh = G.o.hood && s.hat?.kind !== "hood" ? s.top.shade : hatShade(s);
  const tilt = rad((rnd(s.seed, 21) - 0.5) * 6);
  const R = (pts: P2[]) => rotP(pts, tilt, hc);
  const crown = (depth: number, scale: number, flat = 1, lift = 0) => {
    const c = (x: number) => top + depth * HH + (side ? 0.05 * HH * ((x - cx) / (0.5 * W)) * -1 : 0.015 * W * (1 - ((x - cx) / (0.5 * W)) ** 2));
    const big = scaleP(skull, scale, [cx, top + depth * HH], scale * flat);
    return R(shiftP(above(big, c), 0, -lift));
  };
  switch (hat) {
    case "hood": {
      // rim framing the face + forelock + drawstring
      const rim = above(scaleP(skull, 1.08, hc, 1.06), () => top + 0.8 * HH);
      const band: P2[] = [];
      const inner = above(scaleP(skull, 1.02, hc, 1.0), () => top + 0.8 * HH);
      void inner;
      // rim as a thick ochre band following the face edge
      const arc: P2[] = rim.filter(([, y]) => y < top + 0.79 * HH);
      const ord = side ? arc.filter(([x]) => x > cx - 0.2 * W) : arc;
      if (ord.length > 3) {
        line(p, ord, 9 * u + 2 * w0, INK);
        line(p, ord, 9 * u, col);
        line(p, ord.map(([x, y]) => [x, y] as P2), 3 * u, mix(col, WHITE, 0.25));
      }
      void band;
      // wet highlights
      const hl = sstep(0, 1, 1);
      if (hl) { line(p, quad([cx - 0.36 * W, top - 0.02 * HH], [cx - 0.42 * W, top + 0.1 * HH], [cx - 0.5 * W, top + 0.26 * HH]), 2.6 * u, mix(col, WHITE, 0.55)); }
      G.cutAt = (x) => Math.max(top + 0.3 * HH, top + 0.17 * HH + 0.2 * HH * Math.abs((x - cx) / (0.5 * W)) ** 1.7 + 0.03 * HH);
      break;
    }
    case "harbourcap": {
      const band = s.hat!.band ?? "#e2b23f";
      const yb = top + 0.33 * HH;
      const body = R(side
        ? [[cx - 0.5 * W, yb + 0.04 * HH], [cx - 0.56 * W, top - 0.06 * HH], [cx + 0.42 * W, top - 0.1 * HH], [cx + 0.46 * W, yb - 0.02 * HH]]
        : [...quad([cx - 0.47 * W, yb], [cx, yb + 0.05 * HH], [cx + 0.47 * W, yb], 10), [cx + 0.55 * W, top - 0.03 * HH], ...quad([cx + 0.52 * W, top - 0.07 * HH], [cx, top - 0.1 * HH], [cx - 0.52 * W, top - 0.07 * HH], 8), [cx - 0.55 * W, top - 0.03 * HH]]);
      part(p, [body], col, sh, L, 0.14 * W, ow * 0.9);
      // braid band
      const bandPts = side ? [[cx - 0.5 * W, yb - 0.02 * HH], [cx + 0.45 * W, yb - 0.07 * HH]] as P2[] : quad([cx - 0.47 * W, yb - 0.035 * HH], [cx, yb + 0.015 * HH], [cx + 0.47 * W, yb - 0.035 * HH], 10);
      clipTo(p, [body], () => { line(p, R(bandPts), 6 * u + 2.4 * u, INK); line(p, R(bandPts), 6 * u, band); });
      const peakC: P2 = side ? [cx + 0.38 * W, yb + 0.02 * HH] : [cx + fx * 0.05 * W, yb + 0.02 * HH];
      const peak = R(side ? ellP(peakC[0], peakC[1], 0.24 * W, 0.05 * HH, 8, 0, 180, 16) : ellP(peakC[0], peakC[1], 0.4 * W, 0.075 * HH, 0, 0, 180, 18));
      part(p, [peak], s.hat!.trim ?? "#141b33", "#0c1122", L, 0.02 * W, ow * 0.8);
      if (!side) {
        const [bx, by] = R([[cx + fx * 0.06 * W, top + 0.13 * HH]])[0];
        stud(p, [bx, by], 4.6 * u, band, 1.4 * u);
        line(p, [[bx, by - 2.6 * u], [bx, by + 2.6 * u]], 1.1 * u); p.arc(bx, by + 0.4 * u, 2.4 * u, 2 * u, 20, 160, 1.1 * u);
      }
      G.cutAt = () => yb + 0.06 * HH;
      break;
    }
    case "watchcap": case "knitcap": {
      const depth = hat === "watchcap" ? 0.38 : 0.36;
      const body = crown(depth, 1.07, 1.05, 2 * u);
      part(p, [body], col, sh, L, 0.12 * W, ow * 0.9);
      // turned-up cuff
      const yc = top + depth * HH - 2 * u;
      const cuff = R(side ? rrect(cx - 0.55 * W, yc - 0.12 * HH, cx + 0.5 * W, yc + 0.01 * HH, 5 * u) : rrect(cx - 0.55 * W, yc - 0.13 * HH, cx + 0.55 * W, yc + 0.01 * HH, 6 * u));
      part(p, [cuff], mul(col, [0.9, 0.9, 0.92]), sh, L, 0.06 * W, ow * 0.8);
      clipTo(p, [cuff], () => { for (let i = -5; i <= 5; i++) line(p, R([[cx + i * 9 * u, yc - 0.11 * HH], [cx + i * 9 * u, yc - 0.01 * HH]]), 1.6 * u, mix(col, INK, 0.45)); });
      if (hat === "knitcap") {
        const [tx, ty] = R([[cx + (side ? -0.1 : fx * 0.04) * W, top - 0.16 * HH]])[0];
        part(p, [ellP(tx, ty, 0.09 * W, 0.075 * W)], mul(col, [1.1, 1.1, 1.1]), sh, L, 0.03 * W, ow * 0.7);
      } else clipTo(p, [body], () => { for (let i = 0; i < 3; i++) line(p, R(quad([cx - 0.5 * W, top + (0.06 + i * 0.075) * HH], [cx, top + (0.0 + i * 0.07) * HH - 4 * u], [cx + 0.5 * W, top + (0.06 + i * 0.075) * HH])), 1.6 * u, mix(col, INK, 0.4)); });
      G.cutAt = () => yc + 0.03 * HH;
      break;
    }
    case "flatcap": case "newsboy": {
      const nb = hat === "newsboy";
      const depth = nb ? 0.34 : 0.3, k = nb ? 1.16 : 1.08;
      const body = shiftP(crown(depth, k, nb ? 0.95 : 0.78, 0), (side ? 0.04 : fx * 0.03) * W, 0);
      part(p, [body], col, sh, L, 0.1 * W, ow * 0.9);
      const fl = mix(col, WHITE, 0.25);
      clipTo(p, [body], () => { for (let i = 0; i < 14; i++) dot(p, [cx + (rnd(s.seed, 40 + i) - 0.5) * W, top + (rnd(s.seed, 60 + i) * 0.34 - 0.1) * HH], 1.3 * u, fl); });
      if (nb) {
        const [tx, ty] = R([[cx + fx * 0.04 * W, top - 0.12 * HH]])[0];
        stud(p, [tx, ty], 4 * u, col, 1.5 * u);
        clipTo(p, [body], () => { for (const k2 of [-1, 0, 1]) line(p, R(quad([tx + k2 * 2 * u, ty], [cx + k2 * 0.25 * W, top + 0.06 * HH], [cx + k2 * 0.42 * W, top + depth * HH])), 1.4 * u, mix(col, INK, 0.4)); });
      }
      const yb = top + depth * HH;
      const brim = R(side ? ellP(cx + 0.42 * W, yb + 0.01 * HH, 0.2 * W, 0.045 * HH, 6, 0, 180, 14) : ellP(cx + (fx || 0.3) * 0.08 * W, yb, 0.36 * W, 0.07 * HH, 0, 0, 180, 18));
      part(p, [brim], mul(col, [0.78, 0.78, 0.8]), mul(col, [0.6, 0.6, 0.66]), L, 0.02 * W, ow * 0.8);
      G.cutAt = () => yb + 0.07 * HH;
      break;
    }
    case "bowler": case "tophat": {
      const yb = top + 0.3 * HH, tall = hat === "tophat";
      const dome = R(tall ? rrect(cx - 0.36 * W, top - 0.5 * HH, cx + 0.36 * W, yb + 2 * u, 5 * u) : ellP(cx + (side ? 0.03 * W : 0), yb + 2 * u, 0.44 * W, 0.4 * HH, 0, 180, 360, 30));
      part(p, [dome], col, sh, L, 0.12 * W, ow * 0.9);
      clipTo(p, [dome], () => p.band(R([[cx - W, yb - 0.04 * HH], [cx + W, yb - 0.04 * HH]]), s.hat!.band ?? mix(col, INK, 0.5), 0.07 * HH, 1.2 * u));
      const brim = R(ellP(cx + (side ? 0.06 * W : fx * 0.02 * W), yb + 2 * u, (tall ? 0.56 : 0.6) * W, 0.055 * HH));
      part(p, [brim], mix(col, INK, 0.25), mix(col, INK, 0.45), L, 0.01 * W, ow * 0.8);
      if (!tall) clipTo(p, [dome], () => line(p, R(quad([cx - 0.3 * W, top - 0.02 * HH], [cx - 0.22 * W, top - 0.07 * HH], [cx - 0.08 * W, top - 0.09 * HH])), 2.4 * u, mix(col, WHITE, 0.3)));
      G.cutAt = () => yb + 0.08 * HH;
      break;
    }
    case "helmet": {
      // fireman: domed crown with a comb, long back brim, brass front shield
      const yb = top + 0.32 * HH, back = side ? -1 : -(fx || 0);
      const brim = R(ellP(cx + back * 0.1 * W, yb + 0.03 * HH, 0.66 * W, 0.09 * HH, side ? -6 : 0));
      part(p, [brim], mix(col, INK, 0.2), mix(col, INK, 0.4), L, 0.02 * W, ow * 0.8);
      const dome = R(ellP(cx, yb + 2 * u, 0.5 * W, 0.44 * HH, 0, 180, 360, 30));
      part(p, [dome], col, sh, L, 0.12 * W, ow * 0.9);
      clipTo(p, [dome], () => { for (const k of [-0.25, 0, 0.25]) line(p, R(quad([cx + k * W * 0.6, yb], [cx + k * W * 0.45, top - 0.02 * HH], [cx + k * W * 0.1, top - 0.12 * HH])), 1.6 * u, mix(col, WHITE, 0.25)); });
      const shx = cx + (side ? 0.38 * W : fx * 0.06 * W), shy = top + 0.08 * HH, sw = side ? 0.06 * W : 0.14 * W;
      const shield = R([[shx - sw, shy - 0.12 * HH], [shx + sw, shy - 0.12 * HH], [shx + sw, shy + 0.04 * HH], [shx, shy + 0.12 * HH], [shx - sw, shy + 0.04 * HH]]);
      part(p, [shield], s.hat!.band ?? "#d9a640", "#a8782a", L, 0.03 * W, ow * 0.7);
      G.cutAt = () => yb + 0.08 * HH;
      break;
    }
    case "visor": {
      const yb = top + 0.3 * HH;
      line(p, R(quad([cx - 0.52 * W, yb], [cx, yb - 0.05 * HH], [cx + 0.52 * W, yb])), 3.5 * u + 2 * w0 * 0.6, INK);
      line(p, R(quad([cx - 0.52 * W, yb], [cx, yb - 0.05 * HH], [cx + 0.52 * W, yb])), 3.5 * u, mix(col, INK, 0.2));
      const v = R(side ? [[cx + 0.3 * W, yb - 0.04 * HH], [cx + 0.75 * W, yb + 0.04 * HH], [cx + 0.34 * W, yb + 0.06 * HH]] : [...quad([cx - 0.42 * W, yb - 0.02 * HH], [cx + fx * 0.05 * W, yb - 0.05 * HH], [cx + 0.42 * W, yb - 0.02 * HH], 10), ...quad([cx + 0.38 * W, yb + 0.1 * HH], [cx + fx * 0.05 * W, yb + 0.2 * HH], [cx - 0.38 * W, yb + 0.1 * HH], 10)]);
      const g = p.g; g.save(); g.globalAlpha = 0.85; fill(p, v, col); g.restore(); closed(p, v, 2 * u);
      line(p, R(quad([cx - 0.3 * W, yb + 0.06 * HH], [cx, yb + 0.1 * HH], [cx + 0.3 * W, yb + 0.06 * HH])), 1.6 * u, mix(col, WHITE, 0.45));
      break;
    }
    case "cloche": case "sailor": {
      const sailor = hat === "sailor", depth = sailor ? 0.26 : 0.38;
      const body = crown(depth, sailor ? 0.92 : 1.08, sailor ? 0.9 : 1.02, sailor ? 0.1 * HH : 2 * u);
      part(p, [body], col, sh, L, 0.1 * W, ow * 0.9);
      const yb = top + depth * HH - (sailor ? 0.1 * HH : 2 * u);
      const brim = R(rrect(cx - (sailor ? 0.5 : 0.56) * W, yb - (sailor ? 0.1 : 0.06) * HH, cx + (sailor ? 0.5 : 0.56) * W, yb + 0.02 * HH, 5 * u));
      part(p, [brim], sailor ? col : mix(col, INK, 0.2), sh, L, 0.04 * W, ow * 0.8);
      if (!sailor) { const fx2 = cx + (side ? -0.2 : -(fx || 1) * 0.3) * W; stud(p, [fx2, yb - 0.08 * HH], 5 * u, s.hat!.band ?? "#e0a0a8", 1.4 * u); }
      G.cutAt = () => yb + 0.06 * HH;
      break;
    }
    case "souwester": {
      const body = crown(0.3, 1.02, 1.08, 3 * u);
      part(p, [body], col, sh, L, 0.12 * W, ow * 0.9);
      const yb = top + 0.3 * HH;
      // short turned-up front brim
      const fb = R(side ? [[cx + 0.3 * W, yb + 0.02 * HH], [cx + 0.62 * W, yb - 0.08 * HH], [cx + 0.64 * W, yb - 0.02 * HH], [cx + 0.34 * W, yb + 0.07 * HH]]
        : [...quad([cx - 0.52 * W, yb - 0.06 * HH], [cx, yb + 0.06 * HH], [cx + 0.52 * W, yb - 0.06 * HH], 12), ...quad([cx + 0.46 * W, yb + 0.03 * HH], [cx, yb + 0.12 * HH], [cx - 0.46 * W, yb + 0.03 * HH], 12)]);
      part(p, [fb], mul(col, [1.1, 1.1, 1.05]), sh, L, 0.02 * W, ow * 0.8);
      clipTo(p, [body], () => line(p, R(quad([cx, top - 0.08 * HH], [cx + fx * 0.06 * W, top + 0.12 * HH], [cx + fx * 0.08 * W, yb])), 1.6 * u, mix(col, INK, 0.45)));
      G.cutAt = () => yb + 0.1 * HH;
      break;
    }
    case "scarf": case "bonnet": {
      const depth = hat === "bonnet" ? 0.3 : 0.27;
      const body = crown(depth, hat === "bonnet" ? 1.1 : 1.06, 1.04, 2 * u);
      part(p, [body], col, sh, L, 0.12 * W, ow * 0.9);
      if (hat === "bonnet") {
        const yb = top + depth * HH;
        const rim = above(scaleP(skull, 1.12, hc, 1.08), () => top + 0.62 * HH).filter(([x, y]) => y < top + 0.61 * HH && (!side || x > cx - 0.1 * W));
        line(p, rim, 11 * u + 2 * w0, INK); line(p, rim, 11 * u, s.hat!.trim ?? mix(col, WHITE, 0.3));
        const tie = s.hat!.band ?? "#7a4a5e", kx = cx + fx * 0.06 * W, ky = top + 1.03 * HH;
        for (const sd of [-1, 1]) { const lp = ellP(kx + sd * 7 * u, ky, 7 * u, 4.5 * u, sd * 20); fill(p, lp, tie); closed(p, lp, 1.6 * u); }
        stud(p, [kx, ky], 3 * u, tie, 1.4 * u);
      } else {
        // knot under the chin
        const kx = cx + (side ? 0.05 : fx * 0.05 - 0.04) * W, ky = top + 1.0 * HH;
        part(p, [[[kx - 6 * u, ky - 3 * u], [kx + 6 * u, ky - 3 * u], [kx + 3 * u, ky + 7 * u], [kx - 4 * u, ky + 6 * u]], [[kx - 4 * u, ky + 2 * u], [kx - 13 * u, ky + 14 * u], [kx - 4 * u, ky + 13 * u]], [[kx + 3 * u, ky + 2 * u], [kx + 12 * u, ky + 13 * u], [kx + 2 * u, ky + 14 * u]]], col, sh, L, 0.03 * W, w0);
        clipTo(p, [body], () => { for (let i = 0; i < 12; i++) dot(p, [cx + (((i * 37) % 11) / 11 - 0.5) * W, top + (((i * 53) % 7) / 7 * 0.3 - 0.05) * HH], 2.2 * u, mix(col, WHITE, 0.5)); });
      }
      G.cutAt = () => top + (depth + 0.06) * HH;
      break;
    }
  }
};

// ---------------------------------------------------------------- the face
type EyeK = "dot" | "lid" | "slit" | "half" | "happy" | "closed" | "sad" | "squeeze" | "shock" | "wide";
type MouthK = "lens" | "frown" | "smile" | "smileWide" | "smirk" | "grin" | "laugh" | "O" | "o" | "teeth" | "wobble" | "set" | "soft" | Viseme;
type FaceDef = { eye: [EyeK, EyeK]; brow: [[number, number], [number, number]]; mouth: MouthK; tear?: boolean; sweat?: boolean; naso?: boolean; lift?: number };
/** eyes [back, front]; brows [back, front] as [inner, outer] offsets in u (+ = down) */
export const FACES: Record<Expr, FaceDef> = {
  neutral: { eye: ["lid", "lid"], brow: [[0, -1], [0, -1]], mouth: "lens" },
  stern: { eye: ["lid", "lid"], brow: [[4, -2], [4, -2]], mouth: "frown" },
  worried: { eye: ["dot", "dot"], brow: [[-5, 2], [-5, 2]], mouth: "wobble", sweat: true },
  determined: { eye: ["slit", "lid"], brow: [[3, -1], [1, -3]], mouth: "set" },
  pained: { eye: ["squeeze", "lid"], brow: [[-4, 3], [-4, 3]], mouth: "teeth", naso: true },
  relief: { eye: ["happy", "happy"], brow: [[-4, 1], [-4, 1]], mouth: "soft", tear: true },
  smile: { eye: ["dot", "dot"], brow: [[-1, -2], [-1, -2]], mouth: "smileWide" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [[-4, -4], [-4, -4]], mouth: "laugh" },
  shock: { eye: ["shock", "shock"], brow: [[-8, -7], [-8, -7]], mouth: "O", sweat: true },
  talk: { eye: ["dot", "dot"], brow: [[-1, -1], [-1, -1]], mouth: "ah" },
  grief: { eye: ["sad", "sad"], brow: [[-5, 3], [-5, 3]], mouth: "wobble", tear: true, naso: true },
  grim: { eye: ["slit", "slit"], brow: [[4, -2], [4, -2]], mouth: "teeth", naso: true, sweat: true },
  smug: { eye: ["lid", "lid"], brow: [[1, 0], [-1, -5]], mouth: "smirk" },
  awe: { eye: ["wide", "wide"], brow: [[-5, -4], [-5, -4]], mouth: "o" },
  tired: { eye: ["half", "half"], brow: [[1, 1], [1, 1]], mouth: "lens" },
  strike: { eye: ["dot", "dot"], brow: [[0, -3], [-1, -4]], mouth: "set" },
  shout: { eye: ["dot", "dot"], brow: [[5, -2], [5, -2]], mouth: "O" },
  grin: { eye: ["happy", "happy"], brow: [[-2, -3], [-2, -3]], mouth: "grin" },
  sour: { eye: ["half", "lid"], brow: [[3, 0], [2, -3]], mouth: "frown", naso: true },
  strain: { eye: ["squeeze", "squeeze"], brow: [[5, -1], [5, -1]], mouth: "teeth", sweat: true, naso: true },
};

const eyeShape = (p: Pen, kind: EyeK, x: number, ey: number, u: number, sd: number, look: number, lookY: number, sc: number, browIn: number) => {
  const lx = x + look * 3 * u, ly = ey + lookY * 2 * u, rx = 4.6 * u * sc, ry = 6.6 * u * sc, bw = 3.2 * u;
  const lid = (yb: number, cover: number) => {
    // dot clipped under a lid bar (round ends, overshooting both sides); bar tilts with the inner brow
    const tl = clamp(browIn, -6, 6) * 0.25 * u;
    p.clip([[lx - 12 * u, yb], [lx + 12 * u, yb], [lx + 12 * u, ey + 12 * u], [lx - 12 * u, ey + 12 * u]], () => p.ell(lx, ly + cover, rx, ry, INK, 0));
    taper(p, [x - sd * 9.5 * u * sc, yb + tl], [x + sd * 9.5 * u * sc, yb - tl * 0.3], bw, bw * 0.85);
  };
  switch (kind) {
    case "dot": p.ell(lx, ly, rx, ry, INK, 0); break;
    case "wide": p.ell(lx, ly, rx * 1.18, ry * 1.18, INK, 0); dot(p, [lx - 1.6 * u, ly - 2.6 * u], 1.5 * u, WHITE); break;
    case "lid": lid(ey - 2.2 * u * sc, 1.2 * u); break;
    case "slit": lid(ey + 0.2 * u, 2.4 * u); break;
    case "half": lid(ey - 0.8 * u, 1.6 * u); break;
    case "happy": p.arc(x, ey + 2.5 * u, 8 * u * sc, 6 * u * sc, 200, 340, 3.6 * u); break;
    case "closed": p.arc(x, ey - 1.5 * u, 7.5 * u * sc, 4 * u * sc, 20, 160, 3.4 * u); break;
    case "sad": p.arc(x, ey - 2 * u, 7.5 * u * sc, 4.5 * u * sc, 15, 150, 3.4 * u); line(p, [[x + sd * 7 * u, ey - 0.5 * u], [x + sd * 9 * u, ey + 2.5 * u]], 3 * u); break;
    case "squeeze": line(p, [[x + 6 * u * sd, ey - 5 * u], [x - 5 * u * sd, ey], [x + 6 * u * sd, ey + 5 * u]], 3.6 * u); break;
    case "shock": p.ell(x, ey, 10.5 * u, 11.5 * u, WHITE, 2.6 * u); dot(p, [lx - sd * 1.2 * u, ly + 1 * u], 3.2 * u); break;
  }
};

const mouthShape = (p: Pen, kind: MouthK, mx: number, my: number, u: number, sd: number) => {
  const D = (rx: number, ry: number, teeth: number, tongue: boolean, lift = 0) => {
    const top: P2[] = [[mx - rx, my - lift], ...quad([mx - rx * 0.5, my - 0.5 * u], [mx, my - 1 * u], [mx + rx * 0.5, my - 0.5 * u], 6), [mx + rx, my - lift]];
    const bot = ellP(mx, my, rx, ry, 0, 0, 180, 20);
    const shape: P2[] = [...bot.reverse(), ...top.slice(1, -1)];
    fill(p, shape, MOUTH);
    clipTo(p, [shape], () => {
      if (teeth) fill(p, [[mx - rx, my - 3 * u], [mx + rx, my - 3 * u], [mx + rx, my + teeth], [mx - rx, my + teeth]], WHITE);
      if (tongue) p.ell(mx + sd * 2 * u, my + ry * 0.85, rx * 0.5, ry * 0.45, TONGUE, 0);
    });
    closed(p, shape, 3 * u);
  };
  switch (kind) {
    case "lens": case "mm": taper(p, [mx - 7 * u, my], [mx + 7 * u, my - 0.4 * u], 3.4 * u, 3 * u, INK, kind === "mm" ? -0.6 * u : 0.6 * u); break;
    case "closed": taper(p, [mx - 6 * u, my], [mx + 6 * u, my], 3 * u, 3 * u); break;
    case "frown": p.arc(mx, my + 3.5 * u, 7 * u, 3.6 * u, 205, 335, 3.6 * u); break;
    case "smile": p.arc(mx, my - 3.5 * u, 9 * u, 4.5 * u, 25, 155, 3.6 * u); break;
    case "smileWide": D(20 * u, 11 * u, 3.6 * u, false, 2.5 * u); break;
    case "smirk": p.arc(mx + sd * 2 * u, my - 3 * u, 9 * u, 4 * u, sd > 0 ? 15 : 60, sd > 0 ? 120 : 165, 3.6 * u); line(p, [[mx + sd * 11 * u, my - 4.5 * u], [mx + sd * 12.5 * u, my - 6.5 * u]], 3 * u); break;
    case "grin": D(24 * u, 12 * u, 4.4 * u, false, 2.5 * u); break;
    case "laugh": D(22 * u, 16 * u, 4 * u, true, 3 * u); break;
    case "soft": D(13 * u, 7 * u, 2.8 * u, false, 1 * u); break;
    case "O": p.ell(mx, my + 2 * u, 8 * u, 10 * u, MOUTH, 3 * u); p.ell(mx, my + 7 * u, 4.5 * u, 3 * u, TONGUE, 0); break;
    case "o": case "oo": p.ell(mx, my, 3.6 * u, 4.4 * u, MOUTH, 2.8 * u); break;
    case "ah": D(9 * u, 9 * u, 2.6 * u, true, 0); break;
    case "ee": {
      const sh: P2[] = [...quad([mx - 10 * u, my - 1 * u], [mx, my - 3.5 * u], [mx + 10 * u, my - 1 * u], 10), ...quad([mx + 10 * u, my - 1 * u], [mx, my + 4.5 * u], [mx - 10 * u, my - 1 * u], 10)];
      fill(p, sh, WHITE); closed(p, sh, 3 * u); line(p, [[mx - 9 * u, my], [mx + 9 * u, my]], 1.2 * u); break;
    }
    case "teeth": {
      const sh = rrect(mx - 11 * u, my - 3.6 * u, mx + 11 * u, my + 3.6 * u, 3 * u);
      fill(p, sh, WHITE); closed(p, sh, 3 * u);
      line(p, [[mx - 10 * u, my], [mx + 10 * u, my]], 1.2 * u);
      for (const j of [-1, 0, 1]) line(p, [[mx + j * 5.5 * u, my - 3.6 * u], [mx + j * 5.5 * u, my + 3.6 * u]], 1.2 * u);
      break;
    }
    case "wobble": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 7 * u + (14 * u * i) / 12, my + 1.6 * u * Math.sin(i * 1.15) + 2.5 * u * ((i / 6 - 1) ** 2)]); line(p, s, 3.2 * u); break; }
    case "set": line(p, [[mx - 7 * u, my], [mx + 6 * u, my - 0.5 * u], [mx + 8 * u, my + 2.2 * u]], 3.4 * u); break;
  }
};

const drawFace = (G: HeadG) => {
  const { p, s, o, cx, top, HH, u, f, side } = G;
  const expr = o.expr ?? "neutral", F = FACES[expr], blink = clamp(o.blink ?? 0, 0, 1);
  const look = o.look ?? 0, lookY = o.lookY ?? 0;
  const gap = (s.face.gap ?? 25) / 2, sc = s.face.small ? 0.8 : 1;
  const ey = top + (s.face.eyeY ?? 0.56) * HH, fx = side ? 0 : f;
  const eyeXs: [number, number][] = side ? [[cx + 26 * u, 1]] : [[cx + fx * 6 * u - gap * u, -1], [cx + fx * 6 * u + gap * u, 1]];
  for (const [x, sd] of eyeXs) {
    const isFront = side ? true : f ? sd === Math.sign(f) : sd > 0;
    let k = F.eye[isFront ? 1 : 0];
    if (blink >= 0.85 && k !== "happy" && k !== "squeeze" && k !== "sad") k = "closed";
    else if (blink >= 0.35 && (k === "dot" || k === "wide")) k = "lid";
    else if (blink >= 0.35 && k === "lid") k = "slit";
    const esc = sc * (f && !isFront ? 0.92 : 1);
    const [bi, bo] = F.brow[isFront ? 1 : 0];
    eyeShape(p, k, x, ey, u, side ? -1 : sd, look + (side ? 0.6 : 0), lookY, esc, bi);
    // brow: tapered, inner end thicker; never on the hair/hat line
    const bl = (s.face.brow ?? 1);
    let by = ey - 19 * u;
    const xi = x - (side ? -9 : sd * 9) * u * bl, xo = x + (side ? -9 : sd * 9) * u * bl;
    const yi = Math.max(by + bi * u, G.cutAt(xi) + 4 * u), yo = Math.max(by + bo * u, G.cutAt(xo) + 4 * u);
    if (k === "shock") p.arc(x, Math.max(by - 6 * u, G.cutAt(x) + 5 * u), 9 * u, 3.5 * u, 200, 340, 4 * u);
    else taper(p, [xi, yi], [xo, yo], 4.4 * u, 2.4 * u, INK, (k === "happy" ? -1.4 : -0.8) * u * (side ? -1 : sd) * (xo > xi ? 1 : -1));
    if (s.face.old && (k === "lid" || k === "dot" || k === "happy" || k === "half")) {
      const ox = x + (side ? -1 : sd) * 12.5 * u * esc, oc = mix(G.s.skin, INK, 0.55);
      line(p, [[ox, ey - 1.2 * u], [ox + (side ? -1 : sd) * 3 * u, ey - 2.8 * u]], 1.2 * u, oc);
      line(p, [[ox, ey + 1.4 * u], [ox + (side ? -1 : sd) * 3 * u, ey + 2.6 * u]], 1.2 * u, oc);
    }
    if (s.face.specs) { p.ell(x, ey, 10.5 * u, 10 * u, null, 1.8 * u); const g = p.g; g.save(); g.globalAlpha = 0.25; p.ell(x - 3 * u, ey - 3 * u, 4 * u, 3 * u, WHITE, 0); g.restore(); }
    if (s.face.lashes && k !== "shock") line(p, [[x + sd * 4.5 * u, ey - 5 * u], [x + sd * 8 * u, ey - 8 * u]], 1.8 * u);
    if (s.face.freckles) for (let i = 0; i < 3; i++) dot(p, [x + (i - 1) * 3.2 * u, ey + 10 * u + (i % 2) * 1.6 * u], 0.9 * u, "#c98f6e");
  }
  const mx = side ? cx + 33 * u : cx + fx * 7 * u, my = top + (s.face.mouthY ?? 0.72) * HH;
  const msd = side ? 1 : f || 1;
  if (s.face.beard) {
    const bd = s.face.beard;
    const beard = profile(mx - fx * 2 * u, my - 4 * u, top + 1.1 * HH, (t) => (side ? 0.22 : 0.3) * G.W * Math.pow(Math.sin(Math.PI * clamp(t * 0.85 + 0.15, 0, 1)), 0.6), undefined, undefined, 20);
    const sc2: P2[] = [];
    void sc2;
    part(p, [beard], bd, mul(bd, [0.86, 0.86, 0.9]), G.L, 0.05 * G.W, G.ow * 0.75);
  }
  if (s.face.stubble) for (let i = 0; i < 8; i++) dot(p, [mx + (rnd(s.seed, 80 + i) - 0.5) * 30 * u, my + 5 * u + rnd(s.seed, 90 + i) * 12 * u], 1 * u, "#8a7a72");
  if (s.face.chops) for (const sd of side ? [-1] : [-1, 1]) {
    const x0 = cx + (side ? -0.25 : sd * 0.43) * G.W;
    part(p, [[[x0 - sd * 1 * u, top + 0.42 * HH], [x0 + sd * 5 * u, top + 0.44 * HH], [x0 + sd * 4 * u, top + 0.62 * HH], [x0 - sd * 2 * u, top + 0.74 * HH],
      [x0 - sd * 8 * u, top + 0.7 * HH], [x0 - sd * 5 * u, top + 0.56 * HH]]], s.face.chops, mul(s.face.chops, [0.75, 0.75, 0.8]), G.L, 0.03 * G.W, G.ow * 0.7);
  }
  let mk: MouthK = o.viseme ?? F.mouth;
  if (expr === "talk" && !o.viseme) mk = "ah";
  if (side) { // profile mouth: same shapes, compressed to 60 % width about the mouth centre
    const g = p.g, [X, Y] = p.P(mx, my);
    g.save(); g.translate(X, Y); g.scale(0.6, 1); g.translate(-X, -Y);
    mouthShape(p, mk, mx, my, u, msd);
    g.restore();
  } else mouthShape(p, mk, mx, my, u, msd);
  if (s.face.moustache) {
    const mc = s.face.moustache, big = (s.face.chops ? 1.15 : 1);
    for (const sd of side ? [-1] : [-1, 1]) {
      const a: P2 = [mx + sd * 1 * u, my - 5.5 * u], b: P2 = [mx + sd * 15 * u * big, my - 4.5 * u + (big > 1 ? -3 * u : 1 * u)];
      const sh: P2[] = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * 2.5 * u; sh.push([x, y - lerp(3.4, 0.8, t) * u * big]); }
      for (let i = 10; i >= 0; i--) { const t = i / 10, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * 2.5 * u; sh.push([x, y + lerp(3.4, 0.8, t) * u * big]); }
      fill(p, sh, mc); closed(p, sh, 1.6 * u);
      if (big > 1) p.arc(b[0] + sd * 1.5 * u, b[1] - 2 * u, 2.4 * u, 2.4 * u, sd > 0 ? 90 : -90, sd > 0 ? 300 : 120, 1.8 * u, mc);
    }
  }
  if (s.face.specs && !side) p.arc(cx + fx * 6 * u, ey - 1 * u, gap * u - 10.5 * u, 3 * u, 200, 340, 1.8 * u);
  if (s.face.cigar) {
    const a: P2 = [mx + msd * 5 * u, my + 1 * u], b: P2 = [mx + msd * 24 * u, my + 4 * u];
    line(p, [a, b], 5 * u + 3 * u); line(p, [a, b], 5 * u, "#7a4a2a"); line(p, [L2(a, b, 0.85), b], 5 * u, "#d0c8c0"); dot(p, b, 2.4 * u, "#ff7a30");
  }
  if (s.face.pipe) {
    const a: P2 = [mx + msd * 6 * u, my + 1 * u], b: P2 = [mx + msd * 22 * u, my + 9 * u];
    line(p, [a, b], 3.2 * u);
    const bowl = rrect(b[0] - 4 * u, b[1] - 9 * u, b[0] + 4 * u, b[1] + 3 * u, 2.5 * u);
    fill(p, bowl, "#6b4a30"); closed(p, bowl, 1.6 * u);
  }
  if (F.naso && !side) for (const sd of [-1, 1]) p.arc(mx + sd * 13 * u, my - 5 * u, 3 * u, 6 * u, sd > 0 ? -60 : 120, sd > 0 ? 40 : 240, 1.4 * u);
  if (F.tear) {
    const tx = side ? cx + 28 * u : cx + fx * 6 * u + (f ? Math.sign(f) : 1) * gap * u, ty = ey + 11 * u;
    const drop: P2[] = [[tx, ty - 5 * u], ...ellP(tx, ty, 3.2 * u, 3.6 * u, 0, -20, 200, 14)];
    fill(p, drop, TEAR); closed(p, drop, 1.5 * u);
  }
  if (F.sweat) {
    const sx = cx + (side ? -0.3 : -(f || 1) * 0.4) * G.W, sy = top + 0.4 * HH;
    const drop: P2[] = [[sx, sy - 6 * u], ...ellP(sx, sy, 3.2 * u, 4 * u, 0, -20, 200, 14)];
    fill(p, drop, TEAR); closed(p, drop, 1.5 * u);
  }
};

/** the whole head: behind pieces, skull with painted crescent and thick-thin ring, hair/hat, face */
const drawHead = (p: Pen, s: CharSpec, o: PoseOpts, cx: number, top: number, f: number, side: boolean, L: Light) => {
  const HH = s.head.hh, W = s.head.w, u = W / 100, ow = 5 * u;
  const skull = skullPts(s, cx, top, f, side);
  const G: HeadG = { p, s, o, cx, top, HH, W, u, f, side, skull, L, ow, cutAt: () => top + 0.15 * HH };
  headBehind(G);
  part(p, [skull], s.skin, mul(s.skin, [0.95, 0.9, 0.94]), L, 0.1 * W, ow, 0.62);
  headFront(G);
  drawFace(G);
};

// ---------------------------------------------------------------- limbs + props
/** single ink stroke arm with a soft bend (no elbow), optional sleeve, ink-dot hand */
const arm = (p: Pen, S: P2, Hd: P2, len: number, bend: number, sd: number, s: CharSpec, u: number) => {
  const d = Math.hypot(Hd[0] - S[0], Hd[1] - S[1]);
  let H2 = Hd;
  if (d > len) H2 = L2(S, Hd, len / d);
  const dd = Math.hypot(H2[0] - S[0], H2[1] - S[1]) || 1;
  const slack = Math.sqrt(Math.max(0, (len / 2) ** 2 - (dd / 2) ** 2));
  let nx = -(H2[1] - S[1]) / dd, ny = (H2[0] - S[0]) / dd;
  if (nx * sd < 0) { nx = -nx; ny = -ny; }
  const mid: P2 = [(S[0] + H2[0]) / 2 + nx * slack * bend * 0.55, (S[1] + H2[1]) / 2 + ny * slack * bend * 0.55];
  const pts = quad(S, mid, H2, 16);
  line(p, pts, 5.5 * u);
  const sl = s.top.sleeve;
  if (sl > 0) {
    const n = Math.max(2, Math.round(16 * sl)), sp = pts.slice(0, n + 1), sw = (s.top.long ? 11 : 12) * u;
    const col = s.top.sleeveCol ?? s.top.col;
    dot(p, sp[0], sw / 2 + 1.8 * u); dot(p, sp[0], sw / 2, col);
    p.band(sp, col, sw, 1.8 * u, "butt");
    // painted shade along the sleeve's under side
    line(p, sp.map(([x, y]) => [x + nx * sw * 0.22, y + ny * sw * 0.22] as P2), sw * 0.4, s.top.sleeveCol ? mul(col, [0.82, 0.82, 0.88]) : s.top.shade);
    const cuff = s.top.cuff ?? mix(col, WHITE, 0.12);
    p.band(sp.slice(sp.length - 3), cuff, sw * 1.08, 1.6 * u, "butt");
  }
  dot(p, H2, 6.6 * u);
  return H2;
};
const leg = (p: Pen, hip: P2, knee: P2 | null, ank: P2, u: number, sd: number) => {
  const k: P2 = knee ?? [(hip[0] + ank[0]) / 2 + sd * 2 * u, (hip[1] + ank[1]) / 2];
  line(p, quad(hip, k, ank, 12), 5.2 * u);
};
const boot = (p: Pen, s: CharSpec, ank: P2, sd: number, u: number, HH: number, side = false, pitch = 0) => {
  const col = s.boots.col;
  if (s.boots.tall) {
    const sh = rrect(ank[0] - 7 * u, ank[1] - 0.25 * HH, ank[0] + 7 * u, ank[1] + 2 * u, 3 * u);
    fill(p, sh, col); closed(p, sh, 1.8 * u);
    line(p, [[ank[0] - 6 * u, ank[1] - 0.22 * HH], [ank[0] + 6 * u, ank[1] - 0.22 * HH]], 1.6 * u, mix(col, WHITE, 0.25));
  }
  const dx = side ? 1 : sd, c = Math.cos(pitch), sn = Math.sin(pitch);
  const a: P2 = [ank[0] - dx * 3 * u * c, ank[1] - 3 * u * sn], b: P2 = [ank[0] + dx * 13 * u * c, ank[1] + 13 * u * sn * dx + 0.5 * u];
  line(p, [a, b], 8 * u + 3.2 * u, INK);
  line(p, [a, b], 8 * u, col);
  line(p, [[a[0], a[1] - 1.6 * u], [b[0] - dx * 2 * u, b[1] - 1.6 * u]], 2 * u, mix(col, WHITE, 0.22));
};

const drawProp = (p: Pen, kind: PropKind | null, H: P2, sd: number, u: number, o: PoseOpts, s: CharSpec, other?: P2) => {
  if (!kind || kind === "none") return;
  switch (kind) {
    case "match": {
      const tip: P2 = [H[0] + sd * 2 * u, H[1] - 21 * u];
      line(p, [[H[0], H[1] + 2 * u], tip], 2.4 * u + 2.4 * u, INK);
      line(p, [[H[0], H[1] + 2 * u], tip], 2.4 * u, "#e8cf9a");
      p.ell(tip[0], tip[1], 2.6 * u, 3.2 * u, "#9a2f24", 1.2 * u);
      const fl = clamp(o.flame ?? 0, 0, 1.5);
      if (fl > 0) {
        const g = p.g, [gx, gy] = p.P(tip[0], tip[1] - 6 * u * fl);
        const gr = g.createRadialGradient(gx, gy, 0, gx, gy, 34 * u * fl);
        gr.addColorStop(0, "rgba(255,200,90,0.55)"); gr.addColorStop(1, "rgba(255,160,60,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(gx, gy, 34 * u * fl, 0, Math.PI * 2); g.fill();
        const flame = (k: number, col: string) => {
          const h = 16 * u * fl * k, w = 5 * u * fl * k, b = tip[1] - 1 * u;
          fill(p, [[tip[0], b - h], ...quad([tip[0] + w * 0.9, b - h * 0.45], [tip[0] + w, b - h * 0.1], [tip[0] + w * 0.4, b + 1.5 * u * k], 6), ...quad([tip[0] - w * 0.4, b + 1.5 * u * k], [tip[0] - w, b - h * 0.1], [tip[0] - w * 0.9, b - h * 0.45], 6)], col);
        };
        flame(1, "#ff9a2e"); flame(0.62, "#ffd45a"); flame(0.3, "#fff6d0");
      }
      break;
    }
    case "lantern": {
      const lit = clamp(o.lit ?? 1, 0, 1), cx = H[0], top = H[1] + 6 * u, glass = lit > 0 ? mix("#7a6a50", "#ffd36a", lit) : "#7a6a50";
      line(p, quad([cx - 9 * u, top + 8 * u], [cx, H[1] - 4 * u], [cx + 9 * u, top + 8 * u]), 1.8 * u);
      if (lit > 0) {
        const g = p.g, [gx, gy] = p.P(cx, top + 26 * u);
        const gr = g.createRadialGradient(gx, gy, 0, gx, gy, 60 * u);
        gr.addColorStop(0, `rgba(255,200,110,${0.45 * lit})`); gr.addColorStop(1, "rgba(255,170,80,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(gx, gy, 60 * u, 0, Math.PI * 2); g.fill();
      }
      const capP: P2[] = [[cx - 5 * u, top + 2 * u], [cx + 5 * u, top + 2 * u], [cx + 12 * u, top + 11 * u], [cx - 12 * u, top + 11 * u]];
      const body = rrect(cx - 10 * u, top + 11 * u, cx + 10 * u, top + 40 * u, 3 * u);
      fill(p, body, glass); closed(p, body, 2 * u);
      if (lit > 0) { p.ell(cx, top + 27 * u, 3 * u, 6 * u, "#fff3c4", 0); }
      for (const k of [-1, 1]) line(p, [[cx + k * 5 * u, top + 12 * u], [cx + k * 5 * u, top + 39 * u]], 1.6 * u);
      fill(p, capP, "#3a3a40"); closed(p, capP, 1.8 * u);
      const base = rrect(cx - 13 * u, top + 39 * u, cx + 13 * u, top + 46 * u, 2 * u);
      fill(p, base, "#3a3a40"); closed(p, base, 1.8 * u);
      dot(p, H, 6.6 * u);
      break;
    }
    case "cane": {
      const foot: P2 = [H[0] + sd * 4 * u, 975];
      p.band([H, foot], "#5a3a22", 4 * u, 1.6 * u, "round");
      stud(p, [H[0], H[1] - 3 * u], 5 * u, "#e2b23f", 1.6 * u);
      dot(p, H, 6.6 * u);
      break;
    }
    case "crate": {
      const o2 = other ?? H, cx = (H[0] + o2[0]) / 2, cy = Math.max(H[1], o2[1]) + 6 * u, w = Math.abs(H[0] - o2[0]) + 10 * u;
      const box = rrect(cx - w / 2, cy - 22 * u, cx + w / 2, cy + 22 * u, 2 * u);
      fill(p, box, "#b8834a");
      clipTo(p, [box], () => { fill(p, shiftP(box, 0, 8 * u), "#a06f3c"); for (const k of [-1, 1]) line(p, [[cx - w / 2, cy + k * 9 * u], [cx + w / 2, cy + k * 9 * u]], 1.6 * u, "#7a522a"); line(p, [[cx - w / 2 + 4 * u, cy - 20 * u], [cx + w / 2 - 4 * u, cy + 20 * u]], 3 * u, "#cf9a5a"); });
      closed(p, box, 2.4 * u);
      dot(p, H, 6.6 * u); dot(p, o2, 6.6 * u);
      break;
    }
    case "rope": {
      const o2 = other ?? H, cx = (H[0] + o2[0]) / 2, cy = Math.max(H[1], o2[1]) + 4 * u;
      for (let i = 0; i < 3; i++) { const e = ellP(cx, cy + i * 4 * u, 24 * u - i * 2 * u, 14 * u, 0); p.ell(cx, cy + i * 4 * u, 24 * u - i * 2 * u, 14 * u, null, 7 * u + 3.2 * u); p.g.strokeStyle = "#b89a63"; p.path(e, true); p.g.lineWidth = 7 * u; p.g.stroke(); }
      p.ell(cx, cy + 8 * u, 24 * u - 4 * u, 14 * u, null, 1.2 * u);
      dot(p, H, 6.6 * u); dot(p, o2, 6.6 * u);
      break;
    }
    case "basket": {
      const cx = H[0] + sd * 4 * u, cy = H[1] + 22 * u;
      line(p, quad([cx - 16 * u, cy - 6 * u], [cx, H[1] - 6 * u], [cx + 16 * u, cy - 6 * u]), 2.6 * u + 2.4 * u);
      line(p, quad([cx - 16 * u, cy - 6 * u], [cx, H[1] - 6 * u], [cx + 16 * u, cy - 6 * u]), 2.6 * u, "#a8804a");
      const b: P2[] = [[cx - 22 * u, cy - 7 * u], [cx + 22 * u, cy - 7 * u], [cx + 16 * u, cy + 15 * u], [cx - 16 * u, cy + 15 * u]];
      fill(p, b, "#c59a5c");
      clipTo(p, [b], () => { for (let i = 0; i < 4; i++) line(p, [[cx - 24 * u, cy - 2 * u + i * 5 * u], [cx + 24 * u, cy - 2 * u + i * 5 * u]], 1.3 * u, "#8a6634"); fill(p, ellP(cx + 5 * u, cy - 8 * u, 12 * u, 5 * u), "#8fa9b8"); });
      closed(p, b, 2.2 * u);
      dot(p, H, 6.6 * u);
      break;
    }
    case "hook": {
      const a: P2 = [H[0] - sd * 10 * u, H[1] + 70 * u], b: P2 = [H[0] + sd * 14 * u, H[1] - 120 * u];
      p.band([a, b], "#8a6a44", 4 * u, 1.5 * u, "round");
      p.arc(b[0] + sd * 4 * u, b[1], 5 * u, 6 * u, 150, 390, 2.6 * u, "#7d848c");
      dot(p, H, 6.6 * u);
      break;
    }
    case "cup": {
      const c = rrect(H[0] - 7 * u, H[1] - 14 * u, H[0] + 7 * u, H[1] + 2 * u, 2 * u);
      p.arc(H[0] + sd * 8 * u, H[1] - 6 * u, 5 * u, 5 * u, -80, 80, 2.4 * u + 2.4 * u);
      p.arc(H[0] + sd * 8 * u, H[1] - 6 * u, 5 * u, 5 * u, -80, 80, 2.4 * u, "#8f969e");
      part(p, [c], "#b4bcc4", "#8a929a", { dir: DEF_LIGHT, thick: thickAngle(DEF_LIGHT) }, 3 * u, 2.2 * u);
      p.ell(H[0], H[1] - 14 * u, 7 * u, 2 * u, "#7a828a", 1.4 * u);
      dot(p, H, 6 * u);
      break;
    }
    case "roller": {
      // pole from the lower hand through the main hand, roller head on top
      const o2 = other ?? [H[0], H[1] + 40 * u];
      let dx = H[0] - o2[0], dy = H[1] - o2[1]; const dl = Math.hypot(dx, dy);
      if (dl < 5 * u || o.mode !== "paint") { dx = 0; dy = -1; } else { dx /= dl; dy /= dl; }
      const tip: P2 = [H[0] + dx * 60 * u, H[1] + dy * 60 * u], base: P2 = [o2[0] - dx * 12 * u, o2[1] - dy * 12 * u];
      p.band([base, tip], "#a07a4a", 3.6 * u, 1.4 * u, "round");
      const nx = -dy, ny = dx;
      const head = [[tip[0] - nx * 18 * u - dx * 2 * u, tip[1] - ny * 18 * u - dy * 2 * u], [tip[0] + nx * 18 * u - dx * 2 * u, tip[1] + ny * 18 * u - dy * 2 * u]] as P2[];
      line(p, [tip, [tip[0] + dx * 6 * u, tip[1] + dy * 6 * u]], 2.4 * u);
      p.band(head.map(([x, y]) => [x + dx * 10 * u, y + dy * 10 * u] as P2), s.wear?.overalls?.splat?.[0] ?? "#e9e2cc", 13 * u, 1.8 * u, "round");
      line(p, head.map(([x, y]) => [x + dx * 13 * u, y + dy * 13 * u] as P2), 3 * u, "#fffdf2");
      dot(p, H, 6 * u); dot(p, o2, 6 * u);
      break;
    }
    case "blueprint": case "blueprint90": case "ledger": {
      const o2 = other ?? H, cx = (H[0] + o2[0]) / 2, cy = (H[1] + o2[1]) / 2;
      if (kind === "ledger") {
        const b = rrect(cx - 16 * u, cy - 22 * u, cx + 16 * u, cy + 18 * u, 2.5 * u);
        part(p, [b], "#3f5a44", "#2c4230", { dir: DEF_LIGHT, thick: thickAngle(DEF_LIGHT) }, 4 * u, 2.4 * u);
        line(p, [[cx - 16 * u, cy + 15 * u], [cx + 16 * u, cy + 15 * u]], 3 * u, "#efe6cc");
        p.band([[cx - 12 * u, cy - 6 * u], [cx + 12 * u, cy - 6 * u]], "#c9a24a", 5 * u, 1.2 * u);
      } else {
        const turn = kind === "blueprint90", w = turn ? 46 * u : Math.max(64 * u, Math.abs(H[0] - o2[0]) + 14 * u), h = turn ? 64 * u : 46 * u, sh: P2[] = rrect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 2 * u);
        fill(p, sh, "#2f5f9e");
        clipTo(p, [sh], () => {
          for (let i = 1; i < 6; i++) line(p, [[cx - w / 2, cy - h / 2 + (i * h) / 6], [cx + w / 2, cy - h / 2 + (i * h) / 6]], 0.8 * u, "#4d7cb8");
          for (let i = 1; i < 8; i++) line(p, [[cx - w / 2 + (i * w) / 8, cy - h / 2], [cx - w / 2 + (i * w) / 8, cy + h / 2]], 0.8 * u, "#4d7cb8");
          // a tank drawing (dome + band + legs); flipped for the gag
          const fl = s.propFlip ? -1 : 1, Y = (y: number) => cy + fl * y;
          const tank: P2[] = [[cx - 16 * u, Y(14 * u)], [cx + 16 * u, Y(14 * u)], [cx + 16 * u, Y(-4 * u)], ...ellP(cx, Y(-4 * u), 16 * u, 10 * u, 0, fl > 0 ? 360 : 0, 180, 14).slice(1)];
          closed(p, tank, 1.6 * u, "#e8f0fa");
          line(p, [[cx - 16 * u, Y(5 * u)], [cx + 16 * u, Y(5 * u)]], 1.2 * u, "#e8f0fa");
          for (const k of [-10, 10]) line(p, [[cx + k * u, Y(14 * u)], [cx + k * u, Y(19 * u)]], 1.2 * u, "#e8f0fa");
          line(p, [[cx + 10 * u, Y(-18 * u)], [cx + 28 * u, Y(-18 * u)]], 1.6 * u, "#e8f0fa");
        });
        closed(p, sh, 2.4 * u);
        p.arc(cx + w / 2 - 4 * u, cy - h / 2 + 4 * u, 4 * u, 4 * u, 180, 270, 2 * u, "#9fc0e8");
      }
      dot(p, H, 6 * u); dot(p, o2, 6 * u);
      break;
    }
    case "jar": case "jarspoon": {
      const j = rrect(H[0] - 11 * u, H[1] - 24 * u, H[0] + 11 * u, H[1] + 6 * u, 5 * u);
      if (kind === "jarspoon") { line(p, [[H[0] + 3 * u, H[1] - 20 * u], [H[0] + 6 * u, H[1] - 48 * u]], 3 * u + 3 * u); line(p, [[H[0] + 3 * u, H[1] - 20 * u], [H[0] + 6 * u, H[1] - 48 * u]], 3 * u, "#c9ccd2"); p.ell(H[0] + 6.5 * u, H[1] - 50 * u, 4 * u, 5 * u, "#c9ccd2", 1.6 * u); }
      part(p, [j], "#d98a1c", "#a45e10", { dir: DEF_LIGHT, thick: thickAngle(DEF_LIGHT) }, 4 * u, 2.4 * u);
      const lid = rrect(H[0] - 12 * u, H[1] - 28 * u, H[0] + 12 * u, H[1] - 22 * u, 2 * u);
      fill(p, lid, "#efe6cc"); closed(p, lid, 1.8 * u);
      const lb = rrect(H[0] - 8 * u, H[1] - 14 * u, H[0] + 8 * u, H[1] - 4 * u, 1.5 * u); fill(p, lb, "#f6efd8"); closed(p, lb, 1.2 * u);
      line(p, [[H[0] - 7 * u, H[1] - 18 * u], [H[0] - 7 * u, H[1] - 2 * u]], 2 * u, "#f0b050");
      dot(p, H, 6 * u);
      break;
    }
    case "bucket": {
      const b: P2[] = [[H[0] - 15 * u, H[1] + 10 * u], [H[0] + 15 * u, H[1] + 10 * u], [H[0] + 11 * u, H[1] + 38 * u], [H[0] - 11 * u, H[1] + 38 * u]];
      p.arc(H[0], H[1] + 10 * u, 15 * u, 13 * u, 180, 360, 1.8 * u);
      part(p, [b], "#9aa3ab", "#717a82", { dir: DEF_LIGHT, thick: thickAngle(DEF_LIGHT) }, 5 * u, 2.4 * u);
      p.ell(H[0], H[1] + 10 * u, 15 * u, 3.5 * u, "#5a2d12", 1.6 * u);
      dot(p, H, 6 * u);
      break;
    }
    case "pen": {
      line(p, [[H[0] - sd * 3 * u, H[1] + 4 * u], [H[0] + sd * 10 * u, H[1] - 14 * u]], 3 * u + 2.4 * u);
      line(p, [[H[0] - sd * 3 * u, H[1] + 4 * u], [H[0] + sd * 10 * u, H[1] - 14 * u]], 3 * u, "#3a3f6a");
      dot(p, H, 6 * u);
      break;
    }
    case "bag": {
      const b = rrect(H[0] - 16 * u, H[1] + 6 * u, H[0] + 16 * u, H[1] + 34 * u, 5 * u);
      p.arc(H[0], H[1] + 6 * u, 8 * u, 7 * u, 180, 360, 2.4 * u + 2.4 * u); p.arc(H[0], H[1] + 6 * u, 8 * u, 7 * u, 180, 360, 2.4 * u, "#5a3a22");
      part(p, [b], "#6b4a30", "#4e3522", { dir: DEF_LIGHT, thick: thickAngle(DEF_LIGHT) }, 5 * u, 2.4 * u);
      stud(p, [H[0], H[1] + 14 * u], 2.4 * u, "#d9a640", 1.2 * u);
      dot(p, H, 6 * u);
      break;
    }
    case "hose": {
      const dir = sd, tip: P2 = [H[0] + dir * 30 * u, H[1] - 10 * u];
      line(p, quad([H[0] - dir * 4 * u, H[1] + 4 * u], [H[0] - dir * 30 * u, H[1] + 60 * u], [H[0] - dir * 10 * u, 990]), 10 * u + 3.6 * u);
      line(p, quad([H[0] - dir * 4 * u, H[1] + 4 * u], [H[0] - dir * 30 * u, H[1] + 60 * u], [H[0] - dir * 10 * u, 990]), 10 * u, "#5a4a40");
      const nz: P2[] = [[H[0] - dir * 4 * u, H[1] - 5 * u], [tip[0], tip[1] - 3 * u], [tip[0], tip[1] + 3 * u], [H[0] - dir * 4 * u, H[1] + 6 * u]];
      part(p, [nz], "#d9a640", "#a8782a", { dir: DEF_LIGHT, thick: thickAngle(DEF_LIGHT) }, 2 * u, 2.2 * u);
      dot(p, H, 6 * u);
      break;
    }
    case "oars": {
      const o2 = other ?? H;
      for (const [q, k] of [[H, 1], [o2, -1]] as [P2, number][]) {
        const sdq = Math.sign(q[0] - 300) || k;
        const end: P2 = [q[0] + sdq * 150 * u, q[1] + 40 * u];
        p.band([[q[0] - sdq * 4 * u, q[1]], end], "#a07a4a", 4.5 * u, 1.6 * u, "round");
        dot(p, q, 6.6 * u);
      }
      break;
    }
  }
};

// ---------------------------------------------------------------- torso
const drawTorso = (p: Pen, s: CharSpec, r: Rig, L: Light, side: boolean) => {
  const { W, u, cx, tt, tb, f } = r, ow = 5 * u, Th = tb - tt;
  const fx = side ? 1 : f;
  const hw = side ? (t: number) => r.halfW(t) * 0.8 : r.halfW;
  const body = profile(cx + (side ? 2 * u : 0), tt, tb, (t) => hw(t) * (1 + (side ? 0.06 : 0.02 * fx)), (t) => hw(t) * (1 - (side ? 0.06 : 0.02 * fx)), undefined, 40);
  const lowerOn = s.top.to < 0.999;
  const hemY = tt + s.top.to * Th;
  const yAt = (t: number) => tt + t * Th;
  const d = 0.26 * 2 * r.halfW(0.6);
  // lower (skirt / trousers) as the full bean, top garment drawn over it
  if (lowerOn) {
    const lc = s.lower.col, ls = s.lower.shade ?? mul(lc, [0.74, 0.74, 0.82]);
    part(p, [body], lc, ls, L, d, ow);
    clipTo(p, [body], () => {
      if (s.lower.kind === "skirt") {
        line(p, quad([cx - r.halfW(0.95), yAt(0.93)], [cx, yAt(0.96)], [cx + r.halfW(0.95), yAt(0.93)]), 1.6 * u);
        line(p, quad([cx + fx * 6 * u - 10 * u, yAt(s.top.to + 0.08)], [cx + fx * 6 * u - 14 * u, yAt(0.85)], [cx + fx * 6 * u - 12 * u, yAt(0.97)]), 2.4 * u, s.lower.fold ?? mix(lc, WHITE, 0.15));
      } else line(p, [[cx + fx * 3 * u, yAt(0.82)], [cx + fx * 3 * u, tb]], 1.6 * u);
    });
  }
  // top garment
  const flare = (s.top.flare ?? 0) * u;
  const topT = s.top.to;
  const corner = (t: number) => (t > 0.86 ? Math.pow(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 4), 0.25) : 1);
  const coatShape = lowerOn ? profile(cx + (side ? 2 * u : 0), tt, hemY + 4 * u, (t) => (hw(t * topT) * (1 + (side ? 0.06 : 0.02 * fx)) + flare * sstep(0.5, 1, t)) * corner(t),
    (t) => (hw(t * topT) * (1 - (side ? 0.06 : 0.02 * fx)) + flare * sstep(0.5, 1, t)) * corner(t), undefined, 40) : body;
  const tc = s.top.col, ts = s.top.shade;
  if (s.apron?.dress) { /* apron over a dress: dress is the coat colour */ }
  part(p, [coatShape], tc, ts, L, d, ow);
  const sx = cx + fx * 4 * u + (side ? 0.18 * W : 0);
  clipTo(p, [coatShape], () => {
    if (s.stripes) for (let i = 0; i < 7; i++) { const y = tt + 0.2 * Th * Math.min(1, 1.2 / s.body.torso) + i * 0.11 * Th; fill(p, [[cx - 0.8 * W, y], [cx + 0.8 * W, y], [cx + 0.8 * W, y + 0.05 * Th], [cx - 0.8 * W, y + 0.05 * Th]], s.stripes[1]); }
    if (s.stripes) fillAll(p, [shiftP(coatShape, Math.cos(L.dir) * d, Math.sin(L.dir) * d)].map((q) => q), "rgba(0,0,0,0)");
    if (s.ribs) for (let i = 0; i < 4; i++) line(p, quad([cx - W, tb - (0.06 + i * 0.05) * Th], [cx, tb - (0.04 + i * 0.05) * Th], [cx + W, tb - (0.06 + i * 0.05) * Th]), 1.6 * u, s.ribs);
    if (s.cable) for (const k of [-1, 1]) { const zx = cx + fx * 4 * u + k * 16 * u, z: P2[] = []; for (let i = 0; i < 9; i++) z.push([zx + (i % 2 ? 3 : -3) * u, tt + 0.25 * Th + i * 0.07 * Th]); line(p, z, 1.6 * u, s.ribs ?? mix(tc, INK, 0.4)); }
    if (s.apron) {
      const ac = s.apron.col, as = s.apron.shade;
      const ap = profile(sx, tt + 0.42 * Th, tb - 0.02 * Th, (t) => (0.27 + 0.1 * t) * W * (t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) * 0.4 + 0.6 : 1), undefined, undefined, 24);
      const bib = profile(sx, tt + 0.16 * Th, tt + 0.45 * Th, (t) => (0.13 + 0.04 * t) * W * (t < 0.1 ? 0.8 + 2 * t : 1), undefined, undefined, 16);
      for (const k of [-1, 1]) p.band([[sx + k * 0.13 * W, tt + 0.17 * Th], [cx + k * 0.22 * W, tt - 0.02 * Th]], ac, 3 * u, 1.4 * u);
      part(p, [ap, bib], ac, as, L, 0.12 * W, ow * 0.6);
      const pk = rrect(sx - 0.14 * W, tt + 0.6 * Th, sx + 0.14 * W, tt + 0.74 * Th, 3 * u);
      closed(p, pk, 1.8 * u);
      line(p, [[sx - 0.36 * W, tt + 0.43 * Th], [sx + 0.36 * W, tt + 0.43 * Th]], 3 * u, mix(ac, INK, 0.2));
    }
    if (s.braces) for (const k of [-1, 1]) {
      const a: P2 = [cx + k * 0.24 * W, tt - 0.02 * Th], b: P2 = [cx + fx * 4 * u + k * 0.15 * W, tt + 0.7 * Th];
      p.band([a, b], s.braces, 5 * u, 1.6 * u);
      stud(p, [b[0], b[1] - 3 * u], 2.6 * u, "#d6b25a", 1.2 * u);
    }
    if (s.vneck) {
      const v: P2[] = [[sx - 0.16 * W, tt - 0.05 * Th], [sx + 0.16 * W, tt - 0.05 * Th], [sx, tt + 0.28 * Th]];
      fill(p, v, s.vneck); closed(p, v, 2 * u);
    }
    if (s.belt) { p.band([[cx - W, tt + 0.66 * Th], [cx + W, tt + 0.66 * Th]], s.belt, 0.06 * Th, 1.6 * u); stud(p, [sx, tt + 0.66 * Th], 4 * u, "#d6b25a", 1.4 * u); }
    if (s.seam || s.toggles || s.buttons) line(p, [[sx, tt + 0.06 * Th], [sx + fx * 1 * u, hemY + 6 * u]], 1.8 * u);
    if (s.toggles) for (let i = 0; i < 3; i++) {
      const y = tt + (0.3 + i * 0.12) * Th, tg = rrect(sx - 4.5 * u, y - 1.8 * u, sx + 4.5 * u, y + 1.8 * u, 1.6 * u);
      fill(p, tg, s.toggles); closed(p, tg, 1.3 * u);
    }
    if (s.buttons) {
      const n = s.buttons.n, cols = s.buttons.double ? [-1, 1] : [0];
      for (let i = 0; i < n; i++) for (const k of cols) stud(p, [sx + k * 12 * u, tt + (0.22 + (i * 0.5) / n) * Th * (lowerOn ? s.top.to : 1)], 3 * u, s.buttons.col, 1.3 * u);
    }
    if (s.chain) {
      const a: P2 = [sx - 0.2 * W, tt + 0.56 * Th], b: P2 = [sx + 0.18 * W, tt + 0.5 * Th];
      const ch = quad(a, [(a[0] + b[0]) / 2, a[1] + 0.12 * Th], b, 14);
      line(p, ch, 2 * u + 2 * u); line(p, ch, 2 * u, s.chain);
      stud(p, a, 3.4 * u, s.chain, 1.2 * u);
    }
    if (s.pocket) {
      const px = sx - (fx || 1) * 0.2 * W - 8 * u, py = tt + Math.min(0.82, s.top.to - 0.14) * Th;
      const pk = rrect(px - 8 * u, py - 5 * u, px + 8 * u, py + 5 * u, 2 * u);
      closed(p, pk, 1.75 * u);
      line(p, [[px - 9 * u, py - 2 * u], [px + 9 * u, py - 2 * u]], 1.75 * u);
    }
    // the reference's lighter "fold" highlight stroke on the belly
    line(p, quad([cx - fx * 2 * u - 0.24 * W, tt + 0.62 * Th * topT], [cx - 0.26 * W, tt + 0.74 * Th * topT], [cx - 0.2 * W, tt + 0.86 * Th * topT]), 2.4 * u, mix(tc, WHITE, 0.22));
  });
  if (s.tails && !side) {
    line(p, [[sx + 2 * u, hemY - 0.06 * Th], [sx + 2 * u, hemY + 3 * u]], 2 * u);
  }
  if (lowerOn) p.inkRing(coatShape, ow, L.thick, 0.55, INK);
  // collar points / neckerchief / shawl sit over the coat
  if (s.collar) for (const k of [-1, 1]) {
    const c: P2[] = [[cx + k * 2 * u, tt + 0.03 * Th], [cx + k * 0.17 * W, tt - 0.01 * Th], [cx + k * 0.08 * W, tt + 0.1 * Th]];
    fill(p, c, s.collar); closed(p, c, 1.8 * u);
  }
  if (s.neckerchief) {
    const kx = cx + fx * 5 * u, ky = tt + 0.06 * Th;
    part(p, [[[kx - 0.22 * W, ky - 0.04 * Th], [kx + 0.22 * W, ky - 0.04 * Th], [kx + 2 * u, ky + 0.16 * Th], [kx - 3 * u, ky + 0.15 * Th]]], s.neckerchief, mul(s.neckerchief, [0.75, 0.72, 0.78]), L, 0.06 * W, ow * 0.6);
  }
  return { body: coatShape };
};

const drawShawl = (p: Pen, s: CharSpec, r: Rig, L: Light, side: boolean) => {
  if (!s.shawl) return;
  const { W, u, cx, tt, tb, f } = r, Th = tb - tt, ow = 5 * u, fx = side ? 1 : f;
  const coatH = s.top.to * Th;
  const px = cx + fx * 5 * u + (side ? 0.16 * W : 0), py = tt + 0.45 * coatH, ys = tt + 0.3 * coatH;
  const hw = side ? (t: number) => r.halfW(t) * 0.8 : r.halfW;
  const big = profile(cx + (side ? 2 * u : 0), tt - 0.02 * Th, tb, (t) => hw(t) * 1.07 + 2 * u, undefined, undefined, 40);
  const V = (x: number) => (side ? lerp(ys, py, sstep(cx - 0.4 * W, px, x)) : x < px ? lerp(ys, py, (x - (cx - 0.55 * W)) / (px - (cx - 0.55 * W))) : lerp(py, ys, (x - px) / (cx + 0.55 * W - px)));
  const sh = above(big, V);
  if (sh.length < 3) return;
  part(p, [sh], s.shawl.col, s.shawl.shade, L, 0.16 * W, ow * 0.9);
  // knit texture + fringe
  clipTo(p, [sh], () => { for (let i = 1; i < 4; i++) { const pts: P2[] = []; for (let k = 0; k <= 24; k++) { const x = lerp(cx - 0.6 * W, cx + 0.6 * W, k / 24); pts.push([x, V(x) - i * 0.045 * Th]); } line(p, pts, 1.5 * u, mix(s.shawl!.col, WHITE, 0.16)); } });
  for (let i = 0; i < 11; i++) {
    const x = lerp(cx - 0.34 * W, cx + 0.34 * W, i / 10) + fx * 2 * u, y = V(x);
    line(p, [[x, y + 1 * u], [x + 0.5 * u, y + 6 * u]], 1.6 * u);
  }
  if (s.shawl.brooch) stud(p, [px - fx * 1 * u, tt + 0.09 * Th], 3.4 * u, s.shawl.brooch, 1.4 * u);
};

// ---------------------------------------------------------------- front 3/4 view
/** Draw a character card (front / 3-4 view) into the 600 x 1000 design space (soles at y 975). */
export function drawChar(p: Pen, spec: CharSpec, pose: PoseOpts = {}) {
  if (spec.style === "egg" && spec.egg) return drawEgg(p, spec.egg, pose as unknown as EggPose);
  if (spec.style === "stick") return drawStick(p, spec, pose, false);
  const r = rig(spec, pose), { W, HH, u, cx, f } = r;
  const light = pose.light ?? DEF_LIGHT, L: Light = { dir: light, thick: thickAngle(light) };
  const sd = [-1, 1], main = r.main;
  const pk = pose.prop === undefined ? defaultProp(spec, r.mode) : pose.prop;
  const g = p.g;
  g.save();
  const sq = pose.squash ?? 1;
  if (sq !== 1) { g.translate(300, 975); g.scale(1 + (1 - sq) * 0.7, sq); g.translate(-300, -975); }
  p.rot = null;
  // legs + boots (not rotated)
  const ankles: P2[] = [];
  for (const i of [0, 1]) {
    const hp = xf(r.bodyRot, r.hips[i]);
    leg(p, hp, r.knee[i], r.foot[i], u, sd[i]);
    ankles.push(r.foot[i]);
  }
  for (const i of [0, 1]) boot(p, spec, ankles[i], sd[i], u, HH);
  // upper body
  p.rot = r.bodyRot;
  const hands: P2[] = [r.hand[0], r.hand[1]];
  if (pk === "cane") drawProp(p, pk, r.hand[main], sd[main], u, pose, spec);
  drawTorso(p, spec, r, L, false);
  for (const i of [0, 1]) if (!r.front[i]) hands[i] = arm(p, r.sh[i], r.hand[i], r.armL, r.bend[i], sd[i], spec, u);
  if (pk === "cane") dot(p, hands[main], 6.6 * u);
  drawShawl(p, spec, r, L, false);
  // head over the torso, gesturing arms and props over the head
  p.rot = r.headRot;
  drawHead(p, spec, pose, cx, r.top, f, false, L);
  p.rot = r.bodyRot;
  if (pk === "crate" || pk === "rope") drawProp(p, pk, r.hand[main], sd[main], u, pose, spec, r.hand[1 - main]);
  for (const i of [0, 1]) if (r.front[i]) hands[i] = arm(p, r.sh[i], r.hand[i], r.armL, r.bend[i], sd[i], spec, u);
  if (r.mode === "point") { const h = hands[main]; line(p, [h, [h[0] + sd[main] * 11 * u, h[1] - 3 * u]], 3.2 * u); }
  if (pk && pk !== "cane" && pk !== "crate" && pk !== "rope") drawProp(p, pk, hands[main], sd[main], u, pose, spec, hands[1 - main]);
  if (r.mode === "hold-match") dot(p, hands[main], 6.6 * u);
  p.rot = null;
  g.restore();
  void W;
}

// ---------------------------------------------------------------- side view (facing screen-right; facing -1 mirrors)
const rigSide = (s: CharSpec, o: PoseOpts): Rig => {
  const r = rig(s, { ...o, facing: 1, mode: o.mode === "walk" || o.mode === "run" || o.mode === "sit" || o.mode === "row" ? o.mode : o.mode === "point" ? "stand" : o.mode });
  const mode = o.mode ?? "stand", ph = o.phase ?? 0, two = Math.PI * 2, { u, HH, cx, armL } = r;
  const B = s.body, legL = B.legs * HH;
  const shY = r.sh[0][1], S: P2 = [cx + 2 * u, shY];
  r.sh = [S, [cx - 4 * u, shY]];
  // index 0 = near (drawn in front), 1 = far
  const swing = (k: number): P2 => { const a = rad(k); return [S[0] + Math.sin(a) * armL * 0.93, S[1] + Math.cos(a) * armL * 0.93]; };
  let tilt = (B.stoop ?? 0) + 2 + (o.tilt ?? 0);
  if (mode === "walk" || mode === "run") {
    const k = mode === "run" ? 50 : 28;
    r.hand = [swing(-k * Math.sin(two * ph)), swing(k * Math.sin(two * ph))];
    if (mode === "run") { r.hand = [[S[0] - Math.sin(two * ph) * 0.45 * armL, S[1] + 0.5 * armL], [S[0] + Math.sin(two * ph) * 0.45 * armL, S[1] + 0.5 * armL]]; r.bend = [-1.5, -1.5]; tilt += 8; }
    else r.bend = [-0.4, -0.4];
    const stride = (mode === "run" ? 0.75 : 0.5) * legL, lift = (mode === "run" ? 0.4 : 0.22) * legL;
    for (const i of [0, 1]) {
      const c = Math.sin(two * ph + (i ? Math.PI : 0));
      const up = Math.max(0, Math.cos(two * ph + (i ? Math.PI : 0))) * lift;
      r.foot[i] = [cx + c * stride, 975 - 4 * u - up];
      r.knee[i] = [cx + c * stride * 0.5 + 0.14 * legL + up * 0.3, (r.hipY + r.foot[i][1]) / 2 - up * 0.2];
    }
  } else if (mode === "sit" || mode === "row") {
    const seat = r.tb;
    for (const i of [0, 1]) { r.knee[i] = [cx + 0.52 * legL + (i ? -4 : 0) * u, seat - 0.02 * HH]; r.foot[i] = [cx + 0.5 * legL + (i ? -6 : 4) * u, mode === "row" ? 975 - 0.1 * legL : 975 - 4 * u]; }
    const st = mode === "row" ? Math.sin(two * ph) : 0;
    r.hand = [[cx + 0.55 * armL + 0.25 * armL * st, shY + 0.4 * armL], [cx + 0.5 * armL + 0.25 * armL * st, shY + 0.38 * armL]];
    r.bend = [-0.6, -0.6];
    tilt += mode === "row" ? 10 * st : 0;
  } else {
    r.foot = [[cx + 4 * u, 975 - 4 * u], [cx - 8 * u, 975 - 4 * u]];
    r.knee = [null, null];
    if (mode === "point" || mode === "raise") { r.hand[0] = [S[0] + 0.92 * armL, S[1] - (mode === "raise" ? 0.5 : 0.1) * armL]; r.bend[0] = 0.1; r.hand[1] = swing(-6); }
    else if (mode === "hold-match") { r.hand[0] = [cx + 0.42 * armL, r.chin + 0.02 * HH]; r.hand[1] = [cx + 0.3 * armL, r.chin + 0.12 * HH]; r.bend = [-1, -1]; }
    else if (mode === "carry") { r.hand = [[cx + 0.5 * armL, shY + 0.45 * armL], [cx + 0.42 * armL, shY + 0.42 * armL]]; r.bend = [-1, -1]; }
    else if (mode === "cheer") { r.hand = [[S[0] + 0.3 * armL, S[1] - 0.9 * armL], [S[0] - 0.1 * armL, S[1] - 0.9 * armL]]; r.bend = [0, 0]; }
    else if (mode === "lantern") { r.hand[0] = [S[0] + 0.35 * armL, S[1] + 0.75 * armL]; r.bend[0] = -0.5; r.hand[1] = swing(-6); }
    else { r.hand = [swing(-4), swing(6)]; r.bend = [-0.3, -0.3]; }
  }
  clampHands(r.sh, r.hand, armL);
  r.hips = [[cx + 2 * u, r.hipY], [cx - 4 * u, r.hipY]];
  r.main = 0; r.front = [true, false];
  r.bodyRot = [rad(tilt), cx, r.hipY];
  const chinR = xf(r.bodyRot, [cx, r.chin]);
  const ht = (s.head.tilt ?? 0) + (o.headTilt ?? 0) - tilt * 0.5;
  r.headRot = [rad(tilt + ht), cx, r.chin, chinR[0] - cx, chinR[1] - r.chin];
  r.flip = (o.facing ?? 1) < 0;
  return r;
};

/** Profile view facing screen-right (pose.facing -1 mirrors to face left). Modes: stand, walk, run, sit, row,
 *  point, raise, hold-match, carry, cheer, lantern. */
export function drawCharSide(p: Pen, spec: CharSpec, pose: PoseOpts = {}) {
  if (spec.style === "egg" && spec.egg) return drawEgg(p, spec.egg, { facing: 1, ...(pose as unknown as EggPose) });
  if (spec.style === "stick") return drawStick(p, spec, { facing: 1, ...pose }, true);
  const r = rigSide(spec, pose), { HH, u, cx } = r;
  const light = pose.light ?? DEF_LIGHT, L: Light = { dir: light, thick: thickAngle(light) };
  const g = p.g;
  g.save();
  if (r.flip) { g.translate(600, 0); g.scale(-1, 1); }
  const pk = pose.prop === undefined ? defaultProp(spec, (pose.mode ?? "stand")) : pose.prop;
  p.rot = null;
  const hip = (i: number) => xf(r.bodyRot, r.hips[i]);
  // far leg, far arm
  leg(p, hip(1), r.knee[1], r.foot[1], u, 1); boot(p, spec, r.foot[1], 1, u, HH, true);
  p.rot = r.bodyRot;
  const h1 = arm(p, r.sh[1], r.hand[1], r.armL, r.bend[1], -1, spec, u);
  p.rot = null;
  leg(p, hip(0), r.knee[0], r.foot[0], u, 1); boot(p, spec, r.foot[0], 1, u, HH, true);
  p.rot = r.bodyRot;
  drawTorso(p, spec, r, L, true);
  drawShawl(p, spec, r, L, true);
  if (pk === "crate" || pk === "rope") drawProp(p, pk, r.hand[0], 1, u, pose, spec, r.hand[1]);
  p.rot = r.headRot;
  drawHead(p, spec, pose, cx, r.top, 1, true, L);
  p.rot = r.bodyRot;
  const h0 = arm(p, r.sh[0], r.hand[0], r.armL, r.bend[0], 1, spec, u);
  if (pk && pk !== "crate" && pk !== "rope") drawProp(p, pk, h0, 1, u, pose, spec, h1);
  if (pose.mode === "hold-match") dot(p, h0, 6.6 * u);
  p.rot = null;
  g.restore();
}

// ---------------------------------------------------------------- the cast (all our own designs)
const SKINS = ["#fbeee4", "#f6e3d2", "#efd6c0", "#d9b393"];

export const ADA: CharSpec = {
  id: "ada", seed: 7, skin: "#fbeee4",
  head: { w: 250, hh: 265, wide: 0.38, crown: 2.3, jaw: 2.5, taper: 0.03, chin: 0.05, tilt: -4 },
  body: { torso: 1.55, legs: 0.45, sh: 0.62, max: 0.82, at: 0.75, bot: 0.66, nBot: 2.8, arm: 1.0, stoop: 3, sink: 0.06 },
  hair: { kind: "bun", col: "#b7bccb", shade: "#8a90a6", strand: "#6c7286" },
  top: { col: "#cf9a3a", shade: "#9a6a2a", to: 0.64, sleeve: 0.5, flare: 5, cuff: "#dfb260" },
  lower: { kind: "skirt", col: "#2e4f52", shade: "#203a3d", fold: "#3d6669" },
  boots: { col: "#2a1e1c" },
  shawl: { col: "#5b4a6e", shade: "#3f3352", brooch: "#c9a24a" },
  toggles: "#e9dcc0", pocket: true,
  face: { old: true },
};
/** storm variant: oilskin hood up, coat closed to the throat (no shawl), lantern by default */
export const ADA_RAIN: CharSpec = { ...ADA, id: "ada_rain", hat: { kind: "hood", col: "#cf9a3a", shade: "#9a6a2a" }, shawl: undefined, collar: undefined, prop: "lantern" };

export const HARBOUR_MASTER: CharSpec = {
  id: "harbour_master", seed: 31, skin: "#f6e3d2",
  head: { w: 240, hh: 250, wide: 0.44, crown: 2.4, jaw: 2.9, taper: 0, chin: 0.04, tilt: 4 },
  body: { torso: 1.15, legs: 0.85, sh: 0.78, max: 1.15, at: 0.65, bot: 0.86, nBot: 2.4, arm: 0.95, sink: 0.05 },
  hair: { kind: "none", col: "#6e5038", shade: "#4e3727" },
  hat: { kind: "harbourcap", col: "#1f2d55", shade: "#141d3a", band: "#e2b23f", trim: "#141b33" },
  top: { col: "#24345e", shade: "#17213f", to: 1, sleeve: 0.78, long: true, cuff: "#33497e" },
  lower: { kind: "trousers", col: "#2a2c3a" },
  boots: { col: "#1d1a1f" },
  buttons: { col: "#e2b23f", n: 3, double: true }, chain: "#e2b23f", collar: "#f2efe6", tails: true,
  face: { gap: 22, eyeY: 0.53, mouthY: 0.8, moustache: "#6e5038", chops: "#6e5038", brow: 1.1 },
  prop: "cane",
};

/** 3 worker types (docker, longshoreman, oilskin hand), randomised per seed: head width +-8 %, skin, moustache 1 in 3,
 *  stubble 1 in 4 */
export function WORKER(v: number, seed = 100 + v * 17): CharSpec {
  const t = ((v % 3) + 3) % 3, r = (k: number) => rnd(seed, k);
  const w = 232 * (1 + 0.16 * (r(1) - 0.5)), hh = w * (1.02 + 0.06 * r(2));
  const base: CharSpec = {
    id: `worker${v}`, seed, skin: SKINS[Math.floor(r(3) * 4)],
    head: { w, hh, wide: 0.36 + 0.07 * r(4), crown: 2.1 + 0.4 * r(5), jaw: 2.4 + 0.6 * r(6), taper: 0.05 * r(7), chin: 0.05 },
    body: { torso: 1.0 + 0.1 * r(8), legs: 1.08 + 0.12 * r(9), sh: 0.72, max: 0.78 + 0.15 * r(10), at: 0.6, bot: 0.66, arm: 1.0 },
    hair: { kind: "short", col: ["#4a3426", "#2c2420", "#8a5a34", "#6b5a4a"][Math.floor(r(11) * 4)], tufts: true },
    top: { col: "#d9cfb8", shade: "#b0a48a", to: 0.72, sleeve: 0.35, cuff: "#e8e0cc" },
    lower: { kind: "trousers", col: "#3a3f4f" },
    boots: { col: "#2a2220" },
    face: { moustache: r(12) < 0.34 ? "#4a3426" : undefined, stubble: r(13) < 0.25 },
  };
  if (t === 0) return { ...base, hat: { kind: "watchcap", col: "#5d6b5a", shade: "#45513f" }, braces: "#5a3b2a", prop: "rope" };
  if (t === 1) return { ...base, hat: { kind: "flatcap", col: "#7a5a3e", shade: "#5c432d" }, top: { col: "#4f4458", shade: "#372f40", to: 0.74, sleeve: 0.36, sleeveCol: "#e6e0d0", cuff: "#f2ede0" }, vneck: "#e6e0d0", neckerchief: "#b5452f", buttons: { col: "#cdbf9a", n: 4 }, lower: { kind: "trousers", col: "#44403e" }, prop: "crate" };
  return { ...base, hat: { kind: "souwester", col: "#2f4a3a", shade: "#223629" }, top: { col: "#3f5e3e", shade: "#2c4330", to: 0.82, sleeve: 0.72, long: true }, seam: true, pocket: true, boots: { col: "#1f2421", tall: true }, prop: "hook" };
}

/** dock and dawn townsfolk (>= 6 designs; v wraps) */
export function TOWNSFOLK(v: number): CharSpec {
  const t = ((v % 7) + 7) % 7, seed = 300 + v * 13;
  const base = (o: Partial<CharSpec>): CharSpec => ({
    id: `town${v}`, seed, skin: SKINS[v % 4],
    head: { w: 236, hh: 244, wide: 0.4, crown: 2.2, jaw: 2.6, taper: 0, chin: 0.05 },
    body: { torso: 1.2, legs: 0.85, sh: 0.66, max: 0.86, at: 0.7, bot: 0.7, arm: 1.0 },
    hair: { kind: "short", col: "#5a3b2a" },
    top: { col: "#7a6e8e", shade: "#5a5070", to: 1, sleeve: 0.6 },
    lower: { kind: "trousers", col: "#3b3f52" }, boots: { col: "#3a2a20" }, face: {},
    ...o,
  });
  switch (t) {
    case 0: return base({ id: "fishwife", hair: { kind: "short", col: "#6b4a3c", tufts: true }, hat: { kind: "scarf", col: "#8a3f3a", shade: "#6a2c2a" },
      top: { col: "#6b4a3c", shade: "#4e352b", to: 0.62, sleeve: 0.42, cuff: "#82604f" }, lower: { kind: "skirt", col: "#6b4a3c", shade: "#4e352b" },
      body: { torso: 1.45, legs: 0.5, sh: 0.64, max: 0.9, at: 0.72, bot: 0.72, nBot: 2.6, arm: 1.0 }, apron: { col: "#ece4d4", shade: "#cfc4ae" }, prop: "basket", face: { lashes: true } });
    case 1: return base({ id: "child", skin: SKINS[1], head: { w: 230, hh: 232, wide: 0.42, crown: 2.0, jaw: 2.4, taper: 0, chin: 0.04 },
      body: { torso: 0.85, legs: 0.75, sh: 0.6, max: 0.72, at: 0.65, bot: 0.66, arm: 0.85 }, hat: { kind: "newsboy", col: "#4a5d78", shade: "#36455a" },
      hair: { kind: "short", col: "#8a5a34", tufts: true }, top: { col: "#6f8fb2", shade: "#516d8e", to: 0.82, sleeve: 0.62 }, buttons: { col: "#e9dcc0", n: 2 },
      lower: { kind: "trousers", col: "#4a4a52" }, face: { freckles: true } });
    case 2: return base({ id: "townswoman", hair: { kind: "bob", col: "#8a6f55", shade: "#6a5440" }, hat: { kind: "bonnet", col: "#7a6e8e", shade: "#5a5070", trim: "#d8cfe0", band: "#5a5070" },
      top: { col: "#55707a", shade: "#3e545c", to: 0.55, sleeve: 0.6 }, lower: { kind: "skirt", col: "#8a6f55", shade: "#6a5440" },
      body: { torso: 1.5, legs: 0.48, sh: 0.62, max: 0.84, at: 0.76, bot: 0.7, nBot: 2.8, arm: 1.0 }, shawl: { col: "#c8b48a", shade: "#a8946a" }, face: { lashes: true } });
    case 3: return base({ id: "old_townsman", hair: { kind: "bald", col: "#d6d2cc", shade: "#aaa6a4" }, top: { col: "#8a6f55", shade: "#66503c", to: 0.88, sleeve: 0.75, long: true },
      buttons: { col: "#e0cfa8", n: 3 }, lower: { kind: "trousers", col: "#3a3a44" }, prop: "cane", collar: "#efe9dc", face: { old: true, moustache: "#d6d2cc" },
      body: { torso: 1.15, legs: 0.85, sh: 0.66, max: 0.84, at: 0.66, bot: 0.7, arm: 1.0, stoop: 4 } });
    case 4: return base({ id: "young_woman", skin: SKINS[2], hair: { kind: "long", col: "#3a2a24", shade: "#281c18" },
      top: { col: "#b5653f", shade: "#8a4a2c", to: 0.5, sleeve: 0.55 }, lower: { kind: "skirt", col: "#55707a", shade: "#3e545c", fold: "#6a8890" }, belt: "#3a2a24",
      body: { torso: 1.4, legs: 0.55, sh: 0.58, max: 0.8, at: 0.78, bot: 0.66, nBot: 2.8, arm: 1.0 }, face: { lashes: true } });
    case 5: return base({ id: "baker", skin: SKINS[0], hair: { kind: "curly", col: "#c27a3a", shade: "#9a5a2a" }, top: { col: "#8fa58a", shade: "#6c8468", to: 0.7, sleeve: 0.4 },
      apron: { col: "#f6f1e6", shade: "#d8d0bc" }, lower: { kind: "trousers", col: "#5a4a40" }, face: { freckles: true },
      body: { torso: 1.2, legs: 0.8, sh: 0.7, max: 1.0, at: 0.66, bot: 0.8, arm: 1.0 } });
    default: return base({ id: "clerk", skin: SKINS[3], hair: { kind: "crop", col: "#2c2420" }, hat: { kind: "flatcap", col: "#55707a", shade: "#3e545c" },
      top: { col: "#3d4a63", shade: "#2b354a", to: 0.86, sleeve: 0.78, long: true }, vneck: "#e9e4d8", neckerchief: "#c9a24a", lower: { kind: "trousers", col: "#2a2c3a" },
      face: { moustache: "#2c2420" }, body: { torso: 1.1, legs: 0.95, sh: 0.62, max: 0.74, at: 0.6, bot: 0.66, arm: 1.0 } });
  }
}

/** fishermen: 0 old (cable-knit, white beard, pipe), 1 young (striped jersey, rust knit cap), 2 skipper (smock, ginger beard) */
export function FISHERMAN(v: number): CharSpec {
  const t = ((v % 3) + 3) % 3, seed = 500 + v * 11;
  const base: CharSpec = {
    id: `fisher${v}`, seed, skin: SKINS[(v + 1) % 4],
    head: { w: 238, hh: 246, wide: 0.38, crown: 2.3, jaw: 2.7, taper: 0.02, chin: 0.05 },
    body: { torso: 1.05, legs: 1.0, sh: 0.74, max: 0.9, at: 0.62, bot: 0.74, arm: 1.0 },
    hair: { kind: "short", col: "#6b5a4a", tufts: true },
    top: { col: "#2c3e63", shade: "#1f2c48", to: 0.8, sleeve: 0.7, long: true },
    lower: { kind: "trousers", col: "#3a3f4f" }, boots: { col: "#2a2220" }, face: {},
  };
  if (t === 0) return { ...base, id: "old_fisherman", hat: { kind: "watchcap", col: "#8a8c90", shade: "#6a6c72" }, hair: { kind: "short", col: "#e9e6e0", tufts: true },
    ribs: "#3e5585", cable: true, face: { beard: "#e9e6e0", moustache: "#e9e6e0", pipe: true, old: true }, body: { ...base.body, stoop: 3 } };
  if (t === 1) return { ...base, id: "young_fisherman", skin: SKINS[2], hat: { kind: "knitcap", col: "#a8452e", shade: "#82331f" }, hair: { kind: "short", col: "#3a2a24", tufts: true },
    top: { col: "#e9e4d8", shade: "#c4bca8", to: 0.78, sleeve: 0 }, stripes: ["#e9e4d8", "#2f4f7a"], body: { ...base.body, max: 0.76, sh: 0.68 }, face: { freckles: true } };
  return { ...base, id: "skipper", hat: { kind: "flatcap", col: "#3a3f4f", shade: "#2a2e3a" }, hair: { kind: "short", col: "#b86a34", tufts: true },
    top: { col: "#55707a", shade: "#3e545c", to: 0.8, sleeve: 0.7, long: true }, seam: true, pocket: true, boots: { col: "#1f2421", tall: true },
    face: { beard: "#b86a34", moustache: "#b86a34" } };
}

/** blink curve helper: f frames since the blink started -> 0..1 */
export const blinkAmt = (df: number) => (df < 0 || df > 3 ? 0 : [0.5, 1, 1, 0.5][df]);
/** lip-flap helper: deterministic viseme cycle every 5-9 frames while voiced */
export const talkViseme = (f: number, seed = 1): Viseme => {
  const order: Viseme[] = ["ah", "closed", "ee", "ah", "oo", "mm", "ah", "ee"];
  let t = 0, i = 0;
  while (t <= f) { t += 5 + Math.floor(rnd(seed, i) * 5); i++; }
  return order[(i - 1 + seed) % order.length];
};

// ================================================================ stick-figure style (spec.style = "stick")
// Same shield heads and faces; body = one torso stroke, two-bone stick limbs (soft knees/elbows), ink-dot hands and
// feet, optional outlined accents from spec.wear. Proportions: head 1 HH, torso line body.torso HH, legs body.legs HH.
type SRig = {
  u: number; HH: number; W: number; ms: number; main: number; hip: P2; neck: P2; S: P2; lean: number; headTilt: number;
  hand: [P2, P2]; elb: [number, number]; foot: [P2, P2]; knee: [P2 | null, P2 | null]; kneeS: [number, number]; front: [boolean, boolean];
  armL: number; legL: number; fall: number[] | null; mire: number | null; mode: Mode; prop: PropKind | null; two: boolean;
};
const ik2 = (a: P2, b: P2, l1: number, l2: number, sgn: number): P2 => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) + sgn * A;
  return [a[0] + l1 * Math.cos(k), a[1] + l1 * Math.sin(k)];
};
const TWO_HANDED: PropKind[] = ["blueprint", "blueprint90", "ledger", "crate", "rope"];
const stickProp = (s: CharSpec, mode: Mode): PropKind | null =>
  mode === "paint" ? "roller" : mode === "drink" ? "cup" : mode === "pour" ? "bucket" : mode === "write" ? "pen" : mode === "hold-match" ? "match"
  : mode === "hold" || mode === "lift" ? (s.prop && s.prop !== "none" ? s.prop : "cup") : null;

const rigStick = (s: CharSpec, o: PoseOpts): SRig => {
  const mode = o.mode ?? "stand", ph = o.phase ?? 0, two = Math.PI * 2;
  const W = s.head.w, HH = s.head.hh, u = W / 100, cx = 300, sole = 975, ank = sole - 4 * u;
  const ms = (o.facing ?? 0) < 0 ? -1 : 1, main = ms > 0 ? 1 : 0, sd = [-1, 1];
  const legL = s.body.legs * HH, torso = s.body.torso * HH, armL = (s.body.arm ?? 0.95) * HH;
  const prop = o.prop === undefined ? stickProp(s, mode) : o.prop;
  const twoH = !!prop && (TWO_HANDED.includes(prop) || (mode === "lift" && prop === "bucket")) && (mode === "hold" || mode === "lift" || mode === "stand");
  let hipY = ank - legL * 0.97, lean = (s.body.stoop ?? 0) * ms + (o.tilt ?? 0), headTilt = (s.head.tilt ?? 0) * ms + (o.headTilt ?? 0);
  let foot: [P2, P2] = [[cx - 0.13 * W, ank], [cx + 0.13 * W, ank]], kneeS: [number, number] = [1, -1];
  let knee: [P2 | null, P2 | null] = [null, null];
  const stride = (len: number, lift: number) => {
    for (const i of [0, 1]) {
      const c = Math.sin(two * ph + i * Math.PI), up = Math.max(0, Math.cos(two * ph + i * Math.PI)) * lift;
      foot[i] = [cx + ms * c * len + sd[i] * 0.03 * W, ank - up];
      kneeS[i] = -ms; // knees bend toward the facing side
    }
    hipY += 0.025 * HH * (1 - Math.abs(Math.cos(2 * two * ph)));
  };
  let fall: number[] | null = null, mire: number | null = o.mire === undefined ? null : o.mire;
  if (mode === "walk") { stride(0.3 * HH, 0.12 * HH); lean += 3 * ms; }
  if (mode === "run" || mode === "flee") { stride(0.46 * HH, 0.26 * HH); hipY -= 0.05 * HH; lean += (mode === "run" ? 12 : 5) * ms; }
  if (mode === "climb") { foot = [[cx - 0.1 * W, ank - 0.35 * HH * (0.5 + 0.5 * Math.sin(two * ph))], [cx + 0.1 * W, ank - 0.35 * HH * (0.5 - 0.5 * Math.sin(two * ph))]]; kneeS = [1, -1]; hipY -= 0.25 * HH; }
  if (mode === "stuck") { foot = [[cx - ms * 0.2 * W, ank], [cx + ms * 0.32 * W, ank - 0.05 * HH]]; kneeS = [-ms, -ms]; hipY += 0.06 * HH; lean += 10 * ms; if (o.mire === undefined) mire = hipY - 0.06 * HH; }
  const seated = mode === "sit" || mode === "write" || mode === "row";
  if (seated) {
    hipY = o.seat ?? sole - 0.5 * legL;
    for (const i of [0, 1]) { knee[i] = [cx + ms * 0.4 * legL + sd[i] * 0.06 * W, hipY - 0.03 * HH]; foot[i] = [knee[i]![0] + ms * 0.04 * legL, ank]; }
  }
  if (mode === "lift") { foot = [[cx - 0.2 * W, ank], [cx + 0.2 * W, ank]]; kneeS = [1, -1]; hipY += 0.08 * HH; }
  if (mode === "fall") { foot = [[cx - ms * 0.05 * W, ank], [cx + ms * 0.45 * W, ank - 0.4 * HH]]; kneeS = [-ms, -ms]; }
  const hip: P2 = [cx, hipY];
  const neck: P2 = [cx + Math.sin(rad(lean)) * torso, hipY - Math.cos(rad(lean)) * torso];
  const S = L2(hip, neck, 0.86), chin: P2 = [neck[0], neck[1] + 0.03 * HH];
  const hang = (i: number): P2 => [S[0] + sd[i] * 0.3 * W, S[1] + 0.93 * armL];
  let hand: [P2, P2] = [hang(0), hang(1)], elb: [number, number] = [-1, 1], front: [boolean, boolean] = [false, false];
  const m = main, oth = 1 - main, mx = ms;
  const mouth: P2 = [chin[0] + mx * 0.08 * W, chin[1] - 0.27 * HH];
  const onHip = (i: number): P2 => [hip[0] + sd[i] * 0.2 * W, hip[1] - 0.12 * HH];
  const elOut = (i: number) => (sd[i] > 0 ? -1 : 1); // elbow pointing away from the body
  elb = [0, 0]; void elOut; // 0 = auto: the outward, lower elbow
  switch (mode) {
    case "walk": for (const i of [0, 1]) { const c = Math.sin(two * ph + i * Math.PI); hand[i] = [S[0] + sd[i] * 0.14 * W - ms * c * 0.4 * armL, S[1] + 0.82 * armL]; } break;
    case "run": for (const i of [0, 1]) { const c = Math.sin(two * ph + i * Math.PI); hand[i] = [S[0] - ms * c * 0.45 * armL, S[1] + 0.35 * armL]; elb[i] = ms; } break;
    case "flee": for (const i of [0, 1]) { hand[i] = [S[0] + sd[i] * (0.8 + 0.12 * Math.sin(4 * two * ph + i * 2)) * armL, S[1] - (0.45 + 0.25 * Math.cos(4 * two * ph + i * 1.7)) * armL]; } break;
    case "point": hand[m] = [S[0] + mx * 0.97 * armL * Math.cos(rad(12)), S[1] - 0.97 * armL * Math.sin(rad(12))]; hand[oth] = onHip(oth); break;
    case "wave": hand[m] = [S[0] + mx * (0.4 + 0.15 * Math.sin(two * ph)) * armL, S[1] - 0.75 * armL]; break;
    case "cheer": hand = [[S[0] - 0.72 * armL, S[1] - 0.66 * armL], [S[0] + 0.72 * armL, S[1] - 0.66 * armL]]; break;
    case "stuck": hand = [[S[0] - 0.74 * armL, S[1] - 0.6 * armL + 0.05 * HH * Math.sin(two * ph)], [S[0] + 0.76 * armL, S[1] - 0.56 * armL - 0.05 * HH * Math.sin(two * ph)]]; break;
    case "laugh": hand[m] = [hip[0] + mx * 0.05 * W, hip[1] - 0.25 * HH]; front[m] = true; hand[oth] = onHip(oth); lean += 8 * mx; break;
    case "climb": hand = [[S[0] - 0.62 * armL, S[1] - 0.7 * armL * (0.5 + 0.5 * Math.sin(two * ph))], [S[0] + 0.62 * armL, S[1] - 0.7 * armL * (0.5 - 0.5 * Math.sin(two * ph))]]; break;
    case "paint": { const st = 0.12 * HH * Math.sin(two * ph); hand[m] = [S[0] + mx * 0.8 * armL, S[1] - 0.55 * armL + st]; hand[oth] = [S[0] + mx * 0.55 * armL, S[1] + 0.05 * armL + st]; front = [true, true]; headTilt -= 6 * mx; break; }
    case "drink": hand[m] = [mouth[0] + mx * 0.06 * W, mouth[1] + 0.08 * HH]; front[m] = true; headTilt -= 10 * mx; break;
    case "pour": hand[m] = [S[0] + mx * 0.7 * armL, S[1] - 0.05 * HH]; hand[oth] = [S[0] + mx * 0.45 * armL, S[1] + 0.25 * HH]; front = [true, true]; lean += 4 * mx; break;
    case "lift": hand = [[S[0] - 0.3 * W, S[1] + 0.2 * HH], [S[0] + 0.3 * W, S[1] + 0.2 * HH]]; front = [true, true]; lean -= 6 * mx; break;
    case "hold": case "hold-match": case "lantern": case "raise":
      if (twoH) { hand = [[S[0] - 0.3 * W, S[1] + 0.32 * HH], [S[0] + 0.3 * W, S[1] + 0.32 * HH]]; front = [true, true]; }
      else if (mode === "raise") { hand[m] = [S[0] + mx * 0.5 * armL, S[1] - 0.6 * armL]; }
      else { hand[m] = [S[0] + mx * 0.36 * W, S[1] + 0.22 * HH]; front[m] = true; }
      break;
    case "sit": case "row": hand = [[knee[0]![0] - 0.02 * W, knee[0]![1] - 0.02 * HH], [knee[1]![0] + 0.02 * W, knee[1]![1] - 0.02 * HH]]; front = [true, true]; break;
    case "write": hand[m] = [S[0] + mx * 0.42 * W, hip[1] - 0.05 * HH]; hand[oth] = [S[0] + mx * 0.2 * W, hip[1] - 0.02 * HH]; front = [true, true]; headTilt += 8 * mx; break;
    case "fall": hand = [[S[0] - 0.78 * armL, S[1] - 0.5 * armL], [S[0] + 0.8 * armL, S[1] - 0.35 * armL]]; fall = [rad(-ms * 38), hip[0], hip[1], 0, 0.12 * HH]; break;
  }
  // raised arms stay behind the big head: push the hands clear of its silhouette (half width 0.5 W + margin)
  if (mode === "cheer" || mode === "climb" || mode === "flee" || mode === "stuck" || mode === "fall") for (const i of [0, 1]) if (hand[i][1] < S[1]) hand[i] = [S[0] + sd[i] * Math.max(Math.abs(hand[i][0] - S[0]), 0.5 * W + 0.12 * HH), hand[i][1]];
  if (mode === "stand" && twoH) { hand = [[S[0] - 0.3 * W, S[1] + 0.32 * HH], [S[0] + 0.3 * W, S[1] + 0.32 * HH]]; front = [true, true]; }
  for (const i of [0, 1]) { const d = Math.hypot(hand[i][0] - S[0], hand[i][1] - S[1]); if (d > armL) hand[i] = L2(S, hand[i], armL / d); }
  return { u, HH, W, ms, main, hip, neck, S, lean, headTilt, hand, elb, foot, knee, kneeS, front, armL, legL, fall, mire, mode, prop, two: twoH };
};

function stickHands(spec: CharSpec, pose: PoseOpts): { left: P2; right: P2; main: P2; prop: P2 } {
  const r = rigStick(spec, pose), F = (q: P2) => xf(r.fall, q);
  const off = propOffset(r.prop, r.u), M = r.hand[r.main];
  let pp: P2 = [M[0] + r.ms * off[0], M[1] + off[1]];
  if (r.prop === "roller") { const o2 = r.hand[1 - r.main], d = Math.hypot(M[0] - o2[0], M[1] - o2[1]) || 1; pp = r.mode === "paint" ? [M[0] + ((M[0] - o2[0]) / d) * 72 * r.u, M[1] + ((M[1] - o2[1]) / d) * 72 * r.u] : [M[0], M[1] - 72 * r.u]; }
  if (r.two) pp = L2(r.hand[0], r.hand[1], 0.5);
  return { left: F(r.hand[0]), right: F(r.hand[1]), main: F(M), prop: F(pp) };
}

const drawStick = (p: Pen, s: CharSpec, o: PoseOpts, side: boolean) => {
  const r = rigStick(s, o), { u, HH, W, ms, hip, neck, S } = r;
  const light = o.light ?? DEF_LIGHT, L: Light = { dir: light, thick: thickAngle(light) };
  const w = s.wear ?? {}, g = p.g, sd = [-1, 1];
  g.save();
  if (side && ms < 0) { g.translate(600, 0); g.scale(-1, 1); }
  if (r.fall) { g.translate(r.fall[1] + (r.fall[3] ?? 0), r.fall[2] + (r.fall[4] ?? 0)); g.rotate(r.fall[0]); g.translate(-r.fall[1], -r.fall[2]); }
  p.rot = null;
  const limb = 5.4 * u;
  const drawLimb = (a: P2, b: P2, len: number, sgn: number, k: P2 | null) => {
    const j = k ?? ik2(a, b, len / 2, len / 2, sgn);
    const pts = [...quad(a, L2(a, j, 0.85), j, 6), ...quad(j, L2(j, b, 0.15), b, 6).slice(1)];
    line(p, pts, limb);
    return pts;
  };
  // legs + dot feet
  for (const i of [0, 1]) {
    const hp: P2 = [hip[0] + sd[i] * 0.04 * W, hip[1]];
    if (r.knee[i]) drawLimb(hp, r.foot[i], r.legL, 1, r.knee[i]); else drawLimb(hp, r.foot[i], r.legL, r.kneeS[i] * (r.mode === "stand" || r.mode === "lift" ? 0.25 : 1), null);
    const fd = r.mode === "stand" || r.mode === "lift" || r.mode === "cheer" ? sd[i] * 0.4 + ms * 0.6 : ms;
    p.ell(r.foot[i][0] + fd * 4 * u, r.foot[i][1] + 1 * u, 8 * u, 4.6 * u, INK, 0, 0, 360, 0);
    if (s.boots.tall) p.band([[r.foot[i][0], r.foot[i][1]], [r.foot[i][0], r.foot[i][1] - 0.2 * HH]], s.boots.col, 9 * u, 1.6 * u);
  }
  // torso and wear (rotated with the lean about the hip)
  const bodyRot = [rad(r.lean), hip[0], hip[1]];
  p.rot = bodyRot;
  const T = s.body.torso * HH, n0: P2 = [hip[0], hip[1] - T];
  const coatP = (len: number, w0: number, w1: number, top = 0) => profile(hip[0], n0[1] - 0.02 * HH + top, hip[1] + len * HH,
    (t) => lerp(w0, w1, t) * W * (t < 0.08 ? 0.6 + 5 * t : 1) * (t > 0.9 ? 0.85 + 0.15 * Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2)) : 1), undefined, undefined, 24);
  line(p, [hip, n0], 6 * u);
  if (w.robe) {
    const rb = coatP((975 - hip[1]) / HH - 0.1, 0.2, 0.4);
    part(p, [rb], w.robe.col, w.robe.shade, L, 0.12 * W, 3.6 * u);
    clipTo(p, [rb], () => line(p, [[hip[0] + ms * 2 * u, n0[1]], [hip[0] + ms * 3 * u, 1000]], 1.6 * u, mix(w.robe!.col, WHITE, 0.2)));
    if (w.robe.tabs) for (const k of [-1, 1]) { const t: P2[] = [[hip[0] + k * 1 * u, n0[1] + 0.02 * HH], [hip[0] + k * 6 * u, n0[1] + 0.02 * HH], [hip[0] + k * 5 * u, n0[1] + 0.16 * HH], [hip[0] + k * 1.5 * u, n0[1] + 0.16 * HH]]; fill(p, t, WHITE); closed(p, t, 1.4 * u); }
  }
  if (w.coat) {
    const cp = coatP(w.coat.len, 0.19, 0.27);
    part(p, [cp], w.coat.col, w.coat.shade, L, 0.1 * W, 3.6 * u);
    const sx = hip[0] + ms * 3 * u;
    clipTo(p, [cp], () => { line(p, [[sx, n0[1]], [sx, 1000]], 1.6 * u); if (w.coat!.buttons) for (let i = 0; i < 3; i++) stud(p, [sx + ms * 6 * u, n0[1] + (0.14 + i * 0.16) * T], 2.6 * u, w.coat!.buttons!, 1.2 * u); });
    if (w.coat.collar) for (const k of [-1, 1]) { const c: P2[] = [[hip[0], n0[1] + 0.06 * HH], [hip[0] + k * 0.2 * W, n0[1] - 0.04 * HH], [hip[0] + k * 0.17 * W, n0[1] + 0.12 * HH]]; part(p, [c], w.coat.collar, mix(w.coat.collar, INK, 0.25), L, 0.03 * W, 2.4 * u); }
  }
  if (w.overalls) {
    const ov = w.overalls, bib = rrect(hip[0] - 0.13 * W, S[1] + 0.02 * HH, hip[0] + 0.13 * W, hip[1], 3 * u);
    const shorts = profile(hip[0], hip[1] - 0.06 * HH, hip[1] + 0.3 * HH, (t) => (0.15 + 0.08 * t) * W, undefined, undefined, 16);
    part(p, [shorts, bib], ov.col, ov.shade, L, 0.06 * W, 3 * u);
    for (const k of [-1, 1]) p.band([[hip[0] + k * 0.11 * W, S[1] + 0.04 * HH], [hip[0] + k * 0.08 * W, n0[1] + 0.01 * HH]], ov.col, 3.4 * u, 1.3 * u);
    clipTo(p, [bib, shorts], () => { (ov.splat ?? []).forEach((c, i) => dot(p, [hip[0] + (rnd(s.seed, 70 + i) - 0.5) * 0.3 * W, S[1] + rnd(s.seed, 80 + i) * 0.5 * HH], (2 + 2 * rnd(s.seed, 90 + i)) * u, c)); });
    const pk = rrect(hip[0] - 0.06 * W, S[1] + 0.08 * HH, hip[0] + 0.06 * W, S[1] + 0.18 * HH, 1.5 * u); closed(p, pk, 1.4 * u);
  }
  if (w.vest) {
    const v = rrect(hip[0] - 0.13 * W, S[1] - 0.02 * HH, hip[0] + 0.13 * W, hip[1] + 0.02 * HH, 4 * u);
    part(p, [v], w.vest.col, w.vest.shade, L, 0.05 * W, 3 * u);
    const vn: P2[] = [[hip[0] - 0.08 * W, S[1] - 0.02 * HH], [hip[0] + 0.08 * W, S[1] - 0.02 * HH], [hip[0], S[1] + 0.12 * HH]]; fill(p, vn, "#f2efe6"); closed(p, vn, 1.4 * u);
    for (let i = 0; i < 3; i++) stud(p, [hip[0], S[1] + (0.16 + i * 0.07) * HH], 1.8 * u, "#d9c9a0", 1 * u);
  }
  if (w.apron) {
    const ap = profile(hip[0] + ms * 2 * u, S[1] + 0.02 * HH, hip[1] + 0.32 * HH, (t) => (0.12 + 0.08 * t) * W, undefined, undefined, 16);
    part(p, [ap], w.apron.col, w.apron.shade, L, 0.06 * W, 3 * u);
  }
  if (w.tie) {
    const tx = hip[0], ty = n0[1] + 0.05 * HH;
    if (w.tie.bow) { for (const k of [-1, 1]) { const b: P2[] = [[tx, ty], [tx + k * 7 * u, ty - 4 * u], [tx + k * 7 * u, ty + 4 * u]]; fill(p, b, w.tie.col); closed(p, b, 1.4 * u); } stud(p, [tx, ty], 2 * u, w.tie.col, 1 * u); }
    else { const t: P2[] = [[tx - 2.5 * u, ty], [tx + 2.5 * u, ty], [tx + 4 * u, ty + 0.22 * HH], [tx, ty + 0.26 * HH], [tx - 4 * u, ty + 0.22 * HH]]; fill(p, t, w.tie.col); closed(p, t, 1.4 * u); }
  }
  // arms: behind ones now, gesturing ones after the head
  p.rot = null;
  const shOff = w.coat || w.robe || w.vest || w.overalls ? 0.15 * W : 0;
  const drawArm = (i: number) => {
    const Sw = xf(bodyRot, [S[0] + (i ? 1 : -1) * shOff, S[1] + (shOff ? 0.02 * HH : 0)]);
    let ek: P2 | null = null;
    if (r.elb[i] === 0) {
      const a = ik2(Sw, r.hand[i], r.armL / 2, r.armL / 2, 1), b = ik2(Sw, r.hand[i], r.armL / 2, r.armL / 2, -1), o = i ? 1 : -1;
      const sc = (q: P2) => o * (q[0] - Sw[0]) + 0.4 * (q[1] - Sw[1]);
      ek = sc(a) >= sc(b) ? a : b;
    }
    const pts = drawLimb(Sw, r.hand[i], r.armL, r.elb[i], ek);
    const sl = w.coat?.sleeve ?? w.robe ? (w.robe ? 0.75 : w.coat?.sleeve ?? 0) : 0;
    if (sl > 0) { const n = Math.round(pts.length * sl), col = w.robe?.col ?? w.coat!.col; dot(p, pts[0], 4.5 * u + 1.6 * u); dot(p, pts[0], 4.5 * u, col); p.band(pts.slice(0, n), col, 9 * u, 1.6 * u, "butt"); p.band(pts.slice(n - 2, n), mix(col, WHITE, 0.1), 9.8 * u, 1.6 * u, "butt"); }
    if (w.garters) { const q = pts[Math.round(pts.length * 0.3)], q2 = pts[Math.round(pts.length * 0.3) + 1]; const dx = q2[0] - q[0], dy = q2[1] - q[1], l = Math.hypot(dx, dy) || 1; p.band([[q[0] - (dy / l) * 5 * u, q[1] + (dx / l) * 5 * u], [q[0] + (dy / l) * 5 * u, q[1] - (dx / l) * 5 * u]], w.garters, 3.4 * u, 1.2 * u); }
    dot(p, r.hand[i], 6 * u);
  };
  for (const i of [0, 1]) if (!r.front[i]) drawArm(i);
  if (w.scarf) {
    p.rot = bodyRot;
    const y = n0[1] + 0.04 * HH, band = rrect(hip[0] - 0.15 * W, y - 0.035 * HH, hip[0] + 0.15 * W, y + 0.045 * HH, 3.5 * u);
    if (w.scarf.tail !== false) { const tl = rrect(hip[0] - ms * 0.1 * W - 4.5 * u, y, hip[0] - ms * 0.1 * W + 4.5 * u, y + 0.34 * HH, 2.5 * u); part(p, [tl], w.scarf.col, mix(w.scarf.col, INK, 0.3), L, 0.03 * W, 2.4 * u); for (let k = -1; k <= 1; k++) line(p, [[hip[0] - ms * 0.1 * W + k * 3 * u, y + 0.34 * HH], [hip[0] - ms * 0.1 * W + k * 3 * u, y + 0.38 * HH]], 1.4 * u); }
    part(p, [band], w.scarf.col, mix(w.scarf.col, INK, 0.3), L, 0.04 * W, 2.4 * u);
    p.rot = null;
  }
  // head about the neck
  const nk = xf(bodyRot, n0), chinY = nk[1] + 0.03 * HH;
  p.rot = [rad(r.lean + r.headTilt), nk[0], chinY, 0, 0];
  drawHead(p, s, o, nk[0], chinY - HH, side ? 1 : (o.facing ?? 0), side, L);
  p.rot = null;
  const pk = r.prop, M = r.main;
  if (pk && (pk === "crate" || pk === "rope")) drawProp(p, pk, r.hand[M], ms, u, o, s, r.hand[1 - M]);
  for (const i of [0, 1]) if (r.front[i]) drawArm(i);
  if (pk && pk !== "crate" && pk !== "rope") {
    const H = r.hand[M];
    if (pk === "cup" && r.mode === "drink") drawProp(p, pk, [H[0], H[1] + 2 * u], ms, u, o, s);
    else drawProp(p, pk, H, ms, u, { ...o, mode: r.mode }, s, r.hand[1 - M]);
    if (r.mode === "pour" && pk === "bucket") { const sp = [[H[0] + ms * 14 * u, H[1] + 12 * u], [H[0] + ms * 22 * u, H[1] + 40 * u], [H[0] + ms * 20 * u, 975]] as P2[]; line(p, quad(sp[0], sp[1], sp[2]), 7 * u + 3 * u); line(p, quad(sp[0], sp[1], sp[2]), 7 * u, "#7a3e14"); }
  }
  g.restore();
  // molasses / water surface over the legs (not rotated with a fall)
  if (r.mire !== null) {
    const y0 = r.mire, pts: P2[] = [];
    for (let i = 0; i <= 40; i++) { const x = i * 15, bump = 10 * u * Math.exp(-(((x - hip[0]) / (0.35 * W)) ** 2)); pts.push([x, y0 + 3 * u * Math.sin(x * 0.025 + s.seed) - bump]); }
    const goo: P2[] = [...pts, [600, 1000], [0, 1000]];
    fill(p, goo, "#4b2410");
    clipTo(p, [goo], () => { fill(p, shiftP(goo, 0, 9 * u), "#3a1a0a"); line(p, pts.map(([x, y]) => [x, y + 3 * u] as P2), 3 * u, "#8a4a1c"); for (let k = 0; k < 4; k++) line(p, [[80 + k * 130, y0 + 14 * u], [130 + k * 130, y0 + 12 * u]], 2.4 * u, "#c47a3a"); });
    line(p, pts, 3.6 * u);
  }
};
