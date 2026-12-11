# Molasses world (Boston North End, 15 Jan 1919)

One deterministic three.js world for "The Syrup Wave". Everything is a pure function of `(frame, state)`; all
randomness is seeded (`rngOf` from lastmatch util). All animation is CPU geometry, transforms or instance matrices
(no vertex-shader deformation), so the InkPass normal re-render stays aligned.

## API (`index.ts`)

```ts
import { preloadMolWorld, MolWorld, MolState, PRESETS } from "../molasses/world";
const kit = await preloadMolWorld();            // GLBs, 1k PBR texture sets, 3 HDRIs (cached; call inside delayRender)
const W = new MolWorld(kit, gl, scene);         // once; add W.root to the scene
W.update(frame, state, camera);                 // every frame AFTER positioning the camera (shadow box + lights follow it)
W.anchors.kidSpot                               // THREE.Vector3 (clones; safe to read)
W.grade / W.bloom {intensity, threshold} / W.exposure  // feed GradeEffect, BloomEffect, gl.toneMappingExposure
W.charLight { tint: [r,g,b], key: Vector3 }    // multiply character cards by tint; key = direction TO the sun
W.floodAt(x, z)                                 // molasses surface height at (x,z) this frame (0 = dry)
```

Post chain (see `src/sandboxes/molworld/MolWorldTest.tsx`): InkPass(widthNear 4.0, widthFar 2.6, #0e0c14, angle 48/62,
creaseScale .6, concaveGain .5, farOpacity .8) -> LensBlur(maxCoC 12, nearScale 1.5; cInf CU 9, MS 6-7, WS 3, aerial 2)
-> Bloom(mipmap) -> ToneMapping NEUTRAL -> GradeEffect, `multisampling={4}`, canvas `shadows`.
Sprites/sky/spray are on layer 3 (NOINK).

## State (`MolState`, all optional except `light`)

| field | range | effect |
|---|---|---|
| light | winter, warm, interior, dusk | preset: sky, sun, HDRI IBL, fog, sea colours, window glow, grade, bloom |
| drip | 0..1 | leak stream from the seam (2.6 m up) down to a puddle at kidSpot |
| paint | 0..1 | brown paint spreads over the shell from the painter's ladder (hides the streaks) |
| rivets | 0..1 | rivets quiver, then pop outward in order from the leak (holes + dribbles left behind) |
| burst | 0..1 | front sector (±78°) plates peel open on hinges, some fly; the roof drops in |
| wave | seconds since burst | dam-break wave: crest 14 m -> 7.5 m by 1.2 s, collapses after ~3.8 s; drops, debris, wreckage |
| flood | 0..1 | settled sheet depth (1.25 m × flood); wave=0 with flood>0 uses the settled (t=30) shape |
| cool | 0..1 | gloss -> matte dark skin with wrinkles |
| bend | 0..1 | El span x -15..-2 sags 1.5 m, shoves 1.3 m, twists; column leans |
| houseTilt | 0..1 | wooden house at houseTilt anchor tips 14° into Foster St, slides 1.1 m |
| brownHarbor | 0..1 | brown plume spreads in the harbour from the quay |
| hose | 0..1 | fireboat monitor spray arc (NOINK billboards + core tube) |
| door | 0..1 | office door opens (1.75 rad) AND the kitchen icebox opens |
| train | 0..1 | El car along the line; stops short of the bent span |
| wagon | 0..1 | wagon at the wagon anchor carried to the harbour, riding the surface |

Wave front distance from the tank centre: `12.5 + frontDist(t)`, `frontDist = 27.2(1-e^(-t/1.7)) + t`
(0.5 s 20 m, 1 s 26 m, 2 s 33 m, 3 s 38 m, 5 s 43 m).

## Anchors (world metres, y up; +z = inland, -z = harbour)

| name | x, y, z | note |
|---|---|---|
| tankLot / tankBase | 0, 0, -24 | tank centre; R 12.5, wall 15 m, cone roof +2.6 |
| kidSpot | 0, 0, -9.9 | under the leaking seam (θ 0, y 2.6), wall 1.6 m behind (-z) |
| painterLadder | -6.6, 0, -11.8 | ladder foot 1.4 m from the wall; ladder top rests at y 5.4 (LADDER_TOP); paint pail beside it; both vanish at burst |
| streetFar | 0, 0, 10.5 | Foster St toward the tank; front arrives ~2.25 s (lead assumed 1.6 s) |
| streetCentre | 0, 0, 18.5 | Foster St; front arrives ~4.6 s |
| elColumn | -2, 0, 3.2 | El column foot at the corner; deck bottom y 6.0, rail top y 7.82 (EL_RAIL_Y) |
| rescueSpot | 1.5, 0, 13 | in the flood on Foster St |
| houseTilt | -12.5, 0, 13 | the wooden house |
| wagon | 24, 0, -3 | swept wagon start (state.wagon) |
| wharf | 22, 0, -42 | quay edge at the pier; sea y -1.6 |
| fireboat | 44, -1.6, -84 | fireboat (monitor aims at 8, 1, -38) |
| harborView | 35, 0, 95 | aerial base point; put the camera +40..60 m above, look at tankLot |
| courtroomFloor | 500, 0, 2 | aisle; windows on -x wall, light shafts |
| courtroomBench | 500, 0, -5 | judge's dais floor y 0.8 |
| officeDoor | 600, 0, 3 | doorway; camera looks -z |
| officeDesk | 600, 0, -2.2 | accountant behind it at z -2.8 |
| kitchenCounter | 700, 0, -1.5 | in front of the counter (front edge z -2.0, top y 0.92); honey jar at 700.35, 0.93, -2.18; icebox centre 698, -2.15 (door opens with state.door); cutaway open toward +z |

Layout notes for the lead: an open snowy square (x 7.4..27, z 7..19) east of Foster St keeps tank-side cameras at
x 14-19, z 6-18 clear of buildings. Shots 19/20 cameras at streetCentre stay dry because the crest collapses after 3.8 s.

## Presets (`presets.ts`)

| preset | sun az/el | HDRI | bloom int/thr | use |
|---|---|---|---|---|
| winter | 38 / 25 | kloofendal partly cloudy | .75 / .88 | cold morning, blue sky |
| warm | 70 / 28 | kloofendal partly cloudy | .80 / .86 | midday flood (warmer grade) |
| interior | -62 / 30 | kloofendal overcast | 1.05 / .82 | courtroom, office, kitchen |
| dusk | -40 / 9 | qwantani moonrise | 1.25 / .78 | lit windows and lamps, low sun |

Each preset also carries a GradeParams curve (GRADE_WINTER/WARM/INTERIOR/DUSK), exposure 1.0, and charTint.

## Performance

One 2048 directional shadow (box follows the camera focus: half-size 13 interior, 32 street, 95 aerial; texel
snapped), a hemi light, 8 pooled point lights given to the nearest practicals. Lamps, rivets, windows, drops and
wreckage are instanced; static town geometry is merged per material. Heavy Poly Haven GLBs are swapped for `_lo`
copies (~3.1 M indices per pass in the busiest view). See "Measured" below for SwiftShader timings. Assets: public/ph/mol (~32 MB, CC0 Poly Haven).

## Files

assets (preload), presets, layout (constants + anchors + frontDist), skysea, mats (snow/ground), tex (canvas
textures), town, street, tank, molmat (molasses shader), wave, el, props (wagons, fireboat, schooners), interiors.
Sandbox: `src/sandboxes/molworld` (composition MolWorld, inputProps `{shot}`), stills: `node
src/sandboxes/molworld/stills.mjs <outDir> <shot,...> [frame] [scale]`.

## Measured (2026-12-09, shared 4-core box, load avg 3.5-6)

`npx remotion render src/sandboxes/molworld/index.tsx MolWorld --props='{"shot":"house"}' --gl=swangle --concurrency=1`,
1080x1920, steady state = (T(45 frames) - T(15 frames)) / 30:
- full chain (ink + LensBlur + bloom + tone + grade, MSAA 4): 6.0 s/frame at load ~4 (7.9 s at load ~5.5)
- same without LensBlur (`post: "nolens"` sandbox prop): 4.3 s/frame -> LensBlur costs ~1.7 s
- start-up (bundle + asset load + shader compile) ~60-80 s per process
Above the 3 s goal under contention; lastmatch's world measures 5.3 s with the same chain. Levers: skip LensBlur
when cInf is small, MSAA 2, fewer test props in view.

Stills (half-res, `stills.mjs ... 30 0.5`) and luma/chroma (Y' Rec.601 0..1, C* = CIELAB chroma; Laplacian
variance at 1080 wide, low because half-res renders are upscaled). Ref targets: day Y' mean ~.42 std ~.19, C* ~45-50;
dark shots Y' ~.2, C* ~30.

| still | Y' mean | p50 | p95 | std | C* |
|---|---|---|---|---|---|
| r7/aerial | .65 | .68 | .97 | .22 | 19 |
| r7/burst | .34 | .26 | .83 | .25 | 28 |
| r7/harbor | .41 | .45 | .82 | .24 | 26 |
| r7/fireboat | .44 | .39 | .85 | .26 | 30 |
| r7/flood | .18 | .18 | .35 | .11 | 26 |
| r7/dusk | .10 | .07 | .29 | .10 | 15 |
| r7/kitchen | .46 | .56 | .75 | .24 | 30 |
| r6/house | .29 | .23 | .66 | .18 | 24 |
| r6/crest15 | .28 | .17 | .75 | .22 | 22 |
| r6/tank | .38 | .36 | .82 | .22 | 13 |
| r6/bench | .19 | .13 | .50 | .14 | 23 |

Side by side with refs: out/molworld/sbs_ref.jpg. Known gaps: chroma is below the ref on snowy day views (aerial,
tank), the aerial is too bright (snow roofs + sea), dusk is dark.
