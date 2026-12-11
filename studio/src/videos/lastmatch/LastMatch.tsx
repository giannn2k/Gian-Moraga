// LEAD: "The Last Match" composition. Two canvas slots: a dissolve shows the outgoing and incoming shot each in its own
// canvas (own World instance) blended by opacity; outside dissolves only one slot is mounted.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../lighthouse/ink";
import { LensBlur } from "../lighthouse/lensblur";
import { GradeEffect } from "../lighthouse/grade";
import { World, preloadWorld, WorldKit, WorldState } from "./world";
import { SHOTS, SLOT, activeShots, camOf, kickAt, lightningAt, flashAt, CINF, TOTAL } from "./shots";
import { Cast } from "./cast";

export const LASTMATCH_FRAMES = TOTAL;
const W = 1080, H = 1920;

const useKit = () => {
  const [kit, setKit] = useState<WorldKit | null>(null);
  const [h] = useState(() => delayRender("world kit", { timeoutInMilliseconds: 240000 }));
  useEffect(() => { preloadWorld().then((k) => { setKit(k); continueRender(h); }); }, [h]);
  return kit;
};

const Slot: React.FC<{ kit: WorldKit; shot: number }> = ({ kit, shot }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const world = useMemo(() => new World(kit, gl, scene), [kit, gl, scene]);
  const cast = useMemo(() => new Cast(world.root), [world]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { widthNear: 4.0, widthFar: 2.6, color: "#0e0c14", angleLo: 48, angleHi: 62 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 1.0, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.7 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: null as unknown as GradeEffect,
  }), [scene, cam]);
  const s = SHOTS[shot];
  if (!fx.grade) fx.grade = new GradeEffect(world.grade, 1);
  // camera
  const a = world.anchors;
  const c = camOf(shot, f, a);
  const [kx, ky] = kickAt(f);
  cam.position.set(c.p[0], c.p[1], c.p[2]); cam.up.set(0, 1, 0); cam.lookAt(c.l[0], c.l[1], c.l[2]);
  cam.translateX(kx); cam.translateY(ky); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.05; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // world state
  const wb = s.world?.(f, a) ?? {};
  const st: WorldState = {
    light: s.light, lightning: s.light === "storm" ? lightningAt(f) : 0, towerStage: wb.towerStage ?? "done", lamp: wb.lamp ?? (s.light === "storm" ? 0 : 1),
    beamYaw: wb.beamYaw ?? 0, craneSwing: wb.craneSwing ?? 0, cableSnapped: wb.cableSnapped ?? 0, rain: wb.rain ?? (s.light === "storm" ? 1 : 0),
    boats: wb.boats ?? (s.light === "dawn" ? 1 : 0), rowboat: wb.rowboat ?? null, inside: wb.inside ?? false,
  };
  world.update(f, st, cam);
  // characters
  const items = s.cast?.(f, a) ?? [];
  cast.update(f, items, cam, world.charLight, st);
  noInkFallback(world.root);
  // post per light
  fx.grade.set(world.grade);
  fx.bloom.intensity = world.bloom.intensity; fx.bloom.luminanceMaterial.threshold = world.bloom.threshold;
  gl.toneMappingExposure = world.exposure;
  const fp = s.focus?.(f, a) ?? (items[0]?.p ?? c.l);
  fx.lens.focus = cam.position.distanceTo(new THREE.Vector3(fp[0], fp[1] + 1.2 * (s.focus ? 0 : items.length ? 1 : 0), fp[2]));
  fx.lens.cInf = CINF[s.frame];
  return (<>
    <primitive object={world.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

const SlotCanvas: React.FC<{ kit: WorldKit; shot: number; opacity: number }> = ({ kit, shot, opacity }) => (
  <AbsoluteFill style={{ opacity }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 40, near: 0.05, far: 3000 }}>
      <Slot kit={kit} shot={shot} />
    </ThreeCanvas>
  </AbsoluteFill>
);

export const LastMatch: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  if (!kit) return <AbsoluteFill style={{ background: "#000" }} />;
  const act = activeShots(f);
  const slots: (null | { shot: number; w: number })[] = [null, null];
  for (const x of act) slots[SLOT[x.i]] = { shot: x.i, w: x.w };
  // the incoming slot draws on top with its weight; the outgoing one stays opaque underneath
  const order = act.length === 2 ? [SLOT[act[0].i], SLOT[act[1].i]] : [SLOT[act[0].i]];
  const fl = flashAt(f);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {order.map((k, j) => { const sl = slots[k]!; return <SlotCanvas key={`slot${k}`} kit={kit} shot={sl.shot} opacity={j === 0 ? 1 : sl.w} />; })}
      {fl > 0 && <AbsoluteFill style={{ background: "#e8eeff", opacity: fl, mixBlendMode: "screen" }} />}
      <Audio src={staticFile("lastmatch/mix.wav")} />
    </AbsoluteFill>
  );
};
