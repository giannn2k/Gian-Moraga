// LEAD: adapter CastItem -> character drawing. TEMPORARY: old toon.ts bodyFront until src/videos/chars lands.
import type { CastItem } from "./shots";
import type { WorldState } from "./world";
import { Pen, bodyFront, Outfit, Expr, townsfolk } from "../lighthouse/toon";

const ADA: Outfit = { jacket: "#cf9a3a", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#b7bccb", dress: "#3f7d6e", skin: "#fbeee4", build: "adult" };
const MASTER: Outfit = { jacket: "#2c3550", pants: "#3a3a42", boots: "#1e1a1a", hat: "shako_tall", moustache: "#f1efe6", buttons: "#e8c45a", build: "stout" };
const WORK = (v: number): Outfit => ({ jacket: ["#4f6f8f", "#7a5a3a", "#5c6b4a"][v], pants: "#3b3f52", boots: "#2a2220", hat: "cap", cap: ["#3a3a46", "#6a4a2a", "#2f4f3f"][v] });
const outfitOf = (w: string): Outfit => w === "ada" ? ADA : w === "master" ? MASTER : w.startsWith("worker") ? WORK(+w.slice(6) % 3) : townsfolk(+w.replace(/\D/g, "") || 0);
const exprOf = (e?: string): Expr => (["neutral", "stern", "grin", "laugh", "nervous", "shock", "relief"].includes(e ?? "") ? e : e === "pained" || e === "worried" ? "nervous" : e === "sour" ? "stern" : e === "smug" || e === "shout" ? "grin" : e === "determined" ? "stern" : "neutral") as Expr;

export function drawFor(it: CastItem, _st: WorldState) {
  const o = outfitOf(it.who), k = it.who === "ada" || it.who === "master" ? 1.5 : 0.7;
  const mode = it.pose === "walk" || it.pose === "run" || it.pose === "climb" ? "stroll" : it.pose === "sit" || it.pose === "row" ? "sit" : "stand";
  const phase = Math.round((it.phase ?? 0) * 8) / 8, expr = exprOf(it.expr);
  const key = `${it.who}|${mode}|${expr}|${phase}|${(it.blink ?? 0).toFixed(1)}|${(it.headTilt ?? 0).toFixed(2)}|${(it.tilt ?? 0).toFixed(2)}|${it.look ?? 0}`;
  return { key, w: Math.round(600 * k), h: Math.round(1000 * k), k,
    draw: (p: Pen) => bodyFront(p, o, { mode, phase, expr, blink: it.blink, look: it.look, headTilt: it.headTilt, tilt: it.tilt, facing: it.facing ?? 0, seed: it.who.length * 7,
      wave: it.pose === "point" || it.pose === "write" ? 0.6 : undefined }) };
}
/** hand position in metres at card scale 1: [right of centre, above soles] */
export function handOf(_it: CastItem): [number, number] { return [0.365, 1.5]; }
