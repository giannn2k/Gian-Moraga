// LEAD: the 35-shot plan of "The Last Match" (compare/reports/motion.md section 5), as data.
// Every shot: frames, transition in, light preset, world state, camera keys (world metres, built from World anchors),
// cast (who stands where doing what), DOF.
import * as THREE from "three";

export const FPS = 30;
export const TOTAL = 1757;
export type V3 = [number, number, number];
export type Anchors = Record<string, THREE.Vector3>;
export type Ease = "hold" | "in" | "out" | "glide" | "lin";
export type Key = { f: number; p: V3; l: V3; fov?: number; roll?: number; e?: Ease }; // e = ease of the segment ENDING at this key
export type Trans = "open" | "cut" | "diss" | "flash" | "move";
export type Light = "day" | "storm" | "dawn";

export type Pose = "stand" | "walk" | "run" | "sit" | "point" | "hold" | "row" | "write" | "laugh" | "cheer" | "climb";
export type Who = "ada" | "master" | `worker${number}` | `towns${number}` | `fisher${number}`;
export type CastItem = {
  who: Who; p: V3; pose: Pose; expr?: string; look?: number; phase?: number; headTilt?: number; tilt?: number; blink?: number;
  talk?: boolean; hand?: "match" | "lantern" | "pen" | "ledger" | "bag" | null; flame?: number; facing?: -1 | 0 | 1; wet?: boolean; scale?: number;
};
export type WorldBits = {
  towerStage?: "none" | "frame" | "done"; lamp?: number; beamYaw?: number; craneSwing?: number; cableSnapped?: number; rain?: number;
  boats?: number; rowboat?: { x: number; z: number; yaw: number; oar: number } | null; inside?: boolean;
};
export type Shot = {
  id: number; f0: number; f1: number; tin: Trans; light: Light; frame: "CU" | "MS" | "W";
  keys: (a: Anchors) => Key[];
  cast?: (f: number, a: Anchors) => CastItem[];
  world?: (f: number, a: Anchors) => WorldBits;
  focus?: (f: number, a: Anchors) => V3; // DOF focus point (default: first cast item, else the look point)
};

// ---------- helpers ----------
const v = (a: THREE.Vector3, dx = 0, dy = 0, dz = 0): V3 => [a.x + dx, a.y + dy, a.z + dz];
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const easeIn = (u: number) => u * u * u;
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
export const glide = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
const EASES: Record<Ease, (u: number) => number> = { hold: () => 0, in: easeIn, out: easeOut, glide, lin: (u) => u };
/** snap 0->1 over n frames starting at a (pose-to-pose, ref characters move in 4-6 f snaps) */
export const snap = (f: number, a: number, n = 5) => glide(seg(f, a, a + n));
const blinkAt = (f: number, list: number[]) => { for (const b of list) { const d = f - b; if (d >= 0 && d < 3) return [0.6, 1, 0.5][d]; } return 0; };
const BLINKS = Array.from({ length: 22 }, (_, i) => 18 + i * 79 + ((i * 37) % 23));
export const blink = (f: number) => blinkAt(f, BLINKS);
/** talk flap: open/closed every 3 f (diegetic dialogue only) */
const flap = (f: number) => Math.floor(f / 3) % 2 === 0;
const lerpV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** dolly p toward l by fraction k (push-in) */
const toward = (p: V3, l: V3, k: number): V3 => lerpV(p, l, k);

// ---------- the 35 shots ----------
export const SHOTS: Shot[] = [
  // 1 hook: CU Ada in the dark lantern room, lit by her match
  { id: 1, f0: 0, f1: 40, tin: "open", light: "storm", frame: "CU",
    keys: (a) => { const s = v(a.lanternRoom, 0.9, 1.45, 1.6), l = v(a.lanternRoom, 0.15, 1.38, 0); return [
      { f: 0, p: s, l, fov: 34 }, { f: 22, p: s, l, e: "hold" }, { f: 36, p: toward(s, l, 0.2), l, e: "in" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.lanternRoom, 0.15, 0, 0), pose: "hold", hand: "match", flame: snap(f, 30, 3), expr: f < 20 ? "stern" : "determined",
      headTilt: -0.1 * snap(f, 6), look: 0.5 * snap(f, 28), blink: f >= 14 && f < 16 ? 1 : 0, wet: true }],
    world: () => ({ towerStage: "done", lamp: 0, rain: 1, inside: true }) },
  // 2 "beat a rich man": master MS on the dock under a lamp
  { id: 2, f0: 40, f1: 71, tin: "cut", light: "day", frame: "MS",
    keys: (a) => { const l = v(a.lampPost1, 0.8, 1.3, 0.6); return [
      { f: 40, p: v(a.lampPost1, 3.6, 1.7, 6.2), l, fov: 36, roll: 0 }, { f: 49, p: v(a.lampPost1, 2.4, 1.55, 5.2), l, e: "out" },
      { f: 51, p: v(a.lampPost1, 2.4, 1.55, 5.2), l, e: "hold", roll: 0 }, { f: 59, p: v(a.lampPost1, 2.3, 1.55, 5.0), l, roll: 0.07, e: "glide" }]; },
    cast: (f, a) => [{ who: "master", p: v(a.lampPost1, 0.8, 0, 0.6), pose: "stand", expr: "smug", tilt: -0.1 * snap(f, 51), blink: blink(f) }],
    world: () => ({ towerStage: "frame" }) },
  // 3 "twenty hired workers": pull from master to the workers strolling
  { id: 3, f0: 71, f1: 103, tin: "move", light: "day", frame: "W",
    keys: (a) => { const l = v(a.quayCentre, 0, 1.2, -1); return [
      { f: 71, p: v(a.quayCentre, 3, 2.2, 9), l, fov: 40 }, { f: 103, p: v(a.quayCentre, 4, 3.4, 17), l, e: "out" }]; },
    cast: (f, a) => workers(f, a.quayCentre, 1.0, 0.9) },
  // 4 "and a steam crane": tilt up the crane, jib lands f122
  { id: 4, f0: 103, f1: 143, tin: "move", light: "day", frame: "W",
    keys: (a) => { const p = v(a.craneBase, 9, 2.0, 13); return [
      { f: 103, p, l: v(a.craneBase, 0, 2, 0), fov: 44 }, { f: 122, p, l: v(a.craneBase, -2, 12, -2), e: "in" }]; },
    world: (f) => ({ towerStage: "frame", craneSwing: -0.6 * (1 - easeOut(seg(f, 103, 122))) }) },
  // 5 "Gull Harbor, 1906": storm wide of the harbour, town lights; arrival tilt down from the sky
  { id: 5, f0: 143, f1: 211, tin: "flash", light: "storm", frame: "W",
    keys: (a) => { const p = v(a.pierEnd, 14, 9, -14); return [
      { f: 143, p, l: v(a.quayCentre, -4, 22, 10), fov: 46 }, { f: 160, p, l: v(a.quayCentre, -4, 4, 10), e: "out" }]; },
    world: () => ({ towerStage: "none", rain: 1 }) },
  // 6 "Twelve men drowned that winter": Ada among the crosses
  { id: 6, f0: 211, f1: 262, tin: "diss", light: "storm", frame: "MS",
    keys: (a) => { const l = v(a.graves, 0, 1.3, 0), s = v(a.graves, 3.5, 2.0, 7.5); return [
      { f: 206, p: s, l, fov: 38 }, { f: 226, p: s, l, e: "hold" }, { f: 242, p: toward(s, l, 0.35), l, e: "glide" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.graves, 0.4, 0, 0.6), pose: "stand", hand: "lantern", expr: f < 230 ? "stern" : "pained",
      headTilt: -0.07 * snap(f, 234), blink: f >= 228 && f < 230 ? 1 : 0, wet: true }],
    world: () => ({ towerStage: "none", rain: 1 }) },
  // 7 "because the harbor had no light": crane up over Ada's shoulder to the dark headland
  { id: 7, f0: 262, f1: 317, tin: "move", light: "storm", frame: "W",
    keys: (a) => { const l0 = v(a.graves, 0, 1.3, 0), l1 = v(a.towerBase, 0, 4, 0); return [
      { f: 262, p: v(a.graves, 1.6, 2.3, 3.2), l: l0, fov: 40 }, { f: 292, p: v(a.graves, 2.0, 5.5, 6.0), l: l1, e: "glide" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.graves, 0.4, 0, 0.6), pose: "stand", hand: "lantern", expr: "pained", look: snap(f, 265), facing: -1, wet: true }],
    world: () => ({ towerStage: "none", rain: 1 }) },
  // 8 "So the harbor master made it a race": master on the dock under a lamp, push on "race"
  { id: 8, f0: 317, f1: 376, tin: "cut", light: "day", frame: "MS",
    keys: (a) => { const l = v(a.lampPost1, 0.8, 1.45, 0.6), s = v(a.lampPost1, 2.2, 1.6, 6.0); return [
      { f: 317, p: s, l, fov: 36 }, { f: 342, p: s, l, e: "hold" }, { f: 358, p: toward(s, l, 0.3), l, e: "in" }]; },
    cast: (f, a) => [{ who: "master", p: v(a.lampPost1, 0.8, 0, 0.6), pose: f >= 344 ? "point" : "stand", expr: f >= 352 ? "shout" : "smug",
      headTilt: 0.14 * snap(f, 356, 4), blink: blink(f) }, ...crowd(f, a.lampPost1, 6, 0)],
    world: () => ({ towerStage: "frame" }) },
  // 9 "Whoever lit the new tower first": tilt up to the half-built tower
  { id: 9, f0: 376, f1: 438, tin: "move", light: "day", frame: "W",
    keys: (a) => { const p = v(a.towerBase, 16, 3.5, 30); return [
      { f: 376, p, l: v(a.towerBase, 10, 0, 25), fov: 42 }, { f: 398, p, l: v(a.towerBase, 0, 8, 0), e: "in" }, { f: 438, p: toward(p, v(a.towerBase, 0, 8, 0), 0.1), l: v(a.towerBase, 0, 8, 0), e: "lin" }]; },
    world: () => ({ towerStage: "frame", craneSwing: 0.2 }) },
  // 10 "and its wage, for life": CU master holding a pay ledger, smug
  { id: 10, f0: 438, f1: 495, tin: "diss", light: "day", frame: "CU",
    keys: (a) => { const l = v(a.signTable, -0.6, 1.55, 0.3), s = v(a.signTable, 0.3, 1.6, 2.4); return [
      { f: 433, p: s, l, fov: 32 }, { f: 466, p: s, l, e: "hold" }, { f: 478, p: toward(s, l, 0.15), l, e: "glide" }]; },
    cast: (f, a) => [{ who: "master", p: v(a.signTable, -0.6, 0, 0.3), pose: "hold", hand: "ledger", expr: f >= 451 ? "smug" : "neutral",
      headTilt: -0.14 * snap(f, 476, 4), blink: f >= 449 && f < 451 ? 1 : 0 }] },
  // 11 "He sent twenty hired men": wide low angle, workers marching in step, truck left
  { id: 11, f0: 495, f1: 538, tin: "cut", light: "day", frame: "W",
    keys: (a) => { const l = v(a.quayCentre, -2, 2.2, -1); return [
      { f: 495, p: v(a.quayCentre, 4, 0.9, 8), l, fov: 42 }, { f: 538, p: v(a.quayCentre, -1.5, 0.9, 8), l: v(a.quayCentre, -7.5, 2.2, -1), e: "lin" }]; },
    cast: (f, a) => workers(f, a.quayCentre, 1.1, 0, -((f - 495) / 30) * 1.3) },
  // 12 "and a steam crane": fly-in to the boiler, steam burst f550
  { id: 12, f0: 538, f1: 571, tin: "move", light: "day", frame: "MS",
    keys: (a) => { const l = v(a.craneBase, 0, 1.6, 0); return [
      { f: 538, p: v(a.craneBase, 8, 3.0, 9), l, fov: 40 }, { f: 552, p: v(a.craneBase, 3.0, 2.0, 4.2), l, e: "out" }]; },
    world: () => ({ towerStage: "frame" }) },
  // 13 "Old Ada mended nets for the widows": Ada sitting on a crate with a net
  { id: 13, f0: 571, f1: 632, tin: "diss", light: "day", frame: "MS",
    keys: (a) => { const l = v(a.netCorner, 0, 0.9, 0); return [
      { f: 566, p: v(a.netCorner, 1.2, 3.2, 4.5), l, fov: 38 }, { f: 590, p: v(a.netCorner, 1.0, 1.6, 4.0), l, e: "out" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.netCorner, 0, 0, 0), pose: "sit", expr: "neutral", headTilt: -0.09, phase: Math.floor((f - 571) / 20) % 2, blink: blink(f) },
      { who: "towns1", p: v(a.netCorner, -1.6, 0, -0.8), pose: "sit", expr: "neutral" }, { who: "towns4", p: v(a.netCorner, 1.7, 0, -1.2), pose: "stand", expr: "worried" }] },
  // 14 "The sea took her husband ten winters ago": pull + pan to the sea
  { id: 14, f0: 632, f1: 697, tin: "move", light: "day", frame: "W",
    keys: (a) => { const l0 = v(a.netCorner, 0, 0.9, 0); return [
      { f: 632, p: v(a.netCorner, 1.0, 1.6, 4.0), l: l0, fov: 38 }, { f: 692, p: v(a.netCorner, 3.0, 3.0, 9.0), l: v(a.netCorner, 6, 1.0, -25), e: "glide" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.netCorner, 0, 0, 0), pose: "sit", expr: "pained", look: snap(f, 636, 8), headTilt: 0.1 * snap(f, 640), blink: f >= 670 && f < 672 ? 1 : 0 }] },
  // 15 "and left her a rowboat and his lantern": moored rowboat -> CU the lantern
  { id: 15, f0: 697, f1: 763, tin: "diss", light: "day", frame: "MS",
    keys: (a) => { const b = v(a.pierEnd, 1.8, -1.0, -2.0); const s: V3 = [b[0] + 3.5, b[1] + 2.2, b[2] + 3.0]; const lan: V3 = [b[0] - 0.4, b[1] + 0.75, b[2] + 0.6]; return [
      { f: 692, p: s, l: b, fov: 38 }, { f: 710, p: s, l: b, e: "hold" }, { f: 736, p: toward(s, b, 0.2), l: b, e: "lin" }, { f: 744, p: toward(s, lan, 0.55), l: lan, fov: 32, e: "out" }]; },
    world: (f, a) => ({ towerStage: "frame", rowboat: { x: a.pierEnd.x + 1.8, z: a.pierEnd.z - 2.0, yaw: 0.3, oar: 0 } }) },
  // 16 "When she signed up": Ada at the sign-up table
  { id: 16, f0: 763, f1: 796, tin: "cut", light: "day", frame: "MS",
    keys: (a) => { const l = v(a.signTable, 0, 1.2, 0); return [{ f: 763, p: v(a.signTable, -2.4, 1.7, 3.6), l, fov: 36 }, { f: 796, p: v(a.signTable, -2.3, 1.7, 3.4), l, e: "lin" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.signTable, -0.3, 0, 0.75), pose: f >= 775 ? "write" : "stand", hand: "pen", tilt: 0.1 * snap(f, 772), expr: "determined", blink: blink(f) },
      { who: "master", p: v(a.signTable, 0.6, 0, -0.9), pose: "stand", expr: "neutral" }, ...crowd(f, a.signTable, 4, 1)] },
  // 17 "he laughed in front of the whole dock": swing to the master laughing, pull to the crowd
  { id: 17, f0: 796, f1: 853, tin: "move", light: "day", frame: "MS",
    keys: (a) => { const l = v(a.signTable, 0.6, 1.5, -0.9); const s = v(a.signTable, 2.6, 1.7, 2.0); return [
      { f: 796, p: v(a.signTable, 0, 1.7, 3.4), l: v(a.signTable, -0.3, 1.3, 0.75), fov: 36 }, { f: 806, p: s, l, e: "out", roll: -0.08 }, { f: 820, p: s, l, e: "hold", roll: -0.08 },
      { f: 853, p: v(a.signTable, 6.5, 3.6, 9), l: v(a.signTable, 0, 1.2, -0.5), e: "lin", roll: 0 }]; },
    cast: (f, a) => [{ who: "master", p: v(a.signTable, 0.6, 0, -0.9), pose: "laugh", expr: f >= 801 && f < 832 ? (flap(f) ? "laugh" : "grin") : "grin", tilt: -0.12 * snap(f, 801, 4) },
      { who: "ada", p: v(a.signTable, -0.3, 0, 0.75), pose: "stand", expr: "stern", facing: 1 }, ...crowd(f, a.signTable, 9, 2, true)] },
  // 18 "That night, the worst storm in years": storm sky -> sea, thunder f884
  { id: 18, f0: 853, f1: 906, tin: "flash", light: "storm", frame: "W",
    keys: (a) => { const p = v(a.pierEnd, 6, 7, -6); return [
      { f: 853, p, l: v(a.pierEnd, 0, 30, -60), fov: 48 }, { f: 863, p, l: v(a.pierEnd, 0, 4, -60), e: "out" }, { f: 884, p, l: v(a.pierEnd, 0, 4, -60), e: "hold" }, { f: 896, p: toward(p, v(a.pierEnd, 0, 4, -60), 0.06), l: v(a.pierEnd, 0, 4, -60), e: "glide" }]; },
    world: () => ({ towerStage: "done", rain: 1, lamp: 0 }) },
  // 19 "rolled in": fly low over the swells
  { id: 19, f0: 906, f1: 925, tin: "move", light: "storm", frame: "W",
    keys: (a) => [{ f: 906, p: v(a.pierEnd, 4, 3.2, -14), l: v(a.pierEnd, 8, 2, -80), fov: 50 }, { f: 925, p: v(a.pierEnd, 7, 2.6, -40), l: v(a.pierEnd, 14, 2, -100), e: "lin" }],
    world: () => ({ towerStage: "done", rain: 1 }) },
  // 20 "with three boats still out past the point": three lanterns past the rocks
  { id: 20, f0: 925, f1: 997, tin: "move", light: "storm", frame: "W",
    keys: (a) => { const l = v(a.pointRocks, 4, 2, -8); return [
      { f: 925, p: v(a.pierEnd, 7, 2.6, -40), l, fov: 46, roll: 0 }, { f: 943, p: v(a.pierEnd, 10, 3.0, -56), l, e: "out", roll: 0.05 }, { f: 997, p: v(a.pierEnd, 10.3, 3.0, -57), l, e: "lin", roll: 0.05 }]; },
    world: () => ({ towerStage: "done", rain: 1, boats: 0 }) },
  // 21 "The crane's cable snapped": crane jib in the rain, snap f1022
  { id: 21, f0: 997, f1: 1042, tin: "cut", light: "storm", frame: "MS",
    keys: (a) => { const p = v(a.craneBase, 7, 4, 10); return [{ f: 997, p, l: v(a.craneBase, -1, 6, -1), fov: 42 }, { f: 1022, p, l: v(a.craneBase, -3, 14, -3), e: "in" }]; },
    world: (f) => ({ towerStage: "done", rain: 1, cableSnapped: f >= 1022 ? (f - 1022) / 30 : 0, craneSwing: 0.15 * Math.sin(f / 9) }) },
  // 22 "His men ran.": dock, workers run off screen-left
  { id: 22, f0: 1042, f1: 1073, tin: "cut", light: "storm", frame: "W",
    keys: (a) => [{ f: 1042, p: v(a.craneBase, 6, 2.2, 12), l: v(a.craneBase, -1, 1.5, 0), fov: 44 }],
    cast: (f, a) => workers(f, a.craneBase, 2.0, 0, -((f - 1042) / 30) * 6.0, true) ,
    world: () => ({ towerStage: "done", rain: 1, cableSnapped: 1.5 }) },
  // 23 "So did he.": master MS, head snap to camera, exits
  { id: 23, f0: 1073, f1: 1103, tin: "cut", light: "storm", frame: "MS",
    keys: (a) => [{ f: 1073, p: v(a.craneBase, 2.2, 1.6, 6.4), l: v(a.craneBase, 0.6, 1.4, 2.6), fov: 36 }],
    cast: (f, a) => [{ who: "master", p: v(a.craneBase, 0.6 - Math.max(0, f - 1080) * 0.12, 0, 2.6), pose: f >= 1080 ? "run" : "stand", phase: f / 4,
      expr: "shock", headTilt: 0.17 * snap(f, 1073, 4), facing: f >= 1080 ? -1 : 0, wet: true }],
    world: () => ({ towerStage: "done", rain: 1, cableSnapped: 2 }) },
  // 24 "Luckily, the tower was finished.": the new tower from below
  { id: 24, f0: 1103, f1: 1168, tin: "diss", light: "storm", frame: "W",
    keys: (a) => { const l = v(a.towerBase, 0, 16, 0); const s = v(a.towerBase, 5, 1.5, 13); return [
      { f: 1098, p: s, l, fov: 46 }, { f: 1140, p: toward(s, l, 0.04), l, e: "lin" }, { f: 1152, p: toward(s, l, 0.13), l, e: "glide" }]; },
    world: () => ({ towerStage: "done", rain: 1, lamp: 0 }) },
  // 25 "Unluckily, nobody was willing to climb it": worker group, then tilt up to the tower top
  { id: 25, f0: 1168, f1: 1243, tin: "cut", light: "storm", frame: "MS",
    keys: (a) => { const p = v(a.towerBase, 3.5, 1.7, 9.5); return [
      { f: 1168, p, l: v(a.towerBase, 1, 1.3, 5), fov: 42 }, { f: 1212, p, l: v(a.towerBase, 1, 1.3, 5), e: "hold" }, { f: 1228, p, l: v(a.towerBase, 0, 22, 0), e: "in" }]; },
    cast: (f, a) => workers(f, v3(a.towerBase, 1, 0, 5), 0, 0, 0, false, true),
    world: () => ({ towerStage: "done", rain: 1, lamp: 0 }) },
  // 26 "Ada rowed out alone.": pull out to a wide of Ada on the black sea
  { id: 26, f0: 1243, f1: 1291, tin: "flash", light: "storm", frame: "W",
    keys: (a) => { const b = rowAt(1243, a); const l: V3 = [b.x, 1.0, b.z]; return [
      { f: 1243, p: [b.x + 3, 2.4, b.z + 4], l, fov: 40 }, { f: 1288, p: [b.x + 9, 6, b.z + 14], l, e: "out" }]; },
    cast: (f, a) => { const b = rowAt(f, a); return [{ who: "ada", p: [b.x, b.y, b.z], pose: "row", phase: f / 30 * 0.8, expr: "determined", wet: true, hand: null }]; },
    world: (f, a) => ({ towerStage: "done", rain: 1, rowboat: rowAt(f, a) }) },
  // 27 "She had searched those rocks every morning for ten years.": Ada rowing MS -> CU face
  { id: 27, f0: 1291, f1: 1379, tin: "diss", light: "storm", frame: "MS",
    keys: (a) => { const b = rowAt(1330, a); const l: V3 = [b.x, 1.3, b.z]; const s: V3 = [b.x + 2.4, 1.9, b.z + 3.4]; return [
      { f: 1286, p: s, l, fov: 38 }, { f: 1340, p: s, l, e: "hold" }, { f: 1360, p: toward(s, l, 0.45), l, e: "in" }]; },
    cast: (f, a) => { const b = rowAt(1330, a); return [{ who: "ada", p: [b.x, b.y, b.z], pose: "row", phase: f < 1355 ? f / 30 * 0.8 : 1355 / 30 * 0.8,
      expr: "stern", headTilt: -0.1 * snap(f, 1355), blink: f >= 1353 && f < 1355 ? 1 : 0, wet: true }]; },
    world: (f, a) => ({ towerStage: "done", rain: 1, rowboat: { ...rowAt(1330, a), oar: f < 1355 ? f / 30 * 0.8 : 1355 / 30 * 0.8 } }) },
  // 28 "Soaked and shaking": CU Ada at the tower door
  { id: 28, f0: 1379, f1: 1415, tin: "cut", light: "storm", frame: "CU",
    keys: (a) => { const l = v(a.towerDoor, 0, 1.4, 0.6); return [{ f: 1379, p: v(a.towerDoor, 0.9, 1.55, 2.9), l, fov: 34 }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.towerDoor, (f >= 1396 && f < 1412 ? (Math.floor(f / 2) % 2 ? 0.01 : -0.01) : 0), 0, 0.6), pose: "hold", hand: "lantern",
      expr: f < 1396 ? "determined" : "worried", wet: true, blink: blink(f) }],
    world: () => ({ towerStage: "done", rain: 1 }) },
  // 29 "she climbed two hundred steps": camera climbs the shaft
  { id: 29, f0: 1415, f1: 1466, tin: "move", light: "storm", frame: "W",
    keys: (a) => [{ f: 1415, p: v(a.stairBottom, 0, 1.6, 0), l: v(a.stairBottom, 0, 8, 0.01), fov: 60 }, { f: 1420, p: v(a.stairBottom, 0, 1.6, 0), l: v(a.stairBottom, 0, 8, 0.01), e: "hold" },
      { f: 1450, p: v(a.stairTop, 0, -2, 0), l: v(a.stairTop, 0, 6, 0.01), e: "in" }],
    cast: (f, a) => { const u = easeIn(seg(f, 1418, 1452)); return [{ who: "ada", p: lerpV(v(a.stairBottom, 1.2, 0.6, 0), v(a.stairTop, 1.2, -1.2, 0), u), pose: "climb", phase: f / 5, hand: "lantern", wet: true }]; },
    world: () => ({ towerStage: "done", rain: 1, inside: true }) },
  // 30 "and struck her last match": CU Ada beside the lamp (strike f1471, flare f1493)
  { id: 30, f0: 1466, f1: 1512, tin: "cut", light: "storm", frame: "CU",
    keys: (a) => { const s = v(a.lanternRoom, 0.9, 1.45, 1.6), l = v(a.lanternRoom, 0.15, 1.38, 0); return [
      { f: 1466, p: s, l, fov: 34 }, { f: 1488, p: s, l, e: "hold" }, { f: 1500, p: toward(s, l, 0.2), l, e: "glide" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.lanternRoom, 0.15, 0, 0), pose: "hold", hand: "match", flame: f >= 1491 ? snap(f, 1491, 3) : 0, tilt: f >= 1471 && f < 1476 ? 0.08 : 0,
      expr: f < 1493 ? "determined" : "worried", look: 0.5, blink: blink(f), wet: true }],
    world: () => ({ towerStage: "done", lamp: 0, rain: 1, inside: true }) },
  // 31 "By her light": the lamp catches f1515, pull out through the glass
  { id: 31, f0: 1512, f1: 1538, tin: "move", light: "storm", frame: "MS",
    keys: (a) => { const l = v(a.lampCentre, 0, 0, 0); return [{ f: 1512, p: v(a.lanternRoom, 0.9, 1.45, 1.6), l: v(a.lanternRoom, 0.15, 1.38, 0), fov: 34 },
      { f: 1518, p: v(a.lanternRoom, 0.9, 1.45, 1.6), l: v(a.lanternRoom, 0.15, 1.38, 0), e: "hold" }, { f: 1538, p: v(a.lampCentre, 3.0, 0.4, 7.5), l, fov: 40, e: "out" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.lanternRoom, 0.15, 0, 0), pose: "hold", hand: "match", flame: 1 - seg(f, 1520, 1530), expr: f >= 1516 ? "relief" : "worried", look: 1,
      headTilt: 0.14 * snap(f, 1515), blink: f >= 1516 && f < 1518 ? 1 : 0, wet: true }],
    world: (f) => ({ towerStage: "done", lamp: easeOut(seg(f, 1515, 1524)), beamYaw: (f - 1515) * 0.035, rain: 1 }) },
  // 32 "all three boats found the harbor": wide sea, beam sweeping, three boats heading in
  { id: 32, f0: 1538, f1: 1581, tin: "diss", light: "storm", frame: "W",
    keys: (a) => { const p = v(a.towerBase, 30, 26, -40); const l = v(a.pointRocks, -20, 0, 40); return [{ f: 1533, p: toward(p, l, -0.1), l, fov: 50 }, { f: 1545, p, l, e: "out" }, { f: 1581, p: toward(p, l, 0.05), l, e: "lin" }]; },
    world: (f) => ({ towerStage: "done", lamp: 1, beamYaw: (f - 1515) * 0.035, rain: 1 - seg(f, 1538, 1581) * 0.6, boats: seg(f, 1533, 1581) * 0.5 }) },
  // 33 "before dawn": dawn harbour, boats moored, crane up
  { id: 33, f0: 1581, f1: 1609, tin: "diss", light: "dawn", frame: "W",
    keys: (a) => { const l = v(a.quayCentre, 0, 2, -10); return [{ f: 1576, p: v(a.pierEnd, 12, 4, 8), l, fov: 44 }, { f: 1609, p: v(a.pierEnd, 12, 7, 9), l, e: "lin" }]; },
    world: () => ({ towerStage: "done", lamp: 1, beamYaw: 2.2, rain: 0, boats: 1 }) },
  // 34 "The harbor master kept his money.": master clutching a money bag, sour
  { id: 34, f0: 1609, f1: 1663, tin: "cut", light: "dawn", frame: "MS",
    keys: (a) => { const l = v(a.lampPost1, 0.8, 1.35, 0.6), s = v(a.lampPost1, 2.1, 1.6, 5.2); return [{ f: 1609, p: s, l, fov: 36 }, { f: 1640, p: s, l, e: "hold" }, { f: 1652, p: toward(s, l, 0.12), l, e: "glide" }]; },
    cast: (f, a) => [{ who: "master", p: v(a.lampPost1, 0.8, 0, 0.6), pose: "hold", hand: "bag", expr: "sour", headTilt: -0.1 * snap(f, 1645), blink: f >= 1650 && f < 1652 ? 1 : 0 }],
    world: () => ({ towerStage: "done", lamp: 1, beamYaw: 2.4, boats: 1 }) },
  // 35 "Ada kept the lighthouse.": Ada on the gallery at dawn -> wide tower
  { id: 35, f0: 1663, f1: TOTAL, tin: "cut", light: "dawn", frame: "MS",
    keys: (a) => { const l = v(a.gallery, 0, 1.3, 0); return [{ f: 1663, p: v(a.gallery, 1.8, 1.7, 3.4), l, fov: 36 }, { f: 1684, p: v(a.gallery, 1.8, 1.7, 3.4), l, e: "hold" },
      { f: TOTAL, p: v(a.gallery, 14, 4, 30), l: v(a.gallery, 0, -6, 0), fov: 42, e: "glide" }]; },
    cast: (f, a) => [{ who: "ada", p: v(a.gallery, 0, 0, 0), pose: "stand", expr: "relief", headTilt: 0.09 * snap(f, 1672, 5), blink: blink(f) }],
    world: () => ({ towerStage: "done", lamp: 1, beamYaw: 2.6, boats: 1 }) },
];

// ---------- crowds ----------
function v3(a: THREE.Vector3, dx: number, dy: number, dz: number) { return new THREE.Vector3(a.x + dx, a.y + dy, a.z + dz); }
/** the 20 hired workers, a 5 x 4 block; walk speed in m/s (0 = standing), lateral offset, x drift (m), running, head-shaking */
export function workers(f: number, at: THREE.Vector3, speed: number, _lat = 0, dx = 0, run = false, shake = false): CastItem[] {
  const out: CastItem[] = [];
  for (let i = 0; i < 20; i++) {
    const r = Math.floor(i / 5), c = i % 5;
    const x = at.x + (c - 2) * 1.05 + (r % 2) * 0.35 + dx * (run ? 1 + (i % 3) * 0.15 : 1), z = at.z - 1.5 - r * 1.2;
    out.push({ who: `worker${i % 3}` as Who, p: [x, at.y, z], pose: run ? "run" : speed > 0 ? "walk" : "stand", phase: (f / 30) * (run ? 2 : 1.1) + (run ? i * 0.13 : 0),
      expr: run ? "shock" : shake ? "worried" : "neutral", facing: run ? -1 : speed > 0 ? -1 : 0, tilt: run ? -0.2 : 0,
      headTilt: shake && f >= 1189 && f < 1210 ? (Math.floor((f - 1189) / 6) % 2 ? 0.14 : -0.14) : 0, wet: run || shake });
  }
  return out;
}
/** townsfolk crowd in an arc behind a point; n people, seed; laugh = heads bob in 2 f snaps */
export function crowd(f: number, at: THREE.Vector3, n: number, seed: number, laugh = false): CastItem[] {
  const out: CastItem[] = [];
  for (let i = 0; i < n; i++) {
    const a = -1.2 + (i / Math.max(1, n - 1)) * 2.4, r = 3.2 + ((i * 7 + seed) % 3) * 0.7;
    out.push({ who: `towns${(i + seed * 3) % 8}` as Who, p: [at.x + Math.sin(a) * r, at.y, at.z - Math.cos(a) * r - 0.5], pose: "stand",
      expr: laugh ? (Math.floor((f + i * 2) / 4) % 2 ? "laugh" : "grin") : "neutral", tilt: laugh ? (Math.floor((f + i) / 2) % 2 ? 0.03 : -0.02) : 0 });
  }
  return out;
}
/** Ada's storm row: pier end -> headland landing, f1243-1379 */
export function rowAt(f: number, a: Anchors) {
  const u = seg(f, 1230, 1400), s = a.pierEnd, e = a.landing;
  const x = s.x + (e.x - s.x) * u, z = s.z - 2 + (e.z - s.z + 2) * u;
  return { x, y: 0.15, z, yaw: Math.atan2(e.x - s.x, e.z - s.z) + Math.PI, oar: f / 30 * 0.8 };
}

// ---------- per-frame lookup ----------
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && f >= SHOTS[i + 1].f0) i++; return i; };
/** dissolve weight of shot i at frame f (1 = fully this shot): dissolves are 10 f centred on the boundary */
export const DISS = 10;
export function activeShots(f: number): { i: number; w: number }[] {
  const i = shotAt(f), s = SHOTS[i];
  const nx = SHOTS[i + 1];
  if (s.tin === "diss" && f < s.f0 + DISS / 2) { const w = (f - (s.f0 - DISS / 2)) / DISS; return [{ i: i - 1, w: 1 - w }, { i, w }]; }
  if (nx && nx.tin === "diss" && f >= nx.f0 - DISS / 2) { const w = (f - (nx.f0 - DISS / 2)) / DISS; return [{ i, w: 1 - w }, { i: i + 1, w }]; }
  return [{ i, w: 1 }];
}
/** slot (0/1) a shot renders in: flips at every dissolve so the outgoing shot keeps its canvas */
export const SLOT: number[] = (() => { let s = 0; return SHOTS.map((sh, i) => { if (i > 0 && sh.tin === "diss") s ^= 1; return s; }); })();

/** camera of shot i at frame f */
export function camOf(i: number, f: number, a: Anchors) {
  const ks = SHOTS[i].keys(a);
  let k0 = ks[0], k1 = ks[0], u = 0;
  if (f <= ks[0].f) { k0 = k1 = ks[0]; }
  else if (f >= ks[ks.length - 1].f) { k0 = k1 = ks[ks.length - 1]; }
  else for (let j = 1; j < ks.length; j++) if (f < ks[j].f) { k0 = ks[j - 1]; k1 = ks[j]; u = EASES[k1.e ?? "glide"]((f - k0.f) / (k1.f - k0.f)); break; }
  const fov0 = k0.fov ?? ks.slice(0, ks.indexOf(k0) + 1).reduce((x, k) => k.fov ?? x, 40), fov1 = k1.fov ?? fov0;
  const r0 = k0.roll ?? 0, r1 = k1.roll ?? r0;
  return { p: lerpV(k0.p, k1.p, u), l: lerpV(k0.l, k1.l, u), fov: fov0 + (fov1 - fov0) * u, roll: r0 + (r1 - r0) * u };
}

// ---------- impacts: camera kicks (11 f, flip every 2 f, linear decay), flashes, lightning ----------
export const KICKS: { f: number; m: number }[] = [
  { f: 32, m: 0.012 }, { f: 122, m: 0.04 }, { f: 358, m: 0.01 }, { f: 550, m: 0.02 }, { f: 884, m: 0.05 }, { f: 1022, m: 0.05 }, { f: 1493, m: 0.012 }, { f: 1515, m: 0.03 },
];
export function kickAt(f: number) {
  let x = 0, y = 0;
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 11) { const s = (Math.floor(d / 2) % 2 ? -1 : 1) * k.m * (1 - d / 11); x += s; y += s * 0.6; } }
  return [x, y] as const;
}
/** lightning bolts: frame and strength */
export const BOLTS: { f: number; s: number }[] = [{ f: 143, s: 0.8 }, { f: 853, s: 0.9 }, { f: 884, s: 1.0 }, { f: 1022, s: 0.6 }, { f: 1110, s: 0.5 }, { f: 1243, s: 0.7 }, { f: 1330, s: 0.35 }];
export function lightningAt(f: number) {
  let v = 0; for (const b of BOLTS) { const d = f - b.f; if (d >= 0 && d < 14) v = Math.max(v, b.s * [1, 0.35, 0.9, 0.5, 0.3, 0.2, 0.12, 0.08, 0.05, 0.03, 0.02, 0.01, 0, 0][d]); } return v;
}
/** white flash on flash-cuts: 3 f */
export function flashAt(f: number) { for (const s of SHOTS) if (s.tin === "flash") { const d = f - s.f0; if (d >= 0 && d < 3) return [0.85, 0.45, 0.15][d]; } return 0; }
/** DOF strength by framing (lens blur cInf) */
export const CINF = { CU: 9, MS: 6.5, W: 3 } as const;
