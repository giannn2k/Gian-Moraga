// egg: reference-style 2D cartoon cards (compare/rea/COMPARISON.md §5-6, reverse-video/REPORT.md §4).
// Construction: white squashed-egg head (H/W .92, widest at .45 of the height, flatter top, full jaw) with a faint
// plum rim shade; plum-black outline at 3.7 % of head W with a slight hand-drawn width wobble; solid ink limbs at
// 7.5 % of head W with ball hands (1.6x limb); a bean/sack body card (flat fill + 15 %-darker inner edge band +
// printed details); glossy hats and dark hair shapes; thick tapered brows, dot/half-lid/ring eyes, D/line/O/teeth
// mouths; gags (green "gag" wipe, purple anger wipe, puffed cheeks, sweat, tears, stink lines, steam puffs).
// Design space = toon2's: 600 x 1000 units, soles at y 975, figure centred on x 300 (the caller scales the canvas).
// The head is laid out so the chin sits near y 420 (cardshade.ts head zone, v > .58). Deterministic (no Math.random).
// Also: fish and germ (microbe) bodies, and eggAlive(), the automatic "alive" layer (bob, blinks, micro face moves).
import type { Pen } from "../lighthouse/toon";

export type P2 = [number, number];
export const EGG_INK = "#2e2030";
export const EGG_SKIN = "#fdf7f7";
const WHITE = "#ffffff", MOUTH = "#5b2036", TONGUE = "#ea7a86", SWEAT = "#a8dcff", GAG = "#9cc64a", ANGER = "#7c3fb8", STINKC = "#cfe58a", PAPER = "#f4efe2";

// ---------------------------------------------------------------- maths / colour
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rad = (d: number) => (d * Math.PI) / 180;
export const erand = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c: string) => { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
export const shadeC = (c: string, k: number) => { const [r, g, b] = rgb(c); return hex(r * k, g * k, b * (k + (1 - k) * 0.25)); }; // darker, a touch toward plum
export const mixC = (a: string, b: string, t: number) => { const A = rgb(a), B = rgb(b); return hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); };
const rot = (q: P2, a: number, c: P2): P2 => { const s = Math.sin(a), co = Math.cos(a), x = q[0] - c[0], y = q[1] - c[1]; return [c[0] + x * co - y * s, c[1] + x * s + y * co]; };
const add = (a: P2, b: P2): P2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: P2) => Math.hypot(a[0], a[1]);
const L2 = (a: P2, b: P2, t: number): P2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

// ---------------------------------------------------------------- types
export type EggHatKind = "none" | "tophat" | "bowler" | "flatcap" | "boater" | "bonnet" | "cap" | "crown";
export type EggHat = { kind: EggHatKind; col: string; band?: string; h?: number; tilt?: number; stripes?: string };
export type EggHairKind = "none" | "back" | "side" | "bald" | "curly" | "bun" | "fringe" | "parted" | "spiky";
export type EggMoustache = { kind: "walrus" | "handlebar" | "big" | "curl" | "pencil"; col: string };
export type EggSpec = {
  id: string; seed: number;
  kind?: "person" | "fish" | "germ" | "pigeon";
  /** whole figure scale about the soles (kid ~.78) */
  scale?: number;
  /** head size multiplier (kid 1.1: big head on a small body) */
  headK?: number;
  skin?: string;
  hair?: { kind: EggHairKind; col: string };
  hat?: EggHat;
  face?: { chops?: string; moustache?: EggMoustache; beard?: string; specs?: boolean; lashes?: boolean; blush?: boolean; freckles?: boolean; old?: boolean; brow?: string; mark?: string };
  /** bean body. w = max width ÷ head W, h = bean height ÷ head H, legs ÷ head H. band = inner edge band colour (default 15 % darker) */
  body: {
    col: string; w?: number; h?: number; legs?: number; band?: string; lower?: string; lowerK?: number;
    waistcoat?: string; shirt?: string; tie?: { kind: "bow" | "cravat" | "kerchief"; col: string }; buttons?: string; chain?: string; lapels?: boolean;
    tails?: boolean; apron?: string; braces?: string; sleeves?: string; pocket?: boolean; dress?: string; shawl?: string; collar?: string; patch?: string;
    stout?: boolean; stripes?: string; checks?: [string, string];
  };
  shoes?: string;
  /** default prop when the pose does not name one */
  prop?: EggProp;
  fish?: { col: string; belly: string; fin: string };
  germ?: { col: string; spot: string };
};
export type EggMode = "stand" | "walk" | "run" | "point" | "wring" | "hold-nose" | "shrug" | "cheer" | "sit" | "lean-in" | "jump"
  | "wave" | "hips" | "hold" | "dig" | "push" | "stamp" | "swim" | "think" | "fan";
export type EggExpr = "neutral" | "happy" | "smug" | "gag" | "disgust" | "shocked" | "panic" | "angry" | "wink" | "proud" | "shrug"
  | "worried" | "sad" | "laugh" | "determined" | "talk" | "bored";
export type EggProp = "hanky" | "paddle" | "gavel" | "plans" | "shovel" | "parasol" | "newspaper" | "stamp" | "tophat" | "curtain" | "bag"
  | "wheelbarrow" | "cane" | "bucket" | "tally" | "fries" | "nugget" | "katana" | "none";
export type EggMouthOv = "closed" | "mid" | "open" | "wide" | "oo";
export type EggPose = {
  mode?: EggMode; phase?: number; expr?: EggExpr;
  /** -1 .. 1 eye look sideways (toward facing = +), lookY -1 up .. 1 down */
  look?: number; lookY?: number;
  facing?: -1 | 0 | 1;
  /** extra body lean and head tilt (deg, + = clockwise on screen) */
  tilt?: number; headTilt?: number;
  /** 0 open .. 1 closed */
  blink?: number;
  /** lip-flap override */
  mouth?: EggMouthOv;
  prop?: EggProp | null;
  /** handkerchief tied over the lower face (true = white/blue check, or a colour) */
  mask?: boolean | string;
  /** green gag wipe 0..1 (default from expr gag), purple anger wipe 0..1 */
  gag?: number; anger?: number;
  sweat?: number; stink?: number; steam?: number; tears?: boolean;
  /** animation clock for wobbly extras (stink lines, drips, germ outline); the alive layer sets it */
  tick?: number;
  /** alive-layer micro offsets (design units ÷ head W x 100): brow lift, eye shift; v = expression variant 0..2 */
  browDY?: number; eyeDX?: number; v?: number;
  /** breathing bob (units, + = down) applied to body + head; squash 0.97 = 3 % shorter */
  bob?: number; squash?: number;
};

// ---------------------------------------------------------------- canvas helpers
type G = CanvasRenderingContext2D;
const path = (g: G, pts: P2[], close = true) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath(); };
const fillP = (g: G, pts: P2[], col: string) => { path(g, pts); g.fillStyle = col; g.fill(); };
const strokeP = (g: G, pts: P2[], w: number, col = EGG_INK, close = false) => { path(g, pts, close); g.lineWidth = w; g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(); };
const shape = (g: G, pts: P2[], col: string, ol: number) => { fillP(g, pts, col); if (ol > 0) strokeP(g, pts, ol, EGG_INK, true); };
const disc = (g: G, c: P2, r: number, col: string) => { g.beginPath(); g.arc(c[0], c[1], Math.max(0.01, r), 0, Math.PI * 2); g.fillStyle = col; g.fill(); };
const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, n = 36, r0 = 0): P2[] => {
  const o: P2[] = [];
  for (let i = 0; i <= n; i++) { const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a); o.push([cx + x * Math.cos(r0) - y * Math.sin(r0), cy + x * Math.sin(r0) + y * Math.cos(r0)]); }
  return o;
};
const quadPts = (a: P2, k: P2, b: P2, n = 16): P2[] => { // quadratic through a, k (at t=.5), b
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], o: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); }
  return o;
};
const clipTo = (g: G, pts: P2[], fn: () => void) => { g.save(); path(g, pts); g.clip(); fn(); g.restore(); };
/** closed hand-drawn ink loop: a ring centred on the edge whose width wobbles slowly along the perimeter (±~14 %) */
const inkLoop = (g: G, pts: P2[], w: number, seed: number, amp = 0.14) => {
  const n = pts.length, out: P2[] = [], inn: P2[] = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], q = pts[i];
    const t: P2 = sub(b, a), L = len(t) || 1, nn: P2 = [t[1] / L, -t[0] / L];
    if (i) acc += len(sub(q, pts[i - 1]));
    const k = 1 + amp * (0.65 * Math.sin(acc / (w * 9) + seed * 1.7) + 0.35 * Math.sin(acc / (w * 3.3) + seed * 4.1));
    const h = (w * k) / 2;
    out.push([q[0] + nn[0] * h, q[1] + nn[1] * h]); inn.push([q[0] - nn[0] * h, q[1] - nn[1] * h]);
  }
  g.beginPath();
  out.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
  inn.reverse().forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
  g.fillStyle = EGG_INK; g.fill("evenodd");
};
/** tapered stroke (brows, moustache strands): width w0 -> wm (middle) -> w1 */
const taperStroke = (g: G, pts: P2[], w0: number, wm: number, w1: number, col = EGG_INK) => {
  const n = pts.length, L: P2[] = [], R: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = sub(b, a), l = len(t) || 1, nn: P2 = [t[1] / l, -t[0] / l];
    const u = i / (n - 1), w = (u < 0.5 ? lerp(w0, wm, Math.sin((u / 0.5) * Math.PI / 2)) : lerp(w1, wm, Math.sin(((1 - u) / 0.5) * Math.PI / 2))) / 2;
    L.push([pts[i][0] + nn[0] * w, pts[i][1] + nn[1] * w]); R.push([pts[i][0] - nn[0] * w, pts[i][1] - nn[1] * w]);
  }
  fillP(g, [...L, ...R.reverse()], col);
  disc(g, pts[0], w0 / 2, col); disc(g, pts[n - 1], w1 / 2, col);
};

// ---------------------------------------------------------------- proportions
const BASE_W = 272; // head width (units) at headK 1
type Rig = {
  W: number; HH: number; u: number; ol: number; limb: number; hand: number;
  cx: number; hipY: number; beanTop: number; beanBot: number; bw: (t: number) => number; wMax: number;
  lean: number; hx: number; hy: number; hTilt: number; f: number;
  sh: [P2, P2]; hd: [P2, P2]; hint: [P2, P2]; behind: [boolean, boolean]; armL: number;
  hip: [P2, P2]; knee: [P2 | null, P2 | null]; ank: [P2, P2]; legL: number; sitting: boolean; mode: EggMode; prop: EggProp | null;
};
const S_OF = (s: EggSpec) => s.scale ?? 1;

/** bean half-width profile, t = 0 top .. 1 bottom */
const beanW = (wTop: number, wMax: number) => (t: number) => {
  let w = lerp(wTop, wMax, sstep(0, 0.74, t)) / 2;
  if (t < 0.16) w *= Math.sqrt(Math.max(0, 1 - ((0.16 - t) / 0.16) ** 2));
  if (t > 0.72) w *= Math.pow(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2.3), 1 / 2.3);
  return w;
};
const beanPts = (r: Rig, x0 = r.cx, n = 26): P2[] => {
  const h = r.beanBot - r.beanTop, R: P2[] = [], L: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; R.push([x0 + r.bw(t), r.beanTop + t * h]); L.push([x0 - r.bw(t), r.beanTop + t * h]); }
  return [...R, ...L.reverse()];
};

/** 2-bone limb: elbow/knee pushed toward hint */
const joint = (a: P2, b: P2, L: number, hint: P2): P2 => {
  const d = sub(b, a), dl = len(d) || 1, m = L2(a, b, 0.5), off = Math.sqrt(Math.max(0, (L / 2) ** 2 - (dl / 2) ** 2));
  let nn: P2 = [d[1] / dl, -d[0] / dl];
  if (nn[0] * hint[0] + nn[1] * hint[1] < 0) nn = [-nn[0], -nn[1]];
  return [m[0] + nn[0] * off * 0.8, m[1] + nn[1] * off * 0.8];
};
const reach = (a: P2, b: P2, L: number): P2 => { const d = sub(b, a), dl = len(d); return dl > L ? add(a, [(d[0] * L) / dl, (d[1] * L) / dl]) : b; };

function rigOf(s: EggSpec, o: EggPose): Rig {
  const mode = o.mode ?? "stand", ph = o.phase ?? 0, TWO = Math.PI * 2;
  const W = BASE_W * (s.headK ?? 1), HH = W * 0.92, u = W / 100;
  const ol = 3.7 * u, limb = 7.5 * u, hand = 0.8 * limb * 1.0;
  const f = o.facing ? 1 : 0; // drawing is always "facing right" (mirrored later)
  const B = s.body, bh = (B.h ?? 1.17) * HH, wMax = (B.w ?? 0.74) * W, wTop = wMax * (B.stout ? 0.72 : 0.66);
  let legL = (B.legs ?? 1.15) * HH;
  const armL = 0.86 * HH;
  const sole = 975;
  const walking = mode === "walk" || mode === "run";
  const run = mode === "run";
  const sitting = mode === "sit";
  // ---- vertical layout
  let bob = o.bob ?? 0;
  if (walking) bob += (run ? 0.05 : 0.022) * HH * -Math.abs(Math.sin(TWO * ph)) + (run ? 0.03 : 0.012) * HH;
  if (mode === "jump") bob -= 0.0;
  let hipY = sole - legL * (run ? 0.93 : 0.985);
  if (sitting) hipY = sole - legL * 0.56;
  if (mode === "jump") hipY = sole - legL * 0.92;
  if (mode === "dig") hipY += 0.04 * HH;
  hipY += bob * 0.4;
  const beanBot = hipY + 0.06 * HH, beanTop = beanBot - bh;
  // ---- lean
  let lean = o.tilt ?? 0;
  if (run) lean += 11 * (f || 0.4);
  if (mode === "lean-in") lean += 13 * (f || 1);
  if (mode === "dig") lean += 9 * (f || 1);
  if (mode === "push") lean += 8 * (f || 1);
  if (mode === "shrug") lean += 0;
  if (mode === "walk") lean += 3 * f;
  const cx = 300;
  const C: P2 = [cx, hipY];
  const R = (q: P2): P2 => rot(q, rad(lean), C);
  const bw = beanW(wTop, wMax);
  // ---- head: chin overlaps the bean top by ~.12 HH
  const chinY = beanTop + 0.12 * HH + bob * 0.6;
  let hTilt = (o.headTilt ?? 0);
  if (mode === "shrug") hTilt += 6 * (f ? -1 : 1) * 0;
  if (mode === "lean-in") hTilt += 6 * (f || 1);
  const hc = R([cx + (f ? 0.02 * W : 0), chinY - 0.55 * HH]);
  // ---- arms
  const shT = 0.2, shY = beanTop + shT * bh;
  const shoulderUp = mode === "shrug" ? -0.05 * HH : 0;
  const sh: [P2, P2] = [R([cx - bw(shT) + 1.0 * u, shY + shoulderUp]), R([cx + bw(shT) - 1.0 * u, shY + shoulderUp])];
  const hipBand = (t: number, sd: number): P2 => R([cx + sd * (bw(t) + 0.3 * limb), beanTop + t * bh]);
  let hd: [P2, P2] = [[sh[0][0] - 0.16 * armL, sh[0][1] + 0.93 * armL], [sh[1][0] + 0.16 * armL, sh[1][1] + 0.93 * armL]];
  let hint: [P2, P2] = [[-1, 0.3], [1, 0.3]];
  let behind: [boolean, boolean] = [false, false];
  const main = 1, oth = 0, sw = Math.sin(TWO * ph);
  // face anchor (nose) in body coords for hold-nose / think
  const nose: P2 = rot([hc[0] + (f ? 0.13 * W : 0.02 * W), hc[1] + 0.19 * HH], rad(hTilt), hc);
  switch (mode) {
    case "walk": {
      hd = [[sh[0][0] - 0.12 * armL + 0.36 * armL * sw * (f ? 1 : 0.3), sh[0][1] + 0.9 * armL], [sh[1][0] + 0.12 * armL - 0.36 * armL * sw * (f ? 1 : 0.3), sh[1][1] + 0.9 * armL]];
      hint = [[-0.6, 0.2], [0.6, 0.2]]; break;
    }
    case "run": {
      hd = [[sh[0][0] + (f ? 0.45 * sw : -0.2) * armL - 0.1 * armL, sh[0][1] + 0.45 * armL - 0.15 * armL * sw], [sh[1][0] - (f ? 0.45 * sw : -0.2) * armL + 0.1 * armL, sh[1][1] + 0.45 * armL + 0.15 * armL * sw]];
      hint = [[-0.6, 1], [0.6, 1]]; break;
    }
    case "point": {
      hd[main] = [sh[main][0] + 0.84 * armL * Math.cos(rad(-28)), sh[main][1] + 0.84 * armL * Math.sin(rad(-28))];
      hint[main] = [0.2, 1];
      hd[oth] = hipBand(0.62, -1); hint[oth] = [-1, -0.2]; break;
    }
    case "wring": {
      const tw = Math.sin(TWO * ph) * 0.06 * armL;
      const mid: P2 = [cx + (f ? 0.07 * W : 0), sh[0][1] + 0.36 * armL];
      hd = [[mid[0] - 0.1 * W, mid[1] + tw], [mid[0] + 0.1 * W, mid[1] - tw]];
      hint = [[-1, 0.6], [1, 0.6]]; break;
    }
    case "hold-nose": {
      hd[main] = [nose[0] + 0.02 * W, nose[1] + 0.04 * W]; hint[main] = [1, 0.5];
      const fan = Math.sin(TWO * ph * 2) * 0.12 * armL;
      hd[oth] = [sh[oth][0] - 0.5 * armL, sh[oth][1] + 0.05 * armL + fan]; hint[oth] = [-0.4, 1]; break;
    }
    case "fan": {
      const fan = Math.sin(TWO * ph * 2) * 0.14 * armL;
      hd[main] = [nose[0] + 0.22 * W + fan * 0.4, nose[1] + 0.02 * W + fan]; hint[main] = [1, 1];
      hd[oth] = hipBand(0.62, -1); hint[oth] = [-1, -0.2]; break;
    }
    case "shrug": {
      hd = [[sh[0][0] - 0.62 * armL, sh[0][1] + 0.12 * armL], [sh[1][0] + 0.62 * armL, sh[1][1] + 0.12 * armL]];
      hint = [[-0.2, 1], [0.2, 1]]; break;
    }
    case "cheer": {
      const w = 0.04 * armL * Math.sin(TWO * ph * 2);
      hd = [[sh[0][0] - 0.38 * armL, sh[0][1] - 0.82 * armL + w], [sh[1][0] + 0.38 * armL, sh[1][1] - 0.82 * armL - w]];
      hint = [[-1, 0.2], [1, 0.2]]; break;
    }
    case "jump": {
      const w = 0.06 * armL * Math.sin(TWO * ph * 2);
      hd = [[sh[0][0] - 0.55 * armL, sh[0][1] - 0.55 * armL + w], [sh[1][0] + 0.55 * armL, sh[1][1] - 0.55 * armL - w]];
      hint = [[-1, 0.4], [1, 0.4]]; break;
    }
    case "wave": {
      hd[main] = [sh[main][0] + (0.36 + 0.14 * Math.sin(TWO * ph * 2)) * armL, sh[main][1] - 0.72 * armL]; hint[main] = [1, 0.5]; break;
    }
    case "hips": hd = [hipBand(0.6, -1), hipBand(0.6, 1)]; hint = [[-1, -0.3], [1, -0.3]]; break;
    case "hold": {
      hd[main] = [sh[main][0] + 0.32 * armL, sh[main][1] + 0.62 * armL]; hint[main] = [0.3, 1]; break;
    }
    case "think": {
      hd[main] = [nose[0] - 0.02 * W, nose[1] + 0.2 * W]; hint[main] = [1, 1];
      hd[oth] = [cx + 0.02 * W, sh[0][1] + 0.5 * armL]; hint[oth] = [-0.5, 1]; break;
    }
    case "lean-in": {
      hd = [R([cx - 0.2 * W, hipY - 0.12 * HH]), R([cx - 0.1 * W, hipY - 0.1 * HH])]; hint = [[-1, 0.5], [-1, 0.5]]; behind = [true, true]; break;
    }
    case "sit": {
      hd = [[cx - 0.02 * W, hipY + 0.06 * HH], [cx + (f ? 0.42 : 0.26) * W, hipY + 0.04 * HH]]; hint = [[-1, 0.4], [1, 0.4]]; break;
    }
    case "dig": {
      const d = Math.sin(TWO * ph) * 0.06 * HH;
      hd = [[cx + 0.05 * W, sh[0][1] + 0.45 * armL + d], [cx + 0.42 * W, sh[1][1] + 0.85 * armL + d]];
      hint = [[-0.5, 1], [0.5, 1]]; break;
    }
    case "push": {
      hd = [[cx + (f ? 0.2 : -0.28) * W, hipY + 0.02 * HH], [cx + (f ? 0.5 : 0.28) * W, hipY + 0.06 * HH]];
      hint = [[-0.3, 1], [0.3, 1]]; break;
    }
    case "stamp": {
      const up = Math.max(0, Math.cos(TWO * ph));
      hd[main] = [sh[main][0] + 0.48 * armL, sh[main][1] + lerp(0.55, -0.45, up) * armL]; hint[main] = [1, lerp(1, -0.2, up)];
      hd[oth] = hipBand(0.62, -1); hint[oth] = [-1, -0.2]; break;
    }
    default: break;
  }
  hd = [reach(sh[0], hd[0], armL), reach(sh[1], hd[1], armL)];
  // ---- legs
  const hipX = 0.17 * wMax;
  const hip: [P2, P2] = [[cx - hipX, hipY], [cx + hipX, hipY]];
  let ank: [P2, P2] = [[cx - hipX - 0.2 * u, sole - 1.4 * limb], [cx + hipX + 0.2 * u, sole - 1.4 * limb]];
  let knee: [P2 | null, P2 | null] = [null, null];
  if (walking) {
    const amp = run ? 0.36 : 0.22, lift = run ? 0.22 : 0.07;
    for (const i of [0, 1]) {
      const s1 = Math.sin(TWO * ph + i * Math.PI), c1 = Math.cos(TWO * ph + i * Math.PI);
      const dx = (f ? 1 : 0.15) * amp * legL * s1, dy = -lift * legL * Math.max(0, c1);
      ank[i] = [hip[i][0] + dx, sole - 1.4 * limb + dy];
      knee[i] = joint(hip[i], ank[i], legL, [f ? 1 : (i ? 0.4 : -0.4), 0]);
    }
  } else if (sitting) {
    for (const i of [0, 1]) {
      const kx = hip[i][0] + (f ? 0.42 * W : (i ? 0.12 : -0.12) * W), ky = hipY + 0.04 * HH;
      knee[i] = [kx, ky]; ank[i] = [kx + (f ? 0.03 * W : 0), sole - 1.4 * limb];
    }
    legL = 0; // flag: polyline legs
  } else if (mode === "jump") {
    for (const i of [0, 1]) {
      const sd = i ? 1 : -1;
      ank[i] = [hip[i][0] + sd * 0.12 * W, hipY + 0.55 * legL]; knee[i] = [hip[i][0] + sd * 0.3 * W, hipY + 0.32 * legL];
    }
    legL = 0;
  } else {
    for (const i of [0, 1]) { const m = L2(hip[i], ank[i], 0.5); knee[i] = [m[0] + (i ? 1 : -1) * 1.6 * u, m[1]]; } // near-straight
  }
  const HOLDS: EggMode[] = ["stand", "walk", "hold", "dig", "point", "stamp", "push", "wring", "hold-nose"];
  const prop = o.prop === undefined ? (HOLDS.includes(mode) ? s.prop ?? null : null) : o.prop;
  return { W, HH, u, ol, limb, hand, cx, hipY, beanTop, beanBot, bw, wMax, lean, hx: hc[0], hy: hc[1], hTilt, f, sh, hd, hint, behind, armL,
    hip, knee, ank, legL, sitting, mode, prop };
}

// ---------------------------------------------------------------- head shape
/** head-local skull outline (origin = widest row centre; x toward the facing side). Rows at 30/50/70/90 % of the
 *  height = .95/.99/.92/.63 of W (ref .92/.95/.91/.65 incl. hat shadow). puff = cheek bulge 0..1 (holding breath) */
const skull = (W: number, HH: number, puff = 0, f = 0, stretch = 1, n = 72): P2[] => {
  const top = 0.45 * HH * stretch, bot = 0.55 * HH * stretch, o: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const nT = 2.35, nB = 2.15, ne = s < 0 ? nT : nB;
    const ny = Math.sign(s) * Math.pow(Math.abs(s), 2 / ne), nx = Math.sign(c) * Math.pow(Math.abs(c), 2 / ne);
    let x = (nx * W) / 2, y = s < 0 ? ny * top : ny * bot;
    if (y > 0) {
      x += f * 0.025 * W * (y / bot);                                     // chin drifts toward the facing side
      x *= 1 + 0.03 * (c < 0 ? 1 : 0) * Math.sin(Math.PI * clamp(y / bot, 0, 1)); // fuller back jaw
      if (puff) x += Math.sign(c) * puff * 0.085 * W * Math.exp(-((((y / bot) - 0.5) / 0.26) ** 2));
    }
    o.push([x, y]);
  }
  return o;
};
const headHalfAt = (W: number, HH: number, y: number) => { // half width at local y (no puff)
  const top = 0.45 * HH, bot = 0.55 * HH, ne = y < 0 ? 2.35 : 2.15, k = Math.abs(y) / (y < 0 ? top : bot);
  return k >= 1 ? 0 : (W / 2) * Math.pow(1 - Math.pow(k, ne), 1 / ne);
};

// ---------------------------------------------------------------- faces
type EyeK = "dot" | "half" | "ring" | "bulge" | "happy" | "closed" | "squeeze" | "wide" | "angry" | "sad";
type MouthK = "line" | "frown" | "smile" | "grin" | "D" | "O" | "o" | "teeth" | "panic" | "wavy" | "smirk" | "puff" | "bleh" | "flat" | "mid" | "open" | "wide" | "closed" | "oo";
type FaceDef = { eye: [EyeK, EyeK]; brow: [[number, number], [number, number]]; mouth: MouthK; alt?: MouthK[]; puff?: number; gag?: number; sweat?: number;
  stretch?: number; tilt?: number; wrinkle?: boolean; blush?: boolean; tears?: boolean };
/** brow = [dy (units of W/100, + down), angle deg (+ = inner end down / cross)] for [back eye, front eye] */
export const EGG_FACES: Record<EggExpr, FaceDef> = {
  neutral: { eye: ["dot", "dot"], brow: [[0, 3], [0, 3]], mouth: "line", alt: ["line", "flat"] },
  happy: { eye: ["dot", "dot"], brow: [[-3, -6], [-3, -6]], mouth: "D", alt: ["D", "grin"], blush: true },
  smug: { eye: ["half", "half"], brow: [[1, 8], [-4, -12]], mouth: "smirk" },
  gag: { eye: ["bulge", "bulge"], brow: [[-4, -20], [-4, -20]], mouth: "puff", puff: 1, gag: 0.6, sweat: 1 },
  disgust: { eye: ["half", "squeeze"], brow: [[2, 20], [3, 24]], mouth: "bleh", wrinkle: true, alt: ["bleh", "wavy"] },
  shocked: { eye: ["ring", "ring"], brow: [[-8, -8], [-8, -8]], mouth: "O", stretch: 1.035, alt: ["O", "o"] },
  panic: { eye: ["ring", "ring"], brow: [[-6, -24], [-6, -24]], mouth: "panic", sweat: 2, alt: ["panic", "O", "panic"] },
  angry: { eye: ["angry", "angry"], brow: [[3, 28], [3, 28]], mouth: "teeth", alt: ["teeth", "frown", "teeth"] },
  wink: { eye: ["dot", "happy"], brow: [[-3, -4], [1, 10]], mouth: "smirk" },
  proud: { eye: ["happy", "happy"], brow: [[-5, -6], [-5, -6]], mouth: "grin", tilt: -6, blush: true },
  shrug: { eye: ["half", "dot"], brow: [[-7, -16], [0, 6]], mouth: "flat" },
  worried: { eye: ["dot", "dot"], brow: [[-3, -20], [-3, -20]], mouth: "wavy" },
  sad: { eye: ["sad", "sad"], brow: [[-2, -22], [-2, -22]], mouth: "frown", tears: true },
  laugh: { eye: ["happy", "happy"], brow: [[-5, -8], [-5, -8]], mouth: "D", alt: ["D", "grin"], blush: true },
  determined: { eye: ["dot", "dot"], brow: [[2, 16], [2, 16]], mouth: "line" },
  talk: { eye: ["dot", "dot"], brow: [[-1, 0], [-1, 0]], mouth: "mid" },
  bored: { eye: ["half", "half"], brow: [[0, 0], [0, 0]], mouth: "line" },
};

type HeadCtx = { g: G; s: EggSpec; o: EggPose; W: number; HH: number; u: number; ol: number; f: number; fd: FaceDef; seed: number; tick: number };

const eye = (H: HeadCtx, kind: EyeK, x: number, y: number, sd: number, blink: number) => {
  const { g, u } = H, lk = (H.o.look ?? 0) * 2.2 * u + (H.o.eyeDX ?? 0) * u, lkY = (H.o.lookY ?? 0) * 2 * u;
  if (blink > 0.55 && kind !== "happy" && kind !== "closed") kind = "closed";
  else if (blink > 0.2 && (kind === "dot" || kind === "wide" || kind === "angry")) kind = "half";
  const rx = 3.4 * u, ry = 4.7 * u;
  switch (kind) {
    case "dot": g.beginPath(); g.ellipse(x + lk, y + lkY, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = EGG_INK; g.fill(); break;
    case "wide": g.beginPath(); g.ellipse(x + lk, y + lkY, rx * 1.25, ry * 1.2, 0, 0, Math.PI * 2); g.fillStyle = EGG_INK; g.fill(); break;
    case "half": case "angry": {
      g.save(); g.beginPath();
      if (kind === "half") g.rect(x - 8 * u, y - 0.6 * u, 16 * u, 10 * u);
      else { g.moveTo(x - 8 * u, y - 2.2 * u - sd * 2.6 * u); g.lineTo(x + 8 * u, y - 2.2 * u + sd * 2.6 * u); g.lineTo(x + 8 * u, y + 9 * u); g.lineTo(x - 8 * u, y + 9 * u); g.closePath(); }
      g.clip(); g.beginPath(); g.ellipse(x + lk, y + lkY + 0.5 * u, rx * 1.05, ry * 1.02, 0, 0, Math.PI * 2); g.fillStyle = EGG_INK; g.fill(); g.restore();
      if (kind === "half") strokeP(g, [[x - 4.6 * u, y - 0.3 * u], [x + 4.6 * u, y - 0.9 * u]], 2.2 * u);
      else strokeP(g, [[x - 4.6 * u, y - 2.2 * u - sd * 1.6 * u], [x + 4.6 * u, y - 2.2 * u + sd * 1.6 * u]], 2.2 * u);
      break;
    }
    case "ring": case "bulge": {
      const r = (kind === "ring" ? 9 : 7.4) * u, py = kind === "bulge" ? 0 : lkY;
      g.beginPath(); g.ellipse(x, y, r, r * 1.04, 0, 0, Math.PI * 2); g.fillStyle = WHITE; g.fill(); g.lineWidth = 2.6 * u; g.strokeStyle = EGG_INK; g.stroke();
      const pr = (kind === "ring" ? 2.7 : 2.5) * u * (H.o.v === 1 ? 0.8 : 1);
      disc(g, [x + clamp(lk * 1.2, -r + pr + 2 * u, r - pr - 2 * u), y + py], pr, EGG_INK);
      break;
    }
    case "happy": strokeP(g, ellPts(x, y + 2.5 * u, 5.2 * u, 4.6 * u, 200, 340, 14), 2.6 * u); break;
    case "closed": strokeP(g, [[x - 4.8 * u, y + 0.6 * u], [x, y + 1.2 * u], [x + 4.8 * u, y + 0.6 * u]], 2.4 * u); break;
    case "sad": g.beginPath(); g.ellipse(x + lk, y + 1.2 * u + lkY, rx * 0.95, ry * 0.85, 0, 0, Math.PI * 2); g.fillStyle = EGG_INK; g.fill(); break;
    case "squeeze": strokeP(g, [[x + sd * 4.6 * u, y - 4.4 * u], [x - sd * 4 * u, y + 0.2 * u], [x + sd * 4.6 * u, y + 4 * u]], 2.6 * u); break;
  }
};

const mouth = (H: HeadCtx, kind: MouthK, x: number, y: number) => {
  const { g, u } = H, w = H.ol * 0.72;
  const open = (ww: number, hh: number, flatTop: boolean, teeth: boolean, tongue = true) => {
    const pts: P2[] = flatTop ? [[x - ww / 2, y - hh * 0.22], ...ellPts(x, y - hh * 0.22, ww / 2, hh, 0, 180, 18)] : ellPts(x, y + hh * 0.15, ww / 2, hh / 2, 0, 360, 24);
    fillP(g, pts, MOUTH);
    clipTo(g, pts, () => {
      if (tongue) { g.beginPath(); g.ellipse(x + ww * 0.08, y + hh * (flatTop ? 0.85 : 0.6), ww * 0.32, hh * 0.38, 0, 0, Math.PI * 2); g.fillStyle = TONGUE; g.fill(); }
      if (teeth) { g.fillStyle = WHITE; g.fillRect(x - ww, y - hh, ww * 2, hh * (flatTop ? 0.55 : 0.62)); }
    });
    strokeP(g, pts, w, EGG_INK, true);
  };
  switch (kind) {
    case "line": case "closed": taperStroke(g, [[x - 5.5 * u, y + 0.2 * u], [x, y - 0.2 * u], [x + 5.5 * u, y + 0.3 * u]], 2.2 * u, 2.8 * u, 2.2 * u); break;
    case "flat": taperStroke(g, [[x - 6 * u, y + 0.8 * u], [x - 1 * u, y - 0.2 * u], [x + 5 * u, y - 0.6 * u]], 2.2 * u, 2.8 * u, 2 * u); break;
    case "frown": strokeP(g, ellPts(x, y + 3.6 * u, 5.4 * u, 3.6 * u, 205, 335, 12), 2.8 * u); break;
    case "smile": strokeP(g, ellPts(x, y - 3 * u, 7.5 * u, 4.6 * u, 25, 155, 14), 2.8 * u); break;
    case "smirk": strokeP(g, [[x - 6 * u, y + 0.6 * u], [x - 1 * u, y + 1.4 * u], [x + 4 * u, y + 0.2 * u], [x + 7 * u, y - 2.4 * u]], 2.8 * u); break;
    case "D": open(15 * u, 8.5 * u, true, false); break;
    case "grin": open(18 * u, 8 * u, true, true, false); break;
    case "mid": open(8 * u, 6 * u, false, false); break;
    case "open": open(10 * u, 9 * u, false, false); break;
    case "wide": open(14 * u, 9 * u, true, true); break;
    case "O": open(9.5 * u, 12 * u, false, false); break;
    case "o": case "oo": open(6 * u, 7 * u, false, false, false); break;
    case "teeth": case "panic": {
      const ww = (kind === "panic" ? 19 : 17) * u, hh = (kind === "panic" ? 9 : 6.5) * u, n = kind === "panic" ? 5 : 4;
      const pts: P2[] = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([x - ww / 2 + ww * t, y - hh / 2 + (kind === "panic" ? 1.2 * u * Math.sin(t * 9 + (H.o.v ?? 0)) : 0)]); }
      for (let i = 0; i <= 20; i++) { const t = 1 - i / 20; pts.push([x - ww / 2 + ww * t, y + hh / 2 + (kind === "panic" ? 1.2 * u * Math.sin(t * 7 + 2) : 0) - (kind === "panic" ? 1.6 * u * Math.sin(t * Math.PI) : 0)]); }
      fillP(g, pts, WHITE);
      clipTo(g, pts, () => {
        strokeP(g, [[x - ww, y], [x + ww, y]], 1.5 * u);
        for (let i = 1; i < n; i++) strokeP(g, [[x - ww / 2 + (ww * i) / n, y - hh], [x - ww / 2 + (ww * i) / n, y + hh]], 1.5 * u);
      });
      strokeP(g, pts, w, EGG_INK, true);
      break;
    }
    case "wavy": { const p: P2[] = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([x - 7 * u + 14 * u * t, y + 1.4 * u * Math.sin(t * Math.PI * 3)]); } strokeP(g, p, 2.6 * u); break; }
    case "puff": {
      taperStroke(g, [[x - 3.5 * u, y + 0.5 * u], [x, y - 0.3 * u], [x + 3.5 * u, y + 0.5 * u]], 2 * u, 2.8 * u, 2 * u);
      // cheek creases just inside the bulge
      for (const sd of [-1, 1]) strokeP(g, ellPts(x + sd * 16 * u, y - 4 * u, 4 * u, 5 * u, sd > 0 ? 300 : 140, sd > 0 ? 400 : 240, 8), 1.6 * u);
      break;
    }
    case "bleh": {
      const pts: P2[] = [[x - 8 * u, y + 1.5 * u], [x - 3 * u, y - 1.5 * u], [x + 2 * u, y + 0.5 * u], [x + 8 * u, y - 2 * u], [x + 6 * u, y + 4 * u], [x - 4 * u, y + 5 * u]];
      fillP(g, pts, MOUTH);
      const tg = ellPts(x + 1.5 * u, y + 6 * u, 3.6 * u, 4.6 * u, 0, 180, 12);
      fillP(g, tg, TONGUE); strokeP(g, tg, 1.6 * u);
      strokeP(g, pts, w, EGG_INK, true);
      break;
    }
  }
};

const brow = (H: HeadCtx, x: number, y: number, sd: number, dy: number, ang: number, col: string) => {
  const { g, u } = H, L = 7.6 * u, a = rad(ang) * -sd; // + ang: inner end (toward -sd... centre) down
  const c: P2 = [x, y + dy * u + (H.o.browDY ?? 0) * u];
  const p0 = rot([c[0] - L, c[1] + 0.6 * u], a, c), pm = rot([c[0], c[1] - 1.3 * u], a, c), p1 = rot([c[0] + L, c[1] + 0.6 * u], a, c);
  const pts = quadPts(p0, pm, p1, 10);
  const wk = 1.3 * H.ol;
  // thicker at the inner end
  if (sd > 0) taperStroke(g, pts, wk * 1.0, wk * 1.05, wk * 0.72, col); else taperStroke(g, pts, wk * 0.72, wk * 1.05, wk * 1.0, col);
};

const moustache = (H: HeadCtx, m: EggMoustache, x: number, y: number) => {
  const { g, u } = H, ol = H.ol * 0.6;
  if (m.kind === "curl") { // thin curly ink moustache
    for (const sd of [-1, 1]) taperStroke(g, [[x, y], [x + sd * 4 * u, y - 1.2 * u], [x + sd * 8 * u, y + 0.5 * u], [x + sd * 10 * u, y - 2 * u], [x + sd * 9 * u, y - 3.5 * u]], 2.8 * u, 2.6 * u, 1.4 * u, m.col === "ink" ? EGG_INK : m.col);
    return;
  }
  if (m.kind === "pencil") { for (const sd of [-1, 1]) taperStroke(g, [[x + sd * 1 * u, y], [x + sd * 8 * u, y + 0.6 * u]], 2.4 * u, 2.2 * u, 1.2 * u, m.col); return; }
  const big = m.kind === "big" ? 1.35 : m.kind === "walrus" ? 1.05 : 0.85;
  for (const sd of [-1, 1]) {
    const pts: P2[] = [];
    const W2 = 13 * u * big, D = (m.kind === "handlebar" ? 3 : 9) * u * big;
    // upper edge from centre out, lower lobed edge back
    pts.push([x + sd * 0.5 * u, y - 4.2 * u * big]);
    pts.push(...quadPts([x + sd * 0.5 * u, y - 4.2 * u * big], [x + sd * W2 * 0.55, y - 5.4 * u * big], [x + sd * W2, y + (m.kind === "handlebar" ? -5 * u : D * 0.4)], 8).slice(1));
    if (m.kind === "handlebar") pts.push([x + sd * (W2 + 4 * u), y - 9 * u], [x + sd * (W2 + 1.5 * u), y - 2 * u]);
    pts.push([x + sd * W2 * 0.92, y + D]);
    pts.push(...quadPts([x + sd * W2 * 0.92, y + D], [x + sd * W2 * 0.5, y + D * 0.45], [x + sd * 0.5 * u, y + 2.4 * u * big], 8).slice(1));
    shape(g, pts, m.col, ol);
    // two strand lines
    g.globalAlpha = 0.45; strokeP(g, quadPts([x + sd * 3 * u, y - 1 * u], [x + sd * W2 * 0.5, y - 0.5 * u * big], [x + sd * W2 * 0.82, y + D * 0.7], 6), 1.2 * u, shadeC(m.col, 0.55)); g.globalAlpha = 1;
  }
};

/** mutton chops / sideburn whiskers on both cheeks (outlined, bulging past the head outline) */
const chops = (H: HeadCtx, col: string, fx: number) => {
  const { g, u, W, HH } = H, ol = H.ol * 0.7;
  for (const sd of [-1, 1]) {
    const near = sd > 0 ? 1 : 0.86;
    const y0 = -0.02 * HH, y1 = 0.42 * HH;
    const pts: P2[] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) { const t = i / n, y = lerp(y0, y1, t), hw = headHalfAt(W, HH, y) + (H.f && sd > 0 ? 0.025 * W * Math.max(0, y) / (0.55 * HH) : 0); pts.push([sd * (hw + (1.5 + 5 * Math.sin(t * Math.PI * 0.85) ** 1.5) * u * near), y]); }
    pts.push([sd * 0.3 * W + fx * 0.3, 0.49 * HH], [sd * 0.22 * W + fx * 0.5, 0.42 * HH], [sd * 0.2 * W + fx * 0.6, 0.33 * HH], [sd * 0.27 * W + fx * 0.4, 0.27 * HH], [sd * 0.31 * W + fx * 0.2, 0.15 * HH], [sd * 0.37 * W, 0.05 * HH], [sd * 0.41 * W, -0.02 * HH]);
    shape(g, pts, col, ol);
    g.globalAlpha = 0.4;
    for (let k = 0; k < 3; k++) strokeP(g, quadPts([sd * (0.43 - k * 0.03) * W, 0.1 * HH + k * 0.07 * HH], [sd * (0.46 - k * 0.04) * W, 0.22 * HH + k * 0.07 * HH], [sd * (0.38 - k * 0.04) * W, 0.36 * HH + k * 0.04 * HH], 6), 1.3 * u, shadeC(col, 0.6));
    g.globalAlpha = 1;
  }
};

const beard = (H: HeadCtx, col: string, fx: number) => {
  const { g, u, W, HH } = H;
  // chin curtain: from the cheeks under the mouth, a bumpy hem below the jaw
  const pts: P2[] = [...quadPts([-0.36 * W + fx * 0.5, 0.16 * HH], [-0.3 * W + fx, 0.6 * HH], [fx, 0.76 * HH], 12), ...quadPts([fx, 0.76 * HH], [0.3 * W + fx, 0.6 * HH], [0.4 * W + fx * 0.5, 0.16 * HH], 12).slice(1),
    ...quadPts([0.4 * W + fx * 0.5, 0.16 * HH], [0.2 * W + fx, 0.36 * HH], [fx, 0.38 * HH], 8).slice(1), ...quadPts([fx, 0.38 * HH], [-0.2 * W + fx, 0.36 * HH], [-0.36 * W + fx * 0.5, 0.16 * HH], 8).slice(1)];
  for (let i = 1; i < 24; i++) { const k = i % 2 ? 1 : -1; const q = pts[i]; pts[i] = [q[0], q[1] + k * 1.2 * u]; }
  shape(g, pts, col, H.ol * 0.7);
  g.globalAlpha = 0.4; strokeP(g, [[fx - 0.05 * W, 0.5 * HH], [fx - 0.02 * W, 0.62 * HH]], 1.3 * u, shadeC(col, 0.6)); strokeP(g, [[fx + 0.08 * W, 0.5 * HH], [fx + 0.06 * W, 0.6 * HH]], 1.3 * u, shadeC(col, 0.6)); g.globalAlpha = 1;
};

/** hair inside the skull (drawn under the outline) */
const hairIn = (H: HeadCtx, pts: P2[]) => {
  const hr = H.s.hair; if (!hr || hr.kind === "none") return;
  const { g, W, HH, f } = H;
  clipTo(g, pts, () => {
    const col = hr.col, sides = f ? [-1] : [-1, 1];
    const crescent = (sd: number, th: number, yEnd: number) => {
      const q: P2[] = [], n = 16, y0 = -0.48 * HH;
      for (let i = 0; i <= n; i++) { const y = lerp(y0, yEnd, i / n); q.push([sd * (headHalfAt(W, HH, y) + 6), y]); }
      for (let i = n; i >= 0; i--) { const y = lerp(y0, yEnd, i / n), k = Math.sin((i / n) * Math.PI) ** 0.7; q.push([sd * (headHalfAt(W, HH, y) - th * W * k), y]); }
      fillP(g, q, col);
    };
    switch (hr.kind) {
      case "back": for (const sd of sides) crescent(sd, f ? 0.2 : 0.12, 0.12 * HH); if (f) crescent(1, 0.05, -0.02 * HH); break;
      case "side": for (const sd of [-1, 1]) crescent(sd, sd < 0 || !f ? 0.11 : 0.06, 0.05 * HH); break;
      case "curly": for (const sd of sides) { crescent(sd, 0.2, 0.18 * HH); for (let k = 0; k < 4; k++) disc(g, [sd * (W * 0.42 - k * 2), -0.3 * HH + k * 0.12 * HH], 0.07 * W, col); } break;
      case "bald": for (const sd of [-1, 1]) crescent(sd, 0.07, 0.05 * HH); break;
      case "bun": case "fringe": {
        const q: P2[] = [[-W, -HH], [W, -HH], [W, -0.28 * HH]];
        for (let i = 0; i <= 12; i++) { const t = i / 12, x = lerp(0.6 * W, -0.6 * W, t); q.push([x, -0.26 * HH + 0.06 * HH * Math.sin(t * Math.PI * 3) + (f ? -(0.06 * HH * (x / W)) : 0)]); }
        q.push([-W, -0.2 * HH]); fillP(g, q, col);
        for (const sd of sides) crescent(sd, 0.1, 0.0);
        break;
      }
      case "parted": {
        const q: P2[] = [[-W, -HH], [W, -HH], [W, -0.16 * HH]];
        const px = f ? 0.12 * W : -0.08 * W;
        for (let i = 0; i <= 16; i++) { const t = i / 16, x = lerp(0.6 * W, -0.6 * W, t); q.push([x, -0.27 * HH + 0.1 * HH * Math.abs((x - px) / W) - (Math.abs(x - px) < 0.04 * W ? 0.04 * HH : 0) + 0.05 * HH * Math.sin(t * 9)]); }
        q.push([-W, 0.05 * HH]); fillP(g, q, col);
        for (const sd of sides) crescent(sd, 0.12, 0.1 * HH);
        break;
      }
    }
  });
};

/** anime spiky hair: a crown of spikes over the top of the skull + a jagged fringe (drawn over the outline) */
const spikyHair = (H: HeadCtx) => {
  const { g, W, HH, u, f } = H, col = H.s.hair!.col, ol = H.ol, n = 7, q: P2[] = [];
  const lean = f ? 0.16 * W : 0.05 * W;
  for (let i = 0; i <= n * 2; i++) {
    const t = i / (2 * n), a = rad(188 + 164 * t), peak = i % 2 === 1;
    const R = peak ? 1.42 + 0.08 * Math.sin(i * 2.3) : 0.98;
    const k = Math.sin(t * Math.PI);
    q.push([Math.cos(a) * 0.52 * W * R + (peak ? lean * (0.4 + k) : 0), -0.05 * HH + Math.sin(a) * 0.5 * HH * R]);
  }
  for (let i = 0; i <= 8; i++) { const t = i / 8, x = lerp(0.5 * W, -0.5 * W, t); q.push([x + (f ? 0.04 * W : 0), -0.27 * HH + (i % 2 ? 0.11 * HH : 0) + 0.03 * HH * Math.abs(x / W)]); }
  shape(g, q, col, ol);
  const hi = mixC(col, "#ffffff", 0.35);
  g.globalAlpha = 0.6; taperStroke(g, [[-0.3 * W, -0.42 * HH], [-0.12 * W, -0.52 * HH], [0.1 * W, -0.5 * HH]], 1 * u, 3.4 * u, 1 * u, hi); g.globalAlpha = 1;
};

/** hats (head-local coords, drawn after the outline so they overlap it) */
const hatDraw = (H: HeadCtx) => {
  const h = H.s.hat; if (!h || h.kind === "none") return;
  const { g, u, W, HH, f } = H, ol = H.ol;
  const brimY = -0.45 * HH + 0.2 * HH, col = h.col, dk = shadeC(col, 0.72), band = h.band ?? shadeC(col, 0.5);
  g.save();
  g.translate(f ? 0.02 * W : 0, brimY); g.rotate(rad((h.tilt ?? 0) * (f ? 1 : 0.5)));
  const gloss = (pts: P2[], w: number) => { g.globalAlpha = 0.85; taperStroke(g, pts, w * 0.3, w, w * 0.25, "#fbf6ff"); g.globalAlpha = 1; };
  switch (h.kind) {
    case "tophat": {
      const ch = (h.h ?? 0.82) * HH, w0 = 0.6 * W, w1 = 0.68 * W;
      const crown: P2[] = [[-w0 / 2, 2 * u], ...quadPts([-w0 / 2, 2 * u], [-w1 / 2 - 0.02 * W, -ch * 0.55], [-w1 / 2, -ch], 10).slice(1),
        ...quadPts([-w1 / 2, -ch], [0, -ch - 2.2 * u], [w1 / 2, -ch], 8).slice(1), ...quadPts([w1 / 2, -ch], [w1 / 2 + 0.02 * W, -ch * 0.55], [w0 / 2, 2 * u], 10).slice(1)];
      shape(g, crown, col, ol);
      clipTo(g, crown, () => { fillP(g, [[-W, -0.2 * HH], [W, -0.2 * HH], [W, 3 * u], [-W, 3 * u]], band); strokeP(g, [[-W, -0.2 * HH], [W, -0.2 * HH]], ol * 0.6); });
      strokeP(g, crown, ol, EGG_INK, true);
      gloss([[-w0 * 0.22, -0.26 * HH], [-w0 * 0.26, -ch * 0.62], [-w1 * 0.26, -ch + 7 * u]], 4.2 * u);
      const brim: P2[] = [...quadPts([-0.54 * W, -5 * u], [0, 6 * u], [0.54 * W, -5 * u], 14), ...quadPts([0.54 * W, -5 * u], [0.56 * W, 2 * u], [0.46 * W, 6 * u], 4).slice(1),
        ...quadPts([0.46 * W, 6 * u], [0, 12 * u], [-0.46 * W, 6 * u], 14).slice(1), ...quadPts([-0.46 * W, 6 * u], [-0.56 * W, 2 * u], [-0.54 * W, -5 * u], 4).slice(1)];
      shape(g, brim, col, ol);
      gloss([[-0.32 * W, 4 * u], [-0.12 * W, 7.4 * u], [0.06 * W, 7.6 * u]], 2.4 * u);
      break;
    }
    case "bowler": {
      const dh = (h.h ?? 0.44) * HH;
      const dome: P2[] = [[-0.4 * W, 2 * u], ...ellPts(0, 2 * u, 0.4 * W, dh, 180, 360, 26).slice(1)];
      shape(g, dome, col, ol);
      clipTo(g, dome, () => { fillP(g, [[-W, -0.08 * HH], [W, -0.08 * HH], [W, 4 * u], [-W, 4 * u]], band); });
      strokeP(g, dome, ol, EGG_INK, true);
      gloss(ellPts(0, 2 * u, 0.3 * W, dh * 0.76, 205, 262, 10), 4 * u);
      const brim: P2[] = [...quadPts([-0.55 * W, -7 * u], [0, 8 * u], [0.55 * W, -7 * u], 14), ...ellPts(0.55 * W, -1 * u, 4.5 * u, 6 * u, 270, 450, 8).slice(1),
        ...quadPts([0.53 * W, 5 * u], [0, 16 * u], [-0.53 * W, 5 * u], 14).slice(1), ...ellPts(-0.55 * W, -1 * u, 4.5 * u, 6 * u, 90, 270, 8).slice(1)];
      shape(g, brim, col, ol);
      gloss([[-0.34 * W, 6 * u], [-0.12 * W, 10 * u], [0.04 * W, 10.4 * u]], 2.2 * u);
      break;
    }
    case "flatcap": case "cap": {
      const sc = h.kind === "cap" ? 0.92 : 1;
      const top: P2[] = [[-0.5 * W * sc, 4 * u], ...quadPts([-0.5 * W * sc, 4 * u], [-0.46 * W * sc, -0.3 * HH * sc], [0.02 * W, -0.36 * HH * sc], 10).slice(1),
        ...quadPts([0.02 * W, -0.36 * HH * sc], [0.5 * W * sc, -0.3 * HH * sc], [0.56 * W * sc, 2 * u], 10).slice(1)];
      shape(g, top, col, ol);
      if (h.stripes) clipTo(g, top, () => { for (let k = -6; k <= 6; k++) strokeP(g, quadPts([k * 0.08 * W, 6 * u], [k * 0.06 * W + 0.02 * W, -0.18 * HH], [k * 0.03 * W + 0.02 * W, -0.4 * HH], 6), 2.2 * u, h.stripes!); });
      strokeP(g, top, ol, EGG_INK, true);
      disc(g, [0.02 * W, -0.34 * HH * sc], 3 * u, EGG_INK);
      // peak toward the facing side (or centred)
      const px = f ? 0.2 * W : 0;
      const peak: P2[] = [...quadPts([px - 0.36 * W, 2 * u], [px + 0.06 * W, 9 * u], [px + 0.48 * W * (f ? 1.05 : 0.8), 0], 12), ...quadPts([px + 0.48 * W * (f ? 1.05 : 0.8), 0], [px + 0.08 * W, 15 * u], [px - 0.36 * W, 2 * u], 12).slice(1)];
      shape(g, peak, dk, ol);
      gloss([[-0.32 * W, -0.12 * HH], [-0.2 * W, -0.26 * HH], [-0.05 * W, -0.31 * HH]], 3.2 * u);
      break;
    }
    case "crown": { // a gold king's crown: band + 5 points with ball tips, red jewels
      const bw = 0.42 * W, bh = 0.13 * HH, ph = 0.3 * HH, q: P2[] = [[-bw, 4 * u]];
      for (let i = 0; i <= 8; i++) { const x = lerp(-bw, bw, i / 8); q.push([x, i % 2 === 0 ? -bh - ph : -bh]); }
      q.push([bw, 4 * u]);
      shape(g, q, col, ol);
      clipTo(g, q, () => { fillP(g, [[-W, -bh + 2 * u], [W, -bh + 2 * u], [W, 6 * u], [-W, 6 * u]], band); });
      strokeP(g, q, ol, EGG_INK, true);
      for (let i = 0; i <= 8; i += 2) { const x = lerp(-bw, bw, i / 8); disc(g, [x, -bh - ph - 1 * u], 4.2 * u, EGG_INK); disc(g, [x, -bh - ph - 1 * u], 3 * u, col); }
      for (const x of [-0.22 * W, 0, 0.22 * W]) { disc(g, [x, -bh * 0.35], 4.2 * u, EGG_INK); disc(g, [x, -bh * 0.35], 3 * u, x === 0 ? "#d02a3a" : "#2a8ad0"); }
      gloss([[-0.3 * W, -bh - ph * 0.3], [-0.26 * W, -bh - ph * 0.8]], 3 * u);
      break;
    }
    case "boater": {
      const ch = 0.24 * HH;
      const crown: P2[] = [[-0.34 * W, 2 * u], [-0.33 * W, -ch], ...quadPts([-0.33 * W, -ch], [0, -ch - 3 * u], [0.33 * W, -ch], 8).slice(1), [0.34 * W, 2 * u]];
      shape(g, crown, col, ol);
      clipTo(g, crown, () => { fillP(g, [[-W, -0.1 * HH], [W, -0.1 * HH], [W, 4 * u], [-W, 4 * u]], band); for (let k = 0; k < 3; k++) strokeP(g, [[-W, -0.14 * HH - k * 3.4 * u], [W, -0.14 * HH - k * 3.4 * u]], 0.9 * u, shadeC(col, 0.78)); });
      strokeP(g, crown, ol, EGG_INK, true);
      const brim: P2[] = [...ellPts(0, 2 * u, 0.66 * W, 0.08 * HH, 180, 360, 20), ...ellPts(0, 2 * u, 0.66 * W, 0.1 * HH, 0, 180, 20)];
      shape(g, brim, col, ol);
      clipTo(g, brim, () => { for (let k = 1; k < 4; k++) strokeP(g, ellPts(0, 2 * u, 0.66 * W - k * 6 * u, 0.09 * HH - k * 1.6 * u, 0, 360, 30), 0.9 * u, shadeC(col, 0.78)); });
      strokeP(g, brim, ol, EGG_INK, true);
      break;
    }
    case "bonnet": {
      // front brim over the forehead (the hood is drawn behind the head), ribbon bow under the chin
      const by = 0.45 * HH - 0.2 * HH; // undo brimY offset: work from the widest row
      const brim: P2[] = [...ellPts(0, by - 0.02 * HH, 0.56 * W, 0.42 * HH, 192, 348, 22), ...ellPts(0, by + 0.04 * HH, 0.5 * W, 0.3 * HH, 340, 200, 22)];
      shape(g, brim, col, ol);
      clipTo(g, brim, () => strokeP(g, ellPts(0, by + 0.04 * HH, 0.5 * W, 0.3 * HH, 200, 340, 20), 6 * u, h.band ?? shadeC(col, 0.8)));
      strokeP(g, brim, ol, EGG_INK, true);
      gloss(ellPts(0, by - 0.02 * HH, 0.48 * W, 0.36 * HH, 215, 255, 8), 3 * u);
      const cy = by + 0.6 * HH, rb = h.band ?? "#f4e6f2";
      for (const sd of [-1, 1]) { strokeP(g, [[sd * 0.47 * W, by + 0.25 * HH], [sd * 0.05 * W, cy]], 3 * u + ol, EGG_INK); strokeP(g, [[sd * 0.47 * W, by + 0.25 * HH], [sd * 0.05 * W, cy]], 3 * u, rb);
        shape(g, [[0, cy], [sd * 10 * u, cy - 5 * u], [sd * 10 * u, cy + 5 * u]], rb, ol * 0.5); }
      break;
    }
  }
  g.restore();
};

/** the whole head at (hx, hy) rotated hTilt: skull, rim shade, hair, gag wipes, face, whiskers, mask, outline, hat, extras */
const drawHead = (g: G, s: EggSpec, o: EggPose, hx: number, hy: number, W: number, HH: number, hTilt: number, f: number) => {
  const u = W / 100, ol = 3.7 * u, expr = o.expr ?? "neutral", fd = EGG_FACES[expr] ?? EGG_FACES.neutral;
  const H: HeadCtx = { g, s, o, W, HH, u, ol, f, fd, seed: s.seed, tick: o.tick ?? 0 };
  const puff = (fd.puff ?? 0) * (o.v === 2 ? 1.12 : o.v === 1 ? 0.92 : 1);
  g.save();
  g.translate(hx, hy); g.rotate(rad(hTilt + (fd.tilt ?? 0)));
  const stretch = (fd.stretch ?? 1);
  const pts = skull(W, HH, puff, f, stretch);
  // whiskers behind the head edge? (drawn after the outline instead)
  if (s.hat?.kind === "bonnet") { // hood behind the head
    const bx = f ? -0.1 * W : 0;
    const hood = ellPts(bx, -0.04 * HH, 0.6 * W, 0.62 * HH, 0, 360, 36);
    shape(g, hood, s.hat.col, ol);
    clipTo(g, hood, () => { for (let k = 1; k < 4; k++) strokeP(g, ellPts(bx, -0.04 * HH, 0.6 * W - k * 7 * u, 0.62 * HH - k * 7 * u, 0, 360, 30), 1.2 * u, shadeC(s.hat!.col, 0.82), true); });
    strokeP(g, hood, ol, EGG_INK, true);
  }
  fillP(g, pts, s.skin ?? EGG_SKIN);
  // faint rim shade: outer ~8 % of the radius ~9 % darker, biased to the bottom and the back
  clipTo(g, pts, () => {
    g.save(); g.translate(f ? 0.035 * W : 0, -0.05 * HH); g.scale(1, (HH / W) * stretch);
    const R = W / 2;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.08);
    gr.addColorStop(0, "rgba(120,70,110,0)"); gr.addColorStop(0.8, "rgba(120,70,110,0)"); gr.addColorStop(0.93, "rgba(120,70,110,0.09)"); gr.addColorStop(1, "rgba(120,70,110,0.16)");
    g.fillStyle = gr; g.fillRect(-W, -W * 1.5, 2 * W, 3 * W); g.restore();
  });
  hairIn(H, pts);
  // gag (green) / anger (purple) wipe from the chin up, wavy edge
  const wipe = (amt: number, col: string, ph: number) => {
    if (amt <= 0.001) return;
    clipTo(g, pts, () => {
      const top = 0.55 * HH * stretch - amt * HH * 1.08, q: P2[] = [];
      for (let i = 0; i <= 24; i++) { const x = -W + (2 * W * i) / 24; q.push([x, top + 2.4 * u * Math.sin(x / (9 * u) + ph)]); }
      q.push([W, HH], [-W, HH]);
      g.globalAlpha = 0.92; fillP(g, q, col); g.globalAlpha = 1;
      // a lighter band just under the wave crest
      g.globalAlpha = 0.25; strokeP(g, q.slice(0, 25).map(([x, y]) => [x, y + 3 * u] as P2), 2.4 * u, "#ffffff"); g.globalAlpha = 1;
    });
  };
  wipe(o.gag ?? fd.gag ?? 0, GAG, H.tick * 0.35);
  wipe(o.anger ?? 0, ANGER, H.tick * 0.3 + 1);
  // ---- face
  const fx = f ? 7 * u : 0;
  const eyeY = 3 * u + (o.lookY ?? 0) * 0.6 * u, browY = eyeY - 11.5 * u, mouthY = eyeY + 20.5 * u * stretch;
  const ex: [number, number] = f ? [fx - 11 * u, fx + 13.5 * u] : [-12 * u, 12 * u];
  const blink = o.blink ?? 0;
  const browCol = s.face?.brow ?? EGG_INK;
  for (const i of [0, 1]) {
    const sd = i ? 1 : -1;
    eye(H, fd.eye[i], ex[i], eyeY, sd, blink);
    const [dy, ang] = fd.brow[i];
    brow(H, ex[i] + sd * 0.5 * u, browY, sd, dy - (fd.eye[i] === "ring" ? 2 : 0), ang, browCol);
    if (s.face?.lashes && fd.eye[i] !== "ring") strokeP(g, [[ex[i] + sd * 2.6 * u, eyeY - 3.4 * u], [ex[i] + sd * 5 * u, eyeY - 5.2 * u]], 1.6 * u);
  }
  if (s.face?.specs) {
    for (const i of [0, 1]) strokeP(g, ellPts(ex[i], eyeY, 7.6 * u, 7.2 * u, 0, 360, 24), 1.5 * u, EGG_INK, true);
    strokeP(g, [[ex[0] + 7.6 * u, eyeY - 1 * u], [ex[1] - 7.6 * u, eyeY - 1 * u]], 1.5 * u);
    strokeP(g, [[ex[0] - 7.6 * u, eyeY - 1 * u], [ex[0] - 13 * u, eyeY - 3 * u]], 1.3 * u);
    g.globalAlpha = 0.6; strokeP(g, [[ex[1] - 3 * u, eyeY - 4.6 * u], [ex[1] + 0.6 * u, eyeY - 5.4 * u]], 1.4 * u, WHITE); g.globalAlpha = 1;
  }
  if ((fd.blush || s.face?.blush) && !(o.gag ?? fd.gag) && !o.anger) { g.globalAlpha = 0.35; for (const i of [0, 1]) { g.beginPath(); g.ellipse(ex[i] + (i ? 2 : -2) * u, eyeY + 9 * u, 4.6 * u, 2.6 * u, 0, 0, 7); g.fillStyle = "#f08a9a"; g.fill(); } g.globalAlpha = 1; }
  if (s.face?.freckles) for (const i of [0, 1]) for (let k = 0; k < 3; k++) disc(g, [ex[i] + (k - 1) * 2.6 * u, eyeY + 8.5 * u + (k % 2) * 1.2 * u], 0.8 * u, "#d08a6a");
  if (s.face?.mark) { const mx = ex[0] - 1 * u, my = browY - 7 * u, k = 1.5; g.globalAlpha = 0.9; fillP(g, [[mx - 5 * k * u, my + 3 * k * u], [mx - 2 * k * u, my - 4 * k * u], [mx, my - 1 * k * u], [mx + 2.5 * k * u, my - 6 * k * u], [mx + 5 * k * u, my + 2 * k * u], [mx + 1 * k * u, my + 4 * k * u]], s.face.mark); g.globalAlpha = 1; }
  if (s.face?.old) for (const i of [0, 1]) strokeP(g, ellPts(ex[i] + (i ? 1 : -1) * 5 * u, eyeY + 2 * u, 3 * u, 2.6 * u, i ? -40 : 140, i ? 40 : 220, 6), 1.2 * u);
  if (fd.wrinkle) for (const k of [0, 1]) strokeP(g, [[fx - 2.5 * u, eyeY - 3 * u + k * 2.6 * u], [fx + 1.6 * u, eyeY - 2 * u + k * 2.6 * u]], 1.4 * u);
  const masked = !!o.mask;
  let mk: MouthK = fd.mouth;
  if (fd.alt && o.v !== undefined) mk = fd.alt[o.v % fd.alt.length];
  if (o.mouth) mk = o.mouth;
  const mx = fx + (f ? 1 * u : 0);
  if (!masked) {
    const mo = s.face?.moustache, bigM = mo && (mo.kind === "big" || mo.kind === "walrus");
    const openM = ["D", "grin", "O", "o", "oo", "teeth", "panic", "open", "wide", "mid", "bleh"].includes(mk);
    const my = mouthY + (bigM ? 4 * u : 0);
    if (!(bigM && openM)) mouth(H, mk, mx, my);
    if (s.face?.beard) beard(H, s.face.beard, fx * 0.8);
    if (mo) moustache(H, mo, mx, mouthY - 5.5 * u);
    if (bigM && openM) mouth(H, mk, mx, my + 2 * u); // open mouths show below a big moustache
  }
  // ---- outline (wobbly ink ring) and whiskers / mask over it
  inkLoop(g, pts, ol, s.seed);
  if (s.face?.chops) chops(H, s.face.chops, fx);
  if (masked) {
    const mc = typeof o.mask === "string" ? o.mask : "#f4f0e6";
    const ytop = eyeY + 9 * u;
    const q: P2[] = [];
    for (let i = 0; i <= 14; i++) { const y = lerp(ytop, 0.47 * HH, i / 14); q.push([headHalfAt(W, HH, y) + (f ? 0.025 * W * Math.max(0, y) / (0.55 * HH) : 0) + 2 * u, y]); }
    q.push([fx + 0.04 * W, 0.68 * HH]);
    for (let i = 14; i >= 0; i--) { const y = lerp(ytop, 0.47 * HH, i / 14); q.push([-headHalfAt(W, HH, y) - 2 * u, y]); }
    // top edge sags over the nose bridge
    shape(g, q, mc, ol * 0.75);
    if (typeof o.mask !== "string") clipTo(g, q, () => { g.globalAlpha = 0.55; for (let k = -6; k <= 6; k++) { strokeP(g, [[k * 6 * u, ytop - 5 * u], [k * 6 * u + 4 * u, 0.8 * HH]], 1.4 * u, "#6f93c8"); } for (let k = 0; k < 6; k++) strokeP(g, [[-W, ytop + k * 5.5 * u], [W, ytop + k * 5.5 * u + 2 * u]], 1.4 * u, "#6f93c8"); g.globalAlpha = 1; });
    strokeP(g, q, ol * 0.75, EGG_INK, true);
    // knot on the back side
    const kx = -headHalfAt(W, HH, ytop + 4 * u) - 2 * u;
    shape(g, [[kx, ytop + 2 * u], [kx - 9 * u, ytop - 3 * u], [kx - 7 * u, ytop + 6 * u]], mc, ol * 0.6);
    shape(g, [[kx, ytop + 5 * u], [kx - 8 * u, ytop + 14 * u], [kx - 2 * u, ytop + 13 * u]], mc, ol * 0.6);
    if (s.face?.moustache) { /* hidden */ }
  }
  if (s.hair?.kind === "spiky") spikyHair(H);
  hatDraw(H);
  // ---- extras
  const sweat = o.sweat ?? fd.sweat ?? 0;
  for (let k = 0; k < Math.round(sweat); k++) {
    const sx = (k ? -1 : 1) * (0.33 * W) + (f && !k ? 0.04 * W : 0), sy = -0.12 * HH + k * 0.08 * HH + ((H.tick + k * 7) % 12) * 0.4 * u;
    const drop: P2[] = [[sx, sy - 8 * u], ...ellPts(sx, sy, 4.4 * u, 4.6 * u, -10, 190, 14).map(([x, y]) => [x, y] as P2)];
    shape(g, drop, SWEAT, 1.6 * u); g.globalAlpha = 0.8; disc(g, [sx - 1.4 * u, sy - 0.6 * u], 1.1 * u, WHITE); g.globalAlpha = 1;
  }
  if (o.tears ?? fd.tears) for (const i of [0, 1]) { const tx = ex[i] + (i ? 2 : -2) * u; const q: P2[] = [[tx - 2 * u, eyeY + 5 * u], [tx + 2 * u, eyeY + 5 * u], [tx + 2.6 * u, eyeY + 15 * u + (H.tick % 6) * u], [tx - 2.6 * u, eyeY + 15 * u + (H.tick % 6) * u]]; shape(g, q, SWEAT, 1.3 * u); }
  g.restore();
  // steam puffs (anger) and stink lines are drawn upright, not tilted
  const steam = o.steam ?? 0;
  if (steam > 0) for (const sd of [-1, 1]) {
    const k = ((H.tick * 0.11 + (sd > 0 ? 0.5 : 0)) % 1), sc = (0.7 + 0.5 * k) * steam;
    const c: P2 = [hx + sd * (0.52 * W + 6 * u * k), hy - 0.38 * HH - 14 * u * k];
    puffCloud(g, c, 9 * u * sc, u, H.seed + (sd > 0 ? 3 : 0));
  }
  const stink = o.stink ?? 0;
  if (stink > 0) stinkLines(g, [hx, hy - 0.5 * HH], W * 0.9, 0.55 * HH, u, H.tick, stink, s.seed);
};

export const puffCloud = (g: G, c: P2, r: number, u: number, seed = 0) => {
  const lobes: [number, number, number][] = [[-0.9, 0.2, 0.7], [0, -0.2, 1], [0.9, 0.15, 0.75], [0.35, 0.55, 0.6], [-0.4, 0.55, 0.6]];
  g.beginPath(); for (const [x, y, k] of lobes) { g.moveTo(c[0] + x * r + k * r, c[1] + y * r); g.arc(c[0] + x * r, c[1] + y * r, k * r, 0, Math.PI * 2); }
  g.lineWidth = 2.6 * u * 2; g.strokeStyle = EGG_INK; g.stroke();
  g.fillStyle = "#fbf8fb"; g.fill();
  g.globalAlpha = 0.5; disc(g, [c[0] + 0.2 * r, c[1] + 0.35 * r], 0.5 * r, "#d9d0e0"); g.globalAlpha = 1;
  void seed;
};
/** outlined 2D stink ribbons rising from a base point (pale green, wavy, animated by tick) */
export const stinkLines = (g: G, base: P2, spread: number, height: number, u: number, tick: number, amt: number, seed = 0, col = STINKC) => {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const x0 = base[0] + (i - 1) * spread * 0.32, ph = tick * 0.28 + i * 2.1 + seed;
    const hh = height * (0.75 + 0.25 * Math.sin(i * 1.7 + seed)) * amt;
    const pts: P2[] = [];
    for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push([x0 + 8 * u * Math.sin(t * 6 + ph) * (0.4 + t), base[1] - t * hh]); }
    const L: P2[] = [], R: P2[] = [];
    pts.forEach(([x, y], k) => { const t = k / 14, w = 6.2 * u * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)); L.push([x - w, y]); R.push([x + w, y]); });
    const poly = [...L, ...R.reverse()];
    g.globalAlpha = Math.min(1, amt * 1.4);
    fillP(g, poly, col); strokeP(g, poly, 1.8 * u, EGG_INK, true);
    g.globalAlpha = 1;
  }
};

// ---------------------------------------------------------------- body
const drawLimb = (g: G, a: P2, j: P2 | null, b: P2, w: number, col = EGG_INK) => {
  if (!j) { strokeP(g, [a, b], w, col); return; }
  strokeP(g, quadPts(a, j, b, 18), w, col);
};
/** rolled shirt sleeve over the upper arm: drawn BEFORE the bean so it grows out of the body, the ink arm comes after */
const drawSleeve = (g: G, r: Rig, i: number, s: EggSpec) => {
  if (!s.body.sleeves) return;
  const S = r.sh[i], Hd = r.hd[i], el = joint(S, Hd, r.armL, r.hint[i]), pts = quadPts(S, el, Hd, 18);
  const k = Math.round(pts.length * 0.34), sl = pts.slice(0, k + 1), w = r.limb * 1.8;
  strokeP(g, sl, w + 2 * r.ol, EGG_INK); strokeP(g, sl, w, s.body.sleeves);
  const c = pts[k], d = sub(pts[k], pts[k - 2]), dl = len(d) || 1, t: P2 = [d[0] / dl, d[1] / dl], nn: P2 = [t[1], -t[0]];
  // roll line across the cuff
  strokeP(g, [[c[0] - t[0] * r.limb * 0.5 + nn[0] * w * 0.48, c[1] - t[1] * r.limb * 0.5 + nn[1] * w * 0.48], [c[0] - t[0] * r.limb * 0.5 - nn[0] * w * 0.48, c[1] - t[1] * r.limb * 0.5 - nn[1] * w * 0.48]], r.ol * 0.5, shadeC(s.body.sleeves, 0.7));
};
const drawArm = (g: G, r: Rig, i: number, s: EggSpec) => {
  const S = r.sh[i], Hd = r.hd[i];
  const el = joint(S, Hd, r.armL, r.hint[i]);
  const pts = quadPts(S, el, Hd, 18);
  if (s.body.sleeves) strokeP(g, pts.slice(Math.round(pts.length * 0.34) - 1), r.limb, EGG_INK);
  else strokeP(g, pts, r.limb, EGG_INK);
  disc(g, Hd, r.hand, EGG_INK);
  if (r.mode === "point" && i === 1) { const d = sub(Hd, el), dl = len(d) || 1; strokeP(g, [Hd, [Hd[0] + (d[0] / dl) * r.hand * 1.9, Hd[1] + (d[1] / dl) * r.hand * 1.9]], r.limb * 0.55); }
};
const drawLegs = (g: G, r: Rig, s: EggSpec) => {
  for (const i of [0, 1]) {
    const k = r.knee[i];
    if (r.legL === 0 && k) strokeP(g, [r.hip[i], k, r.ank[i]], r.limb); // bent polyline (sit / jump)
    else drawLimb(g, r.hip[i], k, r.ank[i], r.limb);
    // foot: small ink shoe pointing to the facing side (outward when front-on)
    const dir = r.f ? 1 : i ? 0.6 : -0.6;
    const c: P2 = [r.ank[i][0] + dir * 3.2 * r.u, r.ank[i][1] + 0.6 * r.u];
    g.beginPath(); g.ellipse(c[0], c[1], 7.6 * r.u, 4.6 * r.u, dir * 0.08, 0, Math.PI * 2); g.fillStyle = s.shoes ?? EGG_INK; g.fill();
    if (s.shoes) { g.lineWidth = r.ol * 0.7; g.strokeStyle = EGG_INK; g.stroke(); }
  }
};

const drawBean = (g: G, r: Rig, s: EggSpec, o: EggPose) => {
  const B = s.body, u = r.u, h = r.beanBot - r.beanTop, top = r.beanTop;
  const pts = beanPts(r);
  const x0 = r.cx + (r.f ? 0.12 * r.wMax : 0); // front line
  const Y = (t: number) => top + t * h;
  fillP(g, pts, B.col);
  clipTo(g, pts, () => {
    if (B.lower) fillP(g, [[0, Y(1 - (B.lowerK ?? 0.2))], [600, Y(1 - (B.lowerK ?? 0.2)) - (r.f ? 4 * u : 0)], [600, 1000], [0, 1000]], B.lower);
    if (B.checks) { const c = 8.5 * u; for (let iy = 0; iy * c < h + c; iy++) for (let ix = -40; ix < 40; ix++) { if ((ix + iy) % 2) continue; const x = r.cx + ix * c, y = top + iy * c; fillP(g, [[x, y], [x + c, y], [x + c, y + c], [x, y + c]], B.checks[(ix + iy) % 4 === 0 ? 0 : 1]); } }
    if (B.stripes) for (let k = 0; k < 9; k++) { const y = Y(0.08 + k * 0.105); fillP(g, [[0, y], [600, y - (r.f ? 3 * u : 0)], [600, y + 3.6 * u], [0, y + 3.6 * u]], B.stripes); }
    if (B.waistcoat) {
      const wc: P2[] = [[x0 - 0.27 * r.wMax, Y(0.08)], [x0 - 0.25 * r.wMax, Y(0.8)], [x0, Y(0.9)], [x0 + 0.25 * r.wMax, Y(0.8)], [x0 + 0.27 * r.wMax, Y(0.08)]];
      fillP(g, wc, B.waistcoat); strokeP(g, wc.slice(0, 3), 1.6 * u, shadeC(B.waistcoat, 0.7)); strokeP(g, wc.slice(2), 1.6 * u, shadeC(B.waistcoat, 0.7));
      // coat front edges
      strokeP(g, [[x0 - 0.27 * r.wMax, Y(0.08)], [x0 - 0.25 * r.wMax, Y(1)]], r.ol * 0.55); strokeP(g, [[x0 + 0.27 * r.wMax, Y(0.08)], [x0 + 0.25 * r.wMax, Y(1)]], r.ol * 0.55);
    }
    if (B.braces) for (const sd of [-1, 1]) { const bx = x0 + sd * 0.2 * r.wMax; fillP(g, [[bx - 2.2 * u, Y(0)], [bx + 2.2 * u, Y(0)], [bx + 2.2 * u + sd * u, Y(1)], [bx - 2.2 * u + sd * u, Y(1)]], B.braces); strokeP(g, [[bx - 2.2 * u, Y(0)], [bx - 2.2 * u + sd * u, Y(1)]], 0.8 * u, shadeC(B.braces, 0.6)); strokeP(g, [[bx + 2.2 * u, Y(0)], [bx + 2.2 * u + sd * u, Y(1)]], 0.8 * u, shadeC(B.braces, 0.6)); }
    // shirt V + lapels
    if (B.shirt) {
      const v: P2[] = [[x0 - 0.17 * r.wMax, Y(0)], [x0, Y(B.waistcoat ? 0.3 : 0.38)], [x0 + 0.17 * r.wMax, Y(0)]];
      fillP(g, v, B.shirt); strokeP(g, v, 1.4 * u, shadeC(B.shirt, 0.8));
      if (B.lapels) for (const sd of [-1, 1]) { const lp: P2[] = [[x0 + sd * 0.17 * r.wMax, Y(0)], [x0 + sd * 0.03 * r.wMax, Y(B.waistcoat ? 0.27 : 0.34)], [x0 + sd * 0.3 * r.wMax, Y(0.26)], [x0 + sd * 0.29 * r.wMax, Y(0.1)]]; fillP(g, lp, shadeC(B.col, 0.78)); strokeP(g, lp, r.ol * 0.5, EGG_INK, true); }
    }
    if (B.apron) {
      const ap: P2[] = [[x0 - 0.3 * r.wMax, Y(0.28)], [x0 + 0.3 * r.wMax, Y(0.28)], [x0 + 0.42 * r.wMax, Y(1.2)], [x0 - 0.42 * r.wMax, Y(1.2)]];
      fillP(g, ap, B.apron); strokeP(g, ap, r.ol * 0.6, EGG_INK, true);
      strokeP(g, [[x0 - 0.3 * r.wMax, Y(0.3)], [r.cx - r.bw(0.2), Y(0.12)]], 1.6 * u, shadeC(B.apron, 0.75)); strokeP(g, [[x0 + 0.3 * r.wMax, Y(0.3)], [r.cx + r.bw(0.2), Y(0.12)]], 1.6 * u, shadeC(B.apron, 0.75));
      strokeP(g, [[x0 - 0.36 * r.wMax, Y(0.62)], [x0 + 0.36 * r.wMax, Y(0.62)]], 1.4 * u, shadeC(B.apron, 0.8));
      if (B.pocket) { const pk: P2[] = [[x0 - 0.14 * r.wMax, Y(0.66)], [x0 + 0.14 * r.wMax, Y(0.66)], [x0 + 0.13 * r.wMax, Y(0.84)], [x0 - 0.13 * r.wMax, Y(0.84)]]; strokeP(g, pk, 1.4 * u, shadeC(B.apron, 0.7), true); }
    } else if (B.pocket) {
      const pk: P2[] = [[x0 - 0.36 * r.wMax, Y(0.5)], [x0 - 0.18 * r.wMax, Y(0.5)], [x0 - 0.185 * r.wMax, Y(0.66)], [x0 - 0.355 * r.wMax, Y(0.66)]];
      fillP(g, pk, shadeC(B.col, 1.12)); strokeP(g, pk, 1.4 * u, shadeC(B.col, 0.7), true);
    }
    if (B.patch) { const pt: P2[] = [[x0 + 0.12 * r.wMax, Y(0.55)], [x0 + 0.3 * r.wMax, Y(0.53)], [x0 + 0.31 * r.wMax, Y(0.7)], [x0 + 0.13 * r.wMax, Y(0.71)]]; fillP(g, pt, B.patch); strokeP(g, pt, 1.2 * u, shadeC(B.patch, 0.6), true); }
    if (B.shawl) { const sw: P2[] = [[0, Y(-0.1)], [600, Y(-0.1)], [600, Y(0.3)], [x0 + 0.1 * r.wMax, Y(0.5)], [x0, Y(0.56)], [x0 - 0.1 * r.wMax, Y(0.5)], [0, Y(0.3)]]; fillP(g, sw, B.shawl); strokeP(g, sw.slice(2, 7), r.ol * 0.55); }
    // buttons (front column)
    if (B.buttons) { const n = B.waistcoat ? 4 : 3; for (let k = 0; k < n; k++) { const q: P2 = [x0 + (B.waistcoat ? 0 : 0.02 * r.wMax), Y((B.waistcoat ? 0.36 : 0.42) + k * (B.waistcoat ? 0.12 : 0.15))]; disc(g, q, 2.6 * u, EGG_INK); disc(g, q, 1.8 * u, B.buttons); } }
    if (B.chain) { // watch chain: a sagging dotted arc from the middle button to the pocket, with a fob
      const a: P2 = [x0, Y(0.5)], b: P2 = [x0 + 0.26 * r.wMax, Y(0.5)], m: P2 = [x0 + 0.13 * r.wMax, Y(0.6)];
      const c = quadPts(a, m, b, 10); for (const q of c) { disc(g, q, 1.7 * u, EGG_INK); disc(g, q, 1.2 * u, B.chain); }
      disc(g, [b[0] + 1 * u, b[1] + 1 * u], 3.2 * u, EGG_INK); disc(g, [b[0] + 1 * u, b[1] + 1 * u], 2.4 * u, B.chain);
    }
    // inner edge band: ~15 % darker, ~4 % of head W
    strokeP(g, pts, 2 * 4.2 * u, B.band ?? shadeC(B.col, 0.85), true);
    if (B.lower) { g.save(); g.beginPath(); g.rect(0, Y(1 - (B.lowerK ?? 0.2)), 600, 1000); g.clip(); strokeP(g, pts, 2 * 4.2 * u, shadeC(B.lower, 0.8), true); g.restore(); }
  });
  // neckwear over the bean top (under the chin)
  if (B.collar) for (const sd of [-1, 1]) shape(g, [[x0, Y(0.06)], [x0 + sd * 0.16 * r.wMax, Y(0.01)], [x0 + sd * 0.1 * r.wMax, Y(0.15)]], B.collar, r.ol * 0.5);
  if (B.tie) {
    const t = B.tie, c: P2 = [x0, Y(0.11)];
    if (t.kind === "bow") { for (const sd of [-1, 1]) shape(g, [c, [c[0] + sd * 8 * u, c[1] - 4.5 * u], [c[0] + sd * 8 * u, c[1] + 4.5 * u]], t.col, r.ol * 0.5); disc(g, c, 2.8 * u, EGG_INK); disc(g, c, 2 * u, t.col); }
    else if (t.kind === "cravat") shape(g, [[c[0] - 6 * u, c[1] - 3 * u], [c[0] + 6 * u, c[1] - 3 * u], [c[0] + 4.6 * u, c[1] + 8 * u], [c[0], c[1] + 14 * u], [c[0] - 4.6 * u, c[1] + 8 * u]], t.col, r.ol * 0.5);
    else { const kq: P2[] = [[c[0] - 11 * u, c[1] - 4 * u], [c[0] + 11 * u, c[1] - 4 * u], [c[0] + 1 * u, c[1] + 13 * u]]; shape(g, kq, t.col, r.ol * 0.5); clipTo(g, kq, () => { for (let k = 0; k < 7; k++) disc(g, [c[0] - 8 * u + (k % 4) * 5 * u, c[1] - 1 * u + Math.floor(k / 4) * 5 * u], 1.1 * u, "#fff4f4"); }); }
  }
  inkLoop(g, pts, r.ol, s.seed + 11);
  void o;
};

const drawTails = (g: G, r: Rig, s: EggSpec) => { // frock-coat skirts hanging behind the legs
  const h = r.beanBot - r.beanTop, y0 = r.beanBot - 0.25 * h, y1 = r.beanBot + 0.2 * r.HH;
  for (const sd of [-1, 1]) {
    const q: P2[] = [[r.cx + sd * 0.02 * r.wMax, y0], [r.cx + sd * r.bw(0.75) * 0.98, y0], [r.cx + sd * (r.bw(0.75) * 1.06), y1], [r.cx + sd * 0.04 * r.wMax, y1 - 0.03 * r.HH]];
    shape(g, q, shadeC(s.body.col, 0.85), r.ol);
  }
};
const drawDress = (g: G, r: Rig, col: string) => {
  const y0 = r.beanTop + 0.55 * (r.beanBot - r.beanTop), y1 = 975 - 0.12 * r.HH, w0 = r.bw(0.55), w1 = r.wMax * 0.7;
  const q: P2[] = [[r.cx - w0, y0], [r.cx + w0, y0], ...quadPts([r.cx + w0, y0], [r.cx + w1 * 0.9, (y0 + y1) / 2], [r.cx + w1, y1], 8).slice(1)];
  for (let k = 0; k <= 10; k++) { const t = k / 10, x = lerp(r.cx + w1, r.cx - w1, t); q.push([x, y1 + 3 * r.u * Math.abs(Math.sin(t * Math.PI * 5))]); }
  q.push(...quadPts([r.cx - w1, y1], [r.cx - w1 * 0.9, (y0 + y1) / 2], [r.cx - w0, y0], 8).slice(1));
  fillP(g, q, col);
  clipTo(g, q, () => { strokeP(g, q, 2 * 4.2 * r.u, shadeC(col, 0.85), true); for (const k of [-0.4, 0, 0.4]) strokeP(g, [[r.cx + k * w0, y0 + 0.2 * r.HH], [r.cx + k * w1 * 1.1, y1]], 1.4 * r.u, shadeC(col, 0.8)); });
  inkLoop(g, q, r.ol, 5);
};

// ---------------------------------------------------------------- props
const WOOD = "#b9834a", METAL = "#a9b0bd";
const drawProp = (g: G, r: Rig, s: EggSpec, o: EggPose, kind: EggProp | null, back: boolean) => {
  if (!kind || kind === "none") return;
  const u = r.u, ol = r.ol * 0.8, ph = o.phase ?? 0, tick = o.tick ?? 0;
  // hanging props move to the free hand when the main hand points / stamps / fans
  const offHand = (kind === "bag" || kind === "bucket" || kind === "cane" || kind === "newspaper") && (r.mode === "point" || r.mode === "stamp" || r.mode === "fan" || r.mode === "wave");
  const H = offHand ? r.hd[0] : r.hd[1], H0 = r.hd[0];
  const pole = (a: P2, b: P2, w: number, col: string) => { strokeP(g, [a, b], w + 2 * ol, EGG_INK); strokeP(g, [a, b], w, col); };
  switch (kind) {
    case "paddle": { // long bleach paddle held diagonally, blade down
      if (back) return;
      const a: P2 = [H[0] - 0.28 * r.W, H[1] - 0.46 * r.HH], b: P2 = [H[0] + 0.3 * r.W, 975 - 0.16 * r.HH];
      pole(a, b, 4.4 * u, WOOD);
      const d = sub(b, a), dl = len(d), ang = Math.atan2(d[1], d[0]);
      const blade = ellPts(b[0] + (d[0] / dl) * 9 * u, b[1] + (d[1] / dl) * 9 * u, 15 * u, 7.5 * u, 0, 360, 22, ang);
      shape(g, blade, "#d9b27a", ol);
      g.globalAlpha = 0.5; fillP(g, ellPts(b[0] + (d[0] / dl) * 12 * u, b[1] + (d[1] / dl) * 12 * u, 9 * u, 4 * u, 0, 360, 16, ang), "#f4f1d0"); g.globalAlpha = 1;
      break;
    }
    case "shovel": {
      if (back) return;
      const a: P2 = r.mode === "dig" ? [H0[0] - 0.1 * r.W, H0[1] - 0.12 * r.HH] : [H[0] + 0.02 * r.W, H[1] - 0.5 * r.HH], b: P2 = r.mode === "dig" ? [H[0] + 0.25 * r.W, 975 - 0.1 * r.HH] : [H[0] + 0.05 * r.W, 975 - 0.2 * r.HH];
      pole(a, b, 4.2 * u, WOOD);
      strokeP(g, [[a[0] - 5 * u, a[1]], [a[0] + 5 * u, a[1]]], 3 * u + 2 * ol); strokeP(g, [[a[0] - 5 * u, a[1]], [a[0] + 5 * u, a[1]]], 3 * u, WOOD);
      const d = sub(b, a), dl = len(d), n: P2 = [d[0] / dl, d[1] / dl], pp: P2 = [-n[1], n[0]];
      const bl: P2[] = [[b[0] + pp[0] * 9 * u, b[1] + pp[1] * 9 * u], [b[0] + pp[0] * 10 * u + n[0] * 20 * u, b[1] + pp[1] * 10 * u + n[1] * 20 * u], [b[0] + n[0] * 28 * u, b[1] + n[1] * 28 * u], [b[0] - pp[0] * 10 * u + n[0] * 20 * u, b[1] - pp[1] * 10 * u + n[1] * 20 * u], [b[0] - pp[0] * 9 * u, b[1] - pp[1] * 9 * u]];
      shape(g, bl, METAL, ol);
      g.globalAlpha = 0.7; strokeP(g, [L2(bl[0], bl[1], 0.3), L2(bl[0], bl[1], 0.85)], 1.8 * u, WHITE); g.globalAlpha = 1;
      break;
    }
    case "gavel": {
      if (back) return;
      const up = r.mode === "stamp" ? Math.max(0, Math.cos(Math.PI * 2 * ph)) : 0.6;
      const ang = rad(lerp(-20, -110, up));
      const tip: P2 = [H[0] + Math.cos(ang) * 22 * u, H[1] + Math.sin(ang) * 22 * u];
      pole([H[0] - Math.cos(ang) * 5 * u, H[1] - Math.sin(ang) * 5 * u], tip, 3.4 * u, "#7a4a2a");
      const hd = ellPts(tip[0], tip[1], 6 * u, 12 * u, 0, 360, 20, ang);
      const hr: P2[] = [[-6, -11], [6, -11], [6, 11], [-6, 11]].map(([x, y]) => add(tip, [x * u * Math.cos(ang) - y * u * Math.sin(ang), x * u * Math.sin(ang) + y * u * Math.cos(ang)]) as P2);
      shape(g, hr, "#8a5430", ol); void hd;
      strokeP(g, [L2(hr[0], hr[3], 0.25), L2(hr[1], hr[2], 0.25)], 1.6 * u, "#e0b060"); strokeP(g, [L2(hr[0], hr[3], 0.75), L2(hr[1], hr[2], 0.75)], 1.6 * u, "#e0b060");
      break;
    }
    case "stamp": {
      if (back) return;
      const c: P2 = [H[0], H[1] + 6 * u];
      shape(g, ellPts(c[0], c[1] - 8 * u, 5 * u, 5 * u), "#7a4a2a", ol);
      shape(g, [[c[0] - 2.4 * u, c[1] - 5 * u], [c[0] + 2.4 * u, c[1] - 5 * u], [c[0] + 2.4 * u, c[1] + 6 * u], [c[0] - 2.4 * u, c[1] + 6 * u]], "#7a4a2a", ol);
      shape(g, [[c[0] - 11 * u, c[1] + 6 * u], [c[0] + 11 * u, c[1] + 6 * u], [c[0] + 11 * u, c[1] + 12 * u], [c[0] - 11 * u, c[1] + 12 * u]], "#c9a06a", ol);
      shape(g, [[c[0] - 10 * u, c[1] + 12 * u], [c[0] + 10 * u, c[1] + 12 * u], [c[0] + 10 * u, c[1] + 15 * u], [c[0] - 10 * u, c[1] + 15 * u]], "#c2303a", ol * 0.7);
      break;
    }
    case "plans": { // rolled blueprint tube tucked in the hand
      if (back) return;
      const ang = rad(r.mode === "point" ? -10 : -32);
      const c: P2 = [H[0] + Math.cos(ang) * 6 * u, H[1] + Math.sin(ang) * 6 * u], L = 34 * u, rr = 7 * u;
      const a: P2 = [c[0] - Math.cos(ang) * L, c[1] - Math.sin(ang) * L], b: P2 = [c[0] + Math.cos(ang) * L * 0.6, c[1] + Math.sin(ang) * L * 0.6];
      const n: P2 = [-Math.sin(ang), Math.cos(ang)];
      const body: P2[] = [[a[0] + n[0] * rr, a[1] + n[1] * rr], [b[0] + n[0] * rr, b[1] + n[1] * rr], [b[0] - n[0] * rr, b[1] - n[1] * rr], [a[0] - n[0] * rr, a[1] - n[1] * rr]];
      shape(g, body, "#9fc3e6", ol);
      clipTo(g, body, () => { for (let k = 1; k < 6; k++) { const q = L2(a, b, k / 6); strokeP(g, [[q[0] + n[0] * rr, q[1] + n[1] * rr], [q[0] - n[0] * rr, q[1] - n[1] * rr]], 0.9 * u, "#e9f2fb"); } });
      shape(g, ellPts(b[0], b[1], 3 * u, rr, 0, 360, 16, ang), "#d8e8f6", ol * 0.7);
      shape(g, ellPts(b[0], b[1], 1.2 * u, rr * 0.35, 0, 360, 10, ang), "#5a7fa8", 0);
      const t = L2(a, b, 0.3); strokeP(g, [[t[0] + n[0] * rr, t[1] + n[1] * rr], [t[0] - n[0] * rr, t[1] - n[1] * rr]], 1.8 * u, "#c2303a");
      break;
    }
    case "parasol": {
      if (back) return;
      const tip: P2 = [H[0] + 0.03 * r.W, r.hy - 0.85 * r.HH];
      pole(H, [H[0] + 0.02 * r.W, H[1] + 0.12 * r.HH], 2.6 * u, "#6a4a3a");
      pole(H, tip, 2.4 * u, "#6a4a3a");
      const R = 0.66 * r.W, cy = tip[1] + 0.2 * r.HH;
      const can: P2[] = [...ellPts(tip[0], cy, R, 0.34 * r.HH, 180, 360, 24)];
      const hem: P2[] = []; for (let k = 0; k <= 6; k++) { const x0 = tip[0] + R - (2 * R * k) / 6; if (k) hem.push(...ellPts(x0 + R / 6, cy, R / 6, 5 * u, 0, 180, 6).slice(1)); }
      const poly = [...can, ...hem.reverse().reverse()];
      shape(g, poly, "#e7a6c6", ol);
      for (let k = 1; k < 6; k++) strokeP(g, quadPts(tip, [tip[0] + (R * (k - 3)) / 3 * 0.55, cy - 0.17 * r.HH], [tip[0] + R - (2 * R * k) / 6, cy + 2 * u], 6), 1.2 * u, "#b86e92");
      g.globalAlpha = 0.6; taperStroke(g, ellPts(tip[0], cy, R * 0.8, 0.27 * r.HH, 205, 250, 8), 1 * u, 3 * u, 1 * u, WHITE); g.globalAlpha = 1;
      disc(g, [tip[0], tip[1] - 2 * u], 3 * u, EGG_INK);
      break;
    }
    case "newspaper": {
      if (back) return;
      const c: P2 = [H[0] + 4 * u, H[1] - 8 * u], ang = rad(-12);
      const pts: P2[] = [[-14, -18], [14, -18], [14, 18], [-14, 18]].map(([x, y]) => add(c, [x * u * Math.cos(ang) - y * u * Math.sin(ang), x * u * Math.sin(ang) + y * u * Math.cos(ang)]) as P2);
      shape(g, pts, PAPER, ol);
      const lns = (t0: number, t1: number, w: number, col: string) => { for (let k = 0; k < 6; k++) { const t = lerp(t0, t1, k / 5); strokeP(g, [L2(L2(pts[0], pts[3], t), L2(pts[1], pts[2], t), 0.12), L2(L2(pts[0], pts[3], t), L2(pts[1], pts[2], t), 0.88)], w, col); } };
      strokeP(g, [L2(L2(pts[0], pts[3], 0.14), L2(pts[1], pts[2], 0.14), 0.12), L2(L2(pts[0], pts[3], 0.14), L2(pts[1], pts[2], 0.14), 0.88)], 3.6 * u, "#3a3240");
      lns(0.32, 0.88, 1.1 * u, "#8a8290");
      break;
    }
    case "tophat": {
      if (back) return;
      const c: P2 = [H[0] + 6 * u, H[1] - 2 * u];
      const crown: P2[] = [[c[0] - 16 * u, c[1] - 10 * u], [c[0] + 18 * u, c[1] - 12 * u], [c[0] + 17 * u, c[1] + 12 * u], [c[0] - 15 * u, c[1] + 11 * u]];
      shape(g, crown, "#2a2430", ol);
      shape(g, ellPts(c[0] - 16 * u, c[1], 4 * u, 17 * u, 0, 360, 18, 0.05), "#2a2430", ol);
      g.globalAlpha = 0.85; taperStroke(g, [[c[0] - 8 * u, c[1] - 6 * u], [c[0] + 12 * u, c[1] - 7 * u]], 0.6 * u, 2.6 * u, 0.6 * u, "#fbf6ff"); g.globalAlpha = 1;
      break;
    }
    case "bag": {
      if (back) return;
      const c: P2 = [H[0], H[1] + 18 * u];
      strokeP(g, ellPts(c[0], c[1] - 9 * u, 7 * u, 6 * u, 180, 360, 10), 2.4 * u);
      const q: P2[] = [[c[0] - 16 * u, c[1] - 7 * u], [c[0] + 16 * u, c[1] - 7 * u], [c[0] + 19 * u, c[1] + 15 * u], [c[0] - 19 * u, c[1] + 15 * u]];
      shape(g, q, "#2b2228", ol);
      strokeP(g, [[c[0] - 17 * u, c[1] - 1 * u], [c[0] + 17 * u, c[1] - 1 * u]], 1.4 * u, "#5a4a52");
      disc(g, [c[0], c[1] - 1 * u], 2.6 * u, "#e0b060");
      g.globalAlpha = 0.7; strokeP(g, [[c[0] - 12 * u, c[1] + 3 * u], [c[0] - 10 * u, c[1] + 11 * u]], 1.6 * u, "#8a7a86"); g.globalAlpha = 1;
      break;
    }
    case "tally": { // a notched hazel tally stick held up, tilted
      if (back) return;
      const a: P2 = [H[0] - 44 * u, H[1] + 22 * u], b: P2 = [H[0] + 56 * u, H[1] - 34 * u];
      pole(a, b, 11 * u, "#c8955a");
      strokeP(g, [L2(a, b, 0.06), L2(b, a, 0.06)], 2 * u, "#e8bc80");
      for (const k of [0.22, 0.3, 0.38, 0.55, 0.63, 0.78]) { const m = L2(a, b, k); strokeP(g, [[m[0] - 3.5 * u, m[1] - 6.5 * u], [m[0] + 3.5 * u, m[1] + 6.5 * u]], 2.6 * u, "#5a3420"); }
      disc(g, H, r.hand, EGG_INK);
      break;
    }
    case "fries": { // red carton of fries held up
      if (back) return;
      const c: P2 = [H[0] + 2 * u, H[1] - 14 * u];
      for (let k = 0; k < 7; k++) { const x = c[0] - 12 * u + k * 4 * u, h = 16 + (k * 7) % 9; shape(g, [[x - 1.6 * u, c[1]], [x + 1.6 * u, c[1]], [x + 1.6 * u + (k - 3) * 0.6 * u, c[1] - h * u], [x - 1.6 * u + (k - 3) * 0.6 * u, c[1] - h * u]], "#f6cc3a", ol * 0.45); }
      const q: P2[] = [[c[0] - 16 * u, c[1] - 4 * u], [c[0] + 16 * u, c[1] - 4 * u], [c[0] + 11 * u, c[1] + 22 * u], [c[0] - 11 * u, c[1] + 22 * u]];
      shape(g, q, "#e23a3a", ol); disc(g, [c[0], c[1] + 9 * u], 4.5 * u, "#f6cc3a");
      disc(g, H, r.hand, EGG_INK);
      break;
    }
    case "katana": { // sword held up and forward: dark wrapped grip, round guard, long steel blade
      if (back) return;
      const ang = r.mode === "point" ? rad(-72) : r.mode === "cheer" ? rad(-150) : r.mode === "jump" ? rad(-78) : r.mode === "sit" ? rad(10) : rad(-58);
      const d: P2 = [Math.cos(ang), Math.sin(ang)], pp: P2 = [-d[1], d[0]];
      const at = (k: number, w = 0): P2 => [H[0] + d[0] * k * u + pp[0] * w * u, H[1] + d[1] * k * u + pp[1] * w * u];
      pole(at(-14), at(10), 5 * u, "#1a1a22");
      for (const k of [-9, -3, 3]) strokeP(g, [at(k, -2.4), at(k + 3, 2.4)], 1.2 * u, "#c8c0a8");
      shape(g, ellPts(at(12)[0], at(12)[1], 3.2 * u, 7.5 * u, 0, 360, 14, ang), "#2a2a30", ol * 0.6);
      const bl: P2[] = [at(14, -2.4), at(92, -2.0), at(104, 0.6), at(92, 2.4), at(14, 2.4)];
      shape(g, bl, "#9aa4b4", ol * 0.7); strokeP(g, [at(16, 1.2), at(94, 1.2)], 1.3 * u, "#eef2f8");
      disc(g, H, r.hand, EGG_INK);
      break;
    }
    case "nugget": { if (back) return; disc(g, H, r.hand, EGG_INK); shape(g, ellPts(H[0] + 6 * u, H[1] - 8 * u, 10 * u, 7 * u, 0, 360, 16), "#e0962e", ol * 0.6); break; }
    case "cane": if (back) return; pole(H, [H[0] + 0.06 * r.W, 975 - 2 * u], 3 * u, "#6a4430"); disc(g, H, r.hand * 1.05, "#e0b060"); break;
    case "bucket": {
      if (back) return;
      const c: P2 = [H[0], H[1] + 26 * u];
      strokeP(g, ellPts(c[0], c[1] - 12 * u, 12 * u, 14 * u, 190, 350, 10), 1.8 * u);
      const q: P2[] = [[c[0] - 13 * u, c[1] - 12 * u], [c[0] + 13 * u, c[1] - 12 * u], [c[0] + 10 * u, c[1] + 10 * u], [c[0] - 10 * u, c[1] + 10 * u]];
      shape(g, q, METAL, ol); fillP(g, ellPts(c[0], c[1] - 12 * u, 12 * u, 3 * u), "#e8f0c8"); strokeP(g, ellPts(c[0], c[1] - 12 * u, 12 * u, 3 * u), ol * 0.7, EGG_INK, true);
      break;
    }
    case "hanky": { // cloth bunched under the hand (at the nose in hold-nose)
      if (back) return;
      const c: P2 = [H[0] - 2 * u, H[1] + 3 * u];
      const q: P2[] = [[c[0] - 10 * u, c[1] - 6 * u], [c[0] - 3 * u, c[1] - 10 * u], [c[0] + 9 * u, c[1] - 7 * u], [c[0] + 11 * u, c[1] + 3 * u], [c[0] + 4 * u, c[1] + 16 * u + 2 * u * Math.sin(tick * 0.5)], [c[0] - 2 * u, c[1] + 22 * u + 2 * u * Math.sin(tick * 0.5 + 1)], [c[0] - 6 * u, c[1] + 8 * u], [c[0] - 12 * u, c[1] + 2 * u]];
      shape(g, q, "#f6f2ea", ol * 0.8);
      clipTo(g, q, () => { g.globalAlpha = 0.6; for (let k = -3; k <= 3; k++) strokeP(g, [[c[0] + k * 5 * u, c[1] - 14 * u], [c[0] + k * 5 * u + 3 * u, c[1] + 24 * u]], 1.2 * u, "#c2303a"); g.globalAlpha = 1; });
      strokeP(g, q, ol * 0.8, EGG_INK, true);
      break;
    }
    case "curtain": { // a wet sheet twisted between the two hands (wring), dripping
      if (back) return;
      const a = H0, b = H, n = 5, tw = (Math.PI * 2 * ph) % (Math.PI * 2);
      // hanging ends below each hand
      for (const [q, sd] of [[a, -1], [b, 1]] as [P2, number][]) {
        const hang: P2[] = [[q[0] - 7 * u, q[1]], [q[0] + 7 * u, q[1]], [q[0] + sd * 4 * u + 9 * u, q[1] + 0.36 * r.HH], [q[0] + sd * 4 * u - 9 * u, q[1] + 0.38 * r.HH]];
        shape(g, hang, "#e6dcc0", ol); strokeP(g, [L2(hang[0], hang[3], 0.1), L2(hang[1], hang[2], 0.9)], 1.2 * u, "#b9ad8a");
      }
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, p0 = L2(a, b, t0), p1 = L2(a, b, t1), m = L2(p0, p1, 0.5);
        const bulge = 7 * u * (1 + 0.25 * Math.sin(tw + k));
        const lobe: P2[] = [p0, ...quadPts(p0, [m[0] + bulge * 0.3, m[1] - bulge], p1, 6).slice(1), ...quadPts(p1, [m[0] - bulge * 0.3, m[1] + bulge], p0, 6).slice(1)];
        shape(g, lobe, k % 2 ? "#efe6cc" : "#e2d7b8", ol * 0.8);
      }
      for (let k = 0; k < 4; k++) { // drips
        const x = lerp(a[0], b[0], (k + 0.5) / 4), yy = lerp(a[1], b[1], (k + 0.5) / 4) + 8 * u + (((tick * 3 + k * 11) % 30) / 30) * 0.4 * r.HH;
        shape(g, [[x, yy - 4 * u], ...ellPts(x, yy, 2.2 * u, 2.4 * u, -10, 190, 8)], "#cfeaff", 1.2 * u);
      }
      break;
    }
    case "wheelbarrow": {
      if (!back) return; // in front of the legs, behind the arms
      const cx = r.cx + (r.f ? 0.62 * r.W : 0), y0 = 975 - 0.3 * r.HH;
      const tray: P2[] = [[cx - 0.42 * r.W, y0 - 0.22 * r.HH], [cx + 0.4 * r.W, y0 - 0.26 * r.HH], [cx + 0.3 * r.W, y0], [cx - 0.3 * r.W, y0 + 0.02 * r.HH]];
      pole(r.hd[0], [cx - 0.3 * r.W, y0 - 0.05 * r.HH], 3 * u, WOOD); pole(r.hd[1], [cx - 0.1 * r.W, y0 - 0.02 * r.HH], 3 * u, WOOD);
      strokeP(g, [[cx - 0.2 * r.W, y0], [cx - 0.24 * r.W, 975 - 2 * u]], 3 * u);
      shape(g, ellPts(cx + 0.25 * r.W, 975 - 0.13 * r.HH, 0.13 * r.HH, 0.13 * r.HH, 0, 360, 22), "#5a4636", ol);
      disc(g, [cx + 0.25 * r.W, 975 - 0.13 * r.HH], 2.4 * u, EGG_INK);
      shape(g, tray, "#7f8f6a", ol);
      clipTo(g, tray, () => { fillP(g, [[cx - r.W, y0 - 0.33 * r.HH], [cx + r.W, y0 - 0.33 * r.HH], [cx + r.W, y0 - 0.18 * r.HH], [cx - r.W, y0 - 0.14 * r.HH]], "#4f3c2c"); });
      strokeP(g, tray, ol, EGG_INK, true);
      break;
    }
  }
};

// ---------------------------------------------------------------- fish + germ
const drawFish = (g: G, s: EggSpec, o: EggPose) => {
  const F = s.fish ?? { col: "#f0a040", belly: "#ffe2a8", fin: "#e07a3a" };
  const mode = o.mode ?? "swim", ph = o.phase ?? 0, tick = o.tick ?? 0, u = 2.72, ol = 3.7 * u;
  const jump = mode === "jump";
  const c: P2 = [300, jump ? 560 : 640 + (o.bob ?? 0)];
  const ang = jump ? rad(-38 + 70 * clamp(ph, 0, 1)) : rad((o.tilt ?? 0) + 3 * Math.sin(Math.PI * 2 * ph));
  const wag = Math.sin(Math.PI * 2 * ph * (jump ? 1 : 2) + tick * 0.0) * 0.35;
  g.save(); g.translate(c[0], c[1]); g.rotate(ang);
  const RX = 150, RY = 98, puff = (o.expr === "gag" || (o.gag ?? 0) > 0.3) ? 1 : 0.2;
  // tail
  g.save(); g.translate(-RX + 14, 0); g.rotate(wag);
  const tail: P2[] = [[10, 0], ...quadPts([10, 0], [-50, -40], [-96, -78], 8).slice(1), ...quadPts([-96, -78], [-66, 0], [-96, 78], 8).slice(1), ...quadPts([-96, 78], [-50, 40], [10, 0], 8).slice(1)];
  shape(g, tail, F.fin, ol); clipTo(g, tail, () => { for (let k = -2; k <= 2; k++) strokeP(g, [[0, 0], [-90, k * 28]], 1.6 * u, shadeC(F.fin, 0.8)); }); strokeP(g, tail, ol, EGG_INK, true);
  g.restore();
  // dorsal fin
  const dors: P2[] = [[-70, -RY + 12], ...quadPts([-70, -RY + 12], [-10, -RY - 50 + 6 * Math.sin(tick * 0.3)], [50, -RY + 6], 10).slice(1)];
  shape(g, dors, F.fin, ol);
  // body (front cheek puffed)
  const body: P2[] = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2; let x = Math.cos(a) * RX, y = Math.sin(a) * RY;
    if (x > 0 && y > -10) { const k = Math.exp(-(((a - 0.65) / 0.55) ** 2)); x += puff * 34 * k; y += puff * 26 * k; }
    if (x > 60) y *= 1 - 0.12 * ((x - 60) / 90);
    body.push([x, y]);
  }
  fillP(g, body, F.col);
  clipTo(g, body, () => {
    fillP(g, ellPts(10, 70, RX * 1.05, 60, 0, 360, 30), F.belly);
    for (let r0 = 0; r0 < 3; r0++) for (let k = 0; k < 5; k++) strokeP(g, ellPts(-90 + k * 32 + (r0 % 2) * 16, -40 + r0 * 30, 14, 14, -70, 70, 8), 1.6 * u, shadeC(F.col, 0.8));
    strokeP(g, body, 2 * 4.2 * u, shadeC(F.col, 0.85), true);
    const gw = o.gag ?? (o.expr === "gag" ? 0.55 : 0);
    if (gw > 0) { g.globalAlpha = 0.85; const q: P2[] = []; for (let i = 0; i <= 20; i++) { const x = -RX + 2 * RX * (i / 20); q.push([x, RY - gw * 2 * RY + 5 * Math.sin(x / 20 + tick * 0.35)]); } q.push([RX * 2, RY * 2], [-RX * 2, RY * 2]); fillP(g, q, GAG); g.globalAlpha = 1; }
  });
  inkLoop(g, body, ol, s.seed);
  // gill + pectoral fin
  strokeP(g, ellPts(40, 6, 20, 46, 110, 250, 10), 2.2 * u);
  const pf: P2[] = [[-6, 30], ...quadPts([-6, 30], [-40, 50 + 10 * Math.sin(Math.PI * 4 * ph)], [-50, 78], 6).slice(1), [-14, 56]];
  shape(g, pf, F.fin, ol * 0.8);
  // face: bulging ring eyes popping above the outline, pursed lips
  const expr = o.expr ?? "gag", sh = expr === "shocked" || expr === "panic" || expr === "gag";
  const eyes: P2[] = [[60, -54], [104, -50]];
  for (const [i, e] of eyes.entries()) {
    const r = sh ? (i ? 25 : 21) : 17;
    if (o.blink && o.blink > 0.55) { strokeP(g, [[e[0] - r * 0.6, e[1]], [e[0] + r * 0.6, e[1]]], 2.6 * u); continue; }
    g.beginPath(); g.ellipse(e[0], e[1], r, r * 1.06, 0, 0, Math.PI * 2); g.fillStyle = WHITE; g.fill(); g.lineWidth = 2.8 * u; g.strokeStyle = EGG_INK; g.stroke();
    disc(g, [e[0] + 4 + (o.look ?? 0) * 6 + (o.eyeDX ?? 0) * 2, e[1] + (o.lookY ?? 0) * 4], sh ? 6 : 7.5, EGG_INK);
  }
  const bdy = (o.browDY ?? 0) * u;
  taperStroke(g, quadPts([42, -86 + bdy], [58, -94 + bdy], [74, -86 + bdy], 6), 3.6 * u, 4.6 * u, 3 * u);
  taperStroke(g, quadPts([92, -84 + bdy], [108, -92 + bdy], [126, -82 + bdy], 6), 3 * u, 4.6 * u, 3.6 * u);
  const mx = RX - 8 + puff * 8, my = 14;
  if (expr === "happy" || expr === "smug" || expr === "proud") strokeP(g, ellPts(mx - 18, my - 6, 16, 9, 20, 150, 10), 2.8 * u);
  else if (expr === "shocked" || expr === "panic") { const q = ellPts(mx - 8, my, 9, 12, 0, 360, 16); shape(g, q, MOUTH, 2.4 * u); }
  else { // pursed lips (holding breath)
    shape(g, ellPts(mx, my, 9, 12, 0, 360, 16), "#f08a8a", 2.4 * u); strokeP(g, [[mx - 4, my], [mx + 7, my]], 2 * u);
    for (const k of [0, 1]) strokeP(g, ellPts(mx - 26, my - 10 + k * 22, 7, 6, k ? 300 : 20, k ? 400 : 120, 6), 1.6 * u);
  }
  if ((o.sweat ?? (expr === "gag" ? 1 : 0)) > 0) { const sx = 12, sy = -RY - 6 + ((tick % 12) * 1.2); shape(g, [[sx, sy - 22], ...ellPts(sx, sy, 12, 12.5, -10, 190, 14)], SWEAT, 1.6 * u); }
  g.restore();
  if (jump) for (let k = 0; k < 6; k++) { const a = rad(200 + k * 28), rr = 170 + 30 * ((tick * 0.2 + k) % 1); const q: P2 = [c[0] + Math.cos(a) * rr, 860 + Math.sin(a) * 40 - 40 * Math.sin(k)]; shape(g, [[q[0], q[1] - 14], ...ellPts(q[0], q[1], 8, 9, -10, 190, 10)], "#bfe6ff", 1.8 * u); }
  if ((o.stink ?? 0) > 0) stinkLines(g, [c[0] - 40, c[1] - 140], 240, 160, u, tick, o.stink ?? 0, s.seed);
};

/** pigeon: grey body, iridescent neck, orange eye, pink feet. mode "jump" = flying (wings flap by phase), else walking/pecking.
 *  prop "nugget" = a nugget in the beak. Faces +x (mirror with facing -1). */
const drawPigeon = (g: G, s: EggSpec, o: EggPose) => {
  const mode = o.mode ?? "stand", ph = o.phase ?? 0, u = 2.72, ol = 3.7 * u, fly = mode === "jump", TWO = Math.PI * 2;
  const GREY = "#9aa0b4", DK = "#6a6e86", NECK = "#4a8a7a", NECK2 = "#7a4a9a";
  const bob = fly ? 14 * Math.sin(TWO * ph) : 0, peck = !fly && mode !== "stand" ? Math.max(0, Math.sin(TWO * ph)) : 0;
  const c: P2 = [300, (fly ? 600 : 760) + bob];
  if (!fly) for (const sd of [-1, 1]) { const hip: P2 = [c[0] + sd * 22, c[1] + 70], ft: P2 = [c[0] + sd * 22 + 10, 965]; strokeP(g, [hip, ft], 3.4 * u, "#d86a7a"); strokeP(g, [ft, [ft[0] + 22, ft[1] + 4]], 2.6 * u, "#d86a7a"); }
  const wingA = fly ? -0.9 + 1.5 * (0.5 + 0.5 * Math.sin(TWO * ph)) : 0;
  const wing = (back: boolean) => {
    g.save(); g.translate(c[0] - 10, c[1] - 30); g.rotate((back ? -0.25 : 0) + (fly ? -wingA : 0.1));
    const L = fly ? 230 : 150, q: P2[] = [[0, 0], ...quadPts([0, 0], [-L * 0.5, fly ? -70 : -30], [-L, fly ? -10 : 20], 10).slice(1), ...quadPts([-L, fly ? -10 : 20], [-L * 0.45, 40], [10, 40], 10).slice(1)];
    shape(g, q, back ? DK : GREY, ol); clipTo(g, q, () => { for (const k of [0.55, 0.75]) strokeP(g, [[-L * k, -20], [-L * k + 10, 40]], 7 * u, "#40445a"); }); strokeP(g, q, ol, EGG_INK, true);
    g.restore();
  };
  if (fly) wing(true);
  // tail
  shape(g, [[c[0] - 110, c[1] - 6], [c[0] - 210, c[1] + 26], [c[0] - 200, c[1] + 54], [c[0] - 100, c[1] + 34]], "#5a5e76", ol);
  const body = ellPts(c[0], c[1], 125, 78, 0, 360, 40);
  shape(g, body, GREY, ol);
  clipTo(g, body, () => { fillP(g, ellPts(c[0] + 20, c[1] + 50, 120, 50), "#b4b8c8"); });
  strokeP(g, body, ol, EGG_INK, true);
  // neck + head (pecks forward/down)
  const hx = c[0] + 105 + peck * 40, hy = c[1] - 95 + peck * 95;
  const neck: P2[] = [[c[0] + 40, c[1] - 50], [hx - 30, hy + 10], [hx + 20, hy + 30], [c[0] + 110, c[1] + 10]];
  shape(g, neck, NECK, ol); clipTo(g, neck, () => fillP(g, ellPts(c[0] + 95, c[1] - 10, 40, 30), NECK2));
  const head = ellPts(hx, hy, 48, 44, 0, 360, 30); shape(g, head, "#8a90a8", ol);
  disc(g, [hx + 14, hy - 10], 11 * u * 0.42, "#ff9a2a"); disc(g, [hx + 16, hy - 10], 5 * u * 0.5, EGG_INK); disc(g, [hx + 13, hy - 13], 1.2 * u, "#ffffff");
  const bk: P2[] = [[hx + 38, hy - 4], [hx + 82, hy + 6], [hx + 40, hy + 14]]; shape(g, bk, "#3a3640", ol * 0.6); disc(g, [hx + 40, hy - 6], 6, "#f2f0f4");
  if (o.prop === "nugget") shape(g, ellPts(hx + 82, hy + 14, 34, 24, 0, 360, 18), "#e0962e", ol * 0.7);
  if (fly) wing(false); else wing(false);
};

const drawGerm = (g: G, s: EggSpec, o: EggPose) => {
  const G0 = s.germ ?? { col: "#8fd14f", spot: "#6aae3a" };
  const mode = o.mode ?? "stand", ph = o.phase ?? 0, tick = o.tick ?? 0, u = 2.72, ol = 3.7 * u, TWO = Math.PI * 2;
  const R = 128, bob = (o.bob ?? 0) + 6 * Math.sin(tick * 0.2);
  const c: P2 = [300, 975 - 0.52 * 250 - R + bob];
  // legs
  for (const sd of [-1, 1]) { const hip: P2 = [c[0] + sd * 40, c[1] + R * 0.85], ank: P2 = [c[0] + sd * 48, 975 - 10]; strokeP(g, [hip, ank], 7.5 * u); g.beginPath(); g.ellipse(ank[0] + sd * 6, ank[1] + 1, 7.6 * u, 4.6 * u, 0, 0, 7); g.fillStyle = EGG_INK; g.fill(); }
  const body: P2[] = [];
  for (let i = 0; i < 80; i++) { const a = (i / 80) * TWO, rr = R * (1 + 0.05 * Math.sin(3 * a + tick * 0.25) + 0.035 * Math.sin(5 * a - tick * 0.18 + 1)); body.push([c[0] + Math.cos(a) * rr * 1.06, c[1] + Math.sin(a) * rr]); }
  // cilia (behind the outline)
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TWO + 0.2, w = 0.18 * Math.sin(tick * 0.4 + i), q = body[Math.floor((i / 14) * 80)]; const d: P2 = [Math.cos(a + w), Math.sin(a + w)]; strokeP(g, [q, [q[0] + d[0] * 22, q[1] + d[1] * 22]], 2.2 * u); }
  fillP(g, body, G0.col);
  clipTo(g, body, () => {
    for (const [x, y, rr] of [[-70, -60, 16], [-82, 30, 11], [76, -70, 10], [84, 40, 14], [-30, 80, 9], [40, 92, 8]] as [number, number, number][]) { fillP(g, ellPts(c[0] + x, c[1] + y, rr, rr * 0.9), G0.spot); strokeP(g, ellPts(c[0] + x, c[1] + y, rr, rr * 0.9), 1.4 * u, shadeC(G0.spot, 0.7), true); }
    strokeP(g, body, 2 * 4.2 * u, shadeC(G0.col, 0.82), true);
    g.globalAlpha = 0.5; taperStroke(g, ellPts(c[0], c[1], R * 0.86, R * 0.82, 200, 250, 10), 1 * u, 5 * u, 1 * u, "#eaffd0"); g.globalAlpha = 1;
  });
  inkLoop(g, body, ol, s.seed);
  // face (uses the human face parts on a virtual head of W = 1.6 R)
  const W = 250, HH = W * 0.92, H: HeadCtx = { g, s, o, W, HH, u: W / 100, ol, f: o.facing ? 1 : 0, fd: EGG_FACES[o.expr ?? "smug"] ?? EGG_FACES.smug, seed: s.seed, tick };
  g.save(); g.translate(c[0] + (H.f ? 10 : 0), c[1] - 6);
  const uu = H.u, ex: [number, number] = H.f ? [-11 * uu, 15 * uu] : [-13 * uu, 13 * uu];
  for (const i of [0, 1]) { const sd = i ? 1 : -1; eye(H, H.fd.eye[i], ex[i], 0, sd, o.blink ?? 0); brow(H, ex[i], -13 * uu, sd, H.fd.brow[i][0], H.fd.brow[i][1], EGG_INK); }
  let mk: MouthK = H.fd.mouth; if (H.fd.alt && o.v !== undefined) mk = H.fd.alt[o.v % H.fd.alt.length]; if (o.mouth) mk = o.mouth;
  mouth(H, mk, 3 * uu, 21 * uu);
  g.restore();
  // little arms
  const wave = mode === "wave" || mode === "cheer";
  for (const sd of [-1, 1]) {
    const S: P2 = [c[0] + sd * R * 1.0, c[1] + 20];
    let Hd: P2 = [S[0] + sd * 40, S[1] + 52];
    if (mode === "cheer" || (wave && sd > 0)) Hd = [S[0] + sd * (34 + 10 * Math.sin(TWO * ph * 2)), S[1] - 70];
    if (mode === "point" && sd > 0) Hd = [S[0] + 66, S[1] - 26];
    if (mode === "hips") Hd = [S[0] - sd * 6, S[1] + 40];
    const el = joint(S, Hd, 90, [sd, mode === "hips" ? -0.5 : 0.5]);
    strokeP(g, quadPts(S, el, Hd, 12), 7 * u); disc(g, Hd, 7 * u, EGG_INK);
  }
  if ((o.stink ?? 0) > 0) stinkLines(g, [c[0], c[1] - R - 10], 260, 150, u, tick, o.stink ?? 0, s.seed);
};

// ---------------------------------------------------------------- public API
/** draw a full egg-style figure into the 600 x 1000 design box (soles at y 975) */
export function drawEgg(p: Pen | CanvasRenderingContext2D, s: EggSpec, o: EggPose = {}) {
  const g: G = "g" in p ? p.g : p;
  const S = S_OF(s), mirror = (o.facing ?? 0) < 0;
  g.save();
  g.translate(300, 975); g.scale(S * (mirror ? -1 : 1), S * (o.squash ?? 1)); if (o.squash && o.squash !== 1) g.scale(1 + (1 - o.squash) * 0.8, 1); g.translate(-300, -975);
  g.lineCap = "round"; g.lineJoin = "round";
  if (s.kind === "fish") { drawFish(g, s, o); g.restore(); return; }
  if (s.kind === "germ") { drawGerm(g, s, o); g.restore(); return; }
  if (s.kind === "pigeon") { drawPigeon(g, s, o); g.restore(); return; }
  const r = rigOf(s, o);
  const C: P2 = [r.cx, r.hipY];
  const armI = (i: number) => drawArm(g, r, i, s);
  if (r.prop === "parasol" || r.prop === "paddle" || r.prop === "shovel") { /* drawn in front later */ }
  if (s.body.tails) { g.save(); g.translate(C[0], C[1]); g.rotate(rad(r.lean)); g.translate(-C[0], -C[1]); drawTails(g, r, s); g.restore(); }
  for (const i of [0, 1]) if (r.behind[i]) armI(i);
  drawLegs(g, r, s);
  if (s.body.dress) { g.save(); g.translate(C[0], C[1]); g.rotate(rad(r.lean)); g.translate(-C[0], -C[1]); drawDress(g, r, s.body.dress); g.restore(); }
  drawProp(g, r, s, o, r.prop, true);
  // back arm behind the bean when it hangs (3/4 view), raised/forward arms in front
  const backBehind = r.f && (r.mode === "stand" || r.mode === "walk" || r.mode === "run" || r.mode === "point" || r.mode === "stamp" || r.mode === "hold" || r.mode === "fan");
  if (backBehind && !r.behind[0]) armI(0);
  for (const i of [0, 1]) if (!r.behind[i]) drawSleeve(g, r, i, s);
  g.save(); g.translate(C[0], C[1]); g.rotate(rad(r.lean)); g.translate(-C[0], -C[1]);
  drawBean(g, r, s, o);
  g.restore();
  drawHead(g, s, o, r.hx, r.hy, r.W, r.HH, r.hTilt + r.lean * 0.6, r.f);
  if (!backBehind && !r.behind[0]) armI(0);
  if (!r.behind[1]) armI(1);
  drawProp(g, r, s, o, r.prop, false);
  // re-ink the gripping hands over long props
  if (r.prop && ["paddle", "shovel", "parasol", "cane", "plans", "gavel", "tally"].includes(r.prop)) { disc(g, r.hd[1], r.hand, EGG_INK); if (r.prop === "shovel" || r.prop === "paddle") disc(g, r.hd[0], r.hand, EGG_INK); }
  if (r.prop === "curtain" || r.prop === "wheelbarrow") { disc(g, r.hd[0], r.hand, EGG_INK); disc(g, r.hd[1], r.hand, EGG_INK); }
  g.restore();
}

const toOut = (s: EggSpec, o: EggPose, q: P2): P2 => { const S = S_OF(s), m = (o.facing ?? 0) < 0 ? -1 : 1; return [300 + (q[0] - 300) * S * m, 975 + (q[1] - 975) * S]; };
/** hands and the held prop's working point (design units, final card coords) */
export function eggHandPos(s: EggSpec, o: EggPose = {}): { left: P2; right: P2; main: P2; prop: P2 } {
  if (s.kind === "fish" || s.kind === "germ" || s.kind === "pigeon") { const q = toOut(s, o, [420, 600]); return { left: q, right: q, main: q, prop: q }; }
  const r = rigOf(s, o), A = toOut(s, o, r.hd[0]), B = toOut(s, o, r.hd[1]);
  const mirror = (o.facing ?? 0) < 0;
  let pp = r.hd[1];
  if (r.prop === "parasol") pp = [r.hd[1][0] + 0.03 * r.W, r.hy - 0.85 * r.HH];
  if (r.prop === "paddle" || r.prop === "shovel") pp = [r.hd[1][0] + 0.3 * r.W, 975 - 0.1 * r.HH];
  if (r.prop === "curtain") pp = L2(r.hd[0], r.hd[1], 0.5);
  return { left: mirror ? B : A, right: mirror ? A : B, main: B, prop: toOut(s, o, pp) };
}
/** head box for close-up framing: top (incl. hat), chin, centre x, head W and H (final card coords) */
export function eggHeadBox(s: EggSpec, o: EggPose = {}): { top: number; chin: number; cx: number; w: number; hh: number } {
  if (s.kind === "fish") return { top: 470, chin: 760, cx: 340, w: 300, hh: 200 };
  if (s.kind === "germ") return { top: 560, chin: 860, cx: 300, w: 270, hh: 256 };
  const r = rigOf(s, o), S = S_OF(s);
  const hat = s.hat?.kind ?? "none", up = hat === "tophat" ? 0.82 * r.HH * ((s.hat?.h ?? 0.82) / 0.82) - 0.2 * r.HH + 0.05 * r.HH : hat === "bowler" ? 0.25 * r.HH : hat === "bonnet" ? 0.2 * r.HH : hat === "none" ? 0 : 0.14 * r.HH;
  const top = toOut(s, o, [r.hx, r.hy - 0.45 * r.HH - up]), chin = toOut(s, o, [r.hx, r.hy + 0.55 * r.HH]);
  return { top: top[1], chin: chin[1], cx: top[0], w: r.W * S, hh: r.HH * S };
}

// ---------------------------------------------------------------- alive layer
/** step-segment lengths (frames) for micro changes: faces change every 3-6 f */
const SEGS = [3, 5, 4, 6, 3, 4, 5, 3, 6, 4];
const SEG_SUM = SEGS.reduce((a, b) => a + b, 0);
const segAt = (f: number, seed: number) => {
  const off = Math.floor(erand(seed, 1) * SEG_SUM), x = f + off, cyc = Math.floor(x / SEG_SUM);
  let r = x - cyc * SEG_SUM, i = 0;
  while (r >= SEGS[i]) { r -= SEGS[i]; i++; }
  return { idx: cyc * SEGS.length + i, start: f - r };
};
/** blink amount at frame f: a 4-frame blink every 2-4 s (seeded) */
export const eggBlink = (f: number, seed: number) => {
  let t = Math.floor(erand(seed, 7) * 70) + 10, k = 0;
  while (t + 4 <= f) { t += 60 + Math.floor(erand(seed, 20 + k) * 60); k++; }
  const d = f - t; return d >= 0 && d < 4 ? [0.5, 1, 1, 0.5][d] : 0;
};
export type AliveOpts = { talk?: boolean; still?: boolean; exprFrom?: EggExpr; exprAt?: number; energy?: number };
/** the automatic "alive" layer: given the frame, a seed and the authored pose, returns the pose with a breathing bob
 *  (±1.5 % head H at 1-2 Hz), micro brow/eye shifts every 3-6 f, expression variants, blinks (4 f every 2-4 s), a
 *  2-frame pop when the expression changes (exprFrom/exprAt), a mouth flap every 3-4 f when talking, and the tick
 *  for wobbly extras. Values are quantised so canvas cards can be cached between changes. */
export function eggAlive(f: number, seed: number, base: EggPose, opt: AliveOpts = {}): EggPose {
  if (opt.still) return { tick: f, ...base };
  const expr = base.expr ?? "neutral", hot = expr === "panic" || expr === "shocked" || expr === "angry" || expr === "gag" || expr === "disgust";
  const energy = opt.energy ?? (hot ? 1.6 : 1);
  const sg = segAt(f, seed), k = sg.idx;
  const HH = BASE_W * 0.92;
  const hz = (hot ? 1.9 : 1.15) + 0.5 * erand(seed, 3);
  // breathing bob ±1.5 % head H (plus a small faster sway so no two frames hold the exact same card), 0.2-unit steps
  const bob = Math.round((0.015 * HH * energy * Math.sin((2 * Math.PI * hz * f) / 30 + erand(seed, 4) * 6.28) + 0.9 * Math.sin((2 * Math.PI * 2.9 * f) / 30 + seed)) * 5) / 5;
  const browDY = Math.round((erand(seed, 100 + k) - 0.5) * 2.4 * energy * 2) / 2;
  const eyeDX = hot ? Math.round((erand(seed, 300 + k) - 0.5) * 3 * 2) / 2 : Math.round((erand(seed, 300 + k) - 0.5) * 1.4 * 2) / 2;
  const v = Math.floor(erand(seed, 500 + k) * 3);
  const o: EggPose = { ...base, tick: f, bob: (base.bob ?? 0) + bob, browDY: (base.browDY ?? 0) + browDY, eyeDX: (base.eyeDX ?? 0) + eyeDX, v: base.v ?? v };
  if (base.blink === undefined) o.blink = eggBlink(f, seed);
  if (opt.exprAt !== undefined && f >= opt.exprAt && f < opt.exprAt + 2) { o.blink = Math.max(o.blink ?? 0, 0.4); o.squash = 0.96; o.expr = f === opt.exprAt && opt.exprFrom ? opt.exprFrom : expr; o.browDY = (o.browDY ?? 0) - 2; }
  if (opt.talk && !base.mouth) { const T: EggMouthOv[] = ["open", "closed", "mid", "wide", "closed", "oo", "mid"]; o.mouth = T[Math.floor(erand(seed, 700 + Math.floor((f + seed) / 3.5)) * T.length)]; }
  return o;
}
