# Stink world (London, summer 1858: "The Smell That Saved London")

One deterministic three.js world for the Great Stink short, built to the merged reference spec
(`compare/rea/COMPARISON.md`): bright, warm sun key + violet hemisphere fill, cobalt -> lavender sky with soft painted
clouds, horizon haze, painterly textured surfaces, **no ink pass on the world**. Everything is a pure function of
`(frame, state)` (seeded randomness), CPU-side animation only.

## API (`index.ts`, same shape as MolWorld)

```ts
import { preloadStinkWorld, StinkWorld, StinkState } from "../stink/world";
const kit = await preloadStinkWorld();          // GLBs, PBR texture sets, 2 HDRIs (cached; call inside delayRender)
const W = new StinkWorld(kit, gl, scene);       // once; render <primitive object={W.root} />
W.update(frame, state, camera);                 // every frame AFTER positioning the camera
W.anchors.riverMid                              // THREE.Vector3 (clones)
W.grade / W.bloom {intensity, threshold} / W.exposure   // GradeEffect, BloomEffect, gl.toneMappingExposure
W.charLight { tint, key }                       // multiply character cards by tint; key = direction TO the sun
W.calendar.setPage(p)                           // also driven by state.calendar every update
setOf(camera.position)                          // which set a camera is in ("river" | "street" | "corridor" | ...)
```

Post chain (see `src/sandboxes/stinkworld/StinkWorldTest.tsx`): LensBlur(maxCoC 12, nearScale 1.3; cInf aerial 1.5-2,
wide 3, close 5-8) -> Bloom(mipmap, from W.bloom) -> ToneMapping NEUTRAL -> GradeEffect(W.grade) (the grade carries the
vignette), `multisampling={4}`, canvas `shadows`. No InkPass.

Only the set the camera is in is visible/updated (exteriors = river + palace + banks + street; interiors by x band), so
switching sets costs nothing per frame. Point lights (8 pooled) are given to the nearest practicals of the active set.

## State (`StinkState`, all optional except `light`)

| field | range | default | effect |
|---|---|---|---|
| light | day, interior, tunnel, clean | - | preset: sky, sun, hemi, HDRI IBL, fog, practicals, shafts, grade, bloom |
| clean | bool | light === "clean" | the cleaned future: blue-green clear water, no junk / stink / mud / slime / sludge; granite Albert Embankment (promenade, lamps, trees, benches) on the south bank, granite facing + lamps + grated outfall on the north street wall |
| stink | 0..1 | 0.7 (0 when clean) | bubble density in the water + alpha of the green/purple stink clouds |
| sludge | 0..1 | 1 (0 when clean) | outfall stream + brown plume + bubbles at the outfall |
| boat | 0..1 | 0 | rowing boat moves 60 m toward +x from the boat anchor (oars always row) |
| privyDoor | 0..1 | 0 | privy door swings open (1.6 rad) |
| door | 0..1 | 0 | chamber double doors swing open (1.4 rad each) |
| calendar | float | 0 | calendar page; page k tears off and flies (camera-left, tumbling) as calendar goes k -> k+1.4. Pages: 0 Jun 1858 (16th circled), 1 Jul, 2 Aug 1858 (2nd circled: the Act), 3 Sep ... 11 May 1859 |
| gavel | 0..1 | 0 | 0-0.6 raise, 0.6-0.75 strike, 0.75-1 bounce/settle |
| murk | 0..1 | 0.4 | cloudiness / yellowing of the water in the glass |
| steam | 0..1 | 1 | steam wisps over the bleach tub |
| smoke | 0..1 | 0.8 | chimney smoke on the south bank |

## Anchors (world metres, y up; river runs along x, +z = south bank, palace faces +z)

| name | x, y, z | note |
|---|---|---|
| riverMid | -10, 0, 18 | water surface mid river in front of the palace |
| palaceFront | -20, 3.2, -37.5 | river terrace in front of the facade (facade face z -40, terrace parapet z -36) |
| palaceWindow | -24.75, 8.9, -40.3 | centre of the warm-lit first-floor window (glass faces +z) to push into |
| outfall | -166.6, 1.25, -34.6 | mouth of the brick outfall pipe in the north wall (sludge pours toward +z) |
| boat | -36, 0, 10 | rowing boat (water level), bow toward +x |
| bridge | 104, 8.2, 16 | old Westminster Bridge deck centre line (deck x 97..111, z -40..76) |
| skylineAerial | -40, 0, 150 | ground point beyond the south bank; aerial cameras +60..90 m above, looking at palaceFront |
| embankmentWalk | -20, 4, 77 | Albert Embankment promenade (state.clean) looking north across to the palace |
| privy | -166.6, ~10.2, -85.5 | in front of the privy door (privy centre z -87, door faces down the lane) |
| pipeStart | -166.6, ~9.4, -86 | drain centre line start under the privy |
| pipeEnd | -166.6, 1.25, -34.6 | = outfall mouth; the drain is `PIPE_PTS` (layout.ts), an open-top half pipe in a cutaway trench |
| streetLane | -168, ~6.6, -62 | middle of the sloping cobbled lane between the terraces |
| corridorTub | 500.6, 0, -4 | tub centre on the floor (rim y 0.9, water y 0.8, curtain pole y 2.35) |
| corridorWindow | 497.85, 2.9, -4 | lancet window on the -x wall (sun shafts come in from here) |
| corridorEnd | 500, 0, -18 | far end of the vaulted corridor (doorway at z -20) |
| chamberCentre | 600, 0, 0 | floor between the benches (front benches at x 597 / 603, members face across x) |
| chamberDoor | 600, 0, 13.4 | floor at the big doors (doorway in the +z wall; state.door) |
| chamberBench | 596, 0.62, 0 | seat of the front bench on the -x side (seat top y 0.48..0.62) |
| doctorDesk | 700, 0, -1.2 | floor in front of the desk (top y 0.78 at z -1.8; chair behind at z -2.55) |
| lawDesk | 800, 0.8, -0.4 | desk top centre (y = top surface) |
| glass | 800.3, 0.8, -0.12 | base of the water glass on the desk (tumbler r 0.064, 0.21 m tall) |
| calendar | 800, 1.75, -1.45 | centre of the wall calendar (faces +z) |
| tunnelMouth | 1000, 0, 0 | floor at the open-cut end of the sewer (tunnel runs toward -z; open to the sky z +2..-8) |
| tunnelDeep | 1000, 0, -46 | ledge level in the finished section (channel between ledges at y -0.35) |

## Light presets (`presets.ts`)

| preset | sun az/el | key / hemi | use |
|---|---|---|---|
| day | 32 / 44 | #ffd9a8 3.4 / #8fa6e0 over #9a5040 0.9, exposure 0.92 | river + street, 1858 |
| clean | 50 / 40 | #ffdcb0 3.3 / #94b0e6 over #8a5a48 0.9, exposure 1.0 | fresh sunny morning, clean future |
| interior | -64 / 42 | #ffd9a8 6.0 / #9a9ce0 over #7a4a5a 1.6, exposure 1.0 | corridor, chamber, study, desk (sun through -x windows, shafts) |
| tunnel | 20 / 62 | #ffd9a8 2.2 / #9a90e0 over #7a4a5a 1.8, exposure 1.0 | sewer: lamps + violet ambient, daylight down the open cut |

Per-set exposure multipliers (index.ts): chamber x1.22, tunnel x1.08, study x1.05, desk x0.94.

## Files

assets (preload, painted materials), presets, layout (constants + anchors + PIPE_PTS), geo (arches, extrusions, sweeps),
tex (canvas textures), mats (shared materials), sky, river (water shader, junk, boat, stink clouds, sludge), palace
(palace, towers, terrace, bridge), banks (walls, foreshore, south bank, embankment, warehouses, skyline), street
(terraces, privy, trench + drain), interiors (corridor, chamber, study, desk), tunnel. Assets: public/ph/stink (CC0 Poly
Haven, 512 px GLB textures, simplified) + public/ph/{glb,tex,hdri} + public/ph/mol.

Sandbox: composition `StinkWorld` (src/Root.tsx and `src/sandboxes/stinkworld/index.tsx`), props `{set, view, light, f,
state}`; stills: `node src/sandboxes/stinkworld/stills.mjs <outDir> <set:view[:light],...> [f] [scale]`; metrics:
`python3 scripts/stinkqa.py out/stinkworld/final/*.jpg`.

## Measured (final full-res stills, out/stinkworld/final, scripts/stinkqa.py)

Targets: Y' p5/p50/p95 ~.13-.17/.40-.45/.72-.80, <25% below L*25, C* mean ~30 / p90 ~50, vignette ~0.78.
river_low .29/.40/.63 C32 | river_outfall .16/.33/.57 | street_low .08/.42/.80 C40 | corridor_low .18/.40/.68 C25 |
chamber_low .14/.33/.70 C23 | study_low .18/.40/.56 C33 | desk_low .20/.47/.86 C36 | tunnel_low .21/.33/.60 C34 |
tunnel_deep .35/.46/.61. Render (steady, 1080x1920, swangle, concurrency 1): river ~2.5 s/frame, tunnel ~5.3 s/frame.
