// "The Smell That Saved London" (the Great Stink, summer 1858): egg-style cast (egg.ts), all our own designs.
// Victorian palette: frock coats in plum / teal / mustard / navy, glossy top hats and bowlers, big whiskers.
// LONDON_EGG holds the raw EggSpecs; LONDON wraps them as toon2 CharSpecs with style "egg" (so drawChar/handPos/headBox
// from toon2 work too). Names: servant0-1, lawmaker0-5 (lawmaker0 = our recurring hero MP), boatman, fish, doctor,
// bazalgette, worker0-3, lady, kid, germ, clerk.
import type { CharSpec } from "./toon2";
import type { EggSpec } from "./egg";

const INKC = "#2e2030", GOLD = "#e3b34a", WHITE = "#f7f3ea", TOPHAT = "#2a2430";
const PLUM = "#6e3b63", TEAL = "#2f7c78", MUSTARD = "#d3a034", NAVY = "#2d3d70";

const servant = (v: number): EggSpec => v === 0
  ? { id: "servant0", seed: 801, hat: { kind: "flatcap", col: "#7a5a3e", stripes: "#8d6c4e" }, hair: { kind: "back", col: "#6a4630" }, face: { freckles: true },
      body: { col: "#ece4d2", sleeves: "#ece4d2", apron: "#cdd8e2", pocket: true, braces: "#7a4a32", lower: "#5a4a3e", tie: { kind: "kerchief", col: "#c2303a" } }, prop: "paddle" }
  : { id: "servant1", seed: 802, hat: { kind: "flatcap", col: "#5f6672", stripes: "#727a86", tilt: -6 }, hair: { kind: "side", col: "#2c2226" }, face: { moustache: { kind: "curl", col: "ink" } },
      body: { col: "#b8cfe2", sleeves: "#b8cfe2", apron: "#8a5a3a", braces: "#3a2c2a", lower: "#3e3a44", w: 0.84 }, prop: "curtain" };

const lawmaker = (v: number): EggSpec => {
  switch (((v % 6) + 6) % 6) {
    case 0: return { id: "lawmaker0", seed: 810, hat: { kind: "tophat", col: TOPHAT, band: "#4a2440" }, hair: { kind: "side", col: "#d0702e" },
      face: { chops: "#d9782f", brow: "#8a3f1c" },
      body: { col: PLUM, w: 0.98, h: 1.22, stout: true, waistcoat: MUSTARD, shirt: WHITE, lapels: true, tie: { kind: "bow", col: INKC }, buttons: GOLD, chain: GOLD, tails: true, lower: "#3a3040", lowerK: 0.12 } };
    case 1: return { id: "lawmaker1", seed: 811, hat: { kind: "bowler", col: "#2e2a2c" }, hair: { kind: "back", col: "#8c8a90" }, face: { moustache: { kind: "walrus", col: "#9a98a0" }, old: true },
      body: { col: TEAL, waistcoat: "#efe4c4", shirt: WHITE, lapels: true, tie: { kind: "cravat", col: "#c2a04a" }, buttons: "#d9d0b8", tails: true, lower: "#2e3238", lowerK: 0.12 } };
    case 2: return { id: "lawmaker2", seed: 812, hat: { kind: "tophat", col: TOPHAT, band: "#262a40", h: 0.9 }, hair: { kind: "back", col: "#2a2024" }, face: { moustache: { kind: "handlebar", col: "#2a2024" } },
      body: { col: NAVY, w: 0.74, waistcoat: MUSTARD, shirt: WHITE, lapels: true, tie: { kind: "bow", col: "#b03040" }, buttons: GOLD, chain: GOLD, tails: true, lower: "#25222e", lowerK: 0.12 } };
    case 3: return { id: "lawmaker3", seed: 813, hat: { kind: "bowler", col: "#5a3e2e" }, hair: { kind: "bald", col: "#e8e4e0" }, face: { beard: "#eeeae6", moustache: { kind: "walrus", col: "#eeeae6" }, old: true, specs: true },
      body: { col: MUSTARD, waistcoat: PLUM, shirt: WHITE, lapels: true, tie: { kind: "cravat", col: WHITE }, buttons: GOLD, chain: GOLD, tails: true, lower: "#4a3a30", lowerK: 0.12 } };
    case 4: return { id: "lawmaker4", seed: 814, hat: { kind: "tophat", col: TOPHAT, band: "#3a4a3a", h: 1.0, tilt: 4 }, hair: { kind: "side", col: "#a8a6ae" }, face: { chops: "#b4b2ba", old: true },
      body: { col: "#3f6a55", waistcoat: PLUM, shirt: WHITE, lapels: true, tie: { kind: "bow", col: INKC }, buttons: "#d9d0b8", tails: true, lower: "#2a2a30", lowerK: 0.12 } };
    default: return { id: "lawmaker5", seed: 815, hat: { kind: "bowler", col: "#2e2a2c", tilt: -5 }, hair: { kind: "back", col: "#4a3426" }, face: { moustache: { kind: "pencil", col: "#4a3426" } },
      body: { col: "#8a3848", w: 0.7, waistcoat: TEAL, shirt: WHITE, lapels: true, tie: { kind: "bow", col: MUSTARD }, buttons: GOLD, tails: true, lower: "#2e2832", lowerK: 0.12 } };
  }
};

const worker = (v: number): EggSpec => {
  switch (((v % 4) + 4) % 4) {
    case 0: return { id: "worker0", seed: 840, hat: { kind: "flatcap", col: "#4e4a56" }, hair: { kind: "back", col: "#3a2a24" }, face: { moustache: { kind: "walrus", col: "#3a2a24" } },
      body: { col: "#c0643a", sleeves: "#c0643a", braces: "#3a2c2a", lower: "#4a4038", buttons: "#efe2c0" }, prop: "shovel" };
    case 1: return { id: "worker1", seed: 841, hat: { kind: "flatcap", col: "#8a6a48", stripes: "#9c7c58" }, hair: { kind: "side", col: "#c0702e" }, face: { freckles: true },
      body: { col: "#7f95ab", sleeves: "#7f95ab", patch: "#b0884e", lower: "#3e3a3a", braces: "#6a3a2a" }, prop: "shovel" };
    case 2: return { id: "worker2", seed: 842, hat: { kind: "cap", col: "#3a4a3e" }, hair: { kind: "back", col: "#2a2024" }, face: { beard: "#3a2c26" },
      body: { col: "#8c8b4c", sleeves: "#8c8b4c", lower: "#4a3e34", tie: { kind: "kerchief", col: "#2f5f9a" }, pocket: true }, prop: "shovel" };
    default: return { id: "worker3", seed: 843, hat: { kind: "flatcap", col: "#2e2a30" }, hair: { kind: "back", col: "#6a4630" }, face: { moustache: { kind: "curl", col: "ink" } },
      body: { col: "#e6dcc4", sleeves: "#e6dcc4", waistcoat: "#6a4a36", buttons: "#d9c9a0", lower: "#3e3a44" }, prop: "wheelbarrow" };
  }
};

export const LONDON_EGG: Record<string, EggSpec> = {
  servant0: servant(0), servant1: servant(1),
  lawmaker0: lawmaker(0), lawmaker1: lawmaker(1), lawmaker2: lawmaker(2), lawmaker3: lawmaker(3), lawmaker4: lawmaker(4), lawmaker5: lawmaker(5),
  boatman: { id: "boatman", seed: 820, hat: { kind: "boater", col: "#e8cf86", band: "#2d3d70" }, hair: { kind: "curly", col: "#6a4630" }, face: { moustache: { kind: "walrus", col: "#6a4630" } },
    body: { col: "#f1ece0", stripes: "#2d3d70", sleeves: "#f1ece0", lower: "#3a4a5e", lowerK: 0.18, tie: { kind: "kerchief", col: "#c2303a" } }, prop: "paddle" },
  fish: { id: "fish", seed: 821, kind: "fish", body: { col: "#f0a040" }, fish: { col: "#f2a33e", belly: "#ffe1a6", fin: "#e0763a" } },
  doctor: { id: "doctor", seed: 830, hat: { kind: "tophat", col: TOPHAT, band: "#1e1a22" }, hair: { kind: "side", col: "#9c9aa4" }, face: { specs: true, moustache: { kind: "walrus", col: "#9c9aa4" }, old: true },
    body: { col: "#2f2d38", waistcoat: "#8d8a98", shirt: WHITE, lapels: true, tie: { kind: "bow", col: "#a8303e" }, buttons: "#d6d8de", chain: GOLD, tails: true, lower: "#24222a", lowerK: 0.12 }, prop: "bag" },
  bazalgette: { id: "bazalgette", seed: 835, hair: { kind: "parted", col: "#2a2024" }, face: { moustache: { kind: "big", col: "#2a2024" } },
    body: { col: "#3a4a44", waistcoat: "#5e3448", shirt: WHITE, lapels: true, tie: { kind: "cravat", col: "#1e1a22" }, buttons: GOLD, chain: GOLD, tails: true, lower: "#262428", lowerK: 0.12, w: 0.76 }, prop: "plans" },
  worker0: worker(0), worker1: worker(1), worker2: worker(2), worker3: worker(3),
  lady: { id: "lady", seed: 850, hat: { kind: "bonnet", col: "#c49ad6", band: "#f4e6f2" }, hair: { kind: "bun", col: "#6a3e2a" }, face: { lashes: true, blush: true },
    body: { col: "#4e8f8a", w: 0.72, dress: "#4e8f8a", shawl: "#f1e6cc", buttons: "#f1e6cc" }, prop: "parasol" },
  kid: { id: "kid", seed: 860, scale: 0.76, headK: 1.12, hat: { kind: "cap", col: "#c2483a" }, hair: { kind: "fringe", col: "#8a5a34" }, face: { freckles: true },
    body: { col: "#e0a640", w: 0.74, h: 0.9, legs: 1.0, patch: "#8a6a4a", lower: "#5a4a3e", lowerK: 0.24, buttons: "#5a3a2a", tie: { kind: "kerchief", col: "#2f5f9a" } }, prop: "newspaper" },
  germ: { id: "germ", seed: 870, kind: "germ", body: { col: "#8fd14f" }, germ: { col: "#93cf4f", spot: "#6cab3c" } },
  // Metropolitan Police constable, 1834 ("peeler"): tall top hat, blue swallow-tail coat, truncheon
  peeler: { id: "peeler", seed: 890, hat: { kind: "tophat", col: "#1e2230", band: "#1e2230", h: 1.1 }, hair: { kind: "side", col: "#3a2a24" }, face: { chops: "#3a2a24", brow: "#2a1e1a" },
    body: { col: "#22305a", w: 0.8, shirt: WHITE, lapels: false, buttons: "#d6d8de", tails: true, lower: "#1e2232", lowerK: 0.12, tie: { kind: "cravat", col: "#1e1a22" } }, prop: "cane" },
  clerk: { id: "clerk", seed: 880, hair: { kind: "parted", col: "#5a4030" }, face: { specs: true, moustache: { kind: "pencil", col: "#5a4030" } },
    body: { col: "#eeeae0", sleeves: "#eeeae0", waistcoat: "#6a6a7c", buttons: "#d6d8de", tie: { kind: "bow", col: "#b03040" }, lower: "#3a3844", w: 0.72 }, prop: "stamp" },
};

/** toon2-compatible wrapper (style "egg"); the old fields are placeholders, egg.ts reads only `egg` */
const wrap = (e: EggSpec): CharSpec => ({
  id: e.id, seed: e.seed, skin: e.skin ?? "#fdf7f7", style: "egg", egg: e,
  head: { w: 272, hh: 250 }, body: { torso: 1, legs: 1.15, sh: 0.6, max: 0.8, at: 0.7, bot: 0.6 },
  hair: { kind: "none", col: e.hair?.col ?? "#333333" }, top: { col: e.body.col, shade: e.body.col, to: 1, sleeve: 0 },
  lower: { kind: "trousers", col: e.body.lower ?? "#333333" }, boots: { col: INKC }, face: {},
});
export const LONDON: Record<string, CharSpec> = Object.fromEntries(Object.entries(LONDON_EGG).map(([k, e]) => [k, wrap(e)]));
export const LONDON_NAMES = Object.keys(LONDON_EGG);
/** spec by cast name; unknown numbered names fall back to the family's 0 (e.g. worker7 -> worker3 by modulo) */
export function londonCast(who: string): EggSpec {
  if (LONDON_EGG[who]) return LONDON_EGG[who];
  const m = /^(lawmaker|worker|servant)(\d+)$/.exec(who);
  if (m) return m[1] === "lawmaker" ? lawmaker(+m[2]) : m[1] === "worker" ? worker(+m[2]) : servant(+m[2] % 2);
  return LONDON_EGG.lawmaker1;
}
