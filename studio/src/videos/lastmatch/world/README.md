# Last Match world

## API
```ts
const kit = await preloadWorld();              // GLBs, PBR textures, HDRIs (cached promise)
const world = new World(kit, gl, scene);       // builds everything under world.root
world.update(f, camera, state: WorldState);    // per frame
world.anchors.<name>                           // THREE.Vector3 (dynamic ones refreshed in update)
world.grade / world.bloom {intensity,threshold} / world.exposure / world.charLight
groundHeight(x, z)                             // terrain height
```
WorldState: `light: "day"|"storm"|"dawn"`, `towerStage: "none"|"frame"|"done"`, `lamp` 0..1, `beamYaw`,
crane swing/snapped, boats/row (boat path u + rowboat pose), `lightning` 0..1, `rain` 0..1, `inside?` (switches rain off, enables shaft lights).
Everything is seeded and deterministic.

## Anchors (world metres, y up, sea level 0)
| name | position |
|---|---|
| quayCentre | (-8, 1.3, 7) |
| pierFoot / pierEnd | (0, 1.3, -0.6) / (0, 1.3, -18.5) |
| signTable / netCorner | (5, 1.3, 5) / (-8, 1.3, 4) |
| lampPost1/2/3 | (-20, 1.3, 2) / (-6, 1.3, 2) / (8, 1.3, 2) |
| craneBase / craneHook | (-37, 8, -29) / dynamic |
| towerBase / towerDoor | (-45, 8, -35) / (-45, 8, -31.35) (door faces +z) |
| stairBottom / stairTop | (-45, 8.06, -35) / (-45, 29.6, -35) (hollow core r 1.05) |
| lanternRoom / lampCentre / gallery | (-44.47, 30, -34.38) / (-45, 31.2, -35) / (-43.14, 30, -32.1) (room r 2.9) |
| graves | (-24, H, 26) |
| pointRocks / landing | (35, 0, -110) / (-38, 0.9, -42) |
| townLights | (0, 9, 36) |
| boat1-3, rowboat | dynamic (ride seaHeightAt) |

## Presets
| | key az/el, I | sky / fog | extras |
|---|---|---|---|
| day | 300/40, 3.4 | HDRI partly cloudy, fog #a9cdf4 120-900 | swell .18, beam .06, bloom .7/.9 |
| storm | 75/26 moon #b8c8ff, 1.5 | #121c55→#3b4685, fog #2e3a6e 60-520 | swell 1.0, windows on, practicals 1, rain, lightning, bloom 1.3/.8 |
| dawn | 20/6, 4 | sunrise HDRI | practicals .55, windows .45, beam .35 |

Grades are GRADE_LM_DAY/STORM/DAWN in presets.ts. Max 8 PointLights are picked per frame from the practical list (windows, lamps, lanterns, boats, lamp room, shaft sconces). One 2048 shadow map follows the camera.

## Performance (SwiftShader, 1080x1920, stormWide, concurrency 1)
- Full sandbox chain (ink + LensBlur pre/main + bloom + tone + grade, MSAA 4): 5.3 s/frame
- No lens blur: 2.5 s/frame. No post at all: 2.1 s/frame. MSAA 2: 4.1 s/frame.
- The lens blur passes cost about 2.8 s per frame. Skip them when cInf is small.

## Debug
Sandbox `LMWorld` takes inputProps `{shot, dbg}`. dbg can contain nopost, nopl, noshadow, nosea, noheavy, nofoam, msaa0, msaa2, nolens.
Render stills with `node out/lmworld/render.mjs <tag> <shots> [frame] [scale] [dbg]` and time frames with `node out/lmworld/perf.mjs <shot> <n> [dbg]`.
