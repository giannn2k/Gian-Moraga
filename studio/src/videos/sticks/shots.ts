// LEAD: shot plan of "The Sticks That Burned Parliament" (16 Oct 1834). Word frames: ./words.json (voice 51.84 s, ElevenLabs).
// Same camera grammar as Stink: no visible hard cuts — continuous moves, whips (motion blur hides the switch), pushes.
// World: the stink world with state.old (1834 palace, no clock / Victoria towers), state.fire, the cellar set (x 1100).
import { Shot, CastItem, Anchors, V3, Key, toward, seg, easeOut, snap } from "../common/film";
import type { StinkItem } from "../stink/drawstink";

export const STICKS_TOTAL = 1572;
const A = (a: Anchors, n: string, dx = 0, dy = 0, dz = 0): V3 => { const q = a[n]; return [q.x + dx, q.y + dy, q.z + dz]; };
const add = (p: V3, d: V3): V3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const W = 6;
const wOut = (ks: Key[], f1: number, d: V3): Key[] => { const k = ks[ks.length - 1]; const last = { ...k, f: f1 - W, e: k.f >= f1 - W ? k.e : "out" as const };
  return [...ks.filter((x) => x.f < f1 - W), last, { f: f1, p: k.p, l: add(k.l, d), e: "in" }]; };
const wIn = (f0: number, p: V3, l: V3, d: V3, fov: number): Key[] => [{ f: f0, p, l: add(l, [-d[0], -d[1], -d[2]]), fov }, { f: f0 + W + 4, p, l, e: "out" }];
const wPush = (f0: number, f1: number, p: V3, l: V3, k: number, fov: number, d: V3): Key[] => [...wIn(f0, p, l, d, fov), { f: f1, p: toward(p, l, k), l, e: "lin" }];
const push = (f0: number, f1: number, p: V3, l: V3, k: number, fov?: number): Key[] => [{ f: f0, p, l, fov }, { f: f1, p: toward(p, l, k), l, e: "out" }];
const it = (x: StinkItem) => x as CastItem;

export const SKICKS: { f: number; m: number }[] = [{ f: 1000, m: 0.09 }, { f: 1012, m: 0.05 }, { f: 1185, m: 0.05 }, { f: 1381, m: 0.07 }];

const OLD = { old: true, rise: 0 };
const C = 1100; // cellar x
const cellar = (furnace: number, sticks: number) => ({ furnace, sticks });

export const SSHOTS: Shot[] = [
  // 1 "Britain burned down its own Parliament..." night aerial: the old palace ablaze, slow push
  { id: 1, f0: 0, f1: 76, tin: "open", light: "night", frame: "W",
    keys: (a) => push(0, 76, A(a, "skylineAerial", 30, 46, -60), A(a, "palaceFront", 10, 14, -8), 0.3, 50),
    world: (f) => ({ ...OLD, fire: 1, stink: 0, sludge: 0, smoke: 0.4 }) },
  // 2 "...by cleaning up." whip into the cellar: a cheerful workman shovels sticks into the furnace
  { id: 2, f0: 76, f1: 118, tin: "cut", light: "cellar", frame: "MS",
    keys: (a) => wOut(wPush(76, 118, [C - 0.6, 1.5, -6.6], A(a, "cellarFurnace", 0.3, 0.95, 0), 0.25, 54, [0, 3, 0]), 118, [3, 0, 0]),
    cast: (f) => [it({ who: "worker0", p: [C - 1.3, 0, -10.2], pose: "dig", phase: f / 7, expr: "happy", hand: "shovel" })],
    world: () => cellar(0.8, 0.5) },
  // 3 "For seven hundred years, the government kept its tax records on sticks." the Exchequer clerk, proud, with a tally
  { id: 3, f0: 118, f1: 218, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => wPush(118, 218, [700.55, 1.35, 0.7], [700, 1.2, -2.3], 0.3, 50, [-3, 0, 0]),
    cast: (f) => [it({ who: "clerk", p: [700, 0, -2.3], pose: "point", hand: "tally", expr: f < 170 ? "proud" : "smug", phase: f / 11 })] },
  // 4 "Wooden sticks." close-up: he holds it up like treasure
  { id: 4, f0: 218, f1: 285, tin: "move", light: "interior", frame: "CU",
    keys: (a) => [{ f: 218, p: toward([700.55, 1.35, 0.7], [700, 1.2, -2.3], 0.3), l: [700, 1.2, -2.3], fov: 50 },
      { f: 232, p: [700.3, 1.45, -0.35], l: [700.05, 1.35, -2.3], fov: 46, e: "out" }, { f: 285, p: [700.28, 1.45, -0.55], l: [700.05, 1.35, -2.3], e: "lin" }],
    cast: (f) => [it({ who: "clerk", p: [700, 0, -2.3], pose: "point", hand: "tally", expr: "proud", exprFrom: "neutral", exprAt: 236, phase: f / 11, res: 3 })] },
  // 5 "One notch, one tax." a taxpayer watches his tax get notched, horrified
  { id: 5, f0: 285, f1: 350, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => wOut(wPush(285, 350, [701.3, 1.4, 1.3], [700.5, 1.2, -2.0], 0.22, 52, [2.5, 0, 0]), 350, [0, 0, -3]),
    cast: (f) => [it({ who: "clerk", p: [700.0, 0, -2.3], pose: "point", hand: "tally", expr: "smug", phase: f / 11 }),
      it({ who: "worker2", p: [701.25, 0, -2.1], pose: f < 318 ? "stand" : "shrug", expr: f < 318 ? "worried" : "shocked", sweat: f > 318 ? 2 : 0, phase: f / 9, hand: null })] },
  // 6 "Then they switched to paper," the clerk, delighted, with a sheet of paper; the stick goes over his shoulder
  { id: 6, f0: 350, f1: 420, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => wPush(350, 420, [700.5, 1.4, 0.8], [700, 1.25, -2.3], 0.25, 48, [0, -2, 0]),
    cast: (f) => [it({ who: "clerk", p: [700, 0, -2.3], pose: f < 384 ? "point" : "cheer", hand: f < 384 ? "tally" : "newspaper", expr: "happy", phase: f / 6 })] },
  // 7 "and now there are two cartloads of useless old sticks." the cold cellar, a mountain of sticks, two workmen stare
  { id: 7, f0: 420, f1: 500, tin: "cut", light: "cellar", frame: "W",
    keys: (a) => [...wIn(420, [C + 1.9, 2.0, -0.6], [C - 0.6, 0.6, -6.0], [3, 0, 0], 58), { f: 500, p: [C + 1.6, 1.8, -1.4], l: [C - 0.6, 0.6, -6.0], e: "out" }],
    cast: (f) => [it({ who: "worker0", p: [C + 0.2, 0, -3.6], pose: "hips", expr: "bored", phase: f / 10, hand: null }),
      it({ who: "worker1", p: [C + 1.3, 0, -4.4], pose: "think", expr: "worried", phase: f / 12, hand: null })],
    world: () => cellar(0.05, 1) },
  // 8 "Give them to the staff as firewood?" a shivering servant, hands out, hopeful
  { id: 8, f0: 500, f1: 560, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => wPush(500, 560, [500.7, 1.45, -9.3], [500.4, 1.25, -13.6], 0.25, 54, [0, 0, 2.5]),
    cast: (f) => [it({ who: "servant0", p: [500, 0, -13.4], pose: "hold", expr: "happy", phase: f / 3, hand: null, tilt: Math.sin(f * 1.7) * 0.03 }),
      it({ who: "servant1", p: [501.2, 0, -14.6], pose: "wave", expr: "happy", phase: f / 5, hand: null })] },
  // 9 "Nope. Way too easy." the official wags his finger; the servants deflate
  { id: 9, f0: 560, f1: 622, tin: "move", light: "interior", frame: "MS",
    keys: (a) => wOut([{ f: 560, p: toward([500.4, 1.45, -9.5], [500, 1.25, -13.4], 0.25), l: [500, 1.25, -13.4], fov: 50 },
      { f: 576, p: [499.2, 1.5, -10.4], l: [499.4, 1.35, -13.6], fov: 46, e: "out" }, { f: 616, p: [499.25, 1.5, -10.8], l: [499.4, 1.35, -13.6], e: "lin" }], 622, [0, 3, 0]),
    cast: (f) => [it({ who: "lawmaker2", p: [498.9, 0, -13.5], pose: "point", expr: "angry", exprFrom: "smug", exprAt: 566, phase: f / 4, hand: null }),
      it({ who: "servant0", p: [500, 0, -13.4], pose: "stand", expr: "sad", exprFrom: "happy", exprAt: 572, phase: f / 9, hand: null }),
      it({ who: "servant1", p: [501.2, 0, -14.6], pose: "shrug", expr: "sad", phase: f / 9, hand: null })] },
  // 10 "October 1834." the old palace by day, autumn sun, push in on the river front
  { id: 10, f0: 622, f1: 690, tin: "cut", light: "day", frame: "W",
    keys: (a) => [...wIn(622, A(a, "riverMid", 30, 6, 8), A(a, "palaceFront", 30, 10, -4), [0, -12, 0], 52), { f: 690, p: A(a, "riverMid", 22, 7, -6), l: A(a, "palaceFront", 30, 10, -4), e: "out" }],
    world: () => ({ ...OLD, fire: 0, stink: 0.05, sludge: 0, smoke: 0.9 }) },
  // 11 "Two workmen shove every single stick" the cellar: two workmen shovel like mad, the pile shrinks
  { id: 11, f0: 690, f1: 760, tin: "cut", light: "cellar", frame: "MS",
    keys: (a) => wPush(690, 760, [C + 0.6, 1.5, -5.2], [C - 1.4, 0.9, -10.6], 0.25, 56, [0, -3, 0]),
    cast: (f) => [it({ who: "worker0", p: [C - 1.6, 0, -10.0], pose: "dig", phase: f / 4, expr: "determined", hand: "shovel", sweat: 1 }),
      it({ who: "worker1", p: [C - 0.4, 0, -8.6], pose: "dig", phase: f / 4 + 0.5, expr: "happy", hand: "shovel", sweat: 1 })],
    world: (f) => cellar(0.5 + 0.4 * seg(f, 690, 760), 0.9 - 0.4 * seg(f, 690, 760)) },
  // 12 "into the furnaces under the House of Lords." the furnace roars, push into the glow
  { id: 12, f0: 760, f1: 832, tin: "move", light: "cellar", frame: "CU",
    keys: (a) => wOut([{ f: 760, p: toward([C + 0.6, 1.5, -5.2], [C - 1.4, 0.9, -10.6], 0.25), l: [C - 1.4, 0.9, -10.6], fov: 56 },
      { f: 776, p: [C - 1.0, 1.15, -8.2], l: [C - 1.6, 0.85, -12.0], fov: 52, e: "glide" }, { f: 832, p: [C - 1.05, 1.1, -8.7], l: [C - 1.6, 0.85, -12.0], e: "lin" }], 832, [0, 4, 0]),
    cast: (f) => [it({ who: "worker1", p: [C - 1.1, 0, -10.2], pose: "fan", phase: f / 3, expr: "worried", hand: null, sweat: 3, steam: 1 })],
    world: (f) => cellar(1, 0.4 - 0.25 * seg(f, 760, 832)) },
  // 13 "Four p.m." the chamber above, two gentlemen tourists stroll in
  { id: 13, f0: 832, f1: 866, tin: "cut", light: "interior", frame: "W",
    keys: (a) => [...wIn(832, A(a, "chamberCentre", 1.6, 2.4, 9.6), A(a, "chamberCentre", 0, 1.2, 3.5), [0, 3, 0], 56), { f: 866, p: A(a, "chamberCentre", 1.3, 2.1, 8.4), l: A(a, "chamberCentre", 0, 1.2, 3.5), e: "out" }],
    cast: (f, a) => [it({ who: "lawmaker4", p: A(a, "chamberCentre", -0.5, 0, 3.6 - 0.02 * (f - 832)), pose: "walk", phase: f / 8, expr: "happy", hand: "cane" }),
      it({ who: "lawmaker5", p: A(a, "chamberCentre", 0.55, 0, 4.0 - 0.02 * (f - 832)), pose: "walk", phase: f / 8 + 0.5, expr: "happy", hand: null })] },
  // 14 "Two tourists feel the floor heating up through their boots." they hop, steaming
  { id: 14, f0: 866, f1: 965, tin: "move", light: "interior", frame: "MS",
    keys: (a) => [{ f: 866, p: A(a, "chamberCentre", 1.3, 2.1, 8.4), l: A(a, "chamberCentre", 0, 1.2, 3.5), fov: 56 },
      { f: 884, p: A(a, "chamberCentre", 0.4, 0.9, 6.4), l: A(a, "chamberCentre", 0, 0.8, 2.9), fov: 50, e: "glide" }, { f: 965, p: A(a, "chamberCentre", 0.35, 1.0, 5.6), l: A(a, "chamberCentre", 0, 0.9, 2.9), e: "lin" }],
    cast: (f, a) => { const hot = f > 905; return [
      it({ who: "lawmaker4", p: A(a, "chamberCentre", -0.5, 0, 2.9), pose: hot ? "jump" : "stand", phase: f / 4, expr: hot ? "panic" : "worried", hand: "cane", steam: hot ? 1 : 0.4, sweat: hot ? 3 : 1 }),
      it({ who: "lawmaker5", p: A(a, "chamberCentre", 0.55, 0, 3.0), pose: hot ? "jump" : "stand", phase: f / 4 + 0.5, expr: hot ? "shocked" : "worried", hand: null, steam: hot ? 1 : 0.4, sweat: hot ? 3 : 1 })]; } },
  // 15 "Six p.m." dusk on the river, a glow at the Lords end
  { id: 15, f0: 965, f1: 1000, tin: "cut", light: "night", frame: "W",
    keys: (a) => [...wIn(965, A(a, "riverMid", 26, 5, -2), A(a, "palaceFront", 34, 12, -4), [-6, 0, 0], 50), { f: 1000, p: A(a, "riverMid", 24, 5, -6), l: A(a, "palaceFront", 34, 12, -4), e: "out" }],
    world: (f) => ({ ...OLD, fire: 0.1 + 0.05 * seg(f, 965, 1000), stink: 0, sludge: 0, smoke: 0.3 }) },
  // 16 "Flames!" it bursts along the roof; shake
  { id: 16, f0: 1000, f1: 1044, tin: "move", light: "night", frame: "W",
    keys: (a) => wOut([{ f: 1000, p: A(a, "riverMid", 24, 5, -6), l: A(a, "palaceFront", 34, 12, -4), fov: 50 },
      { f: 1044, p: A(a, "riverMid", 18, 9, -2), l: A(a, "palaceFront", 20, 16, -4), fov: 56, e: "out" }], 1044, [-8, 0, 0]),
    world: (f) => ({ ...OLD, fire: 0.15 + 0.7 * easeOut(seg(f, 1000, 1030)), stink: 0, sludge: 0, smoke: 0.3 }) },
  // 17 "The whole palace goes up, while thousands watch from the river." the crowd on the bridge, the blaze behind them
  { id: 17, f0: 1044, f1: 1132, tin: "cut", light: "night", frame: "W",
    keys: (a) => [...wIn(1044, [102, 10.2, 51.5], [97, 10.8, 32], [-6, 0, 0], 54), { f: 1132, p: [102.2, 10.1, 49.5], l: [97, 10.9, 32], e: "out" }],
    cast: (f) => crowd(f, 1044),
    world: () => ({ ...OLD, fire: 1, stink: 0, sludge: 0, smoke: 0.3, boat: 0.15 }) },
  // 18 "One guy got arrested for cheering." a man whoops; a constable collars him
  { id: 18, f0: 1132, f1: 1212, tin: "move", light: "night", frame: "MS",
    keys: (a) => wOut([{ f: 1132, p: [102.2, 10.1, 49.5], l: [97, 10.9, 32], fov: 54 },
      { f: 1148, p: [102.2, 10.0, 38.6], l: [100.6, 9.7, 34.2], fov: 46, e: "glide" }, { f: 1206, p: [102.1, 10.0, 37.9], l: [100.6, 9.7, 34.2], e: "lin" }], 1212, [0, 0, -4]),
    cast: (f) => [
      it({ who: "worker3", p: [100.6, 8.4, 34.2], pose: f < 1180 ? "cheer" : "stand", phase: f / 3, expr: f < 1180 ? "laugh" : "shocked", hand: null, sweat: f > 1182 ? 2 : 0 }),
      it({ who: "peeler", p: [101.7 - 0.6 * easeOut(seg(f, 1168, 1182)), 8.4, 33.6], pose: f < 1182 ? "walk" : "point", phase: f / 7, expr: "angry", hand: "cane", facing: -1 }),
      it({ who: "lady", p: [99.0, 8.4, 33.0], pose: "stand", expr: "shocked", hand: "parasol", phase: f / 10 })],
    world: () => ({ ...OLD, fire: 1, stink: 0, sludge: 0, smoke: 0.3 }) },
  // 19 "But here's the twist." daylight again: our hero MP on the terrace, leaning in to camera
  { id: 19, f0: 1212, f1: 1262, tin: "cut", light: "day", frame: "CU",
    keys: (a) => [...wIn(1212, A(a, "palaceFront", 40, 1.6, 2.6), A(a, "palaceFront", 40, 1.4, -0.2), [0, 2, 0], 44), { f: 1262, p: A(a, "palaceFront", 40, 1.6, 2.2), l: A(a, "palaceFront", 40, 1.4, -0.2), e: "out" }],
    cast: (f, a) => [it({ who: "lawmaker0", p: A(a, "palaceFront", 40, 0, -0.2), pose: "lean-in", expr: f < 1236 ? "talk" : "wink", phase: f / 9, hand: null, res: 3 })],
    world: () => ({ old: true, rise: 0, fire: 0, stink: 0, sludge: 0, smoke: 0.5 }) },
  // 20 "They built a brand new Parliament." aerial: the new towers rise out of the ground
  { id: 20, f0: 1262, f1: 1328, tin: "cut", light: "clean", frame: "W",
    keys: (a) => [...wIn(1262, A(a, "skylineAerial", 60, 50, -40), A(a, "palaceFront", 70, 30, -14), [0, -10, 0], 54), { f: 1328, p: A(a, "skylineAerial", 88, 42, -60), l: A(a, "palaceFront", 80, 34, -14), e: "out" }],
    world: (f) => ({ old: true, rise: 0.75 * easeOut(seg(f, 1264, 1318)), clean: true, stink: 0 }) },
  // 21 "With a giant clock tower. Big Ben." the clock tower finishes rising; push to the clock face on "Big Ben"
  { id: 21, f0: 1328, f1: 1412, tin: "move", light: "clean", frame: "W",
    keys: () => [{ f: 1328, p: [48, 45.2, 90], l: [60, 37.2, -51.5], fov: 54 }, { f: 1340, p: [70, 40, 70], l: [78, 44, -50], e: "glide" }, { f: 1376, p: [92, 52, 20], l: [78, 64, -44], fov: 48, e: "glide" },
      { f: 1384, p: [88, 60, -8], l: [78, 65, -44], fov: 42, e: "out" }, { f: 1412, p: [87.5, 61, -12], l: [78, 65, -44], e: "lin" }],
    world: (f) => ({ old: true, rise: 0.75 + 0.25 * easeOut(seg(f, 1328, 1366)), clean: true, stink: 0 }) },
  // 22 "London's most famous landmark exists..." tourists on the new embankment point up at it
  { id: 22, f0: 1412, f1: 1490, tin: "cut", light: "clean", frame: "MS",
    keys: (a) => [...wIn(1412, A(a, "embankmentWalk", 1.2, 1.2, 4.4), A(a, "embankmentWalk", -0.2, 1.6, 0), [0, 4, 0], 50), { f: 1490, p: A(a, "embankmentWalk", 1.0, 1.1, 3.6), l: A(a, "embankmentWalk", -0.2, 1.7, 0), e: "out" }],
    cast: (f, a) => [it({ who: "kid", p: A(a, "embankmentWalk", -0.7, 0, -0.2), pose: "point", expr: "happy", phase: f / 6, hand: null }),
      it({ who: "lady", p: A(a, "embankmentWalk", 0.4, 0, 0.3), pose: "stand", expr: "happy", hand: "parasol", phase: f / 9 })],
    world: () => ({ clean: true, stink: 0 }) },
  // 23 "...because nobody wanted to give away some firewood." the servant again, freezing, clutching one tally stick
  { id: 23, f0: 1490, f1: 1572, tin: "cut", light: "interior", frame: "CU",
    keys: () => [...wIn(1490, [500.25, 1.55, -11.2], [500, 1.4, -13.4], [3, 0, 0], 46), { f: 1572, p: [500.2, 1.55, -11.7], l: [500, 1.42, -13.4], e: "lin" }],
    cast: (f) => [it({ who: "servant0", p: [500, 0, -13.4], pose: f < 1540 ? "hold" : "shrug", hand: "tally", expr: f < 1540 ? "sad" : "shrug", phase: f / 2.5, tilt: Math.sin(f * 2.1) * 0.035, res: 3 })] },
];

/** the crowd on Westminster Bridge (deck y 8.2, x 97..111), facing the camera, the blaze behind them */
function crowd(f: number, f0: number): CastItem[] {
  const who = ["worker3", "lady", "kid", "lawmaker1", "worker2", "lawmaker3", "boatman", "lawmaker5", "worker1", "clerk", "lawmaker4", "servant1"];
  const pos: [number, number][] = [[99.2, 44], [101.4, 45.2], [100.2, 46.4], [102.8, 43.4], [97.8, 42.2], [104.2, 41.6], [100.8, 40.4], [98.6, 39.0], [102.6, 38.6], [105.2, 37.4], [99.8, 36.6], [97.6, 35.8]];
  const ex = ["shocked", "shocked", "happy", "worried", "shocked", "panic", "shocked", "worried", "shocked", "shocked", "worried", "panic"];
  return who.map((w, i) => it({ who: w, p: [pos[i][0], 8.4, pos[i][1]], pose: w === "kid" ? "point" : i % 4 === 1 ? "hold-nose" : "stand", expr: ex[i], phase: f / 9 + i, hand: w === "lady" ? "parasol" : null, look: -0.6 }));
}
export { snap };
