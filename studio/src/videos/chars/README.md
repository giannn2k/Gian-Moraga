# chars: toon2 character module

`toon2.ts` draws the premium flat-cartoon characters and `boston.ts` holds the Boston stick cast. Drawing is pure Canvas2D through `Pen` (from `../lighthouse/toon`). It is deterministic (no Math.random) and cheap.
The sandbox is `src/sandboxes/chars/index.tsx`, composition `CharSheet`, with frames 0-7.

## Design-space contract
- Every character is drawn in a **600 x 1000 unit** box. The caller scales it with `g.setTransform(k,...)`.
- Soles sit at **y = 975**, and the body is centred on x = 300.
- `headBox(spec, pose)` returns `{top, chin, cx, w, hh}`. Use `top`/`chin` to frame close-ups. For Ada, top is about 180, chin about 445 and HH 265, so the figure is about 3.0 head-heights tall.
- `handPos(spec, pose, side?)` returns `{left, right, main, prop}` in design units. `prop` is the light or attach point of the held prop (match flame, lantern, cup, hose tip). Position glows and particles from it.

## API
```ts
drawChar(p: Pen, spec: CharSpec, pose: PoseOpts)      // front 3/4 view
drawCharSide(p, spec, pose)                          // side view (facing 1)
PoseOpts = { mode, phase?, expr?, blink?, viseme?, look?, lookY?, facing?,
  tilt? (deg), headTilt? (deg), light?, prop?, flame?, lit?, squash?, seat?, hood?, mire? }
```
- **Modes:** stand, walk, run, sit, carry, point, wave, hold, hold-match, row, cheer, flee, stuck, paint, drink, pour, lift, write, fall, climb, laugh.
- **Expressions:** neutral, stern, worried, determined, pained, relief, smile, laugh, shock, talk, grief, grim, smug, awe, tired, strike, strain, shout, grin, sour.
- **Visemes:** closed, ah, ee, oo, mm. The helpers `blinkAmt(t)` and `talkViseme(t)` drive them over time.
- **Props:** match, lantern, cup, roller, blueprint, blueprint90, ledger, hose, jar, jarspoon, bucket, pen, bag, crate, rope. Some modes pick a default prop: paint uses roller, drink uses cup, pour uses bucket and write uses pen.
- **Lighthouse specs:** ADA, ADA_RAIN (hood up), HARBOUR_MASTER, WORKER(v 0-2), TOWNSFOLK(v 0-6), FISHERMAN(v 0-2).

### Stick style (`spec.style = "stick"`)
Stick figures keep the same shield heads and faces. Limbs are two-bone IK sticks with ink-dot hands and feet. Clothing comes from `spec.wear` (StickWear): coat, robe (with tabs), apron, overalls, vest, scarf, tie or bow tie, and garters.
- `mire` (a y value) draws the molasses surface over the figure. For `stuck`, it defaults to just below the hip.
- `fall` pivots the figure 38 degrees about the hip.

### Boston cast (`boston.ts`)
`BOSTON: Record<string, CharSpec>` has these keys:
- kid0 (red scarf, tin cup), kid1, kid2
- painter, company (bowler, cigar), judge, accountant (visor, specs, pencil, garters, upside-down blueprint)
- rescuer, fireman, lawyer
- worker0-2, towns0-5 (winter clothes)

The factories are `KID(v)`, `WORKER(v)`, `TOWNSFOLK(v)`, `JUDGE(wig)` and `bostonCast(name)`.

## Measured comparison (compare/scripts/char_measure.py, face skin region)
| metric | ref06 | ours before (f10) | ours after (Ada close-up) |
|---|---|---|---|
| row widths 10/30/50/70/90% | .71/.95/.97/.79/.55 | .99/.96/.84/.63/.41 | .40/.81/.86/.85/.63 (hair locks cover the upper sides) |
| widest row | .33 | .08 | .55 (skull profile analytic: .71 .89 .98 1.00 .93 .80 .61) |
| outline / W | .057 | n/a | .063 |
| line p10/p90 (thick:thin) | 11/27.5 (2.5) | flat | 16/31.5 (1.97 neutral, 2.54 smile) |
| ink Lab | 16.3, 11.5, 0.4 | 22.9, 24.8, -18.1 | 16.5, 10.5, -4.5 |
| skin L | 96.9 | 78.7 | 94.1 |

The skull ink ring is about 1.9% of W at its thinnest and 8.1% of W at its thickest.

## Known weaknesses
- Side views are rough, and the harbour master's cap is boxy in profile.
- In stick hold poses the arm crosses the body.
- `lift` only holds at chest height.
- The molasses overlay is drawn inside the character's own canvas, so the scene should draw its own surface on top for continuity.

## Egg style (`spec.style = "egg"`, `egg.ts`) — reference look, used by "The Smell That Saved London"
- `drawEgg(p, EggSpec, EggPose)`, `eggHandPos`, `eggHeadBox`, `eggAlive(f, seed, pose, {talk, still, exprFrom, exprAt})`. toon2's `drawChar/handPos/headBox` dispatch to these when `spec.style === "egg"` (spec.egg holds the EggSpec).
- Same 600 x 1000 box, soles y 975. Head W 272 / H 250 (H/W .92, widest at .45), chin ≈ y 420; outline 3.7 % head W (#2e2030, wobbling ring), limbs 7.5 %, ball hands 1.6x, bean body 1.17 HH, legs 1.15 HH.
- Cast: `london.ts` (`LONDON_EGG`, `LONDON` CharSpec map, `londonCast(who)`). Adapter: `../stink/drawstink.ts`; 3D cards + sun-facing shadow proxies + contact blobs: `../stink/cast.ts`.
- Sandbox: `src/sandboxes/stinkchars` (composition "StinkChars"); sheets in `out/stinkchars/`.
