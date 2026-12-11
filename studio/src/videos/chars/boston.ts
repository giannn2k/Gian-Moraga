// "The Syrup Wave" (Boston, January 1919): stick-figure cast, all our own designs. Same shield heads and faces as the
// lighthouse cast (toon2.ts), drawn with style "stick". Import from here, not toon2, for the Boston WORKER/TOWNSFOLK.
import { CharSpec, StickWear, rnd } from "./toon2";

const SKINS = ["#fbeee4", "#f6e3d2", "#efd6c0", "#d9b393"];
const stick = (id: string, seed: number, o: Partial<CharSpec> & { wear?: StickWear }): CharSpec => ({
  id, seed, style: "stick", skin: SKINS[seed % 4],
  head: { w: 232, hh: 242, wide: 0.4, crown: 2.2, jaw: 2.6, taper: 0, chin: 0.05 },
  body: { torso: 0.82, legs: 1.08, sh: 0.6, max: 0.7, at: 0.6, bot: 0.6, arm: 0.95 },
  hair: { kind: "short", col: "#4a3426", tufts: true },
  top: { col: "#888888", shade: "#666666", to: 1, sleeve: 0 },
  lower: { kind: "trousers", col: "#333333" }, boots: { col: "#2a2220" }, face: {},
  ...o,
});
const kidBody = { torso: 0.6, legs: 0.82, sh: 0.6, max: 0.7, at: 0.6, bot: 0.6, arm: 0.98 };
const kidHead = { w: 228, hh: 232, wide: 0.42, crown: 2.0, jaw: 2.4, taper: 0, chin: 0.04 };

/** kids: 0 red scarf + tin cup, 1 girl in a cloche and short coat, 2 knit cap in an oversized coat */
export function KID(v: number): CharSpec {
  const t = ((v % 3) + 3) % 3;
  if (t === 0) return stick("kid0", 601, { head: kidHead, body: kidBody, hat: { kind: "newsboy", col: "#5d6470", shade: "#454b55" }, hair: { kind: "short", col: "#8a5a34", tufts: true },
    wear: { scarf: { col: "#c23a2e" }, coat: { col: "#6f8fb2", shade: "#516d8e", len: 0.15, sleeve: 0.5, buttons: "#e9dcc0" } }, prop: "cup", face: { freckles: true } });
  if (t === 1) return stick("kid1", 602, { head: kidHead, body: kidBody, hat: { kind: "cloche", col: "#7a5a8e", shade: "#5a4070", band: "#f0c040" }, hair: { kind: "bob", col: "#c27a3a", shade: "#9a5a2a" },
    wear: { coat: { col: "#b5653f", shade: "#8a4a2c", len: 0.3, sleeve: 0.55, buttons: "#f2e6c8", collar: "#efe6d6" } }, face: { lashes: true } });
  return stick("kid2", 603, { head: kidHead, body: kidBody, hat: { kind: "knitcap", col: "#3f6a5a", shade: "#2c4a3f" }, hair: { kind: "short", col: "#2c2420", tufts: true },
    wear: { coat: { col: "#7a6a50", shade: "#5a4c38", len: 0.42, sleeve: 0.85 }, scarf: { col: "#e0c060", tail: false } } });
}
export const PAINTER = stick("painter", 610, { hat: { kind: "flatcap", col: "#efe9da", shade: "#cfc6b0" }, hair: { kind: "short", col: "#6b4a3c", tufts: true },
  wear: { overalls: { col: "#ece6d6", shade: "#c9c0a8", splat: ["#7fb0d8", "#e0a040", "#c25a5a", "#7fb0d8"] } }, prop: "roller", face: { moustache: "#6b4a3c" } });
/** Boston workers (3): dock labourer, tank riveter, teamster */
export function WORKER(v: number): CharSpec {
  const t = ((v % 3) + 3) % 3, seed = 620 + v * 7, r = (k: number) => rnd(seed, k);
  const base = { skin: SKINS[Math.floor(r(1) * 4)], face: { stubble: r(2) < 0.5, moustache: r(3) < 0.34 ? "#4a3426" : undefined } };
  if (t === 0) return stick(`worker${v}`, seed, { ...base, hat: { kind: "watchcap", col: "#5d6b5a", shade: "#45513f" }, wear: { coat: { col: "#4f4458", shade: "#372f40", len: 0.12, sleeve: 0.5 }, scarf: { col: "#8a6f55", tail: false } } });
  if (t === 1) return stick(`worker${v}`, seed, { ...base, hat: { kind: "flatcap", col: "#7a5a3e", shade: "#5c432d" }, wear: { vest: { col: "#55707a", shade: "#3e545c" }, garters: "#8a3f3a" } });
  return stick(`worker${v}`, seed, { ...base, hat: { kind: "bowler", col: "#3a3530", shade: "#26221e" }, wear: { coat: { col: "#6b5a4a", shade: "#4e4236", len: 0.3, sleeve: 0.8, buttons: "#d9c9a0" } } });
}
export const FIREMAN = stick("fireman", 630, { hat: { kind: "helmet", col: "#2a2a30", shade: "#1a1a20", band: "#d9a640" }, hair: { kind: "short", col: "#3a2a24", tufts: true },
  wear: { coat: { col: "#33333b", shade: "#22222a", len: 0.38, sleeve: 0.85, buttons: "#d9a640" } }, boots: { col: "#1d1a1f", tall: true }, prop: "hose", face: { moustache: "#3a2a24" } });
/** a sailor from the harbour, first in to help */
export const RESCUER = stick("rescuer", 640, { skin: SKINS[2], hat: { kind: "sailor", col: "#f4f1ea", shade: "#d0cabc" }, hair: { kind: "short", col: "#5a3b2a", tufts: true },
  wear: { coat: { col: "#24345e", shade: "#17213f", len: 0.18, sleeve: 0.85, buttons: "#c9ccd2", collar: "#24345e" }, scarf: { col: "#1d1a22", tail: false } } });
export function JUDGE(wig = false): CharSpec {
  return stick("judge", 650, { skin: SKINS[0], hair: wig ? { kind: "wig", col: "#efece6", shade: "#c8c4bc" } : { kind: "bald", col: "#d6d2cc", shade: "#aaa6a4" },
    wear: { robe: { col: "#1f1d26", shade: "#121018", tabs: true } }, face: { old: true, specs: true }, body: { torso: 0.82, legs: 1.0, sh: 0.6, max: 0.7, at: 0.6, bot: 0.6, arm: 0.95, stoop: 2 } });
}
export const LAWYER = stick("lawyer", 660, { skin: SKINS[1], hair: { kind: "crop", col: "#2c2420" },
  wear: { coat: { col: "#3d4250", shade: "#2a2e3a", len: 0.3, sleeve: 0.8, buttons: "#c9ccd2" }, tie: { col: "#8a2f3a" } }, prop: "ledger", face: { moustache: "#2c2420" } });
export const ACCOUNTANT = stick("accountant", 670, { skin: SKINS[0], hat: { kind: "visor", col: "#3f8f5a", shade: "#2c6a40" }, hair: { kind: "crop", col: "#8a6f55" },
  wear: { vest: { col: "#7a6e8e", shade: "#5a5070" }, garters: "#b5452f", tie: { col: "#2f4f7a", bow: true } }, prop: "blueprint", propFlip: true, face: { specs: true, pencil: true } });
export const COMPANY_MAN = stick("company", 680, { skin: SKINS[1], hat: { kind: "bowler", col: "#2a2530", shade: "#1a1620" }, hair: { kind: "short", col: "#6e5038", tufts: true },
  wear: { coat: { col: "#5a4a3a", shade: "#3e3228", len: 0.36, sleeve: 0.85, buttons: "#d9a640", collar: "#3a2a22" }, tie: { col: "#a8452e" } },
  prop: "ledger", face: { cigar: true, moustache: "#6e5038" }, body: { torso: 0.86, legs: 1.02, sh: 0.6, max: 0.7, at: 0.6, bot: 0.6, arm: 0.95 } });
/** winter townsfolk (6) */
export function TOWNSFOLK(v: number): CharSpec {
  const t = ((v % 6) + 6) % 6, seed = 700 + v * 5;
  const W: [Partial<CharSpec>, StickWear][] = [
    [{ hat: { kind: "bowler", col: "#3a3530", shade: "#26221e" }, face: { moustache: "#4a3426" } }, { coat: { col: "#55707a", shade: "#3e545c", len: 0.36, sleeve: 0.85, buttons: "#d9c9a0" }, scarf: { col: "#c8b48a", tail: false } }],
    [{ hat: { kind: "cloche", col: "#8a3f3a", shade: "#6a2c2a", band: "#e9dcc0" }, hair: { kind: "bob", col: "#5a3b2a" }, face: { lashes: true } }, { coat: { col: "#7a6e8e", shade: "#5a5070", len: 0.42, sleeve: 0.85, collar: "#d6c8b4" } }],
    [{ hat: { kind: "flatcap", col: "#5d6470", shade: "#454b55" }, face: { stubble: true } }, { coat: { col: "#8a6f55", shade: "#66503c", len: 0.3, sleeve: 0.8 }, scarf: { col: "#3f6a5a" } }],
    [{ hat: { kind: "scarf", col: "#6a8a9a", shade: "#4e6a78" }, hair: { kind: "short", col: "#b7bccb" }, face: { old: true } }, { coat: { col: "#5a4a5e", shade: "#403444", len: 0.44, sleeve: 0.85, buttons: "#e9dcc0" } }],
    [{ hat: { kind: "tophat", col: "#26222a", shade: "#16141a" }, face: { moustache: "#d6d2cc", old: true }, hair: { kind: "short", col: "#d6d2cc", tufts: true } }, { coat: { col: "#2f3a4a", shade: "#1f2834", len: 0.4, sleeve: 0.85, collar: "#5a4a3a" } }],
    [{ hat: { kind: "knitcap", col: "#b5653f", shade: "#8a4a2c" }, hair: { kind: "long", col: "#3a2a24" }, face: { lashes: true, freckles: true } }, { coat: { col: "#3f5e3e", shade: "#2c4330", len: 0.4, sleeve: 0.85, buttons: "#e9dcc0" }, scarf: { col: "#e9e4d8" } }],
  ];
  const [o, wear] = W[t];
  return stick(`towns${v}`, seed, { ...o, wear });
}

/** the lead's adapter names: kid0-2, painter, company, judge, accountant, rescuer, fireman, lawyer, worker0-2, towns0-5 */
export function bostonCast(who: string): CharSpec {
  const m = /^(kid|worker|towns)(\d+)$/.exec(who);
  if (m) return m[1] === "kid" ? KID(+m[2]) : m[1] === "worker" ? WORKER(+m[2]) : TOWNSFOLK(+m[2]);
  switch (who) {
    case "painter": return PAINTER;
    case "company": return COMPANY_MAN;
    case "judge": return JUDGE();
    case "judge_wig": return JUDGE(true);
    case "accountant": return ACCOUNTANT;
    case "rescuer": return RESCUER;
    case "fireman": return FIREMAN;
    case "lawyer": return LAWYER;
  }
  throw new Error(`bostonCast: unknown who "${who}"`);
}

/** the lead's contract: every who name -> spec (all style "stick") */
export const BOSTON: Record<string, CharSpec> = Object.fromEntries(
  ["kid0", "kid1", "kid2", "painter", "company", "judge", "accountant", "rescuer", "fireman", "lawyer", "worker0", "worker1", "worker2", "towns0", "towns1", "towns2", "towns3", "towns4", "towns5"]
    .map((w) => [w, bostonCast(w)]));
