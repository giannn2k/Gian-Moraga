// Sandbox for the STINK world: named views per set, the reference-style post chain (NO ink on the world):
// LensBlur -> Bloom -> ToneMapping NEUTRAL -> Grade (vignette inside the grade). Props: {set, light, f, view, state}.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "../../videos/lighthouse/lensblur";
import { GradeEffect } from "../../videos/lighthouse/grade";
import { StinkWorld, StinkState, StinkLight, preloadStinkWorld, StinkKit } from "../../videos/stink/world";

type V3 = [number, number, number];
type View = { p: V3; l: V3; fov: number; cInf: number; light: StinkLight; s?: Partial<StinkState> };
export type StinkProps = { set?: string; view?: string; light?: StinkLight; f?: number; state?: Partial<StinkState> };

const A = (W: StinkWorld, n: string, dx = 0, dy = 0, dz = 0): V3 => { const a = W.anchors[n]; return [a.x + dx, a.y + dy, a.z + dz]; };
export const VIEWS = (W: StinkWorld): Record<string, View> => ({
  "river:low": { p: A(W, "boat", 6, 0.9, 11), l: A(W, "palaceFront", -4, 9, 0), fov: 64, cInf: 3, light: "day", s: { stink: 0.9 } },
  "river:aerial": { p: [-5, 48, 78], l: A(W, "palaceFront", -10, 4, 0), fov: 56, cInf: 2, light: "day", s: { stink: 0.9 } },
  "river:skyline": { p: A(W, "skylineAerial", 0, 85, 0), l: A(W, "palaceFront", 0, 10, 0), fov: 52, cInf: 1.5, light: "day" },
  "river:outfall": { p: A(W, "outfall", 4.5, 0.6, 9), l: A(W, "outfall", 0, 0.2, 0), fov: 62, cInf: 4, light: "day", s: { stink: 1 } },
  "river:clock": { p: [70, 1.0, 2], l: [86, 26, -44], fov: 64, cInf: 3, light: "day", s: { stink: 0.8 } },
  "river:window": { p: A(W, "palaceWindow", 1.5, -3.6, 9), l: A(W, "palaceWindow", 0, 0, 0), fov: 58, cInf: 4, light: "day" },
  "river:clean": { p: A(W, "embankmentWalk", 3, 1.5, -2.6), l: A(W, "palaceFront", 10, 6, 0), fov: 64, cInf: 3, light: "clean" },
  "river:cleanAerial": { p: [-5, 48, 78], l: A(W, "palaceFront", -10, 4, 0), fov: 56, cInf: 2, light: "clean" },
  "street:low": { p: A(W, "streetLane", -1.2, 0.9, 16), l: A(W, "privy", 0, 2.0, 0), fov: 64, cInf: 3, light: "day", s: { stink: 0.8 } },
  "street:aerial": { p: [-140, 32, -22], l: A(W, "streetLane", 0, 0, -4), fov: 56, cInf: 2, light: "day", s: { stink: 0.8 } },
  "street:pipe": { p: A(W, "pipeStart", 0, 0.6, 6), l: A(W, "pipeEnd", 0, 0, 0), fov: 70, cInf: 3, light: "day" },
  "corridor:low": { p: [500.2, 0.8, 5.5], l: A(W, "corridorTub", 0.2, 1.1, 0), fov: 64, cInf: 4, light: "interior" },
  "corridor:aerial": { p: [501.9, 4.6, 2.0], l: A(W, "corridorTub", 0, 0.5, 0), fov: 60, cInf: 3, light: "interior" },
  "chamber:low": { p: A(W, "chamberDoor", 0.4, 1.0, -2.5), l: A(W, "chamberCentre", 0, 2.6, -12), fov: 64, cInf: 3, light: "interior" },
  "chamber:aerial": { p: [605.5, 9.5, 10], l: A(W, "chamberCentre", 0, 0, -4), fov: 60, cInf: 2, light: "interior" },
  "study:low": { p: [701.6, 1.1, 2.0], l: A(W, "doctorDesk", 0, 0.9, -0.6), fov: 62, cInf: 5, light: "interior" },
  "study:aerial": { p: [701.9, 3.1, 2.1], l: A(W, "doctorDesk", -0.2, 0.3, -0.8), fov: 62, cInf: 3, light: "interior" },
  "desk:low": { p: [800.15, 0.98, 0.75], l: A(W, "lawDesk", 0, 0.2, -0.3), fov: 54, cInf: 8, light: "interior", s: { calendar: 0.35, gavel: 0.4 } },
  "desk:aerial": { p: [800.1, 1.9, 0.45], l: A(W, "lawDesk", 0, 0, -0.3), fov: 56, cInf: 5, light: "interior" },
  "tunnel:low": { p: [1000.5, 0.8, 1.2], l: [1000, 1.7, -18], fov: 66, cInf: 3, light: "tunnel" },
  "tunnel:aerial": { p: [1001.5, 11, 7], l: A(W, "tunnelMouth", 0, 0, -6), fov: 60, cInf: 2, light: "tunnel" },
  "tunnel:deep": { p: [1000.4, 1.1, -27], l: [1000, 1.6, -55], fov: 66, cInf: 3, light: "tunnel" },
});

const Inner: React.FC<{ kit: StinkKit }> = ({ kit }) => {
  const frame = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const P = getInputProps() as StinkProps;
  const W = useMemo(() => new StinkWorld(kit, gl, scene), [kit, gl, scene]);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 12, nearScale: 1.3 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.6, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.7 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(W.grade, 1),
  }), [W]);
  const key = `${P.set ?? "river"}:${P.view ?? "low"}`, v = VIEWS(W)[key] ?? VIEWS(W)["river:low"];
  const f = (P.f ?? 0) + frame;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...v.p); cam.lookAt(...v.l); cam.fov = v.fov; cam.near = 0.05; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  W.update(f, { ...(v.s ?? {}), ...(P.state ?? {}), light: P.light ?? v.light } as StinkState, cam);
  fx.grade.set(W.grade); fx.bloom.intensity = W.bloom.intensity; fx.bloom.luminanceMaterial.threshold = W.bloom.threshold;
  gl.toneMappingExposure = W.exposure;
  fx.lens.focus = cam.position.distanceTo(new THREE.Vector3(...v.l)); fx.lens.cInf = v.cInf;
  return (<>
    <primitive object={W.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const StinkWorldTest: React.FC<StinkProps> = () => {
  const [kit, setKit] = useState<StinkKit | null>(null);
  const [h] = useState(() => delayRender("stinkworld assets", { timeoutInMilliseconds: 200000 }));
  useEffect(() => { preloadStinkWorld().then((k) => { setKit(k); continueRender(h); }); }, [h]);
  if (!kit) return null;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 60, near: 0.05, far: 3000 }}>
        <Inner kit={kit} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
