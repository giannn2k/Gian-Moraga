// "StinkChars" sandbox (registered in src/Root.tsx): egg-style character sheets for "The Smell That Saved London".
// 1920 x 1080. Frames: 0-3 cast lineups (grey top / bright scene bottom), 4-5 expression heads, 6 poses, 7 props,
// 8 gags + fish + germ, 9 head close-up vs ref, 10 body vs ref, 20 / 21 alive-layer strips (60 consecutive frames of an
// idle and a panicking head = 2 s), 30 3D shadow test (cards in a lit three.js scene through stink/cast.ts).
import React, { useLayoutEffect, useRef, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { drawEgg, eggHeadBox, eggAlive, type EggSpec, type EggPose, type EggExpr, type EggMode, type EggProp } from "../../videos/chars/egg";
import { LONDON_EGG, LONDON_NAMES } from "../../videos/chars/london";
import { Cast } from "../../videos/stink/cast";
import type { StinkItem } from "../../videos/stink/drawstink";

const GREY = "#7d7d80";
const BRIGHT = "linear-gradient(180deg, #3970cc 0%, #85b4e7 38%, #e9a35c 62%, #c9612f 100%)";

const Card: React.FC<{ spec: EggSpec; pose?: EggPose; k: number; crop?: [number, number, number, number]; x: number; y: number }> = ({ spec, pose = {}, k, crop = [0, 0, 600, 1000], x, y }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [cx, cy, cw, ch] = crop;
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ref.current!.width, ref.current!.height);
    g.setTransform(k, 0, 0, k, -cx * k, -cy * k);
    drawEgg(g, spec, pose);
  }, [spec, pose, k, cx, cy]);
  return <canvas ref={ref} width={Math.round(cw * k)} height={Math.round(ch * k)} style={{ position: "absolute", left: x, top: y }} />;
};
const Label: React.FC<{ x: number; y: number; t: string }> = ({ x, y, t }) => <div style={{ position: "absolute", left: x, top: y, color: "#fff", font: "bold 15px sans-serif", textShadow: "0 0 3px #000" }}>{t}</div>;
const Half: React.FC<{ bg: string; top: number; h?: number; children?: React.ReactNode }> = ({ bg, top, h = 540, children }) =>
  <div style={{ position: "absolute", left: 0, top, width: 1920, height: h, background: bg, overflow: "hidden" }}>{children}</div>;

const DEFAULT_POSE: Record<string, EggPose> = {
  servant0: { mode: "hold", expr: "determined" }, servant1: { mode: "wring", expr: "gag", phase: 0.2 }, lawmaker0: { mode: "hips", expr: "proud" },
  lawmaker1: { mode: "hold-nose", expr: "disgust", prop: "hanky" }, lawmaker2: { mode: "point", expr: "angry", anger: 0.0 }, lawmaker3: { mode: "stamp", expr: "angry", prop: "gavel", phase: 0.1 },
  lawmaker4: { mode: "shrug", expr: "shrug" }, lawmaker5: { mode: "hold", expr: "smug", prop: "tophat" }, boatman: { mode: "hold", expr: "gag", mask: true },
  fish: { mode: "swim", expr: "gag" }, doctor: { mode: "point", expr: "worried" }, bazalgette: { mode: "hold", expr: "proud" },
  worker0: { mode: "dig", expr: "determined", phase: 0.3 }, worker1: { mode: "stand", expr: "neutral" }, worker2: { mode: "cheer", expr: "happy" }, worker3: { mode: "push", expr: "neutral" },
  lady: { mode: "hold", expr: "disgust", sweat: 1 }, kid: { mode: "hold", expr: "wink" }, germ: { mode: "wave", expr: "smug", phase: 0.2 }, clerk: { mode: "stamp", expr: "bored", phase: 0.6 },
};

const Lineup: React.FC<{ names: string[] }> = ({ names }) => <>
  {[0, 1].map((r) => <Half key={r} bg={r ? BRIGHT : GREY} top={r * 540}>
    {names.map((n, i) => { const pose = r ? { ...DEFAULT_POSE[n], facing: (i % 2 ? -1 : 1) as -1 | 1 } : { facing: 0 as const, mode: (LONDON_EGG[n].kind === "fish" ? "swim" : "stand") as EggMode, expr: "neutral" as EggExpr };
      return <React.Fragment key={n}><Card spec={LONDON_EGG[n]} pose={{ ...pose, tick: 5 }} k={0.5} x={i * 320 + 10} y={30} /><Label x={i * 320 + 20} y={8} t={`${n}${r ? " · " + (DEFAULT_POSE[n].mode ?? "") + "/" + (DEFAULT_POSE[n].expr ?? "") : ""}`} /></React.Fragment>; })}
  </Half>)}
</>;

const EXPRS: EggExpr[] = ["neutral", "happy", "smug", "gag", "disgust", "shocked", "panic", "angry", "wink", "proud", "shrug", "worried", "sad", "laugh", "determined", "bored"];
const HeadCrop = (spec: EggSpec, facing: -1 | 0 | 1 = 1): [number, number, number, number] => { const hb = eggHeadBox(spec, { facing }); const w = hb.w * 1.5; return [hb.cx - w / 2, hb.top - 10, w, hb.chin - hb.top + 60]; };
const Heads: React.FC<{ names: string[] }> = ({ names }) => <>
  {[0, 1].map((r) => <Half key={r} bg={r ? BRIGHT : GREY} top={r * 540}>
    {EXPRS.map((e, i) => { const spec = LONDON_EGG[names[r]], cr = HeadCrop(spec), k = 236 / cr[2];
      return <React.Fragment key={e}><Card spec={spec} pose={{ expr: e, facing: (i % 3 === 2 ? 0 : i % 2 ? -1 : 1) as -1 | 0 | 1, tick: 4 }} k={k} crop={cr} x={(i % 8) * 240 + 2} y={20 + Math.floor(i / 8) * 260} /><Label x={(i % 8) * 240 + 10} y={4 + Math.floor(i / 8) * 260} t={e} /></React.Fragment>; })}
  </Half>)}
</>;

const POSES: [string, EggPose][] = [
  ["lawmaker0", { mode: "stand" }], ["lawmaker0", { mode: "walk", phase: 0.25, expr: "determined" }], ["servant0", { mode: "run", phase: 0.15, expr: "panic" }], ["doctor", { mode: "point", expr: "angry" }],
  ["servant1", { mode: "wring", phase: 0.3, expr: "gag", prop: "curtain" }], ["lawmaker1", { mode: "hold-nose", expr: "disgust", prop: "hanky" }], ["lawmaker4", { mode: "shrug", expr: "shrug" }], ["worker2", { mode: "cheer", expr: "laugh" }],
  ["lady", { mode: "sit", expr: "worried", prop: null }], ["clerk", { mode: "lean-in", expr: "smug", prop: null }], ["kid", { mode: "jump", expr: "happy", prop: null }], ["lawmaker2", { mode: "hips", expr: "angry", anger: 1, steam: 1 }],
  ["bazalgette", { mode: "think", expr: "smug", prop: null }], ["worker1", { mode: "wave", expr: "happy", phase: 0.1 }], ["lawmaker3", { mode: "fan", expr: "gag", phase: 0.2 }], ["fish", { mode: "jump", phase: 0.4, expr: "shocked" }],
];
const Poses: React.FC = () => <>{[0, 1].map((r) => <Half key={r} bg={r ? BRIGHT : GREY} top={r * 540}>
  {POSES.slice(r * 8, r * 8 + 8).map(([n, o], i) => <React.Fragment key={i}><Card spec={LONDON_EGG[n]} pose={{ facing: 1, tick: 3, ...o }} k={0.5} x={i * 240 - 30} y={30} /><Label x={i * 240 + 8} y={8} t={`${n} ${o.mode}`} /></React.Fragment>)}
</Half>)}</>;

const PROPL: [string, EggPose][] = [
  ["servant0", { mode: "hold", prop: "paddle", expr: "determined" }], ["lawmaker3", { mode: "stamp", prop: "gavel", phase: 0.05, expr: "angry" }], ["bazalgette", { mode: "hold", prop: "plans", expr: "happy" }], ["worker0", { mode: "dig", prop: "shovel", expr: "determined" }],
  ["lady", { mode: "hold", prop: "parasol", expr: "smug" }], ["kid", { mode: "hold", prop: "newspaper", expr: "shocked" }], ["clerk", { mode: "stamp", prop: "stamp", phase: 0.5, expr: "bored" }], ["lawmaker5", { mode: "hold", prop: "tophat", expr: "wink" }],
  ["servant1", { mode: "wring", prop: "curtain", phase: 0.6, expr: "gag" }], ["doctor", { mode: "point", prop: "bag", expr: "determined" }], ["worker3", { mode: "push", prop: "wheelbarrow", expr: "neutral" }], ["lawmaker1", { mode: "hold-nose", prop: "hanky", expr: "gag" }],
  ["boatman", { mode: "stand", prop: "paddle", expr: "gag", mask: true }], ["lawmaker0", { mode: "stand", prop: "cane", expr: "smug", mask: true }], ["worker2", { mode: "hold", prop: "bucket", expr: "disgust" }], ["lawmaker4", { mode: "hold", prop: "hanky", expr: "worried" }],
];
const Props: React.FC = () => <>{[0, 1].map((r) => <Half key={r} bg={r ? BRIGHT : GREY} top={r * 540}>
  {PROPL.slice(r * 8, r * 8 + 8).map(([n, o], i) => <React.Fragment key={i}><Card spec={LONDON_EGG[n]} pose={{ facing: 1, tick: 3, ...o }} k={0.5} x={i * 240 - 30} y={30} /><Label x={i * 240 + 8} y={8} t={`${o.prop}${o.mask ? "+mask" : ""}`} /></React.Fragment>)}
</Half>)}</>;

const Gags: React.FC = () => {
  const s = LONDON_EGG.lawmaker0, cr = HeadCrop(s), k = 236 / cr[2];
  const top: [string, EggPose][] = [["gag 0", { expr: "gag", gag: 0 }], ["gag .3", { expr: "gag", gag: 0.3 }], ["gag .6", { expr: "gag", gag: 0.6 }], ["gag 1", { expr: "gag", gag: 1 }],
    ["anger .5", { expr: "angry", anger: 0.5 }], ["anger 1+steam", { expr: "angry", anger: 1, steam: 1 }], ["stink", { expr: "disgust", stink: 1 }], ["sad tears", { expr: "sad" }]];
  return <>
    <Half bg={GREY} top={0}>{top.map(([t, o], i) => <React.Fragment key={i}><Card spec={s} pose={{ facing: 1, tick: 6, ...o }} k={k} crop={[cr[0], cr[1] - 80, cr[2], cr[3] + 80]} x={i * 240 + 2} y={30} /><Label x={i * 240 + 8} y={8} t={t} /></React.Fragment>)}
      {(["neutral", "gag", "shocked", "happy"] as EggExpr[]).map((e, i) => <Card key={e} spec={LONDON_EGG.fish} pose={{ expr: e, mode: "swim", phase: i * 0.2, facing: 1, tick: 4 }} k={0.28} x={i * 330 + 120} y={255} />)}
    </Half>
    <Half bg={BRIGHT} top={540}>
      {([["smug", "wave"], ["happy", "cheer"], ["shocked", "point"], ["angry", "hips"]] as [EggExpr, EggMode][]).map(([e, m], i) => <React.Fragment key={i}><Card spec={LONDON_EGG.germ} pose={{ expr: e, mode: m, facing: 1, phase: 0.2, tick: i * 5 }} k={0.5} x={i * 260 - 20} y={20} /><Label x={i * 260 + 40} y={8} t={`germ ${e}/${m}`} /></React.Fragment>)}
      <Card spec={LONDON_EGG.fish} pose={{ expr: "gag", mode: "jump", phase: 0.3, facing: 1, tick: 4, stink: 1 }} k={0.5} x={1050} y={20} />
      <Card spec={LONDON_EGG.fish} pose={{ expr: "shocked", mode: "jump", phase: 0.8, facing: -1, tick: 9 }} k={0.5} x={1400} y={20} />
    </Half>
  </>;
};

/** close-up head on the ref's blue (compare to crops/sbs1_head.jpg) and body on the ref's orange (crops/ref_hero_1121.png) */
const CloseHead: React.FC = () => { const s = LONDON_EGG.lawmaker1, cr = HeadCrop(s, 1); return <AbsoluteFill style={{ background: "linear-gradient(180deg,#5a86d6,#a9c3ea)" }}>
  <Card spec={s} pose={{ expr: "determined", facing: 1, tick: 2 }} k={1000 / cr[3]} crop={cr} x={60} y={40} />
  <Card spec={LONDON_EGG.servant0} pose={{ expr: "smug", facing: 1, tick: 2 }} k={1000 / HeadCrop(LONDON_EGG.servant0)[3]} crop={HeadCrop(LONDON_EGG.servant0)} x={980} y={40} /></AbsoluteFill>; };
const CloseBody: React.FC = () => <AbsoluteFill style={{ background: "linear-gradient(180deg,#d9772f,#b5502a 60%,#e0a070)" }}>
  <Card spec={LONDON_EGG.worker3} pose={{ expr: "smug", facing: 1, mode: "wave", tick: 2, sweat: 1, prop: null }} k={1.05} crop={[0, 100, 600, 900]} x={20} y={110} />
  <Card spec={LONDON_EGG.lawmaker3} pose={{ expr: "angry", facing: 1, mode: "hips", tick: 2 }} k={1.05} crop={[0, 100, 600, 900]} x={650} y={110} />
  <Card spec={LONDON_EGG.lawmaker0} pose={{ expr: "smug", facing: -1, mode: "stand", prop: "cane", tick: 2 }} k={1.05} crop={[0, 100, 600, 900]} x={1290} y={110} />
</AbsoluteFill>;

/** 60 consecutive frames (2 s) of the alive layer: idle on top, panicking below */
const Strip: React.FC<{ who: string; base: EggPose; talk?: boolean }> = ({ who, base, talk }) => {
  const s = LONDON_EGG[who], cr = HeadCrop(s, 1), k = 128 / cr[2];
  return <AbsoluteFill style={{ background: GREY }}>{Array.from({ length: 60 }, (_, f) => <React.Fragment key={f}>
    <Card spec={s} pose={eggAlive(f, s.seed, { facing: 1, ...base }, { talk })} k={k} crop={cr} x={(f % 15) * 128} y={Math.floor(f / 15) * 270 + 18} />
    <Label x={(f % 15) * 128 + 4} y={Math.floor(f / 15) * 270} t={`${f}`} /></React.Fragment>)}</AbsoluteFill>;
};

// ---- 3D shadow test: ground + sun + cards through stink/cast.ts
const Scene3D: React.FC = () => {
  const { camera, scene } = useThree();
  const root = useMemo(() => {
    const r = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: "#d9a06a", roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; r.add(ground);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 0.5), new THREE.MeshStandardMaterial({ color: "#c97a4a" })); wall.position.set(0, 1.5, -2.2); wall.receiveShadow = true; wall.castShadow = true; r.add(wall);
    const sun = new THREE.DirectionalLight("#ffe0b0", 3); sun.position.set(-6, 7, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 30 }); sun.shadow.bias = -0.0005; r.add(sun, sun.target);
    r.add(new THREE.HemisphereLight("#8fa6e0", "#b0603a", 1.2));
    return r;
  }, []);
  const cast = useMemo(() => new Cast(root), [root]);
  scene.background = new THREE.Color("#7aa6e6");
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(0, 2.2, 8.5); cam.lookAt(0, 0.8, 0); cam.fov = 40; cam.updateProjectionMatrix();
  const items: StinkItem[] = [
    { who: "lawmaker0", p: [-2.2, 0, 0], pose: "hips", expr: "proud", scale: 0.85 }, { who: "servant1", p: [-0.5, 0, 0.5], pose: "wring", expr: "gag", hand: "curtain", phase: 0.3 },
    { who: "doctor", p: [1.2, 0, -0.3], pose: "point", expr: "angry", facing: -1 }, { who: "germ", p: [2.8, 0, 0.6], pose: "wave", expr: "smug", scale: 0.6 },
  ];
  cast.update(12, items, cam);
  return <primitive object={root} dispose={null} />;
};
const Shadow3D: React.FC = () => <AbsoluteFill><ThreeCanvas width={1920} height={1080} shadows camera={{ fov: 40 }}><Scene3D /></ThreeCanvas></AbsoluteFill>;

export const STINKCHARS_FRAMES = 31;
export const StinkChars: React.FC = () => {
  const f = useCurrentFrame(), N = LONDON_NAMES;
  return <AbsoluteFill style={{ background: GREY }}>
    {f <= 3 && <Lineup names={N.slice(f * 6, f * 6 + 6)} />}
    {f === 4 && <Heads names={["lawmaker0", "servant0"]} />}
    {f === 5 && <Heads names={["bazalgette", "lady"]} />}
    {f === 6 && <Poses />}
    {f === 7 && <Props />}
    {f === 8 && <Gags />}
    {f === 9 && <CloseHead />}
    {f === 10 && <CloseBody />}
    {f === 20 && <Strip who="lawmaker0" base={{ expr: "neutral" }} />}
    {f === 21 && <Strip who="servant0" base={{ expr: "panic", mode: "stand" }} />}
    {f === 22 && <Strip who="lawmaker2" base={{ expr: "neutral" }} talk />}
    {f === 30 && <Shadow3D />}
  </AbsoluteFill>;
};
export type { EggProp };
