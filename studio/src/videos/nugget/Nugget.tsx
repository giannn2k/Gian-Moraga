// LEAD: "The Last Nugget" (original rooftop showdown): same engine as Stink/Sticks (stink world + roof/school sets).
// Overlays (speed lines, sepia flashback, aura tints, impact cards) come from ./fx.tsx.
// their own drawn outlines), camera motion blur on whips/fly-throughs, vignette in the grade, reference caption spec.
// Same two-slot dissolve engine as Molasses/LastMatch.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame as useRawFrame } from "remotion";
const STEP = Number((getInputProps() as { step?: number }).step ?? 1);
const FREEZE = 1722; // "TO BE CONTINUED" freeze frame
const useCurrentFrame = () => Math.min(FREEZE, useRawFrame() * STEP);
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "../lighthouse/lensblur";
import { GradeEffect } from "../lighthouse/grade";
import { MotionBlur, velocityOf } from "../common/motionblur";
import { StinkWorld as World, preloadStinkWorld as preloadWorld } from "../stink/world";
type WorldKit = Awaited<ReturnType<typeof preloadWorld>>;
type WorldState = Parameters<World["update"]>[1];
import { NSHOTS as SHOTS, NKICKS as SKICKS, NUGGET_TOTAL as TOTAL } from "./shots";
import { Overlay, sepiaAt } from "./fx";
import { activeOf, slotsOf, camOfShot, kickOf, flashOf, CINF } from "../common/film";
const SLOT = slotsOf(SHOTS);
const camOf = (i: number, f: number, a: Record<string, THREE.Vector3>) => camOfShot(SHOTS[i], f, a);
import { Cast } from "../stink/cast";
import { Subtitles } from "./Subtitles";
import { drawFor, handOf } from "../stink/drawstink";

export const NUGGET_FRAMES = TOTAL;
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
  const cast = useMemo(() => new Cast(world.root, { drawFor: drawFor as never, handOf }), [world]);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 16, nearScale: 1.0 }),
    mb: new MotionBlur(),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.6, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.7 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: null as unknown as GradeEffect,
  }), []);
  const s = SHOTS[shot];
  if (!fx.grade) fx.grade = new GradeEffect(world.grade, 1);
  const a = world.anchors;
  const c = camOf(shot, f, a);
  const [kx, ky] = kickOf(SKICKS, f);
  cam.position.set(c.p[0], c.p[1], c.p[2]); cam.up.set(0, 1, 0); cam.lookAt(c.l[0], c.l[1], c.l[2]);
  cam.translateX(kx); cam.translateY(ky); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.05; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // motion blur from this shot's own camera path (no blur across the shot's first frame)
  const pf = Math.max(s.f0, f - 1);
  const items = s.cast?.(f, a) ?? [];
  const fp = s.focus?.(f, a) ?? (items[0] ? [items[0].p[0], items[0].p[1] + 1.2, items[0].p[2]] as [number, number, number] : c.l);
  const fd = Math.max(0.5, cam.position.distanceTo(new THREE.Vector3(...fp)));
  const mv = pf < f ? velocityOf(c, camOf(shot, pf, a), W / H, 0.5, fd) : { vel: new THREE.Vector2(), zoom: 0 };
  fx.mb.set(mv.vel, mv.zoom);
  const st = { light: s.light, ...(s.world?.(f, a) ?? {}) } as unknown as WorldState;
  world.update(f, st, cam);
  cast.update(f, items, cam, world.charLight, st as never);
  fx.grade.set(world.grade);
  fx.bloom.intensity = world.bloom.intensity; fx.bloom.luminanceMaterial.threshold = world.bloom.threshold;
  gl.toneMappingExposure = world.exposure;
  fx.lens.focus = fd;
  fx.lens.cInf = CINF[s.frame] * 0.6;
  return (<>
    <primitive object={world.root} dispose={null} />
    <EffectComposer multisampling={2}>
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.mb} dispose={null} />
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

export const Nugget: React.FC = () => {
  const f = useCurrentFrame();
  const raw = useRawFrame() * STEP;
  const kit = useKit();
  if (!kit) return <AbsoluteFill style={{ background: "#000" }} />;
  const act = activeOf(SHOTS, f);
  const slots: (null | { shot: number; w: number })[] = [null, null];
  for (const x of act) slots[SLOT[x.i]] = { shot: x.i, w: x.w };
  const order = act.length === 2 ? [SLOT[act[0].i], SLOT[act[1].i]] : [SLOT[act[0].i]];
  const fl = flashOf(SHOTS, raw);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ filter: sepiaAt(raw) }}>
        {order.map((k, j) => { const sl = slots[k]!; return <SlotCanvas key={`slot${k}`} kit={kit} shot={sl.shot} opacity={j === 0 ? 1 : sl.w} />; })}
      </AbsoluteFill>
      {fl > 0 && <AbsoluteFill style={{ background: "#fff6e0", opacity: fl * 0.6, mixBlendMode: "screen" }} />}
      <Overlay f={raw} />
      <Subtitles step={STEP} />
      <Audio src={staticFile("nugget/mix.wav")} />
    </AbsoluteFill>
  );
};
