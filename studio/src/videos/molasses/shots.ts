// LEAD: shot plan of "The Syrup Wave" (Great Molasses Flood, Boston 1919). Word frames from /home/user/molasses-short/voice/words.json.
// Every visual reaction lands 0-3 f before its word. Lights: winter (calm past), warm (flood day), interior, dusk (aftermath).
import * as THREE from "three";
import { Shot, CastItem, Anchors, V3, v, toward, snap, seg, easeOut, blink, flap } from "../common/film";

export const MOL_TOTAL = 2110;

// world state fields the molasses World understands (see src/videos/molasses/world/README.md)
export type MolBits = { rivets?: number; burst?: number; wave?: number; flood?: number; cool?: number; bend?: number; houseTilt?: number;
  brownHarbor?: number; hose?: number; door?: number; drip?: number; paint?: number; train?: number; wagon?: number };

const kids = (f: number, at: THREE.Vector3, run: number): CastItem[] => [0, 1, 2].map((i) => ({
  who: `kid${i}`, p: [at.x - 4 + i * 0.9 + run * (4 - i * 0.4), at.y, at.z + 2.5 - run * (2.2 - i * 0.6)] as V3, pose: run < 1 ? "run" : "hold", hand: "cup",
  phase: f / 7 + i, expr: run < 1 ? "smile" : "smile", facing: run < 1 ? 1 : 0, blink: blink(f + i * 13) }));
const townsAt = (f: number, at: THREE.Vector3, n: number, seed: number, pose = "walk", expr = "neutral", turn = 0, f0 = 0): CastItem[] =>
  Array.from({ length: n }, (_, i) => {
    const dir = (i + seed) % 2 ? 1 : -1, sp = 0.9 + ((i * 7) % 5) * 0.1;
    const x = at.x + ((i * 3.7 + seed * 1.3) % 14) - 7 + (pose === "walk" ? dir * sp * (((f - f0) / 30) * 0.9 - 1.2) : 0), z = at.z + ((i * 2.3) % 5) - 2.5;
    return { who: `towns${(i + seed) % 6}`, p: [x, at.y, z] as V3, pose, phase: f / 15 * sp + i, facing: pose === "walk" ? dir as 1 | -1 : 0, expr: turn ? (f >= turn ? "shock" : expr) : expr,
      headTilt: turn && f >= turn ? 0.12 * snap(f, turn + (i % 3), 4) : 0, blink: blink(f + i * 17) };
  });

export const MSHOTS: Shot[] = [
  // 1 "The deadliest wave": cold open, kid with a cup in the foreground, the brown crest towering behind (slowed)
  { id: 1, f0: 0, f1: 52, tin: "open", light: "warm", frame: "MS",
    keys: (a) => { const l = v(a.streetCentre, -0.2, 3.4, -14); const s = v(a.streetCentre, 0.3, 1.15, 7.6); return [{ f: 0, p: s, l: v(a.streetCentre, -0.2, 2.2, -14), fov: 50 }, { f: 52, p: toward(s, l, 0.06), l, e: "lin" }]; },
    cast: (f, a) => [{ who: "kid0", p: v(a.streetCentre, 0.05, 0, 4.9), pose: "hold", hand: "cup", expr: f < 20 ? "smile" : "shock", look: 0, headTilt: 0.12 * snap(f, 18, 4), blink: blink(f) }],
    world: (f) => ({ burst: 1, rivets: 1, wave: 1.5 + f * 0.004 }) },
  // 2 "...wasn't made of water": tilt up the glossy wave face
  { id: 2, f0: 52, f1: 95, tin: "move", light: "warm", frame: "W",
    keys: (a) => { const p = v(a.streetCentre, 0.9, 1.05, 6.8); return [{ f: 52, p, l: v(a.streetCentre, -0.2, 3.4, -14), fov: 46 }, { f: 74, p, l: v(a.streetCentre, 0, 8.5, -14), e: "in" }]; },
    world: (f) => ({ burst: 1, rivets: 1, wave: 1.7 + (f - 52) * 0.004 }) },
  // 3 "It was syrup!": CU of the kid, a splat of syrup lands in the cup (kick on "syrup")
  { id: 3, f0: 95, f1: 125, tin: "cut", light: "warm", frame: "CU",
    keys: (a) => { const l = v(a.streetCentre, 0.35, 1.0, 4.4); return [{ f: 95, p: v(a.streetCentre, 0.75, 1.05, 6.3), l, fov: 34 }]; },
    cast: (f, a) => [{ who: "kid0", p: v(a.streetCentre, 0.35, 0, 4.4), pose: "hold", hand: "cup", expr: f < 100 ? "shock" : "worried", headTilt: -0.1 * snap(f, 100, 4) }],
    world: (f) => ({ burst: 1, rivets: 1, wave: 1.85 + (f - 95) * 0.004 }) },
  // 4 "Twenty-five feet tall, moving at thirty-five miles an hour": camera races ahead of the front, looking back at the crest
  { id: 4, f0: 125, f1: 232, tin: "flash", light: "warm", frame: "W",
    keys: (a) => Array.from({ length: 8 }, (_, i) => { const f = 125 + i * 15.3, t = 0.4 + (f - 125) / 30, z = frontZ(t, a);
      return { f: Math.round(f), p: [4.2, 5.0, z + 15] as V3, l: [0, 4.5, z - 2] as V3, fov: 50, e: "lin" as const }; }),
    world: (f) => ({ burst: 1, rivets: 1, wave: 0.4 + (f - 125) / 30 }) },
  // 5 "1919.": aerial of the calm winter waterfront
  { id: 5, f0: 232, f1: 270, tin: "diss", light: "winter", frame: "W",
    keys: (a) => [{ f: 227, p: v(a.harborView, 0, 60, 0), l: v(a.tankLot, 0, 0, 0), fov: 46 }, { f: 270, p: v(a.harborView, 0, 52, -4), l: v(a.tankLot, 0, 0, 0), e: "lin" }],
    world: () => ({ train: 0.3 }) },
  // 6 "Down by the harbor stood a giant steel tank": street level, tilt up the tank on "giant"
  { id: 6, f0: 270, f1: 339, tin: "move", light: "winter", frame: "W",
    keys: (a) => { const p = v(a.tankBase, 10, 1.7, 26); return [{ f: 270, p: v(a.harborView, 0, 40, -2), l: v(a.tankLot, 0, 0, 0), fov: 46 }, { f: 292, p, l: v(a.tankBase, 0, 3, 0), e: "out" },
      { f: 300, p, l: v(a.tankBase, 0, 3, 0), e: "hold" }, { f: 318, p, l: v(a.tankBase, 0, 11, 0), e: "in" }]; },
    cast: (f, a) => townsAt(f, v3(a.tankBase, 9, 0, 22), 5, 0, "walk", "neutral", 0, 270), world: () => ({ train: 0.4 }) },
  // 7 "holding two million gallons of molasses": tiny people at the base for scale, slow push
  { id: 7, f0: 339, f1: 407, tin: "move", light: "winter", frame: "W",
    keys: (a) => { const l = v(a.tankBase, 0, 7, 0), s = v(a.tankBase, 14, 3, 30); return [{ f: 339, p: s, l, fov: 48 }, { f: 407, p: toward(s, l, 0.15), l, e: "lin" }]; },
    cast: (f, a) => townsAt(f, v3(a.tankBase, 8, 0, 19), 6, 2, "walk", "neutral", 0, 339), world: () => ({ train: 0.5 }) },
  // 8 "It leaked from day one.": CU of a seam with a dripping streak
  { id: 8, f0: 407, f1: 450, tin: "cut", light: "winter", frame: "CU",
    keys: (a) => { const l = v(a.kidSpot, 0, 2.2, -1.5); return [{ f: 407, p: v(a.kidSpot, 1.2, 2.3, 2.2), l, fov: 36 }, { f: 450, p: v(a.kidSpot, 1.0, 1.9, 1.8), l: v(a.kidSpot, 0, 1.2, -1.5), e: "glide" }]; },
    world: (f) => ({ drip: f / 30 }) },
  // 9 "Kids ran over with cups to catch the drips."
  { id: 9, f0: 450, f1: 521, tin: "move", light: "winter", frame: "MS",
    keys: (a) => { const l = v(a.kidSpot, 0, 1.0, 0); return [{ f: 450, p: v(a.kidSpot, 1.0, 1.9, 1.8), l: v(a.kidSpot, 0, 1.2, -1.5), fov: 36 }, { f: 468, p: v(a.kidSpot, 3.5, 1.5, 5.5), l, fov: 40, e: "out" }]; },
    cast: (f, a) => kids(f, a.kidSpot, easeOut(seg(f, 452, 495))), world: (f) => ({ drip: f / 30 }) },
  // 10 "So the company fixed it.": the company man, confident
  { id: 10, f0: 521, f1: 563, tin: "cut", light: "winter", frame: "MS",
    keys: (a) => { const l = v(a.tankBase, 6, 1.5, 12); const s = v(a.tankBase, 7.5, 1.6, 15.5); return [{ f: 521, p: s, l, fov: 36 }, { f: 539, p: s, l, e: "hold" }, { f: 552, p: toward(s, l, 0.2), l, e: "in" }]; },
    cast: (f, a) => [{ who: "company", p: v(a.tankBase, 6, 0, 12), pose: f >= 537 ? "point" : "stand", expr: "smug", headTilt: 0.1 * snap(f, 537, 4), blink: blink(f) }] },
  // 11 "They painted the tank brown, so the leaks wouldn't show.": painter on a ladder, the drip keeps coming (deadpan hold)
  { id: 11, f0: 563, f1: 654, tin: "cut", light: "winter", frame: "MS",
    keys: (a) => { const l = v(a.painterLadder, 0, 2.6, 0); const s = v(a.painterLadder, 2.6, 2.4, 6.0); return [{ f: 563, p: s, l, fov: 40 }, { f: 600, p: toward(s, l, 0.1), l, e: "lin" }, { f: 654, p: toward(s, l, 0.1), l, e: "hold" }]; },
    cast: (f, a) => [{ who: "painter", p: v(a.painterLadder, 0.15, 2.2, -0.55), pose: "paint", hand: "roller", phase: f < 620 ? f / 8 : 620 / 8, expr: f < 621 ? "neutral" : "worried", look: f >= 625 ? 1 : 0, blink: blink(f) },
      { who: "company", p: v(a.painterLadder, -2.2, 0, 1.4), pose: "stand", expr: f < 625 ? "smug" : "smug", blink: blink(f + 9) }],
    world: (f) => ({ paint: easeOut(seg(f, 568, 620)), drip: f / 30 }) },
  // 12 "Then came a warm January day": street wide, sun, melting snow
  { id: 12, f0: 654, f1: 712, tin: "diss", light: "warm", frame: "W",
    keys: (a) => { const l = v(a.streetCentre, 0, 2, -14); return [{ f: 649, p: v(a.streetCentre, 3, 5.5, 14), l, fov: 46 }, { f: 712, p: v(a.streetCentre, 2.5, 4.5, 11), l, e: "lin" }]; },
    cast: (f, a) => townsAt(f, a.streetCentre, 9, 3, "walk", "neutral", 0, 654), world: () => ({ paint: 1, train: 0.6 }) },
  // 13 "Inside, the syrup swelled, and pushed on every rivet.": rivet rows bulging, push in
  { id: 13, f0: 712, f1: 803, tin: "cut", light: "warm", frame: "CU",
    keys: (a) => { const l = v(a.kidSpot, 0, 3.0, -1.6); const s = v(a.kidSpot, 1.4, 2.6, 3.2); return [{ f: 712, p: s, l, fov: 38 }, { f: 765, p: toward(s, l, 0.15), l, e: "lin" }, { f: 791, p: toward(s, l, 0.45), l, e: "in" }]; },
    world: (f) => ({ paint: 1, rivets: 0.05 * seg(f, 712, 800), drip: f / 30 }) },
  // 14 "Just after midday, people heard a sound like a machine gun": townsfolk heads snap to the tank
  { id: 14, f0: 803, f1: 905, tin: "cut", light: "warm", frame: "W",
    keys: (a) => { const l = v(a.elColumn, 0, 1.9, 0); const s = v(a.elColumn, 3.2, 1.7, 8.5); return [{ f: 803, p: s, l, fov: 42 }, { f: 860, p: s, l, e: "hold" }, { f: 878, p: toward(s, l, 0.2), l, e: "in" }]; },
    cast: (f, a) => townsAt(f < 859 ? f : 859, v3(a.elColumn, 0, 0, 2.5), 8, 5, f < 859 ? "walk" : "stand", "neutral", 859, 803), world: () => ({ paint: 1, train: 0.7, rivets: 0.08 }) },
  // 15 "The rivets were popping.": CU rivets firing off in sequence
  { id: 15, f0: 905, f1: 946, tin: "cut", light: "warm", frame: "CU",
    keys: (a) => { const l = v(a.kidSpot, 0, 3.0, -1.6); return [{ f: 905, p: v(a.kidSpot, 2.0, 2.4, 3.6), l, fov: 40 }]; },
    world: (f) => ({ paint: 1, rivets: 0.1 + 0.9 * seg(f, 907, 940) }) },
  // 16 "Then the whole tank split open.": the burst
  { id: 16, f0: 946, f1: 1001, tin: "cut", light: "warm", frame: "W",
    keys: (a) => { const l = v(a.tankBase, 0, 6, 0); const s = v(a.tankBase, 16, 4, 34); return [{ f: 946, p: s, l, fov: 46 }, { f: 962, p: s, l, e: "hold" }, { f: 1001, p: toward(s, l, -0.25), l, e: "out" }]; },
    world: (f) => ({ paint: 1, rivets: 1, burst: easeOut(seg(f, 963, 985)) * 1.0, wave: f >= 965 ? (f - 965) / 30 : 0 }) },
  // 17 "Luckily, molasses is slow.": deadpan CU, a drop crawling off the kid's cup
  { id: 17, f0: 1001, f1: 1057, tin: "cut", light: "warm", frame: "CU",
    keys: (a) => { const l = v(a.streetCentre, 0.35, 1.0, 4.4); return [{ f: 1001, p: v(a.streetCentre, 0.75, 1.0, 6.2), l: v(a.streetCentre, 0.35, 0.85, 4.4), fov: 34 }]; },
    cast: (f, a) => [{ who: "kid0", p: v(a.streetCentre, 0.35, 0, 4.4), pose: "drink", hand: "cup", expr: "neutral", blink: f >= 1030 && f < 1033 ? 1 : 0 }],
    world: () => ({ paint: 1, rivets: 1, burst: 1, wave: 1.2 }) },
  // 18 "Unluckily, two million gallons of it is not.": low angle, the crest racing at camera, fills frame on "not"
  { id: 18, f0: 1057, f1: 1140, tin: "flash", light: "warm", frame: "W",
    keys: (a) => { const s = v(a.streetFar, 0.4, 1.1, 12), l = v(a.streetFar, 0, 3.8, -20); return [{ f: 1057, p: s, l, fov: 48 }, { f: 1118, p: s, l, e: "hold" }, { f: 1130, p: toward(s, l, -0.08), l: v(a.streetFar, 0, 6, -20), e: "in" }]; },
    cast: (f, a) => townsAt(f, v3(a.streetFar, 0, 0, -2), 6, 7, "flee", "shock", 0, 1057).map((c, i) => ({ ...c, p: [c.p[0] * 0.5 + a.streetFar.x * 0.5, c.p[1], a.streetFar.z - 4 + (f - 1057) * 0.11 + i * 0.5] as V3, facing: 0 as const })),
    world: (f) => ({ burst: 1, rivets: 1, paint: 1, wave: 1.0 + (f - 1057) / 30 * 0.85 }) },
  // 19 "It flattened houses,": a house knocked off its foundation
  { id: 19, f0: 1140, f1: 1178, tin: "cut", light: "warm", frame: "W",
    keys: (a) => { const l = v(a.streetCentre, -6, 4, -4); return [{ f: 1140, p: v(a.streetCentre, 6, 3, 12), l, fov: 44 }]; },
    world: (f) => ({ burst: 1, paint: 1, wave: 3.6 + (f - 1140) / 30, houseTilt: easeOut(seg(f, 1146, 1160)) }) },
  // 20 "twisted the steel railway,": the El girder bends, train stops
  { id: 20, f0: 1178, f1: 1222, tin: "move", light: "warm", frame: "W",
    keys: (a) => { const l = v(a.elColumn, 0, 5, 0); return [{ f: 1178, p: v(a.elColumn, 7, 2.5, 12), l: v(a.elColumn, -2, 3, -2), fov: 44 }, { f: 1196, p: v(a.elColumn, 6, 2.5, 10), l, e: "out" }]; },
    world: (f) => ({ burst: 1, paint: 1, wave: 4.9 + (f - 1178) / 30, houseTilt: 1, bend: easeOut(seg(f, 1188, 1200)), train: 0.75 }) },
  // 21 "and swept a wagon into the harbor.": wagon rides the wave off the wharf
  { id: 21, f0: 1222, f1: 1287, tin: "cut", light: "warm", frame: "W",
    keys: (a) => { const l = v(a.wagon, 0, 0, -28); return [{ f: 1222, p: v(a.wharf, 7, 3.2, 16), l: v(a.wharf, 1, 0.5, -2), fov: 50 }, { f: 1287, p: v(a.wharf, 7.5, 3.4, 17), l: v(a.wharf, 1, 0.5, -2), e: "lin" }]; },
    world: (f) => ({ burst: 1, paint: 1, wave: 6 + (f - 1222) / 30, houseTilt: 1, bend: 1, wagon: seg(f, 1226, 1266), brownHarbor: 0.3 * seg(f, 1240, 1287) }) },
  // 22 "Think of honey from the fridge.": kitchen cutaway, the icebox opens
  { id: 22, f0: 1287, f1: 1333, tin: "diss", light: "interior", frame: "MS",
    keys: (a) => { const l = v(a.kitchenCounter, 0, 1.2, 0); return [{ f: 1282, p: v(a.kitchenCounter, 0.3, 1.5, 3.6), l: v(a.kitchenCounter, -0.6, 1.1, 0), fov: 40 }, { f: 1333, p: v(a.kitchenCounter, 0.25, 1.45, 3.2), l: v(a.kitchenCounter, -0.6, 1.1, 0), e: "lin" }]; },
    cast: (f, a) => [{ who: "kid1", p: v(a.kitchenCounter, -0.7, 0, 0.8), pose: f >= 1300 ? "hold" : "stand", hand: f >= 1300 ? "jar" : null, expr: "smile", blink: blink(f) }],
    world: (f) => ({ door: easeOut(seg(f, 1290, 1300)) }) },
  // 23 "When it's warm, it pours.": CU the jar pouring
  { id: 23, f0: 1333, f1: 1386, tin: "cut", light: "interior", frame: "CU",
    keys: (a) => { const l = v(a.kitchenCounter, -0.5, 1.0, 0.8); return [{ f: 1333, p: v(a.kitchenCounter, 0.3, 1.2, 2.3), l, fov: 34 }]; },
    cast: (f, a) => [{ who: "kid1", p: v(a.kitchenCounter, -0.7, 0, 0.8), pose: "pour", hand: "jar", tilt: 0, expr: "smile", blink: blink(f) }] },
  // 24 "When it's cold, it turns to glue.": the spoon stuck upright; the kid lifts the jar with it
  { id: 24, f0: 1386, f1: 1447, tin: "cut", light: "interior", frame: "CU",
    keys: (a) => { const l = v(a.kitchenCounter, -0.5, 1.0, 0.8); return [{ f: 1386, p: v(a.kitchenCounter, 0.3, 1.2, 2.3), l, fov: 34 }]; },
    cast: (f, a) => [{ who: "kid1", p: v(a.kitchenCounter, -0.7, 0, 0.8), pose: f >= 1420 ? "lift" : "stand", hand: "jarspoon", expr: f >= 1424 ? "shock" : "worried", headTilt: f >= 1424 ? 0.1 : 0, blink: blink(f) }] },
  // 25 "The wave hit while it was warm, then froze around everyone it caught.": rescuer stuck waist-deep; gloss dies on "froze"
  { id: 25, f0: 1447, f1: 1558, tin: "diss", light: "warm", frame: "MS",
    keys: (a) => { const l = v(a.rescueSpot, 0, 0.9, 0); const s = v(a.rescueSpot, 2.4, 1.5, 5.0); return [{ f: 1442, p: s, l, fov: 38 }, { f: 1500, p: toward(s, l, 0.1), l, e: "lin" }, { f: 1520, p: toward(s, l, 0.3), l, e: "in" }]; },
    cast: (f, a) => [{ who: "rescuer", p: v(a.rescueSpot, 0, 0.95, 0), pose: "stuck", phase: f < 1500 ? f / 6 : 1500 / 6, expr: f < 1500 ? "determined" : "worried", blink: blink(f) },
      { who: "fireman", p: v(a.rescueSpot, -2.2, 0.95, -1.5), pose: "stuck", phase: f / 9, expr: "worried" }],
    world: (f) => ({ burst: 1, paint: 1, wave: 20, flood: 1, cool: easeOut(seg(f, 1500, 1525)), houseTilt: 1, bend: 1, brownHarbor: 0.6 }) },
  // 26 "Twenty-one people never got out.": the empty, quiet street at dusk; slow pull, no characters
  { id: 26, f0: 1558, f1: 1609, tin: "diss", light: "dusk", frame: "W",
    keys: (a) => { const l = v(a.streetCentre, 0, 1, -10); return [{ f: 1553, p: v(a.streetCentre, 1, 2.2, 6), l, fov: 42 }, { f: 1609, p: v(a.streetCentre, 1.2, 3.2, 10), l, e: "lin" }]; },
    world: () => ({ burst: 1, paint: 1, wave: 30, flood: 1, cool: 1, houseTilt: 1, bend: 1, brownHarbor: 1 }) },
  // 27 "The company blamed the bomb.": courtroom, company man pointing out the window
  { id: 27, f0: 1609, f1: 1642, tin: "cut", light: "interior", frame: "MS",
    keys: (a) => { const l = v(a.courtroomFloor, 0, 1.4, 0); return [{ f: 1609, p: v(a.courtroomFloor, 2.0, 1.6, 4.0), l, fov: 38 }]; },
    cast: (f, a) => [{ who: "company", p: v(a.courtroomFloor, 0, 0, 0), pose: f >= 1618 ? "point" : "stand", expr: f >= 1618 ? "shout" : "worried", talk: true, headTilt: 0.12 * snap(f, 1634, 4), blink: blink(f) }] },
  // 28 "So the court went looking for the engineer who built the tank.": judge at the bench, then the walk to the office door
  { id: 28, f0: 1642, f1: 1741, tin: "move", light: "interior", frame: "MS",
    keys: (a) => { const l = v(a.courtroomBench, 0, 2.7, -0.6); return [{ f: 1642, p: v(a.courtroomFloor, 2.0, 1.6, 4.0), l: v(a.courtroomFloor, 0, 1.4, 0), fov: 38 },
      { f: 1660, p: v(a.courtroomBench, 1.0, 3.5, 5.6), l, e: "out" }, { f: 1690, p: v(a.courtroomBench, 1.0, 3.5, 5.6), l, e: "hold" }, { f: 1705, p: v(a.courtroomBench, 0.7, 3.4, 4.6), l, e: "in" }]; },
    cast: (f, a) => [{ who: "judge", p: v(a.courtroomBench, 0, 1.55, -0.6), pose: f >= 1676 ? "point" : "stand", expr: "stern", headTilt: -0.1 * snap(f, 1663, 4), blink: blink(f) },
      { who: "company", p: v(a.courtroomFloor, 0, 0, 0), pose: "stand", expr: "worried" }] },
  // 29 "There was no engineer.": the office door swings open on the accountant (the twist reveal)
  { id: 29, f0: 1741, f1: 1781, tin: "cut", light: "interior", frame: "W",
    keys: (a) => { const l = v(a.officeDesk, 0, 1.3, 0); const s = v(a.officeDoor, 0, 1.6, 2.4); return [{ f: 1741, p: s, l, fov: 42 }, { f: 1781, p: toward(s, l, 0.08), l, e: "lin" }]; },
    cast: (f, a) => [{ who: "accountant", p: v(a.officeDesk, -0.17, 0.32, -0.6), pose: "hold", hand: "blueprint", expr: f >= 1750 ? "smile" : "neutral", look: 0, blink: blink(f) }],
    world: (f) => ({ door: easeOut(seg(f, 1741, 1751)) }) },
  // 30 "The man in charge was the company's accountant.": push to him, he waves the pencil
  { id: 30, f0: 1781, f1: 1855, tin: "move", light: "interior", frame: "MS",
    keys: (a) => { const l = v(a.officeDesk, -0.17, 1.6, -0.6); const s = v(a.officeDesk, -0.17, 1.75, 2.5); return [{ f: 1781, p: v(a.officeDoor, 0, 1.6, 2.2), l, fov: 42 }, { f: 1800, p: s, l, fov: 38, e: "out" }, { f: 1826, p: s, l, e: "hold" }, { f: 1838, p: toward(s, l, 0.25), l, e: "in" }]; },
    cast: (f, a) => [{ who: "accountant", p: v(a.officeDesk, -0.17, 0.32, -0.6), pose: f >= 1828 ? "wave" : "hold", hand: "blueprint", expr: "smile", headTilt: 0.08 * snap(f, 1828, 4), blink: blink(f) }],
    world: () => ({ door: 1 }) },
  // 31 "He couldn't read a blueprint.": CU blueprint upside down; he turns it, still lost
  { id: 31, f0: 1855, f1: 1898, tin: "cut", light: "interior", frame: "CU",
    keys: (a) => { const l = v(a.officeDesk, -0.17, 1.6, -0.6); return [{ f: 1855, p: v(a.officeDesk, -0.17, 1.7, 1.6), l, fov: 36 }]; },
    cast: (f, a) => [{ who: "accountant", p: v(a.officeDesk, -0.17, 0.32, -0.6), pose: "hold", hand: f >= 1872 ? "blueprint90" : "blueprint", expr: f >= 1876 ? "worried" : "neutral", headTilt: f >= 1872 ? -0.15 : 0, blink: f >= 1880 && f < 1883 ? 1 : 0 }],
    world: () => ({ door: 1 }) },
  // 32 "And he never tested the tank with water.": back at the new tank (winter), a tiny bucket next to it
  { id: 32, f0: 1898, f1: 1957, tin: "diss", light: "winter", frame: "W",
    keys: (a) => { const l = v(a.tankBase, 3.2, 3.2, 12); const s = v(a.tankBase, 5.6, 1.2, 21.5); return [{ f: 1893, p: s, l, fov: 44 }, { f: 1957, p: toward(s, l, 0.08), l, e: "lin" }]; },
    cast: (f, a) => [{ who: "accountant", p: v(a.tankBase, 3, 0, 15), pose: "hold", hand: "ledger", expr: "smile", look: 0.5, blink: blink(f) },
      { who: "worker0", p: v(a.tankBase, 4.3, 0, 14.4), pose: "hold", hand: "bucket", expr: "worried", headTilt: f >= 1930 ? (Math.floor(f / 6) % 2 ? 0.1 : -0.1) : 0 }],
    world: () => ({ paint: 0, drip: 0 }) },
  // 33 "The first time it was ever full was with molasses.": slow pull, ominous; button: the drip lands in the kid's cup on "molasses"
  { id: 33, f0: 1957, f1: MOL_TOTAL, tin: "move", light: "winter", frame: "W",
    keys: (a) => { const l = v(a.tankBase, 0, 7, 0); return [{ f: 1957, p: v(a.tankBase, 7, 1.6, 19), l: v(a.tankBase, 0, 4, 0), fov: 44 }, { f: 2010, p: v(a.tankBase, 18, 6, 40), l, fov: 46, e: "glide" },
      { f: MOL_TOTAL, p: v(a.tankBase, 19, 6.3, 42), l, e: "lin" }]; },
    cast: (f, a) => [{ who: "kid0", p: v(a.kidSpot, 0, 0, 0.3), pose: "hold", hand: "cup", expr: f >= 2016 ? "smile" : "neutral", blink: blink(f) }],
    world: (f) => ({ paint: 0, drip: f / 30 }) },
];
/** wave front z on Foster St at t s after the burst (world README) */
export const frontZ = (t: number, a: Anchors) => a.tankBase.z + 12.5 + 27.2 * (1 - Math.exp(-t / 1.7)) + t;
function v3(a: THREE.Vector3, dx: number, dy: number, dz: number) { return new THREE.Vector3(a.x + dx, a.y + dy, a.z + dz); }

export const MKICKS = [{ f: 102, m: 0.015 }, { f: 921, m: 0.01 }, { f: 926, m: 0.01 }, { f: 931, m: 0.012 }, { f: 936, m: 0.012 }, { f: 965, m: 0.06 },
  { f: 1120, m: 0.05 }, { f: 1148, m: 0.04 }, { f: 1190, m: 0.04 }, { f: 1745, m: 0.008 }];
export const _unused = { flap, CU: null as unknown as Anchors };
