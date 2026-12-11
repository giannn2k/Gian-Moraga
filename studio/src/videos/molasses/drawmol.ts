// LEAD: CastItem -> new character drawing (src/videos/chars, stick style). Used by the molasses cast.
import type { CastItem } from "../common/film";
import { Pen, drawChar, handPos, CharSpec, Mode, Expr, PropKind } from "../chars/toon2";
import * as C from "../chars/toon2";
import { BOSTON as BOS } from "../chars/boston";

const BOSTON: Record<string, CharSpec> = BOS;
const MODES = new Set(["stand", "walk", "sit", "point", "row", "cheer", "wave", "run", "laugh", "hold", "stuck", "flee", "paint", "drink", "fall", "pour", "lift", "write", "climb"]);
const EXPRS = new Set(["neutral", "stern", "worried", "determined", "pained", "relief", "smile", "laugh", "shock", "talk", "smug", "shout", "grin", "sour"]);
const PROP: Record<string, PropKind> = { cup: "cup", roller: "roller", blueprint: "blueprint", blueprint90: "blueprint90", ledger: "ledger", jar: "jar", jarspoon: "jarspoon",
  bucket: "bucket", match: "match", lantern: "lantern", pen: "pen", bag: "bag" };
const deg = (r?: number) => Math.round(((r ?? 0) * 180) / Math.PI);

export function specOf(who: string): CharSpec { return BOSTON[who] ?? BOSTON[who.replace(/\d+$/, "0")] ?? BOSTON.towns0 ?? (C as unknown as { ADA: CharSpec }).ADA; }
export function poseOf(it: CastItem) {
  const mode = (MODES.has(it.pose) ? it.pose : "stand") as Mode;
  const expr = (EXPRS.has(it.expr ?? "") ? it.expr : "neutral") as Expr;
  return { mode, expr, phase: Math.round((it.phase ?? 0) * 8) / 8, blink: it.blink ?? 0, look: it.look ?? 0, facing: it.facing ?? 0,
    tilt: deg(it.tilt), headTilt: deg(it.headTilt), prop: it.hand ? PROP[it.hand] ?? null : null, flame: it.flame, mire: null } as const;
}
export function drawFor(it: CastItem) {
  const spec = specOf(it.who), pose = poseOf(it), close = !/^(towns|worker)/.test(it.who);
  const k = close ? 1.5 : 0.8;
  const key = `${it.who}|${JSON.stringify(pose)}`;
  return { key, w: Math.round(600 * k), h: Math.round(1000 * k), k, draw: (p: Pen) => drawChar(p, spec, pose as never) };
}
/** prop working point in metres at card scale 1: [right of centre, above soles]; 1000 units = 2.16 m (actors.ts SU) */
export function handOf(it: CastItem): [number, number] {
  const hp = handPos(specOf(it.who), poseOf(it) as never).prop;
  return [(hp[0] - 300) * 0.00216, (975 - hp[1]) * 0.00216];
}
