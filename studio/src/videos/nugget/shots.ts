// LEAD: shot plan of "The Last Nugget" (original cast; 60 s, 1800 f). Voice lines: ./words.json (ElevenLabs, four voices,
// laid on the timeline by audio/nugget_voice.py). World: the stink world's roof set (x 1200) + school set (x 1300).
// Camera grammar: whips / punch-in zooms / dutch angles for the fight; flashes on impacts. Overlays (speed lines, sepia,
// impact cards) are timed in ./fx.ts.
import { Shot, CastItem, V3, Key, seg, easeOut, snap, toward, glide } from "../common/film";
import type { StinkItem } from "../stink/drawstink";
import WORDS from "./words.json";

export const NUGGET_TOTAL = 1800;
const it = (x: StinkItem) => x as CastItem;
const X = 1200, SX = 1300;
const FZ = -0.9;                 // fight line (in front of the table)
const F0: V3 = [X - 1.1, 0, -2], K0: V3 = [X + 1.1, 0, -2];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const L3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const push = (f0: number, f1: number, p: V3, l: V3, k: number, fov: number, fov1 = fov): Key[] => [{ f: f0, p, l, fov }, { f: f1, p: toward(p, l, k), l, fov: fov1, e: "out" }];
const W = WORDS as { w: string; t0: number; t1: number; who: string }[];
/** lip flap while this speaker's words are on (diegetic) */
const talking = (who: string, f: number) => { const t = f / 30; return W.some((w) => w.who === who && t >= w.t0 - 0.02 && t <= w.t1 + 0.04); };

export const NKICKS: { f: number; m: number }[] = [
  { f: 291, m: 0.05 }, { f: 362, m: 0.06 }, { f: 392, m: 0.07 }, { f: 420, m: 0.08 }, { f: 443, m: 0.1 }, { f: 527, m: 0.04 }, { f: 535, m: 0.04 },
  { f: 543, m: 0.04 }, { f: 556, m: 0.05 }, { f: 566, m: 0.05 }, { f: 577, m: 0.12 }, { f: 664, m: 0.08 }, { f: 690, m: 0.06 }, { f: 932, m: 0.09 },
  { f: 1012, m: 0.1 }, { f: 1070, m: 0.05 }, { f: 1396, m: 0.06 }, { f: 1464, m: 0.06 },
];

// ---- recurring state
const FAN_AURA = "#8a34c8", KAI_AURA = "#3aa6d8";
const crackK = (f: number) => easeOut(seg(f, 360, 430));
const roof = (f: number, extra: Record<string, unknown> = {}) => ({ nugget: f < 1384 ? 1 : 0, crack: crackK(f), crackX: F0[0], crackZ: F0[2], ...extra });
const kaiWho = (f: number) => (f >= 932 && f < 1548 ? "kaitoW" : "kaito");
const kaiAura = (f: number) => (f >= 900 && f < 1548 ? Math.min(1, seg(f, 900, 934) * 1.0) * (f > 1195 && f < 1470 ? 0.7 : 1) : 0);
const fanAura = (f: number) => (f >= 345 && f < 600 ? seg(f, 345, 420) * (f > 560 ? 1 - seg(f, 560, 600) : 1) : 0);

// standing pair (opening / ending positions)
const fanStand = (f: number, o: Partial<StinkItem> = {}) => it({ who: "fanum", p: F0, pose: "hips", expr: "smug", facing: 1, phase: f / 13, ...o });
const kaiStand = (f: number, o: Partial<StinkItem> = {}) => it({ who: kaiWho(f), p: K0, pose: "stand", expr: "smug", facing: -1, phase: f / 11, ...o });

export const NSHOTS: Shot[] = [
  // 1 "Two warriors. One nugget." Ohio rooftop at sunset, the nugget on its plate between them; slow push
  { id: 1, f0: 0, f1: 106, tin: "open", light: "sunset", frame: "W",
    keys: () => push(0, 106, [X, 1.9, 7.4], [X, 1.15, -3], 0.2, 46, 44),
    cast: (f) => [fanStand(f), kaiStand(f)], world: (f) => roof(f), focus: () => [X, 0.9, -2] },
  // 2 "That nugget... is subject to taxation." extreme close-up on Fanum's eyes, creeping zoom
  { id: 2, f0: 106, f1: 210, tin: "cut", light: "sunset", frame: "CU",
    keys: () => [{ f: 106, p: [F0[0] + 0.12, 1.3, 1.0], l: [F0[0], 1.3, -2], fov: 22 }, { f: 210, p: [F0[0] + 0.1, 1.3, 0.6], l: [F0[0], 1.3, -2], fov: 19, e: "lin" }],
    cast: (f) => [fanStand(f, { expr: f < 150 ? "smug" : "angry", talk: talking("FANUM", f), res: 3.2, pose: "stand" })], world: (f) => roof(f) },
  // 3 "You'll have to get through my aura first." Kaito close-up, low (the jawline); punch-in zoom on the vine boom (291)
  { id: 3, f0: 210, f1: 330, tin: "cut", light: "sunset", frame: "CU",
    keys: () => [{ f: 210, p: [K0[0] - 0.25, 0.95, 2.0], l: [K0[0], 1.2, -2], fov: 30 }, { f: 289, p: [K0[0] - 0.22, 0.97, 1.8], l: [K0[0], 1.2, -2], fov: 29, e: "lin" },
      { f: 294, p: [K0[0] - 0.12, 1.15, 0.8], l: [K0[0], 1.3, -2], fov: 24, e: "out" }, { f: 330, p: [K0[0] - 0.11, 1.17, 0.7], l: [K0[0], 1.3, -2], fov: 23, e: "lin" }],
    cast: (f) => [kaiStand(f, { talk: talking("KAITO", f), res: 2.6, expr: f < 291 ? "smug" : "wink" })], world: (f) => roof(f) },
  // 4 "FANUM TAX... COLLECTION DAY!" Fanum powers up: purple aura, the roof cracks under him, low angle; glass shatters (443)
  { id: 4, f0: 330, f1: 450, tin: "cut", light: "sunset", frame: "MS",
    keys: () => [{ f: 330, p: [F0[0] + 1.3, 0.35, 2.4], l: [F0[0], 1.35, -2], fov: 44 }, { f: 440, p: [F0[0] + 0.7, 0.3, 1.2], l: [F0[0], 1.45, -2], fov: 40, e: "glide" },
      { f: 450, p: [F0[0] + 0.6, 0.3, 0.9], l: [F0[0], 1.5, -2], fov: 34, e: "out" }],
    cast: (f) => [it({ who: "fanum", p: F0, pose: f < 352 ? "hips" : "cheer", expr: f < 352 ? "smug" : "angry", facing: 1, phase: f / 4, talk: talking("FANUM", f), anger: f > 372 ? 0.6 * seg(f, 372, 410) : 0, steam: f > 380 ? 1 : 0, res: 2.2 })],
    world: (f) => roof(f, { auras: [{ x: F0[0], z: F0[2], k: fanAura(f), col: FAN_AURA, h: 3.2 }] }) },
  // 5 Kaito charges in (speed lines)
  { id: 5, f0: 450, f1: 520, tin: "cut", light: "sunset", frame: "W",
    keys: () => [{ f: 450, p: [X + 0.4, 1.2, 4.0], l: [X - 0.2, 1.1, -1.4], fov: 42 }, { f: 520, p: [X - 0.1, 1.1, 3.2], l: [X - 0.6, 1.1, -1.2], fov: 38, e: "lin" }],
    cast: (f) => { const u = easeOut(seg(f, 462, 512)); return [
      it({ who: "fanum", p: L3(F0, [X - 0.85, 0, FZ], snap(f, 455, 8)), pose: "hips", expr: "smug", facing: 1, phase: f / 13 }),
      it({ who: "kaito", p: L3(K0, [X + 0.05, 0, FZ], u), pose: "run", expr: "determined", facing: -1, phase: f / 5 })]; },
    world: (f) => roof(f, { auras: [{ x: X - 0.85, z: FZ, k: fanAura(f) * 0.7, col: FAN_AURA }] }) },
  // 6 "Skibidi..." punch flurry, dutch angle
  { id: 6, f0: 520, f1: 548, tin: "cut", light: "sunset", frame: "MS",
    keys: () => [{ f: 520, p: [X + 0.9, 0.95, 1.7], l: [X - 0.4, 1.35, FZ], fov: 40, roll: 0.16 }, { f: 548, p: [X + 0.7, 0.95, 1.4], l: [X - 0.4, 1.35, FZ], fov: 36, roll: 0.2, e: "lin" }],
    cast: (f) => { const k = Math.floor((f - 520) / 4) % 2; return [
      it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "hips", expr: "bored", facing: 1, phase: f / 13 }),
      it({ who: "kaito", p: [X + 0.05 - 0.08 * k, 0.12 * k, FZ + 0.02], pose: k ? "point" : "cheer", expr: "angry", facing: -1, phase: f / 3, talk: talking("KAITO", f) })]; },
    world: (f) => roof(f) },
  // 7 "...SLASH!" reverse dutch, Kaito leaps in
  { id: 7, f0: 548, f1: 575, tin: "cut", light: "sunset", frame: "MS",
    keys: () => [{ f: 548, p: [X - 1.3, 1.05, 2.2], l: [X - 0.15, 1.15, FZ], fov: 42, roll: -0.18 }, { f: 575, p: [X - 1.2, 1.0, 1.9], l: [X - 0.15, 1.15, FZ], fov: 38, roll: -0.22, e: "lin" }],
    cast: (f) => { const u = snap(f, 552, 10); return [
      it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "hips", expr: "bored", facing: 1, phase: f / 13 }),
      it({ who: "kaito", p: [X + 0.3 - 0.3 * u, 0.45 * Math.sin(Math.PI * Math.min(1, u)), FZ + 0.02], pose: f < 562 ? "jump" : "point", expr: "angry", facing: -1, phase: f / 3, tilt: -0.25 * u, talk: talking("KAITO", f) })]; },
    world: (f) => roof(f) },
  // 8 Fanum blocks it with ONE finger (impact flash at 575)
  { id: 8, f0: 575, f1: 600, tin: "flash", light: "sunset", frame: "CU",
    keys: () => [{ f: 575, p: [X - 0.42, 1.25, 1.5], l: [X - 0.42, 1.2, FZ], fov: 40 }, { f: 600, p: [X - 0.42, 1.25, 1.8], l: [X - 0.42, 1.2, FZ], fov: 42, e: "out" }],
    cast: (f) => [
      it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "point", expr: "bored", facing: 1, phase: 0.2, res: 2 }),
      it({ who: "kaito", p: [X - 0.02, 0, FZ + 0.03], pose: "point", expr: "shocked", facing: -1, phase: 0.2, still: f < 590, res: 2 })],
    world: (f) => roof(f) },
  // 9 "You're cooked, kid." Fanum low close-up, smug
  { id: 9, f0: 600, f1: 660, tin: "cut", light: "sunset", frame: "CU",
    keys: () => push(600, 660, [X - 0.55, 0.95, 2.1], [X - 0.85, 1.25, FZ], 0.2, 30, 28),
    cast: (f) => [it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "point", expr: "smug", facing: 1, phase: 0.2, talk: talking("FANUM", f), res: 2.4 })],
    world: (f) => roof(f) },
  // 10 the flick: Kaito flies back across the roof and lands on his backside
  { id: 10, f0: 660, f1: 696, tin: "cut", light: "sunset", frame: "W",
    keys: () => [{ f: 660, p: [X + 0.4, 1.3, 4.4], l: [X + 0.8, 0.9, -1.2], fov: 46 }, { f: 696, p: [X + 1.3, 1.2, 4.0], l: [X + 1.9, 0.8, -1.2], fov: 46, e: "out" }],
    cast: (f) => { const u = easeOut(seg(f, 662, 688)); return [
      it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "point", expr: "smug", facing: 1, phase: 0.2 }),
      it({ who: "kaito", p: [lerp(X + 0.0, X + 2.3, u), 0.7 * Math.sin(Math.PI * u), lerp(FZ, -1.0, u)], pose: f < 688 ? "jump" : "sit", expr: f < 688 ? "panic" : "sad", facing: -1, tilt: f < 688 ? 0.6 * u : 0, phase: f / 4 })]; },
    world: (f) => roof(f) },
  // 11 FLASHBACK (sepia): little Kaito's fries get stolen at school
  { id: 11, f0: 696, f1: 820, tin: "flash", light: "school", frame: "MS",
    keys: () => push(696, 820, [SX + 0.45, 1.05, 1.9], [SX + 0.2, 0.95, -2.4], 0.2, 42, 40),
    cast: (f) => { const run = seg(f, 712, 745), away = seg(f, 748, 790), had = f < 745;
      const bx = f < 745 ? lerp(SX + 2.8, SX + 0.75, run) : lerp(SX + 0.75, SX - 2.6, away);
      return [
        it({ who: "kidKaito", p: [SX, 0, -2.2], pose: had ? "hold" : f < 765 ? "shrug" : "stand", hand: had ? "fries" : null, expr: had ? "happy" : f < 765 ? "shocked" : "sad", tears: f >= 765, facing: 1, phase: f / 12 }),
        it({ who: "bully", p: [bx, 0, -2.05], pose: f < 712 ? "stand" : "run", hand: had ? null : "fries", expr: "laugh", facing: f < 745 ? -1 : -1, phase: f / 5 })]; } },
  // 12 "Not again... not this time." back on the roof: Kaito on the ground, eyes harden
  { id: 12, f0: 820, f1: 890, tin: "flash", light: "sunset", frame: "CU",
    keys: () => push(820, 890, [X + 2.1, 0.75, 1.5], [X + 2.3, 0.85, -1.0], 0.25, 32, 28),
    cast: (f) => [it({ who: "kaito", p: [X + 2.3, 0, -1.0], pose: "sit", expr: f < 856 ? "sad" : "determined", facing: -1, phase: f / 12, talk: talking("KAITO", f), res: 2.4 })],
    world: (f) => roof(f) },
  // 13 "Final form... INFINITE MEWING." he rises, white aura, the hair turns white (932), phonk drops
  { id: 13, f0: 890, f1: 1010, tin: "cut", light: "sunset", frame: "MS",
    keys: () => [{ f: 890, p: [X + 3.4, 0.35, 2.4], l: [X + 2.3, 1.3, -1.0], fov: 40 }, { f: 1010, p: [X + 1.3, 0.4, 2.0], l: [X + 2.3, 1.45, -1.0], fov: 34, e: "glide" }],
    cast: (f) => [it({ who: kaiWho(f), p: [X + 2.3, 0, -1.0], pose: f < 900 ? "sit" : f < 920 ? "stand" : "cheer", expr: f < 932 ? "determined" : "smug", facing: -1, phase: f / 6, talk: talking("KAITO", f), res: 2.2 })],
    world: (f) => roof(f, { auras: [{ x: X + 2.3, z: -1.0, k: kaiAura(f), col: KAI_AURA, h: 3.3 }] }) },
  // 14 AURA: infinity. Extreme push-in on the mewing face (bass boost 1012)
  { id: 14, f0: 1010, f1: 1060, tin: "cut", light: "sunset", frame: "CU",
    keys: () => [{ f: 1010, p: [X + 2.4, 1.3, 2.2], l: [X + 2.3, 1.3, -1.0], fov: 30 }, { f: 1016, p: [X + 2.36, 1.3, 1.1], l: [X + 2.3, 1.3, -1.0], fov: 24, e: "out" }, { f: 1060, p: [X + 2.35, 1.3, 0.95], l: [X + 2.3, 1.3, -1.0], fov: 23, e: "lin" }],
    cast: (f) => [it({ who: "kaitoW", p: [X + 2.3, 0, -1.0], pose: "stand", expr: "smug", facing: -1, phase: f / 10, res: 3 })],
    world: (f) => roof(f, { auras: [{ x: X + 2.3, z: -1.0, k: 1, col: KAI_AURA, h: 3.3 }] }) },
  // 15 teleport: Kaito vanishes (1068) and is suddenly behind Fanum (1072)
  { id: 15, f0: 1060, f1: 1100, tin: "cut", light: "sunset", frame: "MS",
    keys: () => [{ f: 1060, p: [X - 0.7, 1.35, 2.6], l: [X - 1.1, 1.3, -1.1], fov: 38 }, { f: 1100, p: [X - 0.75, 1.35, 2.3], l: [X - 1.2, 1.3, -1.1], fov: 36, e: "lin" }],
    cast: (f) => [
      it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "hips", expr: f < 1076 ? "smug" : "shocked", facing: 1, phase: f / 13, sweat: f > 1080 ? 1 : 0 }),
      ...(f < 1068 ? [it({ who: "kaitoW", p: [X + 0.7, 0, -1.0], pose: "stand", expr: "smug", facing: -1, phase: f / 10 })]
        : f >= 1072 ? [it({ who: "kaitoW", p: [X - 1.85, 0, -1.25], pose: "stand", expr: "smug", facing: 1, phase: f / 10 })] : [])],
    world: (f) => roof(f, { auras: f < 1068 ? [{ x: X + 0.7, z: -1.0, k: 1, col: KAI_AURA }] : f >= 1072 ? [{ x: X - 1.85, z: -1.25, k: seg(f, 1072, 1080), col: KAI_AURA }] : [] }) },
  // 16 "Nothing personal, bro." push in on Kaito behind him
  { id: 16, f0: 1100, f1: 1150, tin: "cut", light: "sunset", frame: "MS",
    keys: () => push(1100, 1150, [X - 1.55, 1.4, 1.5], [X - 1.65, 1.4, -1.2], 0.3, 34, 32),
    cast: (f) => [
      it({ who: "kaitoW", p: [X - 1.85, 0, -1.25], pose: "stand", expr: "smug", facing: 1, phase: f / 10, talk: talking("KAITO", f), res: 2 }),
      it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "hips", expr: "worried", facing: 1, phase: f / 13, sweat: 1 })],
    world: (f) => roof(f, { auras: [{ x: X - 1.85, z: -1.25, k: 1, col: KAI_AURA }] }) },
  // 17 "...he's him." Fanum sweating close-up
  { id: 17, f0: 1150, f1: 1195, tin: "cut", light: "sunset", frame: "CU",
    keys: () => push(1150, 1195, [X - 0.7, 1.3, 1.6], [X - 0.85, 1.3, FZ], 0.2, 28, 26),
    cast: (f) => [it({ who: "fanum", p: [X - 0.85, 0, FZ], pose: "stand", expr: "worried", facing: 1, phase: f / 13, sweat: 2, talk: talking("FANUM", f), res: 2.8 })],
    world: (f) => roof(f) },
  // 18 the dive, in slow motion: both launch at the nugget
  { id: 18, f0: 1195, f1: 1350, tin: "cut", light: "sunset", frame: "W",
    keys: () => [{ f: 1195, p: [X, 1.25, 3.8], l: [X, 0.95, -2], fov: 42 }, { f: 1350, p: [X, 1.05, 2.5], l: [X, 0.95, -2], fov: 38, e: "lin" }],
    cast: (f) => [it(dive(f, -1)), it(dive(f, 1))],
    world: (f) => roof(f, { auras: [{ x: dive(f, 1).p[0], z: -1.75, k: 0.7, col: KAI_AURA, h: 2.6 }] }) },
  // 19 a pigeon swoops in and takes the nugget (gone at 1384)
  { id: 19, f0: 1350, f1: 1395, tin: "cut", light: "sunset", frame: "CU",
    keys: () => [{ f: 1350, p: [X + 0.25, 1.0, -0.6], l: [X, 0.85, -2], fov: 34 }, { f: 1395, p: [X + 0.22, 0.98, -0.75], l: [X, 0.85, -2], fov: 33, e: "lin" }],
    cast: (f) => { const u = glide(seg(f, 1352, 1376)), lift = seg(f, 1386, 1395);
      return [it({ who: "pigeon", p: [lerp(X + 1.2, X + 0.02, u), lerp(1.7, 0.79, u) + 0.4 * lift, -1.98], pose: f < 1376 || f > 1386 ? "jump" : "walk", hand: f >= 1384 ? "nugget" : null, facing: -1, phase: f / 3.2, scale: 1, res: 2 }),
        it({ ...dive(1349, -1), still: true }), it({ ...dive(1349, 1), still: true })]; },
    world: (f) => roof(f) },
  // 20 record scratch. Both frozen mid-dive; the pigeon flaps off with it. Then they drop (1462)
  { id: 20, f0: 1395, f1: 1470, tin: "cut", light: "sunset", frame: "W",
    keys: () => [{ f: 1395, p: [X, 1.25, 3.4], l: [X, 1.0, -2], fov: 40 }, { f: 1470, p: [X, 1.25, 3.3], l: [X, 1.0, -2], fov: 40, e: "lin" }],
    cast: (f) => { const u = seg(f, 1398, 1450), drop = seg(f, 1460, 1466), d1 = dive(1349, -1), d2 = dive(1349, 1);
      return [
        it({ ...d1, who: "fanum", p: [d1.p[0], d1.p[1] * (1 - drop), d1.p[2]], expr: "shocked", still: f < 1460, pose: f < 1462 ? "jump" : "sit" }),
        it({ ...d2, who: "kaitoW", p: [d2.p[0], d2.p[1] * (1 - drop), d2.p[2]], expr: "shocked", still: f < 1460, pose: f < 1462 ? "jump" : "sit" }),
        it({ who: "pigeon", p: [lerp(X + 0.02, X - 3.2, u), lerp(1.2, 4.2, u), lerp(-1.98, -4.5, u)], pose: "jump", hand: "nugget", facing: -1, phase: f / 3.2, scale: 1.2 })]; },
    world: (f) => roof(f, { auras: [{ x: X + 0.62, z: -1.75, k: 0.7, col: KAI_AURA, h: 2.6 }] }) },
  // 21 "BOYS! DINNER'S READY!" (off screen) both look at the stair door; power down instantly at 1548
  { id: 21, f0: 1470, f1: 1560, tin: "cut", light: "sunset", frame: "W",
    keys: () => push(1470, 1560, [X + 0.1, 1.5, 4.6], [X + 0.05, 1.0, -3.0], 0.12, 44, 42),
    cast: (f) => [
      it({ who: "fanum", p: [X - 0.55, 0, -1.6], pose: f < 1492 ? "sit" : "stand", expr: f < 1548 ? "shocked" : "happy", facing: 1, look: 0.8, phase: f / 13 }),
      it({ who: kaiWho(f), p: [X + 0.6, 0, -1.6], pose: f < 1496 ? "sit" : "stand", expr: f < 1548 ? "shocked" : "happy", facing: 1, look: 0.8, phase: f / 11 })],
    world: (f) => roof(f, { auras: [{ x: X + 0.6, z: -1.6, k: kaiAura(f), col: KAI_AURA }] }) },
  // 22 they walk off together toward the stairs. "You think she made nuggets?" "No cap, I hope so." TO BE CONTINUED (freeze 1722)
  { id: 22, f0: 1560, f1: 1800, tin: "cut", light: "sunset", frame: "W",
    keys: () => push(1560, 1722, [X + 1.2, 1.7, 5.0], [X + 2.6, 1.0, -3.5], 0.15, 46, 44),
    cast: (f) => { const u = seg(f, 1574, 1800) * 0.9; const sx = (k: number): V3 => [lerp(X - 0.55 + k, X + 4.6 + k * 0.6, u), 0, lerp(-1.6, -6.4, u)];
      return [
        it({ who: "fanum", p: sx(0), pose: f < 1574 ? "stand" : "walk", expr: talking("FANUM", f) ? "happy" : "neutral", facing: 1, phase: f / 16, talk: talking("FANUM", f) }),
        it({ who: "kaito", p: sx(1.15), pose: f < 1574 ? "stand" : "walk", expr: "happy", facing: 1, phase: f / 16 + 0.5, talk: talking("KAITO", f) })]; },
    world: (f) => roof(f) },
];

/** the slow-motion dive: s = -1 Fanum (from the left), +1 Kaito (from the right) */
function dive(f: number, s: -1 | 1): StinkItem {
  const u = seg(f, 1205, 1350), up = Math.sin(Math.PI * Math.min(1, u * 0.8)) * 0.55;
  const x0 = s < 0 ? X - 1.5 : X + 1.5, x1 = s < 0 ? X - 0.62 : X + 0.62;
  return { who: s < 0 ? "fanum" : "kaitoW", p: [lerp(x0, x1, easeOut(u)), f < 1205 ? 0 : 0.05 + up, -1.75], pose: f < 1205 ? "stand" : "jump",
    expr: "determined", facing: s < 0 ? 1 : -1, tilt: f < 1205 ? 0 : s * -0.32 * Math.min(1, u * 4), phase: 0.35 + u * 0.1, mouth: "wide" };
}
