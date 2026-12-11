// CHAR owner: Ada, our own character (an old fisherman's widow). What she looks like and which drawing she shows on a
// given frame. world.ts places the card (position per shot) and applies the CAM owner's motion (story.ts adaAnim).
import { Pen, bodyFront, Outfit, Expr } from "./toon";
import { smooth, seg, LAMP_F, STRIKE_F, AdaAnim } from "./story";

export const ADA: Outfit = { jacket: "#b0532c", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#d3cfc8", dress: "#3e5270", skin: "#f0cdb0", build: "adult" };
const BLINKS = [22, 72, 120, 168, 214, 253, 290];
const blinkAt = (f: number) => { for (const b of BLINKS) { const d = f - b; if (d >= 0 && d < 4) return [0.5, 1, 1, 0.5][d]; } return 0; };

/** card request for frame f in shot id: canvas size (w, h px), design scale k, cache key, draw call.
 *  Contract with WORLD: the drawing's design space is 600 x 1000 units, soles at y 975 (actors.ts BODY geometry). */
export function adaCard(f: number, id: number, anim: AdaAnim): { key: string; w: number; h: number; k: number; draw: (p: Pen) => void } {
  let expr: Expr = "stern", mode: "stand" | "sit" = "stand", wave: number | undefined, look = 0, k = 1;
  if (id === 1) { expr = f < 15 ? "stern" : "pained"; look = -0.4; k = 1.5; }
  else if (id === 3) { mode = "sit"; expr = "stern"; }
  else if (id === 4) { expr = "neutral"; look = 0.6; }
  else if (id === 5) { k = 1.5; expr = f < LAMP_F + 6 ? "stern" : "relief"; wave = smooth(seg(f, STRIKE_F, STRIKE_F + 9)); look = f < LAMP_F ? 0.5 : 1; }
  const w = Math.round(600 * k), h = Math.round(1000 * k), blink = blinkAt(f);
  const headTilt = Math.round(anim.headTilt * 100) / 100, tilt = Math.round(anim.tilt * 100) / 100;
  const key = `ada|${id}|${expr}|${mode}|${blink}|${wave?.toFixed(2)}|${look}|${headTilt}|${tilt}`;
  return { key, w, h, k, draw: (p) => bodyFront(p, ADA, { mode, expr, blink, wave, look, facing: 0, seed: 7, headTilt, tilt }) };
}
