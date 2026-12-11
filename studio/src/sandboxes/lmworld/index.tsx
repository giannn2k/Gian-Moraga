// WORLD sandbox: test views of the Last Match world. inputProps {shot: string}. Composition "LMWorld" 1080x1920 30 fps.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Composition, continueRender, delayRender, getInputProps, registerRoot, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../../videos/lighthouse/ink";
import { LensBlur } from "../../videos/lighthouse/lensblur";
import { GradeEffect } from "../../videos/lighthouse/grade";
import { World, preloadWorld, WorldKit, WorldState } from "../../videos/lastmatch/world";

type V3 = [number, number, number];
type View = { p: (a: Record<string, THREE.Vector3>, f: number) => V3; l: (a: Record<string, THREE.Vector3>, f: number) => V3; fov: number; cInf: number; focus?: number; s: (f: number) => Partial<WorldState> & { light: WorldState["light"] } };
const v = (a: THREE.Vector3, dx = 0, dy = 0, dz = 0): V3 => [a.x + dx, a.y + dy, a.z + dz];
const VIEWS: Record<string, View> = {
  dayWide: { p: () => [10, 16, -12], l: () => [-40, 11, -31], fov: 44, cInf: 2, s: () => ({ light: "day", towerStage: "frame" }) },
  dayDock: { p: (a) => v(a.netCorner, 3.2, 1.7, 6.5), l: (a) => v(a.netCorner, -0.5, 0.9, -1), fov: 38, cInf: 6, focus: 6.5, s: () => ({ light: "day", towerStage: "frame" }) },
  stormWide: { p: (a) => v(a.pierEnd, 14, 9, -14), l: (a) => v(a.quayCentre, -4, 4, 10), fov: 46, cInf: 2, s: (f) => ({ light: "storm", towerStage: "done", rain: 1, lightning: f % 60 < 4 ? 0.8 : 0 }) },
  stormSea: { p: (a) => v(a.pierEnd, 10, 3.0, -56), l: (a) => v(a.pointRocks, 4, 2, -8), fov: 46, cInf: 2, s: () => ({ light: "storm", towerStage: "done", rain: 1, boats: 0 }) },
  stormTower: { p: (a) => v(a.towerBase, 5, 1.5, 13), l: (a) => v(a.towerBase, 0, 16, 0), fov: 46, cInf: 2, s: () => ({ light: "storm", towerStage: "done", rain: 1 }) },
  stair: { p: (a) => v(a.stairBottom, 0, 6, 0), l: (a) => v(a.stairBottom, 0, 14, 0.01), fov: 60, cInf: 0, s: () => ({ light: "storm", towerStage: "done", rain: 1, inside: true }) },
  lantern: { p: (a) => v(a.lanternRoom, 0.9, 1.45, 1.6), l: (a) => v(a.lanternRoom, 0.15, 1.38, 0), fov: 34, cInf: 6, focus: 1.8, s: () => ({ light: "storm", towerStage: "done", lamp: 1, rain: 1, inside: true }) },
  dawnWide: { p: () => [30, 13, -42], l: () => [-4, 3, -6], fov: 44, cInf: 2, s: () => ({ light: "dawn", towerStage: "done", lamp: 1, beamYaw: 2.2, boats: 1 }) },
  beam: { p: () => [12, 7, -78], l: (a) => v(a.towerBase, 0, 15, 0), fov: 50, cInf: 2, s: (f) => ({ light: "storm", towerStage: "done", lamp: 1, beamYaw: 1.2 + f * 0.035, rain: 0.6, boats: 0.3 }) },
  crane: { p: (a) => v(a.craneBase, 7, 4, 10), l: (a) => v(a.craneBase, -3, 12, -3), fov: 42, cInf: 2, s: (f) => ({ light: "storm", towerStage: "done", rain: 1, cableSnapped: f >= 10 ? (f - 10) / 30 : 0 }) },
};

const useKit = () => {
  const [kit, setKit] = useState<WorldKit | null>(null);
  const [h] = useState(() => delayRender("lmworld kit", { timeoutInMilliseconds: 240000 }));
  useEffect(() => { preloadWorld().then((k) => { setKit(k); continueRender(h); }); }, [h]);
  return kit;
};

const Inner: React.FC<{ kit: WorldKit; shot: string }> = ({ kit, shot }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const world = useMemo(() => new World(kit, gl, scene), [kit, gl, scene]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { widthNear: 4.0, widthFar: 2.6, color: "#0e0c14", angleLo: 48, angleHi: 62 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 1.0, luminanceThreshold: 0.85, luminanceSmoothing: 0.25, mipmapBlur: true, levels: 7, radius: 0.8 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(world.grade, 1),
  }), [scene, cam, world]);
  const V = VIEWS[shot] ?? VIEWS.dayWide, a = world.anchors;
  const st: WorldState = { lightning: 0, towerStage: "done", lamp: 0, beamYaw: 0, craneSwing: 0, cableSnapped: 0, rain: 0, boats: 0, rowboat: null, inside: false, ...V.s(f) };
  const p = V.p(a, f), l = V.l(a, f);
  cam.position.set(...p); cam.up.set(0, 1, 0); cam.lookAt(...l); cam.fov = V.fov; cam.near = 0.05; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const dbg = ((getInputProps() as { dbg?: string }).dbg ?? "");
  world.dbg = { noPL: dbg.includes("nopl"), noShadow: dbg.includes("noshadow"), noSea: dbg.includes("nosea"), noHeavy: dbg.includes("noheavy"), noFoam: dbg.includes("nofoam") };
  world.update(f, st, cam);
  noInkFallback(world.root);
  fx.grade.set(world.grade);
  fx.bloom.intensity = world.bloom.intensity; fx.bloom.luminanceMaterial.threshold = world.bloom.threshold;
  gl.toneMappingExposure = world.exposure;
  fx.lens.focus = V.focus ?? new THREE.Vector3(...p).distanceTo(new THREE.Vector3(...l)); fx.lens.cInf = V.cInf;
  return (<>
    <primitive object={world.root} dispose={null} />
    {!dbg.includes("nopost") && <EffectComposer multisampling={dbg.includes("msaa0") ? 0 : dbg.includes("msaa2") ? 2 : 4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} enabled={!dbg.includes("nolens")} dispose={null} />
      <primitive object={fx.lens.main} enabled={!dbg.includes("nolens")} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>}
  </>);
};

export const LMWorld: React.FC = () => {
  const kit = useKit();
  const shot = (getInputProps() as { shot?: string }).shot ?? "dayWide";
  if (!kit) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 40, near: 0.05, far: 3000 }}>
        <Inner kit={kit} shot={shot} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
const Root: React.FC = () => <Composition id="LMWorld" component={LMWorld} durationInFrames={300} fps={30} width={1080} height={1920} />;
registerRoot(Root);
