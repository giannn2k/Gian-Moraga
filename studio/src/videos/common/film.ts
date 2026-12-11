// Shared film engine: shot table types, camera keys + eases, dissolve slots, kicks, lightning, flashes. Each film's shots.ts
// supplies a Shot[] table and calls these with it.
// Every shot: frames, transition in, light preset, world state, camera keys (world metres, built from World anchors),
// cast (who stands where doing what), DOF.
import * as THREE from "three";

export const FPS = 30;
export type V3 = [number, number, number];
export type Anchors = Record<string, THREE.Vector3>;
export type Ease = "hold" | "in" | "out" | "glide" | "lin";
export type Key = { f: number; p: V3; l: V3; fov?: number; roll?: number; e?: Ease }; // e = ease of the segment ENDING at this key
export type Trans = "open" | "cut" | "diss" | "flash" | "move";
export type Light = string;

export type Pose = string;
export type Who = string;
export type CastItem = {
  who: Who; p: V3; pose: Pose; expr?: string; look?: number; phase?: number; headTilt?: number; tilt?: number; blink?: number;
  talk?: boolean; hand?: string | null; flame?: number; facing?: -1 | 0 | 1; wet?: boolean; scale?: number;
};
export type WorldBits = Record<string, unknown> & {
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
export const v = (a: THREE.Vector3, dx = 0, dy = 0, dz = 0): V3 => [a.x + dx, a.y + dy, a.z + dz];
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const easeIn = (u: number) => u * u * u;
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
export const glide = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
export const EASES: Record<Ease, (u: number) => number> = { hold: () => 0, in: easeIn, out: easeOut, glide, lin: (u) => u };
/** snap 0->1 over n frames starting at a (pose-to-pose, ref characters move in 4-6 f snaps) */
export const snap = (f: number, a: number, n = 5) => glide(seg(f, a, a + n));
export const blinkAt = (f: number, list: number[]) => { for (const b of list) { const d = f - b; if (d >= 0 && d < 3) return [0.6, 1, 0.5][d]; } return 0; };
const BLINKS = Array.from({ length: 22 }, (_, i) => 18 + i * 79 + ((i * 37) % 23));
export const blink = (f: number) => blinkAt(f, BLINKS);
/** talk flap: open/closed every 3 f (diegetic dialogue only) */
export const flap = (f: number) => Math.floor(f / 3) % 2 === 0;
export const lerpV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** dolly p toward l by fraction k (push-in) */
export const toward = (p: V3, l: V3, k: number): V3 => lerpV(p, l, k);


// ---------- per-frame lookup (parameterised) ----------
export const DISS = 10;
export const shotIndex = (S: Shot[], f: number) => { let i = 0; while (i + 1 < S.length && f >= S[i + 1].f0) i++; return i; };
export function activeOf(S: Shot[], f: number): { i: number; w: number }[] {
  const i = shotIndex(S, f), s = S[i], nx = S[i + 1];
  if (s.tin === "diss" && f < s.f0 + DISS / 2 && i > 0) { const w = (f - (s.f0 - DISS / 2)) / DISS; return [{ i: i - 1, w: 1 - w }, { i, w }]; }
  if (nx && nx.tin === "diss" && f >= nx.f0 - DISS / 2) { const w = (f - (nx.f0 - DISS / 2)) / DISS; return [{ i, w: 1 - w }, { i: i + 1, w }]; }
  return [{ i, w: 1 }];
}
export const slotsOf = (S: Shot[]) => { let s = 0; return S.map((sh, i) => { if (i > 0 && sh.tin === "diss") s ^= 1; return s; }); };
export function camOfShot(sh: Shot, f: number, a: Anchors) {
  const ks = sh.keys(a);
  let k0 = ks[0], k1 = ks[0], u = 0;
  if (f >= ks[ks.length - 1].f) { k0 = k1 = ks[ks.length - 1]; }
  else if (f > ks[0].f) for (let j = 1; j < ks.length; j++) if (f < ks[j].f) { k0 = ks[j - 1]; k1 = ks[j]; u = EASES[k1.e ?? "glide"]((f - k0.f) / (k1.f - k0.f)); break; }
  const i0 = ks.indexOf(k0);
  const fov0 = ks.slice(0, i0 + 1).reduce((x, k) => k.fov ?? x, 40), fov1 = k1.fov ?? fov0;
  const r0 = ks.slice(0, i0 + 1).reduce((x, k) => k.roll ?? x, 0), r1 = k1.roll ?? r0;
  return { p: lerpV(k0.p, k1.p, u), l: lerpV(k0.l, k1.l, u), fov: fov0 + (fov1 - fov0) * u, roll: r0 + (r1 - r0) * u };
}
export function kickOf(K: { f: number; m: number }[], f: number) {
  let x = 0, y = 0;
  for (const k of K) { const d = f - k.f; if (d >= 0 && d < 11) { const s = (Math.floor(d / 2) % 2 ? -1 : 1) * k.m * (1 - d / 11); x += s; y += s * 0.6; } }
  return [x, y] as const;
}
export function flashOf(S: Shot[], f: number) { for (const s of S) if (s.tin === "flash") { const d = f - s.f0; if (d >= 0 && d < 3) return [0.85, 0.45, 0.15][d]; } return 0; }
export const CINF = { CU: 9, MS: 6.5, W: 3 } as const;
