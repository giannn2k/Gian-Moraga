// "NuggetChars" sandbox: the Last Nugget cast in their key poses (1920 x 1080, 1 frame).
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { drawEgg, type EggSpec, type EggPose } from "../../videos/chars/egg";
import { NUGGET_EGG as N } from "../../videos/chars/nugget";
export const NUGGETCHARS_FRAMES = 1;
const Card: React.FC<{ spec: EggSpec; pose: EggPose; x: number; y: number; k?: number }> = ({ spec, pose, x, y, k = 0.5 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current!.getContext("2d")!; g.setTransform(k, 0, 0, k, 0, 0); drawEgg(g, spec, pose); }, [spec, pose, k]);
  return <canvas ref={ref} width={600 * k} height={1000 * k} style={{ position: "absolute", left: x, top: y }} />;
};
const L: [string, EggPose][] = [
  ["kaito", { mode: "stand", expr: "smug", facing: 1 }], ["kaito", { mode: "point", expr: "angry", facing: 1 }], ["kaito", { mode: "jump", expr: "determined", facing: 1, tilt: 60 }],
  ["kaitoW", { mode: "cheer", expr: "determined", facing: 0 }], ["fanum", { mode: "hips", expr: "smug", facing: -1 }], ["fanum", { mode: "point", expr: "angry", facing: -1 }],
  ["fanum", { mode: "shrug", expr: "worried", facing: -1, sweat: 2 }], ["kidKaito", { mode: "hold", expr: "happy", facing: 1, prop: "fries" }],
  ["bully", { mode: "run", expr: "laugh", facing: -1, prop: "fries", phase: 0.2 }], ["pigeon", { mode: "walk", phase: 0.25, facing: 1 }], ["pigeon", { mode: "jump", phase: 0.1, facing: 1, prop: "nugget" }],
  ["kidKaito", { mode: "stand", expr: "sad", facing: 1, prop: null, tears: true }],
];
export const NuggetChars: React.FC = () => <AbsoluteFill style={{ background: "linear-gradient(180deg,#2c2f7a,#b0508a 50%,#ffb060)" }}>
  {L.map(([n, o], i) => <Card key={i} spec={N[n]} pose={{ tick: 3, ...o }} x={(i % 6) * 320} y={Math.floor(i / 6) * 540 + 20} />)}
</AbsoluteFill>;
