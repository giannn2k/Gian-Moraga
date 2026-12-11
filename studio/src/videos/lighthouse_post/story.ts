// "One Match": our original 10 s short. Storm night, 1906: twelve graves, a dark lighthouse, old Ada rows out alone,
// climbs the tower and strikes one match. Everything is timed to the voice words (voice/words.json, Whisper + hand fix):
//   Twelve f0 · drowned f15 · winter f31 · because f46 · light f83 · So f104 · storm f137 · Ada f159 · alone f184 ·
//   climbed f203 · dark f217 · tower f224 · and f244 · struck f247 · one f255 · match f263 · (end f300)
// Camera grammar from the skill (motion.md): smootherstep glides 18-40 f, every hold pushes in 0.15-0.35 %/f with
// ~0.6 %/f on punch words, hard cuts on big jumps, 7-frame flip kicks on impacts, rolls of 4-5 deg.
export const FPS = 30;
export const TOTAL = 300;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));

// ---------------- world anchors ----------------
export const TOP = 24;                          // lighthouse shaft height (base at y 1.5)
export const ROOM_Y = TOP + 1.87;               // lantern-room floor
export const LAMP: V3 = [0, TOP + 2.65, 0];     // the big lamp
export const GRAVE_ADA: V3 = [-25.2, 6.74, 54.0]; // Ada among the twelve crosses
export const DOOR_ADA: V3 = [-1.25, 2.62, 3.45]; // Ada at the tower door
export const ROOM_ADA: V3 = [-0.95, ROOM_Y, -0.55]; // Ada beside the lamp
export const MATCH_F = 261;                     // the match catches 2 f before "match" (f263)
export const LAMP_F = 274;                      // the lamp takes the flame
export const STRIKE_F = 247;                    // "struck": the arm comes up

// the rowboat: from the harbour mouth to the island, over shot 3
export const boatXZ = (f: number): [number, number] => {
  const u = seg(f, 96, 214);
  return [-10.5 + 6.3 * u, 29.5 - 17 * u];
};

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 46 },     // graves, Ada, the dark tower far behind her (hook)
  { id: 2, a: 46, b: 104 },   // the dark lighthouse across the black water ("no light")
  { id: 3, a: 104, b: 200 },  // Ada rows out alone into the storm
  { id: 4, a: 200, b: 244 },  // at the door, the camera climbs the dark tower
  { id: 5, a: 244, b: TOTAL },// lantern room: one match, the lamp, the beam
];
export const FLASH_AT = 46; // lightning: a 4-frame white flash on the cut after the hook
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

// lightning strikes (frame, strength): the hook cut, and "storm"
export const BOLTS: [number, number][] = [[46, 1], [135, 0.9]];
export const lightningAt = (f: number) => {
  let v = 0;
  for (const [f0, a] of BOLTS) {
    const d = f - f0;
    if (d < 0 || d > 16) continue;
    v = Math.max(v, a * (d < 2 ? 1 : d < 4 ? 0.35 : d < 6 ? 0.8 : Math.max(0, 1 - (d - 6) / 10)));
  }
  return v;
};
/** lamp brightness 0..1 */
export const lampAt = (f: number) => smooth(seg(f, LAMP_F, LAMP_F + 10));

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0 (subject grows ~rate per frame); punch raises it for n frames with 8 f soft edges */
const pushK = (f: number, f0: number, rate: number, punch = 0, pf = f0, n = 30) => {
  let s = rate * Math.max(0, f - f0);
  if (punch > rate) for (let i = 0; i < Math.min(Math.max(0, f - pf), n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const ADA_EYES = (a: V3): V3 => [a[0], a[1] + 1.42, a[2]];

const CAMS: Record<number, Key[]> = {
  // 1: MS of Ada among the graves, the unlit tower tiny behind her; creeping push, punch on "drowned"
  1: [{ f: 0, s: (f) => dolly([-27.7, 9.0, 59.6], [-25.05, 8.45, 53.6], pushK(f, 0, 0.0035, 0.007, 13, 24), { roll: -0.045 }) }],
  // 2: low over the water to the dark lighthouse; slow push, punch on "no light"
  2: [{ f: 46, s: (f) => dolly([-15.5, 3.2, 37.0], [0, 12.5, 0], pushK(f, 46, 0.003, 0.0075, 75, 30), { fov: 38, roll: 0.03 }) }],
  // 3: following the rowboat; starts wide (the open sea), glides in to a MS of Ada on "Ada", pushes on "alone"
  3: [
    { f: 104, s: (f) => { const [x, z] = boatXZ(f); return dolly([x - 7.5, 3.6, z + 9.5], [x + 0.4, 1.4, z - 1.0], pushK(f, 104, 0.002), { fov: 42, roll: 0.04 }); } },
    { f: 150, dur: 30, s: (f) => { const [x, z] = boatXZ(f); return dolly([x - 3.1, 1.75, z + 3.9], [x + 0.15, 1.35, z - 0.2], pushK(f, 150, 0.0025, 0.006, 180, 20), { fov: 40, roll: -0.03 }); } },
  ],
  // 4: Ada at the door with her lantern -> the camera climbs the dark shaft to the lantern room ("climbed the dark tower")
  4: [
    { f: 200, s: (f) => dolly([-3.7, 3.25, 8.6], [-1.15, 3.9, 2.9], pushK(f, 200, 0.003), { fov: 42 }) },
    { f: 207, dur: 36, s: () => ({ pos: [-5.2, 17.5, 9.2], look: [0, 25.6, 0], fov: 40, roll: 0.07 }) },
  ],
  // 5: lantern room CU on Ada; the match (f261); the lamp takes it (f274) and the camera glides out through the glass
  5: [
    { f: 244, cut: true, s: (f) => dolly([-0.1, 27.5, 2.05], [-0.72, 27.5, -0.55], pushK(f, 244, 0.003, 0.007, 258, 16), { fov: 40, roll: -0.03 }) },
    { f: 272, dur: 28, s: (f) => dolly([-3.4, 28.6, 6.9], [-0.2, 26.6, 0], pushK(f, 272, 0.002), { fov: 42, roll: 0.075 }) },
  ],
};

/** impact kicks: flip sign every frame, decay over 7 f (wave slams the boat on "storm"; the lamp catching) */
const KICKS: [number, number][] = [[136, 0.05], [262, 0.02], [LAMP_F, 0.035]];
export const kickAt = (f: number) => {
  let k = 0;
  for (const [f0, a] of KICKS) { const d = f - f0; if (d >= 0 && d < 7) k += a * (1 - d / 7) * (d % 2 ? -1 : 1); }
  return k;
};

export const camAt = (f: number): Cam => {
  const id = shotAt(f).id;
  const c = run(CAMS[id], f);
  const k = kickAt(f);
  return { ...c, pos: [c.pos[0] + k, c.pos[1] + k * 0.6, c.pos[2]] };
};

// ---------------- depth of field (cInf px at 1080; 0 = sharp) ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 13, focus: () => ADA_EYES(GRAVE_ADA) },
  { f: 46, cInf: 0 },
  { f: 104, cInf: 4 },
  { f: 150, dur: 30, cInf: 10, focus: (f) => { const [x, z] = boatXZ(f); return [x, 1.9, z]; } },
  { f: 200, cInf: 8, focus: () => ADA_EYES(DOOR_ADA) },
  { f: 210, dur: 30, cInf: 0 },
  { f: 244, cInf: 14, focus: () => ADA_EYES(ROOM_ADA) },
  { f: 272, dur: 28, cInf: 6, focus: () => LAMP },
];
export const dofAt = (f: number): Dof => {
  let cur = DOF[0];
  for (let i = 1; i < DOF.length; i++) {
    const d = DOF[i];
    if (f < d.f) break;
    const u = d.dur ? glide((f - d.f) / d.dur) : 1;
    cur = { f: d.f, cInf: cur.cInf + (d.cInf - cur.cInf) * u, focus: d.focus ?? cur.focus };
  }
  return cur;
};
export { add };

// ---------------- Ada's motion (CAM owner; world.ts applies it, ada.ts draws tilt/headTilt) ----------------
/** offset (m, world), roll (rad, card plane), scaleY (breathing / squash), tilt + headTilt (drawing, rad) */
export type AdaAnim = { offset: V3; roll: number; scaleY: number; tilt: number; headTilt: number };
export const adaAnim = (f: number): AdaAnim => {
  const t = f / FPS;
  return { offset: [0, 0, 0], roll: 0.015 * Math.sin(t * 1.6), scaleY: 1 + 0.008 * Math.sin(t * 2.4), tilt: 0, headTilt: 0 };
};
