// Sandbox for the molasses WORLD: named test views with the full post chain (Ink -> LensBlur -> Bloom -> Neutral -> Grade).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "../../videos/lighthouse/ink";
import { LensBlur } from "../../videos/lighthouse/lensblur";
import { GradeEffect } from "../../videos/lighthouse/grade";
import { MolWorld, MolState, preloadMolWorld, MolKit } from "../../videos/molasses/world";

type V = [number, number, number];
type View = { p: V; l: V; fov: number; s: (f: number) => MolState; cInf?: number; focus?: number; move?: V };
const A = (n: string, dx: number, dy: number, dz: number, W: MolWorld): V => { const a = W.anchors[n]; return [a.x + dx, a.y + dy, a.z + dz]; };

const views = (W: MolWorld): Record<string, View> => ({
  aerial: { p: A("harborView", 0, 55, 0, W), l: A("tankLot", 0, 0, 0, W), fov: 46, s: () => ({ light: "winter", train: 0.42 }), cInf: 2 },
  street: { p: A("streetCentre", 2.5, 1.8, 2, W), l: A("tankBase", 0, 7, 0, W), fov: 44, s: () => ({ light: "winter", train: 0.45 }), cInf: 4, focus: 18 },
  tank: { p: A("tankBase", 10, 1.7, 26, W), l: A("tankBase", 0, 6, 0, W), fov: 46, s: () => ({ light: "winter", train: 0.4 }), cInf: 4 },
  kid: { p: A("kidSpot", 3.5, 1.5, 5.5, W), l: A("kidSpot", 0, 1.2, 0, W), fov: 40, s: (f) => ({ light: "winter", drip: f / 30 }), cInf: 6 },
  drip: { p: A("kidSpot", 1.2, 2.3, 2.2, W), l: A("kidSpot", 0, 2.2, -1.5, W), fov: 36, s: (f) => ({ light: "winter", drip: f / 30 }), cInf: 7 },
  painter: { p: A("painterLadder", 2.6, 2.4, 6, W), l: A("painterLadder", 0, 2.6, 0, W), fov: 40, s: (f) => ({ light: "winter", paint: 0.25, drip: f / 30 }), cInf: 6 },
  rivets: { p: A("kidSpot", 2.0, 2.4, 3.6, W), l: A("kidSpot", 0, 3.0, -1.6, W), fov: 40, s: () => ({ light: "warm", paint: 1, rivets: 0.55 }), cInf: 7 },
  burst: { p: A("tankBase", 17, 12.5, 38, W), l: A("tankBase", 0, 5, 0, W), fov: 46, s: () => ({ light: "warm", paint: 1, rivets: 1, burst: 0.55, wave: 0.2 }), cInf: 3 },
  crest: { p: A("streetFar", 0.4, 0.9, 4, W), l: A("streetFar", 0, 3.5, -20, W), fov: 48, s: () => ({ light: "warm", paint: 1, rivets: 1, burst: 1, wave: 2.0 }), cInf: 4, focus: 8 },
  crest15: { p: A("streetCentre", 0.6, 1.0, 6, W), l: A("streetCentre", 0, 3.5, -8, W), fov: 44, s: () => ({ light: "warm", paint: 1, rivets: 1, burst: 1, wave: 1.5 }), cInf: 4, focus: 16 },
  waveEl: { p: A("elColumn", 7, 2.5, 12, W), l: A("elColumn", -2, 4, -2, W), fov: 46, s: () => ({ light: "warm", paint: 1, burst: 1, wave: 5.2, bend: 0.8, houseTilt: 1, train: 0.75 }), cInf: 4 },
  house: { p: A("streetCentre", 6, 3, 12, W), l: A("streetCentre", -6, 4, -4, W), fov: 44, s: () => ({ light: "warm", paint: 1, burst: 1, wave: 3.9, houseTilt: 1 }), cInf: 3 },
  flood: { p: A("rescueSpot", 2.4, 1.5, 5, W), l: A("rescueSpot", 0, 0.9, 0, W), fov: 40, s: () => ({ light: "warm", paint: 1, burst: 1, wave: 20, flood: 1, cool: 1, houseTilt: 1, bend: 1, brownHarbor: 0.6 }), cInf: 5 },
  dusk: { p: A("streetCentre", 1, 2.2, 6, W), l: A("streetCentre", 0, 1, -10, W), fov: 42, s: () => ({ light: "dusk", paint: 1, burst: 1, wave: 30, flood: 1, cool: 1, houseTilt: 1, bend: 1, brownHarbor: 1 }), cInf: 4 },
  fireboat: { p: A("wharf", 6, 5, -2, W), l: A("fireboat", -4, 3, 4, W), fov: 44, s: (f) => ({ light: "warm", paint: 1, burst: 1, wave: 30, flood: 1, cool: 1, hose: 1, brownHarbor: 0.7, train: 0 + f * 0 }), cInf: 3 },
  harbor: { p: A("wharf", 9, 4, 8, W), l: A("wharf", 0, 1, -3, W), fov: 46, s: () => ({ light: "warm", paint: 1, burst: 1, wave: 7.2, houseTilt: 1, bend: 1, wagon: 0.65, brownHarbor: 0.5 }), cInf: 3 },
  court: { p: A("courtroomFloor", 2.0, 1.6, 4.0, W), l: A("courtroomFloor", 0, 1.4, 0, W), fov: 38, s: () => ({ light: "interior" }), cInf: 6 },
  bench: { p: A("courtroomBench", 1.6, 1.9, 7.5, W), l: A("courtroomBench", 0, 2.3, -0.5, W), fov: 38, s: () => ({ light: "interior" }), cInf: 6 },
  office: { p: A("officeDoor", 0, 1.6, 2.4, W), l: A("officeDesk", 0, 1.3, 0, W), fov: 42, s: () => ({ light: "interior", door: 1 }), cInf: 5 },
  officeShut: { p: A("officeDoor", 0, 1.6, 2.4, W), l: A("officeDesk", 0, 1.3, 0, W), fov: 42, s: () => ({ light: "interior", door: 0 }), cInf: 5 },
  kitchen: { p: A("kitchenCounter", 1.2, 1.6, 3.4, W), l: A("kitchenCounter", 0, 1.2, 0, W), fov: 38, s: () => ({ light: "interior", door: 1 }), cInf: 6 },
});

const Inner: React.FC<{ kit: MolKit }> = ({ kit }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const shot = (getInputProps() as { shot?: string }).shot ?? "aerial";
  const W = useMemo(() => new MolWorld(kit, gl, scene), [kit, gl, scene]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.0, widthFar: 2.6, color: "#0e0c14", angleLo: 48, angleHi: 62, creaseScale: 0.6, concaveGain: 0.5, farOpacity: 0.8 }),
    lens: new LensBlur({ maxCoC: 12, nearScale: 1.5 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 1.0, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.7 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(W.grade, 1),
  }), [camera, scene, W]);
  useMemo(() => { if ((getInputProps() as { stats?: boolean }).stats) { const c: Record<string, number> = {}; let tot = 0, n = 0;
    W.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry as THREE.BufferGeometry; const k = (g.index ? g.index.count : g.attributes.position?.count ?? 0) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
      tot += k; n++; let p: THREE.Object3D | null = m; while (p && p.parent && p.parent !== W.root) p = p.parent; const key = (p?.name || p?.type || "?") + ":" + (m.name || g.type + (m.parent?.name ? "@" + m.parent.name : "")); c[key] = (c[key] ?? 0) + k; });
    console.warn("STATS draws", n, "indices", tot, JSON.stringify(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25))); } }, [W]);
  const noLens = (getInputProps() as { post?: string }).post === "nolens"; // perf probe
  const v = views(W)[shot] ?? views(W).aerial;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...v.p); cam.lookAt(...v.l); cam.fov = v.fov; cam.near = 0.1; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  W.update(f, v.s(f), cam);
  fx.grade.set(W.grade); fx.bloom.intensity = W.bloom.intensity; fx.bloom.luminanceMaterial.threshold = W.bloom.threshold;
  gl.toneMappingExposure = W.exposure;
  fx.lens.focus = v.focus ?? cam.position.distanceTo(new THREE.Vector3(...v.l)); fx.lens.cInf = v.cInf ?? 4;
  return (<>
    <primitive object={W.root} dispose={null} />
    {noLens ? (
      <EffectComposer multisampling={4}>
        <primitive object={fx.ink} dispose={null} />
        <primitive object={fx.bloom} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.grade} dispose={null} />
      </EffectComposer>
    ) : (
      <EffectComposer multisampling={4}>
        <primitive object={fx.ink} dispose={null} />
        <primitive object={fx.lens.pre} dispose={null} />
        <primitive object={fx.lens.main} dispose={null} />
        <primitive object={fx.bloom} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.grade} dispose={null} />
      </EffectComposer>
    )}
  </>);
};

export const MolWorldTest: React.FC = () => {
  const [kit, setKit] = useState<MolKit | null>(null);
  const [h] = useState(() => delayRender("molworld assets", { timeoutInMilliseconds: 170000 }));
  useEffect(() => { preloadMolWorld().then((k) => { setKit(k); continueRender(h); }); }, [h]);
  if (!kit) return null;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 40, near: 0.1, far: 3000 }}>
        <Inner kit={kit} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
