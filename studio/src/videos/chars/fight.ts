// Rooftop fight short: our own egg-style cast (looks only loosely inspired; drawn in the egg-head house style).
//  hero  — green spiky hair, freckles, grey school jacket, red tie, red sneakers.
//  sword — dark-red spiky hair, a red mark on the forehead, teal/black checked coat, sword.
//  kid   — the crying kid under the rubble.
import type { EggSpec } from "./egg";
export const FIGHT_EGG: Record<string, EggSpec> = {
  hero: { id: "hero", seed: 1201, hair: { kind: "spiky", col: "#1f5c3e" }, face: { freckles: true, brow: "#1a3a28" },
    body: { col: "#6b7282", w: 0.8, shirt: "#f4f4f6", lapels: true, tie: { kind: "cravat", col: "#d8343e" }, lower: "#3a3f4c", lowerK: 0.16, buttons: "#c8ccd8" }, shoes: "#e03a3a" },
  sword: { id: "sword", seed: 1202, hair: { kind: "spiky", col: "#6e1c22" }, face: { mark: "#b8402e", brow: "#4a1418" },
    body: { col: "#1f8a72", w: 0.84, checks: ["#16161c", "#16161c"], shirt: "#20202a", lower: "#1c1c26", lowerK: 0.2 }, shoes: "#d8d2c4", prop: "katana" },
  kid: { id: "kid", seed: 1203, scale: 0.62, headK: 1.16, hair: { kind: "back", col: "#7a4a2a" }, face: { blush: true },
    body: { col: "#f2b632", w: 0.8, h: 0.9, shirt: "#ffffff", lower: "#3a5aa8", lowerK: 0.3 } },
};
