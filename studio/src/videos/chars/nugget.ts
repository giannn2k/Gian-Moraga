// "The Last Nugget": our own egg-style cast (no likeness of any real person).
//  kaito   — calm rooftop hero: black anime spikes, navy jacket over a white tee, red scarf. kaitoW = final form (white hair).
//  fanum   — the ancient lunch-tax collector: gold crown, long white beard, purple royal robe with an ermine trim.
//  kidKaito — Kaito at school (small, big head, fries); bully — the kid who steals them; pigeon — the real winner.
import type { EggSpec } from "./egg";
const WHITE = "#f7f3ea", GOLD = "#e8b83a";
const kaito = (hair: string, id: string): EggSpec => ({ id, seed: 901, hair: { kind: "spiky", col: hair }, face: { brow: hair === "#1c1826" ? undefined : "#cfd2e8" },
  body: { col: "#27335a", w: 0.78, shirt: "#f4f4f6", lapels: true, tie: { kind: "kerchief", col: "#d8343e" }, lower: "#1e1e2a", lowerK: 0.14, buttons: "#c8ccd8" }, shoes: "#d8343e" });
export const NUGGET_EGG: Record<string, EggSpec> = {
  kaito: kaito("#1c1826", "kaito"),
  kaitoW: kaito("#f4f6ff", "kaitoW"),
  fanum: { id: "fanum", seed: 905, hat: { kind: "crown", col: GOLD, band: "#c8962a" }, hair: { kind: "bald", col: "#f2f0f6" },
    face: { beard: "#f4f2f8", moustache: { kind: "walrus", col: "#f4f2f8" }, old: true, brow: "#dcdae4" },
    body: { col: "#6a2c86", w: 1.0, h: 1.18, stout: true, shirt: WHITE, collar: "#f6f2ea", buttons: GOLD, chain: GOLD, lower: "#4a1e60", lowerK: 0.3, patch: undefined } },
  kidKaito: { id: "kidKaito", seed: 902, scale: 0.74, headK: 1.14, hair: { kind: "spiky", col: "#1c1826" }, face: { blush: true },
    body: { col: "#3f63b0", w: 0.76, h: 0.9, shirt: WHITE, tie: { kind: "kerchief", col: "#d8343e" }, lower: "#2a2a40", lowerK: 0.24 }, prop: "fries" },
  bully: { id: "bully", seed: 903, scale: 0.86, headK: 1.08, hat: { kind: "cap", col: "#3a9a5a", tilt: 8 }, hair: { kind: "back", col: "#8a4a2a" }, face: { freckles: true },
    body: { col: "#e08a2a", w: 0.92, h: 0.95, stout: true, lower: "#4a4a5a", lowerK: 0.24, stripes: "#c8741e" } },
  pigeon: { id: "pigeon", seed: 904, kind: "pigeon", scale: 0.34, body: { col: "#9aa0b4" } },
};
