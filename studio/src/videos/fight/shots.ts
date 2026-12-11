// LEAD: shot plan of the rooftop fight short (green-haired hero vs sword boy; our own egg cast; 69 s, 2070 f).
// Voice lines: ./words.json (two ElevenLabs voices laid on the timeline by audio/fight_voice.py).
// World: the stink world's roof set (x 1200) at night ("nightcity"), the nugget table hidden, debris over the deck.
// Effects (3D): whips, sword arcs, lightning, smoke, shock rings, rubble, the box, the hole (world/fightfx.ts).
// Overlays (2D): flashes, speed lines, washes, glass shards, sky split, big caption cards (./fx.tsx).
import { Shot, CastItem, V3, Key, seg, easeOut, easeIn, snap, toward, glide } from "../common/film";
import type { StinkItem } from "../stink/drawstink";
import type { Slash, Whip } from "../stink/world/fightfx";
import WORDS from "./words.json";

export const FIGHT_TOTAL = 2070;
const it = (x: StinkItem) => x as CastItem;
const X = 1200;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const L3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const push = (f0: number, f1: number, p: V3, l: V3, k: number, fov: number, fov1 = fov, roll = 0): Key[] => [{ f: f0, p, l, fov, roll }, { f: f1, p: toward(p, l, k), l, fov: fov1, roll, e: "out" }];
const W = WORDS as { w: string; t0: number; t1: number; who: string }[];
const talking = (who: string, f: number) => { const t = f / 30; return W.some((w) => w.who === who && t >= w.t0 - 0.02 && t <= w.t1 + 0.04); };
const CU = (p: V3, f0: number, f1: number, dx = 0.15, fov = 28, k = 0.18, y = 1.28, d = 1.9): Key[] => push(f0, f1, [p[0] + dx * 1.6, y, p[2] + d * 1.6], [p[0], y, p[2]], k, fov, fov - 2);

// ---- places
const KID: V3 = [X - 3.2, 0, -4.0];
const RUB0: V3 = [X - 3.2, 2.35, -4.2], RUB1: V3 = [X - 4.7, 0.16, -5.0];
const HA: V3 = [X - 1.9, 0, -3.0];             // hero holding the rubble
const HUT: V3 = [X + 6.0, 3.2, -8.6];          // sword boy lands on the stair hut
const HF: V3 = [X - 1.15, 0, -2.2], SF: V3 = [X + 1.15, 0, -2.2]; // fight line
const HUTWALL: V3 = [X + 7.4, 0, -7.0];
export const FKICKS: { f: number; m: number }[] = [
  { f: 62, m: 0.06 }, { f: 330, m: 0.08 }, { f: 590, m: 0.07 }, { f: 738, m: 0.14 }, { f: 746, m: 0.08 }, { f: 1215, m: 0.07 },
  { f: 1442, m: 0.12 }, { f: 1462, m: 0.14 }, { f: 1500, m: 0.12 },
];

// ---- recurring state
const rubble = (f: number) => { const u = glide(seg(f, 225, 250)); const p = L3(RUB0, RUB1, u); return { x: p[0], y: p[1] + (u > 0 && u < 1 ? 0.25 * Math.sin(Math.PI * u) : 0), z: p[2] }; };
const holdWhips = (f: number): Whip[] => {
  const r = rubble(f), k = f < 262 ? 1 : 1 - seg(f, 262, 272);
  if (k <= 0) return [];
  return [{ a: [HA[0] - 0.12, 1.72, HA[2]], b: [r.x + 0.35, r.y - 0.1, r.z + 0.3], k, seed: 1 }, { a: [HA[0] + 0.1, 1.72, HA[2]], b: [r.x - 0.3, r.y - 0.1, r.z - 0.2], k, seed: 2 }];
};
const base = (f: number, x: Record<string, unknown> = {}) => ({ table: 0, wreck: true, box: f >= 1900 ? 0.35 * easeOut(seg(f, 1900, 1926)) : 0, hole: f >= 1500 ? 1 : 0, ...x });
const HERO_AURA = "#46e07a", FLAME_AURA = "#ff7a2a";
const hero = (p: V3, o: Partial<StinkItem> = {}) => it({ who: "hero", p, pose: "stand", expr: "determined", facing: 1, phase: 0.3, ...o });
const sword = (p: V3, o: Partial<StinkItem> = {}) => it({ who: "sword", p, pose: "stand", expr: "angry", facing: -1, phase: 0.3, hand: "katana", ...o });
const kid = (f: number, o: Partial<StinkItem> = {}) => it({ who: "kid", p: KID, pose: "shrug", expr: "panic", tears: true, facing: 1, phase: f / 6, ...o });
/** water slash arc in the x-y plane facing the camera (+z) */
const wslash = (p: V3, k: number, r = 1.1, a0 = 2.6, a1 = -0.6, col: Slash["col"] = "water", tilt = 0, yaw = 0): Slash => ({ p, r, a0, a1, k, col, tilt, yaw });

const RAW: Shot[] = [
  // 1 night, wrecked rooftop city: black whips hold a slab of rubble over a crying kid. Slow push from high.
  { id: 1, f0: 0, f1: 50, tin: "open", light: "nightcity", frame: "W",
    keys: () => push(0, 50, [X - 0.4, 3.2, 6.4], [X - 2.7, 1.2, -3.8], 0.22, 44, 42),
    cast: (f) => [kid(f), hero(HA, { pose: "cheer", expr: "determined", facing: -1, phase: f / 8 })],
    world: (f) => base(f, { rubble: rubble(f), whips: holdWhips(f) }), focus: () => [X - 2.6, 1.2, -3.6] },
  // 2 thud: the sword boy lands on the stair-hut roof (62), low angle, moon behind
  { id: 2, f0: 50, f1: 92, tin: "cut", light: "nightcity", frame: "W",
    keys: () => [{ f: 50, p: [X + 2.4, 2.4, -1.6], l: [X + 6.0, 4.3, -8.6], fov: 44 }, { f: 92, p: [X + 2.6, 2.45, -2.1], l: [X + 6.0, 4.2, -8.6], fov: 42, e: "out" }],
    cast: (f) => { const u = easeIn(seg(f, 50, 62)); return [sword([HUT[0], lerp(7.5, HUT[1], u), HUT[2]], { pose: f < 62 ? "jump" : f < 70 ? "sit" : "stand", expr: "determined", facing: -1, phase: f / 6, hand: "katana" })]; },
    world: (f) => base(f, { shock: f >= 62 ? { x: HUT[0], y: HUT[1], z: HUT[2], k: seg(f, 62, 80), col: "#c8d0ff" } : undefined }), focus: () => [HUT[0], HUT[1] + 1, HUT[2]] },
  // 3 close-up: he narrows his eyes. "Black tendrils... a demon's power?"
  { id: 3, f0: 92, f1: 150, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => push(92, 150, [HUT[0] - 0.5, HUT[1] + 1.25, HUT[2] + 3.2], [HUT[0], HUT[1] + 1.3, HUT[2]], 0.2, 28, 25),
    cast: (f) => [sword(HUT, { expr: f < 118 ? "neutral" : "angry", facing: -1, res: 2.6, phase: f / 12 })] },
  // 4 "Get away from that child, demon!" he raises the sword, shouting down
  { id: 4, f0: 150, f1: 215, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(150, 215, [HUT[0] - 1.5, HUT[1] + 0.4, HUT[2] + 3.2], [HUT[0], HUT[1] + 1.2, HUT[2]], 0.15, 36, 34, -0.08),
    cast: (f) => [sword(HUT, { pose: f < 160 ? "stand" : "point", expr: "angry", talk: talking("SWORD", f), res: 2, phase: f / 5 })] },
  // 5 the hero turns: "Wait, I'm not a—" the slab goes down to the side, the whips let go
  { id: 5, f0: 215, f1: 268, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(215, 268, [X - 0.6, 1.5, 1.6], [X - 2.4, 1.3, -3.4], 0.12, 40, 38),
    cast: (f) => [kid(f, { expr: f < 252 ? "panic" : "shocked", pose: f < 252 ? "shrug" : "stand" }),
      hero(HA, { pose: f < 250 ? "cheer" : "wave", expr: f < 220 ? "determined" : "shocked", facing: f < 222 ? -1 : 1, talk: talking("HERO", f), phase: f / 6, sweat: 1, res: 1.8 })],
    world: (f) => base(f, { rubble: rubble(f), whips: holdWhips(f) }), focus: () => [HA[0], 1.2, HA[2]] },
  // 6 he leaps off the hut: Water slash, a blue wave trail along his dive
  { id: 6, f0: 268, f1: 330, tin: "cut", light: "nightcity", frame: "W",
    keys: () => [{ f: 268, p: [X + 1.8, 2.0, 5.2], l: [X + 3.0, 2.3, -6.0], fov: 46 }, { f: 330, p: [X + 0.6, 1.6, 3.2], l: [X - 1.2, 1.2, -3.0], fov: 42, e: "glide" }],
    cast: (f) => { const u = seg(f, 272, 322), sp = L3(HUT, [X - 0.9, 0, -2.6], easeOut(u));
      return [kid(f, { pose: "stand", expr: "shocked" }), hero(HA, { pose: "stand", expr: "shocked", facing: 1, phase: f / 8, sweat: 1 }),
        sword([sp[0], sp[1] + 1.4 * Math.sin(Math.PI * u) * (1 - u * 0.4), sp[2]], { pose: f < 272 ? "stand" : "jump", expr: "angry", facing: -1, tilt: -0.3 * Math.sin(Math.PI * u), phase: f / 4 })]; },
    world: (f) => base(f, { slashes: f > 296 ? [wslash([X - 0.6, 1.25, -2.7], seg(f, 300, 330) * 1.05, 1.25, 2.8, -0.9)] : [] }) },
  // 7 white flash -> DANGER SENSE: the hero's eyes snap wide, tingle lines (overlay)
  { id: 7, f0: 330, f1: 392, tin: "flash", light: "nightcity", frame: "CU",
    keys: () => [{ f: 330, p: [HA[0] + 0.1, 1.3, HA[2] + 3.4], l: [HA[0], 1.3, HA[2]], fov: 30 }, { f: 336, p: [HA[0] + 0.08, 1.3, HA[2] + 2.6], l: [HA[0], 1.3, HA[2]], fov: 26, e: "out" }, { f: 392, p: [HA[0] + 0.07, 1.3, HA[2] + 2.5], l: [HA[0], 1.3, HA[2]], fov: 25, e: "lin" }],
    cast: () => [hero(HA, { expr: "shocked", facing: 1, res: 3, still: true, sweat: 1 })] },
  // 8 he floats up; the blade sweeps under his feet and misses
  { id: 8, f0: 392, f1: 452, tin: "cut", light: "nightcity", frame: "W",
    keys: () => push(392, 452, [X - 0.8, 1.1, 4.6], [X - 1.4, 1.3, -2.8], 0.1, 48, 46),
    cast: (f) => { const up = easeOut(seg(f, 392, 404)) * (1 - easeIn(seg(f, 430, 450))) * 1.25, u = seg(f, 396, 420);
      return [hero([HA[0], up, HA[2]], { pose: up > 0.1 ? "jump" : "stand", expr: "shocked", facing: 1, phase: f / 6, tilt: 0.1 }),
        sword([lerp(X + 1.4, X - 2.7, easeOut(u)), 0, -2.6], { pose: u < 1 ? "run" : "stand", expr: "shocked", facing: -1, phase: f / 3 })]; },
    world: (f) => base(f, { slashes: [wslash([HA[0], 0.45, HA[2] + 0.1], 0.2 + seg(f, 396, 418) * 1.4, 1.5, 0.15, -3.3)] }) },
  // 9 SMOKESCREEN: the hero slams the deck, smoke billows over both of them
  { id: 9, f0: 452, f1: 500, tin: "cut", light: "nightcity", frame: "W",
    keys: () => push(452, 500, [X + 0.2, 1.8, 4.6], [X - 0.6, 1.0, -2.4], 0.1, 44, 44),
    cast: (f) => [hero(HF, { pose: f < 462 ? "jump" : "dig", expr: "angry", facing: 1, phase: f / 5 }), sword(SF, { expr: "shocked", facing: -1, phase: f / 8 })],
    world: (f) => base(f, { smoke: { x: X, z: -2.4, k: easeOut(seg(f, 462, 492)) }, shock: { x: HF[0], z: HF[2], k: seg(f, 462, 482) } }) },
  // 10 "I can smell you." inside the smoke: eyes closed, sniff
  { id: 10, f0: 500, f1: 562, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => CU(SF, 500, 562, -0.12, 28, 0.2),
    cast: (f) => [sword(SF, { expr: f < 528 ? "neutral" : "determined", blink: f < 528 ? 1 : 0, talk: talking("SWORD", f), res: 2.6, still: f < 528 })],
    world: (f) => base(f, { smoke: { x: X, z: -2.4, k: 1 } }) },
  // 11 the slash through the smoke; the hero barely blocks (flash 590) and skids back
  { id: 11, f0: 562, f1: 640, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(562, 640, [X - 0.1, 1.3, 2.6], [X - 0.6, 1.2, -2.2], 0.12, 40, 38, 0.1),
    cast: (f) => { const u = easeOut(seg(f, 568, 588)), sk = easeOut(seg(f, 590, 620));
      return [hero([HF[0] - 0.9 * sk, 0, HF[2]], { pose: f < 588 ? "stand" : "push", expr: f < 588 ? "worried" : "angry", facing: 1, phase: f / 5, sweat: 1, tilt: -0.15 * sk }),
        sword([lerp(SF[0] + 0.6, HF[0] + 0.75, u), 0, SF[2]], { pose: f < 572 ? "run" : "stand", expr: "angry", facing: -1, phase: f / 4 })]; },
    world: (f) => base(f, { smoke: { x: X, z: -2.4, k: 0.6 - 0.45 * seg(f, 590, 640) }, slashes: [wslash([HF[0] + 0.35, 1.2, HF[2] + 0.15], seg(f, 570, 592) * 1.05 + seg(f, 600, 640), 1.0, 2.4, -1.0)],
      shock: f >= 590 ? { x: HF[0] + 0.2, y: 1.0, z: HF[2], k: seg(f, 590, 608), col: "#9fd8ff" } : undefined }) },
  // 12 standoff, smoke drifting
  { id: 12, f0: 640, f1: 662, tin: "cut", light: "nightcity", frame: "W",
    keys: () => push(640, 662, [X, 1.1, 3.6], [X, 1.1, -2.2], 0.06, 42, 42),
    cast: (f) => [hero([HF[0] - 0.9, 0, HF[2]], { pose: "stand", expr: "angry", facing: 1, phase: f / 7 }), sword([HF[0] + 2.6, 0, SF[2]], { expr: "determined", phase: f / 7 })],
    world: (f) => base(f, { smoke: { x: X, z: -2.4, k: 0.25 } }) },
  // 13 power up: his blade catches fire (orange aura) / the hero crackles with green lightning
  { id: 13, f0: 662, f1: 722, tin: "cut", light: "nightcity", frame: "W",
    keys: () => push(662, 722, [X + 0.1, 0.6, 4.4], [X, 1.3, -2.2], 0.1, 50, 48),
    cast: (f) => [hero(HF, { pose: "cheer", expr: "angry", facing: 1, phase: f / 4 }), sword(SF, { pose: "cheer", expr: "angry", phase: f / 4 })],
    world: (f) => base(f, { auras: [{ x: HF[0], z: HF[2], k: seg(f, 668, 690), col: HERO_AURA, h: 2.9 }, { x: SF[0], z: SF[2], k: seg(f, 668, 690), col: FLAME_AURA, h: 3.1 }],
      bolts: [{ x: HF[0], z: HF[2], k: seg(f, 668, 690) }] }) },
  // 14 they charge (speed lines)
  { id: 14, f0: 722, f1: 738, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => [{ f: 722, p: [X, 1.0, 2.0], l: [X, 1.2, -2.2], fov: 44, roll: 0.12 }, { f: 738, p: [X, 1.0, 1.4], l: [X, 1.2, -2.2], fov: 40, roll: 0.16, e: "lin" }],
    cast: (f) => { const u = easeIn(seg(f, 722, 738)); return [hero([lerp(HF[0], X - 0.4, u), 0.3 * u, HF[2]], { pose: "jump", expr: "angry", facing: 1, phase: f / 3, tilt: 0.3 * u }),
      sword([lerp(SF[0], X + 0.4, u), 0, SF[2]], { pose: "run", expr: "angry", phase: f / 3 })]; },
    world: (f) => base(f, { auras: [{ x: X - 0.6, z: HF[2], k: 0.8, col: HERO_AURA }, { x: X + 0.6, z: SF[2], k: 0.8, col: FLAME_AURA }], bolts: [{ x: X - 0.5, z: HF[2], k: 1 }] }) },
  // 15 CLASH: flaming blade vs lightning kick, shockwave, every window blows out (bass drop 738)
  { id: 15, f0: 738, f1: 800, tin: "flash", light: "nightcity", frame: "W",
    keys: () => [{ f: 738, p: [X, 1.3, 2.8], l: [X, 1.2, -2.2], fov: 40 }, { f: 746, p: [X, 1.6, 5.4], l: [X, 1.2, -2.2], fov: 48, e: "out" }, { f: 800, p: [X + 0.6, 1.8, 6.2], l: [X, 1.2, -2.2], fov: 48, e: "lin" }],
    cast: (f) => { const b = easeOut(seg(f, 744, 770)); return [hero([X - 0.38 - 0.6 * b, 0.5 * (1 - b), HF[2]], { pose: f < 760 ? "jump" : "stand", expr: "angry", facing: 1, phase: f / 4, tilt: 0.45 * (1 - b) }),
      sword([X + 0.38 + 0.6 * b, 0, SF[2]], { pose: f < 760 ? "cheer" : "stand", expr: "angry", phase: f / 4 })]; },
    world: (f) => base(f, { slashes: [wslash([X + 0.1, 1.4, -2.15], 0.6 + seg(f, 738, 760), 1.0, 2.2, -0.4, "flame")], shock: { x: X, y: 1.3, z: -2.2, k: seg(f, 738, 770), col: "#ffe2a0" },
      auras: [{ x: X - 0.8, z: HF[2], k: 1, col: HERO_AURA }, { x: X + 0.8, z: SF[2], k: 1, col: FLAME_AURA }], bolts: [{ x: X - 0.8, z: HF[2], k: 1 }, { x: X, z: -2.2, k: 1 - seg(f, 744, 770) }] }) },
  // 16 aftermath: slow orbit, both breathing hard, the city below dark
  { id: 16, f0: 800, f1: 900, tin: "cut", light: "nightcity", frame: "W",
    keys: () => [{ f: 800, p: [X - 3.6, 1.2, 2.6], l: [X, 1.1, -2.2], fov: 42 }, { f: 900, p: [X - 1.8, 1.0, 3.6], l: [X, 1.1, -2.2], fov: 40, e: "glide" }],
    cast: (f) => [hero([X - 1.0, 0, HF[2]], { pose: "stand", expr: "determined", facing: 1, phase: f / 5, sweat: 1 }), sword([X + 1.0, 0, SF[2]], { expr: "determined", phase: f / 5 })],
    world: (f) => base(f, { smoke: { x: X, z: -2.4, k: 0.3 }, auras: [{ x: X - 1.0, z: HF[2], k: 0.5 * (1 - seg(f, 860, 900)), col: HERO_AURA }] }) },
  // 17 a mark burns on his forehead; he goes still and calm (blue hush)
  { id: 17, f0: 900, f1: 990, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => CU([X + 1.0, 0, HF[2]], 900, 990, -0.1, 26, 0.25, 1.32),
    cast: (f) => [sword([X + 1.0, 0, SF[2]], { expr: f < 930 ? "determined" : "neutral", blink: f > 935 && f < 960 ? 1 : 0, res: 3, still: true })],
    world: (f) => base(f, { auras: [{ x: X + 1.0, z: SF[2], k: 0.35 * seg(f, 905, 930), col: "#ff4a3a", h: 2.4 }] }) },
  // 18 NO KILLING INTENT DETECTED: the hero scans, his lightning sputters out
  { id: 18, f0: 990, f1: 1048, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(990, 1048, [X - 1.4, 1.3, 1.0], [X - 1.0, 1.25, -2.2], 0.15, 34, 32, -0.06),
    cast: (f) => [hero([X - 1.0, 0, HF[2]], { pose: "stand", expr: "worried", facing: 1, look: Math.sin(f / 9), phase: f / 8, res: 2 })],
    world: (f) => base(f, { bolts: f % 12 < 4 ? [{ x: X - 1.0, z: HF[2], k: 0.3 * (1 - seg(f, 990, 1040)) }] : [] }) },
  // 19 "I can't sense him?!"
  { id: 19, f0: 1048, f1: 1140, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => CU([X - 1.0, 0, HF[2]], 1048, 1140, 0.12, 28, 0.2),
    cast: (f) => [hero([X - 1.0, 0, HF[2]], { expr: "shocked", talk: talking("HERO", f), sweat: 2, res: 2.8, phase: f / 8 })] },
  // 20 he is gone (1150) and suddenly behind the hero (1156)
  { id: 20, f0: 1140, f1: 1198, tin: "cut", light: "nightcity", frame: "W",
    keys: () => push(1140, 1198, [X - 0.6, 1.3, 3.6], [X - 1.0, 1.1, -2.4], 0.1, 46, 44),
    cast: (f) => [hero([X - 1.0, 0, HF[2]], { expr: f < 1162 ? "worried" : "shocked", facing: 1, phase: f / 8, sweat: 1 }),
      ...(f < 1150 ? [sword([X + 1.0, 0, SF[2]], { expr: "neutral" })] : f >= 1156 ? [sword([X - 1.9, 0, HF[2] - 0.35], { expr: "neutral", facing: 1, pose: f < 1180 ? "stand" : "cheer" })] : [])] },
  // 21 the cut: across the shoulder (first blood) — flash 1215, the hero stumbles
  { id: 21, f0: 1198, f1: 1290, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => [{ f: 1198, p: [X - 1.2, 1.35, 1.2], l: [X - 1.3, 1.25, -2.3], fov: 36, roll: 0.1 }, { f: 1290, p: [X - 1.1, 1.3, 1.5], l: [X - 1.2, 1.2, -2.3], fov: 38, roll: 0.06, e: "out" }],
    cast: (f) => { const st = easeOut(seg(f, 1216, 1240)); return [
      hero([X - 1.0 + 0.5 * st, 0, HF[2]], { pose: f < 1216 ? "stand" : "shrug", expr: f < 1216 ? "shocked" : "worried", facing: -1, tilt: 0.2 * st, phase: f / 6, sweat: 2 }),
      sword([X - 1.9, 0, HF[2] - 0.35], { pose: f < 1212 ? "cheer" : "stand", expr: "neutral", facing: 1 })]; },
    world: (f) => base(f, { slashes: [wslash([X - 1.15, 1.35, HF[2] + 0.1], seg(f, 1206, 1218) * 1.05 + seg(f, 1222, 1250) * 0.6, 0.7, 2.5, 0.2, "water", 0, 0)] }) },
  // 22 black whips shoot out and bind his sword arm
  { id: 22, f0: 1290, f1: 1362, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(1290, 1362, [X - 0.6, 1.3, 2.8], [X - 1.25, 1.15, -2.3], 0.12, 44, 42),
    cast: (f) => [hero([X - 0.5, 0, HF[2]], { pose: "point", expr: "angry", facing: -1, phase: f / 5 }),
      sword([X - 1.9, 0, HF[2] - 0.35], { pose: f < 1306 ? "cheer" : "stand", expr: f < 1306 ? "neutral" : "shocked", facing: 1, phase: f / 5 })],
    world: (f) => base(f, { whips: [{ a: [X - 0.7, 1.45, HF[2]], b: [X - 1.7, 1.6, HF[2] - 0.3], k: easeOut(seg(f, 1294, 1306)), seed: 4 }, { a: [X - 0.7, 1.3, HF[2]], b: [X - 1.75, 1.15, HF[2] - 0.3], k: easeOut(seg(f, 1298, 1312)), seed: 5 }] }) },
  // 23 green lightning crawls over the hero (aura rising)
  { id: 23, f0: 1362, f1: 1382, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(1362, 1382, [X - 0.3, 0.5, 1.6], [X - 0.5, 1.4, -2.2], 0.2, 40, 36),
    cast: (f) => [hero([X - 0.5, 0, HF[2]], { pose: "cheer", expr: "angry", facing: -1, phase: f / 3 })],
    world: (f) => base(f, { auras: [{ x: X - 0.5, z: HF[2], k: seg(f, 1362, 1376), col: HERO_AURA, h: 3.2 }], bolts: [{ x: X - 0.5, z: HF[2], k: 1 }, { x: X - 0.5, z: HF[2], k: 0.7 }] }) },
  // 24 "ONE HUNDRED PERCENT!" low close-up, full power
  { id: 24, f0: 1382, f1: 1440, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => [{ f: 1382, p: [X - 0.3, 0.7, 0.7], l: [X - 0.5, 1.35, HF[2]], fov: 34, roll: -0.08 }, { f: 1440, p: [X - 0.32, 0.8, 0.3], l: [X - 0.5, 1.35, HF[2]], fov: 30, roll: -0.12, e: "lin" }],
    cast: (f) => [hero([X - 0.5, 0, HF[2]], { pose: "cheer", expr: "angry", facing: 0, phase: f / 3, talk: talking("HERO", f), res: 2.6 })],
    world: (f) => base(f, { auras: [{ x: X - 0.5, z: HF[2], k: 1, col: HERO_AURA, h: 3.3 }], bolts: [{ x: X - 0.5, z: HF[2], k: 1 }, { x: X - 0.5, z: HF[2], k: 1 }] }) },
  // 25 the punch STOPS an inch from his face (flash 1442)
  { id: 25, f0: 1440, f1: 1462, tin: "flash", light: "nightcity", frame: "CU",
    keys: () => [{ f: 1440, p: [X - 1.2, 1.3, 0.5], l: [X - 1.6, 1.25, HF[2] - 0.3], fov: 32 }, { f: 1462, p: [X - 1.2, 1.3, 0.6], l: [X - 1.6, 1.25, HF[2] - 0.3], fov: 33, e: "lin" }],
    cast: () => [sword([X - 1.9, 0, HF[2] - 0.35], { expr: "shocked", facing: 1, res: 2.6, still: true, sweat: 1 }), hero([X - 1.25, 0, HF[2] - 0.2], { pose: "point", expr: "angry", facing: -1, still: true, res: 2 })],
    world: () => base(0, { auras: [{ x: X - 1.25, z: HF[2] - 0.2, k: 1, col: HERO_AURA }], bolts: [{ x: X - 1.25, z: HF[2] - 0.2, k: 1 }] }) },
  // 26 the air pressure alone blasts him across the roof and through the stair-hut wall (1500)
  { id: 26, f0: 1462, f1: 1520, tin: "cut", light: "nightcity", frame: "W",
    keys: () => [{ f: 1462, p: [X - 3.2, 1.6, 3.4], l: [X + 1.0, 1.1, -4.0], fov: 50 }, { f: 1520, p: [X - 1.6, 2.0, 3.2], l: [X + 6.6, 1.2, -7.2], fov: 46, e: "out" }],
    cast: (f) => { const u = seg(f, 1462, 1500), p = L3([X - 1.9, 0, HF[2] - 0.35], [HUTWALL[0], 0, HUTWALL[2]], easeOut(u));
      return [hero([X - 1.25, 0, HF[2] - 0.2], { pose: "point", expr: "angry", facing: 1, phase: f / 4 }),
        ...(f < 1500 ? [sword([p[0], 0.9 * Math.sin(Math.PI * u) + 0.3, p[2]], { pose: "jump", expr: "panic", facing: -1, tilt: -0.35, phase: f / 3, hand: null })] : [])]; },
    world: (f) => base(f, { shock: { x: X - 1.25, y: 1.2, z: HF[2], k: seg(f, 1462, 1490), col: "#b8ffcc" }, smoke: f >= 1500 ? { x: HUTWALL[0], z: HUTWALL[2] + 0.2, k: 0.7 * (1 - seg(f, 1500, 1540)) } : undefined,
      auras: [{ x: X - 1.25, z: HF[2] - 0.2, k: 1 - seg(f, 1470, 1510), col: HERO_AURA }] }) },
  // 27 tilt up: the clouds split open above the city (overlay sky split)
  { id: 27, f0: 1520, f1: 1562, tin: "cut", light: "nightcity", frame: "W",
    keys: () => [{ f: 1520, p: [X - 1.0, 1.2, 3.0], l: [X - 0.5, 4.0, -12], fov: 52 }, { f: 1562, p: [X - 1.0, 1.2, 3.0], l: [X - 0.5, 9.0, -12], fov: 56, e: "glide" }],
    cast: (f) => [hero([X - 1.25, 0, HF[2] - 0.2], { pose: "stand", expr: "determined", facing: 1, phase: f / 8 })], world: (f) => base(f) },
  // 28 he kneels in the rubble by the broken wall; the hero walks over and offers a hand. "You smell like..."
  { id: 28, f0: 1562, f1: 1650, tin: "cut", light: "nightcity", frame: "W",
    keys: () => push(1562, 1650, [X + 4.0, 1.4, -1.6], [X + 6.6, 0.9, -6.4], 0.15, 42, 40),
    cast: (f) => { const u = seg(f, 1566, 1630); return [sword([X + 7.0, 0, -6.4], { pose: "sit", expr: "sad", facing: -1, hand: null, phase: f / 10, talk: talking("SWORD", f) }),
      hero([lerp(X + 3.4, X + 6.0, easeOut(u)), 0, lerp(-3.4, -5.9, easeOut(u))], { pose: u < 1 ? "walk" : "wave", expr: "happy", facing: 1, phase: f / 8 })]; },
    world: (f) => base(f, { smoke: { x: HUTWALL[0], z: HUTWALL[2] + 0.4, k: 0.15 } }) },
  // 29 close-up, humbled: "...save people. I'm sorry. I was wrong."
  { id: 29, f0: 1650, f1: 1758, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => CU([X + 7.0, 0, -6.4], 1650, 1758, -0.25, 30, 0.12, 0.85, 1.9),
    cast: (f) => [sword([X + 7.0, 0, -6.4], { pose: "sit", expr: f < 1720 ? "sad" : "worried", facing: -1, hand: null, talk: talking("SWORD", f), res: 2.6, phase: f / 10, lookY: -0.6 })] },
  // 30 the hero smiles: "You were protecting that kid. That's what a hero does."
  { id: 30, f0: 1758, f1: 1860, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => [{ f: 1758, p: [X + 6.6, 1.0, -3.3], l: [X + 6.0, 1.3, -5.9], fov: 30 }, { f: 1860, p: [X + 6.6, 1.05, -3.6], l: [X + 6.0, 1.3, -5.9], fov: 28, e: "out" }],
    cast: (f) => [hero([X + 6.0, 0, -5.9], { pose: "wave", expr: "happy", facing: 1, talk: talking("HERO", f), res: 2.6, phase: f / 9 })] },
  // 31 handshake. WINNER card
  { id: 31, f0: 1860, f1: 1900, tin: "cut", light: "nightcity", frame: "MS",
    keys: () => push(1860, 1900, [X + 6.4, 1.2, -3.2], [X + 6.5, 1.1, -6.2], 0.1, 40, 38),
    cast: (f) => [hero([X + 6.15, 0, -6.0], { pose: "point", expr: "happy", facing: 1, phase: f / 9 }), sword([X + 6.85, 0, -6.1], { pose: "point", expr: "happy", facing: -1, hand: null, phase: f / 9 })] },
  // 32 creak: the wooden box's door swings open a crack — two pink eyes
  { id: 32, f0: 1900, f1: 1932, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => push(1900, 1932, [X + 3.05, 0.75, -3.2], [X + 4.0, 0.42, -5.4], 0.2, 30, 27),
    cast: () => [], world: (f) => base(f), focus: () => [X + 4.0, 0.45, -5.3] },
  // 33 danger tingle! "...Is that a demon?"
  { id: 33, f0: 1932, f1: 1986, tin: "cut", light: "nightcity", frame: "CU",
    keys: () => CU([X + 6.0, 0, -6.0], 1932, 1986, 0.2, 28, 0.15),
    cast: (f) => [hero([X + 6.0, 0, -6.0], { pose: "stand", expr: "shocked", facing: -1, talk: talking("HERO", f), sweat: 2, res: 2.6, phase: f / 8 })] },
  // 34 "It's complicated." sheepish; push out to the two of them and the box
  { id: 34, f0: 1986, f1: 2070, tin: "cut", light: "nightcity", frame: "W",
    keys: () => [{ f: 1986, p: [X + 6.6, 1.3, -4.2], l: [X + 6.7, 1.3, -6.3], fov: 30 }, { f: 2070, p: [X + 5.7, 1.8, -0.6], l: [X + 5.7, 0.8, -6.0], fov: 56, e: "glide" }],
    cast: (f) => [hero([X + 6.0, 0, -6.0], { pose: "stand", expr: "shocked", facing: 1, phase: f / 8, sweat: 1 }),
      sword([X + 7.0, 0, -6.3], { pose: "shrug", expr: "worried", facing: -1, hand: null, talk: talking("SWORD", f), phase: f / 8, sweat: 1 })],
    world: (f) => base(f) },
];

/** every shot gets the night-roof state (table hidden, debris, box, hole) even without its own world() */
export const FSHOTS: Shot[] = RAW.map((s) => (s.world ? s : { ...s, world: (f: number) => base(f) }));
