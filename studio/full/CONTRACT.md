# "The Last Match" full short: build contract

Project: `/home/user/lighthouse-short` (Remotion 4, three r170, R3F 8, @remotion/three, postprocessing 6).
Composition: `LastMatch`, 1080x1920, 30 fps, 1757 frames (58.57 s voice + tail).

Sources:
- Script and voice: `full/SCRIPT.md`; `full/voice/timeline.json` has word times.
- Shot plan: `compare/reports/motion.md` section "35-shot plan".
- Measured look targets: `compare/reports/{grade,lighting,environment,character,motion}.md`.

## The look recipe (proven in `src/videos/looktest/LookTest.tsx`, stills in `look/t6_30.jpg`)
- Real CC0 Poly Haven models are in `public/ph/glb/*.glb`, at native real-world metres, so do NOT rescale. Sizes are listed below.
- PBR materials straight from the GLBs.
- `scene.environment` = PMREM of an HDRI in `public/ph/hdri/` (IBL only).
- Background = a painted saturated sky-dome shader, not the photo HDRI.
- Stylised sea shader (no mirror render target).
- Sun DirectionalLight with 2048 shadows.
- Fog toward the horizon colour.
- Post chain: InkPass, then LensBlur (pre + main), then Bloom, then Neutral tone map, then GradeEffect (MSAA 4).
- Characters are flat canvas cards (Actor/Pool from `src/videos/lighthouse/actors.ts`), yaw-billboarded, on layer NOINK.

## World layout (metres; sea level y = 0; -z is out to sea; the town is at +z)

| piece | where |
|---|---|
| stone quay / harbour front | x -30..14, z 0..14, top y = 1.3; town houses on the slope behind it, z 16..60 |
| main pier (modular_wooden_pier) | from the quay at (0, 1.3, 0), running out to z ≈ -19; deck y = 1.3 |
| sign-up table + bench | (5, 1.3, 5) |
| nets / crates corner where Ada mends nets | (-8, 1.3, 4) |
| lamp posts along the quay | x = -20, -6, 8 at z = 2 |
| headland with the NEW lighthouse | rocky point centred (-45, 0, -35); tower base y = 8 at (-45, 8, -35); tower 22 m tall, lantern room floor y = 30, lamp centre y = 31.2, gallery around it |
| steam crane | next to the tower base at (-37, 8, -29), jib reaching over the tower |
| twelve crosses (graves) | on the hill left of town, (-24, ~6, 26) |
| "the point" (rocks offshore) | (35, 0, -110); three fishing boats out past it |
| Ada's rowboat | moored at the pier end (0, 0, -20); storm route from there to the headland landing at (-38, 0, -42) |
| tower interior | stair shaft (spiral) and lantern room are real geometry inside the tower (camera goes inside) |

## Light presets (one world, three looks): `day`, `storm`, `dawn`
- **day**: saturated deep-blue sky with cumulus, warm sun at el ~40°, strong shadows. Grade DAY: ky [.03,.12,.29,.58,.83,.945,1], sat [1.05,1.45,1.25].
- **storm**: night.
  - Sky top #1c2a6a, horizon #3b4685, fog #2e3a6e, sea #16296e, with clouds.
  - Cold moon key. lit/shade ratio 1.6-2.7.
  - Many warm practicals: town windows, quay lamps, lanterns. Target 9+ visible light sources per wide frame.
  - Rain, lightning (`lightning` 0..1 flashes the sky and the world), white-capped swells.
  - Grade STORM per grade.md.
- **dawn**: low warm sun (el 6°, lit [1.35,.85,.55]), pink-orange horizon, calm sea, lighthouse lamp still glowing.

## Module ownership
- WORLD builder: `src/videos/lastmatch/world/*`, with a sandbox entry `src/sandboxes/lmworld/index.tsx`.
- CHAR builder: `src/videos/chars/*`, with a sandbox entry `src/sandboxes/chars/index.tsx`.
- AUDIO builder: `audio/lastmatch_sound.py`, writing `audio/lastmatch/*`.
- LEAD (me): `src/videos/lastmatch/{LastMatch.tsx, shots.ts, cast.ts}`, Root.tsx, render + QA.

## WORLD API (`src/videos/lastmatch/world/index.ts`)
```ts
export type LightName = "day" | "storm" | "dawn";
export type WorldState = {
  light: LightName;
  lightning: number;        // 0..1 flash strength this frame (storm)
  towerStage: "frame" | "done"; // half-built with scaffold vs finished
  lamp: number;             // 0..1 lighthouse lamp on (lights lantern room + beam)
  beamYaw: number;          // radians, beam rotation
  craneSwing: number;       // radians, jib yaw offset
  cableSnapped: number;     // 0 = intact, >0 = seconds since snap (cable whips, hook falls)
  rain: number;             // 0..1
  boats: number;            // 0..1 progress of the three boats coming home (0 = out past the point, 1 = moored)
  rowboat: { x: number; z: number; yaw: number; oar: number } | null; // Ada's boat pose (oar = stroke phase)
};
export function preloadWorld(): Promise<WorldKit>;          // GLBs + HDRIs, cached at module level (call under delayRender)
export class World {
  constructor(kit: WorldKit, gl: THREE.WebGLRenderer, scene: THREE.Scene);
  root: THREE.Group;                                         // add to the scene
  anchors: Record<string, THREE.Vector3>;                    // named stand points (see below), world coords
  update(f: number, s: WorldState, cam: THREE.PerspectiveCamera): void; // deterministic per frame
  grade: GradeParams; bloom: { intensity: number; threshold: number }; exposure: number; // per current light, for the post chain
  charLight: { tint: [number, number, number]; key: THREE.Vector3 }; // what the character cards should be lit with
}
```
Anchors, minimum:
- quayCentre, pierFoot, pierEnd, signTable, netCorner, lampPost1, craneBase, craneHook
- towerBase, towerDoor, stairBottom, stairTop, lanternRoom, lampCentre, gallery
- graves, pointRocks, landing, boat1, boat2, boat3, townLights

These are ground points where a character's soles go, or look-at targets.
