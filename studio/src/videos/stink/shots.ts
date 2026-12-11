// LEAD: shot plan of "The Smell That Saved London". Word frames: src/videos/stink/words.json (voice 51.46 s).
// Reference camera grammar (compare/rea/COMPARISON.md): no visible hard cuts — every change is a continuous move, a whip
// (outgoing shot swings its look point fast in its last frames, incoming one settles from the other side; motion blur hides
// the switch) or a short dissolve. Every beat opens with an ease-out push or arrives from a whip. A view every ~1.6 s.
import * as THREE from "three";
import { Shot, CastItem, Anchors, V3, Key, toward, snap, seg, easeOut } from "../common/film";
import type { StinkItem } from "./drawstink";

export const STINK_TOTAL = 1576;
const A = (a: Anchors, n: string, dx = 0, dy = 0, dz = 0): V3 => { const q = a[n]; return [q.x + dx, q.y + dy, q.z + dz]; };
const add = (p: V3, d: V3): V3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const W = 6; // whip length in frames on each side of the switch

/** whip OUT: last W frames of a shot swing the look point by `d` (world offset) with ease-in */
const wOut = (ks: Key[], f1: number, d: V3): Key[] => { const k = ks[ks.length - 1]; const last = { ...k, f: f1 - W, e: k.f >= f1 - W ? k.e : "out" as const };
  return [...ks.filter((x) => x.f < f1 - W), last, { f: f1, p: k.p, l: add(k.l, d), e: "in" }]; };
/** whip IN: shot starts with its look point offset by -d and settles in W+4 frames with ease-out */
const wIn = (f0: number, p: V3, l: V3, d: V3, fov: number): Key[] => [{ f: f0, p, l: add(l, [-d[0], -d[1], -d[2]]), fov }, { f: f0 + W + 4, p, l, e: "out" }];
const wPush = (f0: number, f1: number, p: V3, l: V3, k: number, fov: number, d: V3): Key[] => [...wIn(f0, p, l, d, fov), { f: f1, p: toward(p, l, k), l, e: "lin" }];
const push = (f0: number, f1: number, p: V3, l: V3, k: number, fov?: number): Key[] => [{ f: f0, p, l, fov }, { f: f1, p: toward(p, l, k), l, e: "out" }];

const it = (x: StinkItem) => x as CastItem;
const gagUp = (f: number, a: number, n = 10) => easeOut(seg(f, a, a + n));

export const SKICKS: { f: number; m: number }[] = [{ f: 409, m: 0.05 }, { f: 918, m: 0.06 }, { f: 1052, m: 0.09 }, { f: 1318, m: 0.05 }];

export const SSHOTS: Shot[] = [
  // 1 "These grown men are soaking Parliament's curtains in bleach." low push on the bleach tub
  { id: 1, f0: 0, f1: 52, tin: "open", light: "interior", frame: "MS",
    keys: (a) => push(0, 52, [500.35, 0.75, 4.6], A(a, "corridorTub", 0.1, 1.0, 0), 0.32, 62),
    cast: (f, a) => [
      it({ who: "servant1", p: A(a, "corridorTub", -0.75, 0, 0.55), pose: "wring", hand: "curtain", expr: "disgust", phase: f / 9, gag: 0.3 }),
      it({ who: "servant0", p: A(a, "corridorTub", 0.85, 0, 0.35), pose: "hold", hand: "paddle", expr: "determined", phase: f / 12 }),
      it({ who: "lawmaker0", p: A(a, "corridorTub", 0.2, 0, -2.6), pose: "hold-nose", expr: "disgust", hand: "hanky" }) ],
    world: () => ({ steam: 1 }), focus: (f, a) => A(a, "corridorTub", 0, 1.0, 0.5) },
  // 2 "Not to clean them." arc in to the curtain wringer, who turns green
  { id: 2, f0: 52, f1: 98, tin: "move", light: "interior", frame: "MS",
    keys: (a) => [{ f: 52, p: toward([500.35, 0.75, 4.6], A(a, "corridorTub", 0.1, 1.0, 0), 0.32), l: A(a, "corridorTub", 0.1, 1.0, 0), fov: 62 },
      { f: 84, p: A(a, "corridorTub", -0.75, 1.35, 2.9), l: A(a, "corridorTub", -0.75, 1.3, 0.55), fov: 50, e: "glide" }, { f: 98, p: A(a, "corridorTub", -0.75, 1.35, 2.65), l: A(a, "corridorTub", -0.75, 1.3, 0.55), e: "lin" }],
    cast: (f, a) => [
      it({ who: "servant1", p: A(a, "corridorTub", -0.75, 0, 0.55), pose: "wring", hand: "curtain", expr: f < 70 ? "disgust" : "gag", phase: f / 9, gag: 0.3 + 0.7 * gagUp(f, 70), sweat: f > 80 ? 2 : 0, res: 2.4 }),
      it({ who: "servant0", p: A(a, "corridorTub", 0.85, 0, 0.35), pose: "hold", hand: "paddle", expr: "worried", phase: f / 12 }) ],
    world: () => ({ steam: 1 }) },
  // 3 "Just to survive." CU of the hero MP, hanky over his face, eyes watering — whip out right
  { id: 3, f0: 98, f1: 122, tin: "move", light: "interior", frame: "CU",
    keys: (a) => wOut([{ f: 98, p: A(a, "corridorTub", -1.2, 1.4, 2.0), l: A(a, "corridorTub", -0.7, 1.4, 0.55), fov: 50 },
      { f: 110, p: A(a, "corridorTub", 0.5, 1.55, -0.2), l: A(a, "corridorTub", 0.2, 1.2, -2.6), fov: 48, e: "glide" }], 122, [3, 0, 0]),
    cast: (f, a) => [it({ who: "lawmaker0", p: A(a, "corridorTub", 0.2, 0, -2.6), pose: "stand", expr: "gag", mask: true, tears: true, sweat: 2, gag: 0.5, res: 3 })],
    world: () => ({ steam: 1 }) },
  // 4 "You see, it's London, 1858." whip in to a high aerial, fly toward Parliament over the Thames
  { id: 4, f0: 122, f1: 186, tin: "cut", light: "day", frame: "W",
    keys: (a) => [...wIn(122, A(a, "skylineAerial", 0, 80, -5), A(a, "palaceFront", 0, 10, 0), [-60, 0, 0], 52),
      { f: 186, p: A(a, "skylineAerial", 15, 46, -85), l: A(a, "palaceFront", 0, 8, 0), e: "out" }],
    world: () => ({ stink: 0.25, smoke: 1, boat: 0.2 }) },
  // 5 "And every single toilet in the city" street: a happy man leaves the privy
  { id: 5, f0: 186, f1: 238, tin: "diss", light: "day", frame: "MS",
    keys: (a) => push(181, 238, A(a, "privy", -0.8, 1.2, 7), A(a, "privy", 0, 1.3, 0), 0.3, 58),
    cast: (f, a) => [it({ who: "worker0", p: A(a, "privy", 0.1 + 0.4 * seg(f, 206, 236), 0, 1.0 + 1.6 * seg(f, 206, 236)), pose: f < 206 ? "stand" : "walk", phase: f / 8, expr: "happy", hand: "newspaper" })],
    world: (f) => ({ stink: 0.4, privyDoor: snap(f, 198, 8), smoke: 1 }), focus: (f, a) => A(a, "privy", 0, 1.4, 1.2) },
  // 6 "flushes straight into the River Thames." dive along the drain and out of the outfall
  { id: 6, f0: 238, f1: 288, tin: "move", light: "day", frame: "W",
    keys: (a) => wOut([{ f: 238, p: toward(A(a, "privy", -0.8, 1.2, 7), A(a, "privy", 0, 1.3, 0), 0.3), l: A(a, "privy", 0, 1.3, 0), fov: 58 },
      { f: 248, p: A(a, "pipeStart", 0, 1.2, 3), l: A(a, "pipeEnd", 0, 0, 0), fov: 72, e: "in" },
      { f: 272, p: A(a, "pipeEnd", 0, 0.9, -6), l: A(a, "pipeEnd", 0, -0.5, 10), e: "lin" },
      { f: 288, p: A(a, "pipeEnd", 0.6, 0.5, 6), l: A(a, "pipeEnd", 0, -0.4, 18), fov: 64, e: "out" }], 288, [5, 0, 0]),
    world: () => ({ stink: 0.6, sludge: 1 }) },
  // 7 "Then comes the hottest summer in years." low over the water, the boatman cooks
  { id: 7, f0: 288, f1: 350, tin: "cut", light: "day", frame: "MS",
    keys: (a) => wPush(288, 350, A(a, "boat", 3.2, 0.8, 5.0), A(a, "boat", 0.2, 0.8, 0), 0.25, 58, [2.5, 0, 0]),
    cast: (f, a) => [it({ who: "boatman", p: A(a, "boat", 0.22, -0.35, 0), pose: "sit", expr: "worried", sweat: 3, steam: 1, phase: f / 14 })],
    world: (f) => ({ stink: 0.3, boat: 0 }) },
  // 8 "And the river starts cooking." tilt down, bubbles start
  { id: 8, f0: 350, f1: 394, tin: "move", light: "day", frame: "MS",
    keys: (a) => [{ f: 350, p: toward(A(a, "boat", 3.2, 0.8, 5.0), A(a, "boat", 0, 1.1, 0), 0.25), l: A(a, "boat", 0, 1.1, 0), fov: 58 },
      { f: 394, p: A(a, "boat", 3.4, 1.5, 3.6), l: A(a, "boat", 1.2, -0.2, 1.4), e: "glide" }],
    cast: (f, a) => [it({ who: "boatman", p: A(a, "boat", 0.22, -0.35, 0), pose: "sit", expr: f < 372 ? "worried" : "shocked", sweat: 3, steam: 1 })],
    world: (f) => ({ stink: 0.3 + 0.7 * seg(f, 360, 394), boat: 0 }) },
  // 9 "Like soup. Poop soup!" boatman looks over the side and gags
  { id: 9, f0: 394, f1: 434, tin: "move", light: "day", frame: "CU",
    keys: (a) => [{ f: 394, p: A(a, "boat", 3.4, 1.5, 3.6), l: A(a, "boat", 1.2, -0.2, 1.4), fov: 58 },
      { f: 406, p: A(a, "boat", 1.0, 1.3, 2.2), l: A(a, "boat", 0, 1.2, 0), fov: 46, e: "out" }, { f: 434, p: A(a, "boat", 0.9, 1.3, 1.9), l: A(a, "boat", 0, 1.2, 0), e: "lin" }],
    cast: (f, a) => [it({ who: "boatman", p: A(a, "boat", 0.22, -0.35, 0), pose: "sit", expr: f < 409 ? "disgust" : "gag", gag: gagUp(f, 409, 8), exprFrom: "disgust", exprAt: 409, res: 3 })],
    world: (f) => ({ stink: 1, boat: 0 }) },
  // 10 "The smell gets so bad, they call it the Great Stink." crane up and back: clouds over the whole river
  { id: 10, f0: 434, f1: 506, tin: "move", light: "day", frame: "W",
    keys: (a) => wOut([{ f: 434, p: A(a, "boat", 0.9, 1.3, 1.9), l: A(a, "boat", 0, 1.2, 0), fov: 46 },
      { f: 478, p: [-5, 40, 70], l: A(a, "palaceFront", -10, 5, 0), fov: 56, e: "glide" }, { f: 506, p: [-5, 44, 76], l: A(a, "palaceFront", -10, 5, 0), e: "lin" }], 506, [0, -40, 30]),
    world: (f) => ({ stink: 1, boat: 0 }) },
  // 11 "Fish are holding their breath." whip down to the water: a fish leaps out, cheeks puffed
  { id: 11, f0: 506, f1: 545, tin: "cut", light: "day", frame: "MS",
    keys: (a) => wOut(wIn(506, A(a, "riverMid", 1.8, 0.5, 3.4), A(a, "riverMid", 0, 0.7, 0), [0, 3, 0], 50), 545, [4, 0, 0]),
    cast: (f, a) => { const u = seg(f, 510, 540); return [it({ who: "fish", p: A(a, "riverMid", -0.4 + 0.9 * u, -0.5 + 4.2 * u * (1 - u) * 1.2, 0), pose: "jump", expr: "gag", scale: 0.45, res: 3, blob: false })]; },
    world: () => ({ stink: 1 }) },
  // 12 "And guess who built their office right on the riverbank?" whip in to Parliament across the stinking river
  { id: 12, f0: 545, f1: 614, tin: "cut", light: "day", frame: "W",
    keys: (a) => [...wIn(545, A(a, "boat", 6, 0.9, 11), A(a, "palaceFront", -4, 9, 0), [-5, 0, 0], 64),
      { f: 614, p: A(a, "boat", 2, 2.0, -4), l: A(a, "palaceFront", -4, 9, 0), e: "out" }],
    world: () => ({ stink: 0.9, boat: 0.5 }) },
  // 13 "The British Parliament." rush at the lit window
  { id: 13, f0: 614, f1: 640, tin: "move", light: "day", frame: "MS",
    keys: (a) => [{ f: 614, p: A(a, "boat", 2, 2.0, -4), l: A(a, "palaceFront", -4, 9, 0), fov: 64 },
      { f: 640, p: A(a, "palaceWindow", 0, 0, 1.2), l: A(a, "palaceWindow", 0, 0, -3), fov: 60, e: "in" }],
    world: () => ({ stink: 0.9 }) },
  // 14 "Lawmakers gag." through the window into the chamber: rows of green faces
  { id: 14, f0: 640, f1: 672, tin: "diss", light: "interior", frame: "MS",
    keys: (a) => push(635, 672, A(a, "chamberCentre", 2.6, 2.1, 4.5), A(a, "chamberBench", 0, 1.0, -0.6), 0.3, 58),
    cast: (f, a) => benches(f, a, (i) => ({ expr: "gag", gag: gagUp(f, 652 + (i % 3) * 3, 8), sweat: 1 })) },
  // 15 "They tie handkerchiefs over their faces." two MPs tie hankies on
  { id: 15, f0: 672, f1: 724, tin: "move", light: "interior", frame: "MS",
    keys: (a) => [{ f: 672, p: toward(A(a, "chamberCentre", 2.6, 2.1, 4.5), A(a, "chamberBench", 0, 1.0, -0.6), 0.3), l: A(a, "chamberBench", 0, 1.0, -0.6), fov: 58 },
      { f: 700, p: A(a, "chamberBench", 3.2, 1.25, 1.6), l: A(a, "chamberBench", 0, 1.25, 0.2), fov: 48, e: "glide" }, { f: 724, p: A(a, "chamberBench", 3.0, 1.25, 1.4), l: A(a, "chamberBench", 0, 1.25, 0.2), e: "lin" }],
    cast: (f, a) => benches(f, a, (i) => ({ expr: f > 680 + i * 3 ? "disgust" : "gag", mask: f > 680 + i * 3, gag: f > 680 + i * 3 ? 0.25 : 0.9 })) },
  // 16 "Some just sprint for the door." pan with two MPs running for the doors
  { id: 16, f0: 724, f1: 764, tin: "move", light: "interior", frame: "W",
    keys: (a) => wOut([{ f: 724, p: A(a, "chamberBench", 3.0, 1.25, 1.4), l: A(a, "chamberBench", 0, 1.25, 0.2), fov: 48 },
      { f: 736, p: A(a, "chamberCentre", 4.4, 1.5, 2.6), l: A(a, "chamberCentre", 0, 1.2, 4.0), fov: 56, e: "out" },
      { f: 750, p: A(a, "chamberCentre", 4.4, 1.5, 6.4), l: A(a, "chamberCentre", 0, 1.2, 8.0), e: "lin" }, { f: 764, p: A(a, "chamberCentre", 4.4, 1.5, 9.6), l: A(a, "chamberDoor", 0, 1.2, -1.2), e: "lin" }], 764, [0, 0, 4]),
    cast: (f, a) => { const u = seg(f, 728, 764); return [
      it({ who: "lawmaker3", p: A(a, "chamberCentre", 0.4, 0, 2 + 10 * u), pose: "run", facing: -1, phase: f / 4, expr: "panic", sweat: 3, hand: null }),
      it({ who: "lawmaker4", p: A(a, "chamberCentre", -0.6, 0, 0.6 + 10.5 * u), pose: "run", facing: -1, phase: f / 4 + 0.5, expr: "panic", stink: 1, hand: null }),
      it({ who: "lawmaker2", p: A(a, "chamberCentre", -2.4, 0, 7), pose: "hold-nose", expr: "disgust", mask: true }) ]; },
    world: (f) => ({ door: snap(f, 738, 10) }) },
  // 17 "Back then, doctors believed bad smells caused disease." the doctor explains, very sure of himself
  { id: 17, f0: 764, f1: 848, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => wPush(764, 848, [701.5, 1.2, 2.3], A(a, "doctorDesk", -0.2, 1.3, -0.4), 0.3, 56, [0, 0, 1.5]),
    cast: (f, a) => [it({ who: "doctor", p: A(a, "doctorDesk", -0.3, 0, 0.2), pose: f > 800 ? "point" : "stand", expr: f > 805 ? "smug" : "proud", stink: f > 805 ? 1 : 0, hand: "bag" })] },
  // 18 "So these guys think the air is literally trying to murder them." whip to the hero MP in full panic
  { id: 18, f0: 848, f1: 936, tin: "cut", light: "interior", frame: "CU",
    keys: (a) => wOut([...wIn(848, A(a, "chamberCentre", 1.6, 1.6, 2.8), A(a, "chamberCentre", 0, 1.25, 0), [2, 0, 0], 50),
      { f: 912, p: A(a, "chamberCentre", 1.0, 1.6, 1.9), l: A(a, "chamberCentre", 0, 1.25, 0), e: "glide" }, { f: 936, p: A(a, "chamberCentre", 0.7, 1.6, 1.6), l: A(a, "chamberCentre", 0, 1.3, 0), fov: 44, e: "in" }], 936, [2, 0, 0]),
    cast: (f) => [it({ who: "lawmaker0", p: [600, 0, 0], pose: "stand", expr: f < 918 ? "worried" : "panic", exprFrom: "worried", exprAt: 918, sweat: f < 918 ? 2 : 5, stink: 1, mask: true, res: 3 })] },
  // 19 "For years, they had argued about fixing the sewers." two old MPs bickering across the floor
  { id: 19, f0: 936, f1: 1012, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => wPush(936, 1012, A(a, "chamberCentre", 0.2, 1.5, 5.6), A(a, "chamberCentre", 0, 1.3, 0), 0.25, 58, [3, 0, 0]),
    cast: (f, a) => [
      it({ who: "lawmaker3", p: A(a, "chamberCentre", -1.6, 0, 0), pose: Math.floor(f / 14) % 2 ? "point" : "stamp", phase: f / 6, expr: "angry", hand: null, talk: true, anger: 0.4 }),
      it({ who: "lawmaker5", p: A(a, "chamberCentre", 1.6, 0, 0), pose: Math.floor(f / 17) % 2 ? "point" : "think", expr: "angry", hand: null, talk: f % 40 > 20 }),
      it({ who: "lawmaker1", p: A(a, "chamberBench", 0, 0, -1.5), pose: "sit", expr: "bored" }) ] },
  // 20 "Now? Eighteen days." whip to the wall calendar: pages fly
  { id: 20, f0: 1012, f1: 1044, tin: "cut", light: "interior", frame: "CU",
    keys: (a) => wIn(1012, [800.05, 1.6, 0.9], A(a, "calendar", 0, -0.05, 0), [1.2, 0, 0], 46),
    world: (f) => ({ calendar: Math.min(18, Math.max(0, (f - 1020) * 0.9)) }) },
  // 21 "Law passed." tilt down to the desk: gavel slam
  { id: 21, f0: 1044, f1: 1072, tin: "move", light: "interior", frame: "CU",
    keys: (a) => wOut([{ f: 1044, p: [800.05, 1.6, 0.9], l: A(a, "calendar", 0, -0.05, 0), fov: 46 },
      { f: 1050, p: [800.15, 1.25, 0.65], l: A(a, "lawDesk", 0, 0.05, -0.25), fov: 50, e: "in" }], 1072, [1.5, 0, 0]),
    world: (f) => ({ calendar: 18, gavel: f < 1049 ? 1 : f < 1052 ? 1 - (f - 1049) / 3 : 0 }) },
  // 22 "An engineer named Joseph Bazalgette" whip into the works: the man and his moustache
  { id: 22, f0: 1072, f1: 1134, tin: "cut", light: "tunnel", frame: "MS",
    keys: (a) => [...wIn(1072, A(a, "tunnelMouth", 0.6, 1.0, 3.5), A(a, "tunnelMouth", 0, 1.5, 0), [-3, 0, 0], 58),
      { f: 1134, p: A(a, "tunnelMouth", 0.4, 1.3, 2.0), l: A(a, "tunnelMouth", 0, 1.55, 0), e: "out" }],
    cast: (f, a) => [it({ who: "bazalgette", p: A(a, "tunnelMouth", 0, 0, 0), pose: f > 1100 ? "hips" : "hold", hand: "plans", expr: "proud", res: 2.4 }),
      it({ who: "worker1", p: A(a, "tunnelMouth", -1.4, 0, -3), pose: "dig", phase: f / 10, expr: "determined" })] },
  // 23 "builds over a thousand miles of sewers." fly-through down the tunnel past the gangs
  { id: 23, f0: 1134, f1: 1190, tin: "move", light: "tunnel", frame: "W",
    keys: (a) => wOut([{ f: 1134, p: A(a, "tunnelMouth", 0.4, 1.3, 2.0), l: A(a, "tunnelMouth", 0, 1.55, 0), fov: 58 },
      { f: 1146, p: A(a, "tunnelMouth", 0.3, 1.4, -4), l: A(a, "tunnelDeep", 0, 1.5, -10), fov: 68, e: "in" },
      { f: 1190, p: A(a, "tunnelDeep", 0.3, 1.2, 12), l: A(a, "tunnelDeep", 0, 1.5, -10), e: "lin" }], 1190, [0, 6, 0]),
    cast: (f, a) => [0, 1, 2, 3].map((i) => it({ who: `worker${i}`, p: A(a, "tunnelMouth", i % 2 ? 1.1 : -1.1, 0, -10 - i * 8), pose: i === 2 ? "push" : "dig", hand: i === 2 ? "wheelbarrow" : "shovel", phase: f / 9 + i, expr: "determined" })) },
  // 24 "And after one last outbreak," dissolve to the cleaned river from above
  { id: 24, f0: 1190, f1: 1244, tin: "cut", light: "clean", frame: "W",
    keys: (a) => wPush(1190, 1244, [-5, 48, 78], A(a, "palaceFront", -10, 4, 0), 0.15, 56, [0, -25, 0]),
    world: () => ({ clean: 1, stink: 0 }) },
  // 25 "cholera never hits London again." the new embankment: Londoners stroll in the sun
  { id: 25, f0: 1244, f1: 1288, tin: "move", light: "clean", frame: "MS",
    keys: (a) => [{ f: 1244, p: toward([-5, 48, 78], A(a, "palaceFront", -10, 4, 0), 0.15), l: A(a, "palaceFront", -10, 4, 0), fov: 56 },
      { f: 1262, p: A(a, "embankmentWalk", 3, 1.5, 2.6), l: A(a, "embankmentWalk", -2, 1.4, -1.5), fov: 60, e: "out" }, { f: 1288, p: A(a, "embankmentWalk", 2.6, 1.5, 2.2), l: A(a, "embankmentWalk", -1, 1.4, -1.5), e: "lin" }],
    cast: (f, a) => [
      it({ who: "lady", p: A(a, "embankmentWalk", -2.2 - (f - 1244) * 0.01, 0, -0.6), pose: "walk", facing: -1, phase: f / 9, expr: "happy", hand: "parasol" }),
      it({ who: "kid", p: A(a, "embankmentWalk", -1.8 - (f - 1244) * 0.012, 0, 0.2), pose: "walk", facing: -1, phase: f / 6, expr: "happy" }),
      it({ who: "lawmaker0", p: A(a, "embankmentWalk", -0.4, 0, -1.2), pose: "hips", expr: "proud", hand: null })],
    world: () => ({ clean: 1, stink: 0 }) },
  // 26 "But here's the twist." push in on the proud MP
  { id: 26, f0: 1288, f1: 1318, tin: "move", light: "clean", frame: "CU",
    keys: (a) => [{ f: 1288, p: A(a, "embankmentWalk", 2.6, 1.5, 2.2), l: A(a, "embankmentWalk", -1, 1.4, -1.5), fov: 60 },
      { f: 1318, p: A(a, "embankmentWalk", 0.3, 1.6, 0.9), l: A(a, "embankmentWalk", -0.4, 1.3, -1.2), fov: 46, e: "out" }],
    cast: (f, a) => [it({ who: "lawmaker0", p: A(a, "embankmentWalk", -0.4, 0, -1.2), pose: "hips", expr: "smug", hand: null, res: 3 })],
    world: () => ({ clean: 1, stink: 0 }) },
  // 27 "Smells never caused cholera." his face drops
  { id: 27, f0: 1318, f1: 1367, tin: "move", light: "clean", frame: "CU",
    keys: (a) => [{ f: 1318, p: A(a, "embankmentWalk", 0.3, 1.6, 0.9), l: A(a, "embankmentWalk", -0.4, 1.3, -1.2), fov: 46 },
      { f: 1326, p: A(a, "embankmentWalk", 0.1, 1.6, 0.4), l: A(a, "embankmentWalk", -0.4, 1.32, -1.2), fov: 44, e: "out" }],
    cast: (f, a) => [it({ who: "lawmaker0", p: A(a, "embankmentWalk", -0.4, 0, -1.2), pose: "stand", expr: "shocked", exprFrom: "smug", exprAt: 1318, sweat: f > 1340 ? 2 : 0, hand: null, res: 3 })],
    world: () => ({ clean: 1, stink: 0 }) },
  // 28 "Dirty water did." whip to a glass of water: a smug germ waves
  { id: 28, f0: 1367, f1: 1392, tin: "cut", light: "interior", frame: "CU",
    keys: (a) => wOut(wIn(1367, [800.3, 0.92, 0.3], A(a, "glass", -0.05, 0.07, 0.03), [0.4, 0, 0], 40), 1392, [0, 0.6, 0]),
    cast: (f, a) => [it({ who: "germ", p: A(a, "glass", -0.1, 0, 0.1), pose: "wave", phase: f / 5, expr: "smug", scale: 0.11, res: 3, blob: false })],
    world: () => ({ murk: 1 }), focus: (f, a) => A(a, "glass", 0.05, 0.1, 0) },
  // 29 "They were completely wrong, and they saved London anyway." the House cheers, hankies on
  { id: 29, f0: 1392, f1: 1470, tin: "cut", light: "interior", frame: "W",
    keys: (a) => [...wIn(1392, A(a, "chamberCentre", 3.2, 2.6, 4.0), A(a, "chamberBench", 0, 1.0, -0.6), [0, -3, 0], 58),
      { f: 1470, p: A(a, "chamberCentre", 2.0, 2.0, 2.6), l: A(a, "chamberBench", 0, 1.0, -0.6), e: "out" }],
    cast: (f, a) => benches(f, a, (i) => ({ pose: f > 1436 + (i % 3) * 2 ? "cheer" : "sit", expr: f > 1436 ? "happy" : "shrug", mask: true, phase: f / 7 + i })) },
  // 30 "By accident. Because it stank." the hero MP shrugs, hanky still on, to the last word
  { id: 30, f0: 1470, f1: 1576, tin: "move", light: "interior", frame: "CU",
    keys: (a) => [{ f: 1470, p: A(a, "chamberCentre", 2.0, 2.0, 2.6), l: A(a, "chamberBench", 0, 1.0, -0.6), fov: 58 },
      { f: 1486, p: A(a, "chamberCentre", 0.9, 1.6, 2.4), l: A(a, "chamberCentre", 0, 1.25, 0), fov: 46, e: "out" },
      { f: 1546, p: A(a, "chamberCentre", 0.6, 1.6, 1.7), l: A(a, "chamberCentre", 0, 1.3, 0), e: "lin" }, { f: 1552, p: A(a, "chamberCentre", 0.5, 1.6, 1.4), l: A(a, "chamberCentre", 0, 1.32, 0), fov: 40, e: "out" }, { f: 1576, p: A(a, "chamberCentre", 0.45, 1.6, 1.3), l: A(a, "chamberCentre", 0, 1.32, 0), e: "lin" }],
    cast: (f) => [f >= 1548 // ending beat: the wink, then the smell gets him again
      ? it({ who: "lawmaker0", p: [600, 0, 0], pose: "hold-nose", expr: "gag", exprFrom: "wink", exprAt: 1548, gag: gagUp(f, 1548, 6), hand: "hanky", sweat: 2, stink: 1, res: 3 })
      : it({ who: "lawmaker0", p: [600, 0, 0], pose: f > 1490 ? "shrug" : "stand", expr: f > 1505 ? "wink" : "shrug", mask: f < 1500, hand: f >= 1500 ? "hanky" : null, stink: 1, res: 3 })] },
];

/** the MPs on the -x front benches (and two on the +x side), sitting */
function benches(f: number, a: Anchors, mod: (i: number) => Partial<StinkItem>): CastItem[] {
  const out: CastItem[] = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 4 ? 0 : 1, z = side ? -1.5 + (i - 4) * 2.6 : -3 + i * 1.6;
    const p: V3 = side ? A(a, "chamberBench", 8, 0, z) : A(a, "chamberBench", 0, 0, z);
    out.push(it({ who: `lawmaker${i}`, p, pose: "sit", expr: "neutral", phase: f / 9 + i, hand: null, ...mod(i) } as StinkItem));
  }
  return out;
}
export const SHOTS_BY_FRAME = (f: number) => SSHOTS.findIndex((s) => f >= s.f0 && f < s.f1);
