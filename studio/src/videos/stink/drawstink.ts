// LEAD adapter: CastItem -> egg-style character card (src/videos/chars/egg.ts + london.ts), like molasses/drawmol.ts.
// A cast item needs only { who, p, pose, expr }: the alive layer (eggAlive) adds breathing bob, blinks, micro brow/eye
// moves every 3-6 f and expression variants from the frame number, so faces never freeze.
// Optional StinkItem extras: gag / anger wipes, mask, sweat, stink lines, steam, tears, expression pop (exprFrom/exprAt),
// talk (diegetic lip flap), still (no alive layer), res (canvas units -> px; raise for big close-ups), blob / shadow.
import type { CastItem } from "../common/film";
import type { Pen } from "../lighthouse/toon";
import { drawEgg, eggHandPos, eggAlive, type EggPose, type EggMode, type EggExpr, type EggProp } from "../chars/egg";
import { londonCast } from "../chars/london";
import { NUGGET_EGG } from "../chars/nugget";
import { FIGHT_EGG } from "../chars/fight";

export type StinkItem = CastItem & {
  gag?: number; anger?: number; mask?: boolean | string; sweat?: number; stink?: number; steam?: number; tears?: boolean;
  exprFrom?: string; exprAt?: number; still?: boolean; lookY?: number; res?: number; blob?: boolean; mouth?: EggPose["mouth"];
};

const MODES = new Set<EggMode>(["stand", "walk", "run", "point", "wring", "hold-nose", "shrug", "cheer", "sit", "lean-in", "jump", "wave", "hips", "hold", "dig", "push", "stamp", "swim", "think", "fan"]);
const MODE_ALIAS: Record<string, EggMode> = { holdnose: "hold-nose", nose: "hold-nose", "hold_nose": "hold-nose", leanin: "lean-in", lean: "lean-in", bench: "sit",
  sprint: "run", flee: "run", "hold-match": "hold", carry: "hold", laugh: "cheer", raise: "wave", gavel: "stamp", bang: "stamp", shovel: "dig", barrow: "push" };
const EXPRS = new Set<EggExpr>(["neutral", "happy", "smug", "gag", "disgust", "shocked", "panic", "angry", "wink", "proud", "shrug", "worried", "sad", "laugh", "determined", "talk", "bored"]);
const EXPR_ALIAS: Record<string, EggExpr> = { smile: "happy", grin: "happy", relief: "happy", shock: "shocked", scared: "panic", fear: "panic", stern: "angry", shout: "angry",
  sour: "disgust", grim: "determined", awe: "shocked", tired: "bored", pained: "worried", grief: "sad", strain: "gag", hold: "gag", sick: "gag" };
const PROPS = new Set<EggProp>(["hanky", "paddle", "gavel", "plans", "shovel", "parasol", "newspaper", "stamp", "tophat", "curtain", "bag", "wheelbarrow", "cane", "bucket", "tally", "fries", "nugget", "katana", "none"]);
const PROP_ALIAS: Record<string, EggProp> = { handkerchief: "hanky", hankie: "hanky", hat: "tophat", blueprint: "plans", paper: "newspaper", barrow: "wheelbarrow", sheet: "curtain", cloth: "curtain" };
const deg = (r?: number) => Math.round(((r ?? 0) * 180) / Math.PI);

export const modeOf = (pose: string): EggMode => (MODES.has(pose as EggMode) ? (pose as EggMode) : MODE_ALIAS[pose] ?? "stand");
export const exprOf = (e?: string): EggExpr => (!e ? "neutral" : EXPRS.has(e as EggExpr) ? (e as EggExpr) : EXPR_ALIAS[e] ?? "neutral");
const propOf = (h?: string | null): EggProp | null | undefined => (h === undefined ? undefined : h === null ? null : h === "mask" ? undefined : PROPS.has(h as EggProp) ? (h as EggProp) : PROP_ALIAS[h] ?? null);
const seedOf = (who: string) => { let h = 7; for (const c of who) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };

export const specOf = (who: string) => FIGHT_EGG[who] ?? NUGGET_EGG[who] ?? londonCast(who);
/** authored pose -> EggPose with the alive layer applied for frame f */
export function poseOf(it: StinkItem, f = 0): EggPose {
  const spec = specOf(it.who);
  const base: EggPose = {
    mode: modeOf(it.pose), expr: exprOf(it.expr), phase: it.phase ?? 0, look: it.look, lookY: it.lookY, facing: it.facing ?? 0,
    tilt: deg(it.tilt), headTilt: deg(it.headTilt), blink: it.blink, prop: propOf(it.hand), mouth: it.mouth,
    mask: it.mask ?? (it.hand === "mask" ? true : undefined), gag: it.gag, anger: it.anger, sweat: it.sweat, stink: it.stink, steam: it.steam, tears: it.tears,
  };
  if (spec.kind === "fish" && base.mode !== "jump") base.mode = "swim";
  return eggAlive(f, seedOf(it.who) + (it.phase ? 0 : 0), base, { talk: it.talk, still: it.still, exprFrom: it.exprFrom ? exprOf(it.exprFrom) : undefined, exprAt: it.exprAt });
}
const q = (x: number | undefined, k = 8) => (x === undefined ? undefined : Math.round(x * k) / k);
/** card request for the canvas Pool (key changes only when the drawing changes) */
export function drawFor(it: StinkItem, _st?: unknown, f = 0) {
  const spec = specOf(it.who), pose = poseOf(it, f);
  // quantise the parts that move continuously so unchanged frames reuse the cached canvas
  const key = JSON.stringify({ w: it.who, ...pose, phase: q(pose.phase, 24), tick: pose.stink || pose.steam || pose.gag || pose.anger || spec.kind || pose.prop === "curtain" || pose.mode === "wring" || (pose.sweat ?? 0) > 0 || pose.tears || pose.expr === "gag" || pose.expr === "panic" ? pose.tick : 0 });
  const k = it.res ?? 1.6;
  return { key, w: Math.round(600 * k), h: Math.round(1000 * k), k, draw: (p: Pen) => drawEgg(p, spec, pose) };
}
/** prop working point in metres at card scale 1: [right of centre, above soles]; 1000 units = 2.16 m (actors.ts SU) */
export function handOf(it: StinkItem, f = 0): [number, number] {
  const hp = eggHandPos(specOf(it.who), poseOf(it, f)).prop;
  return [(hp[0] - 300) * 0.00216, (975 - hp[1]) * 0.00216];
}
