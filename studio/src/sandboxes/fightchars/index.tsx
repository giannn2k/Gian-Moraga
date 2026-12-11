// "FightChars" sandbox: the rooftop-fight cast in key poses (1920 x 1080, 1 frame).
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { drawEgg, type EggSpec, type EggPose } from "../../videos/chars/egg";
import { FIGHT_EGG as N } from "../../videos/chars/fight";
export const FIGHTCHARS_FRAMES = 1;
const Card: React.FC<{ spec: EggSpec; pose: EggPose; x: number; y: number; k?: number }> = ({ spec, pose, x, y, k = 0.5 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current!.getContext("2d")!; g.setTransform(k, 0, 0, k, 0, 0); drawEgg(g, spec, pose); }, [spec, pose, k]);
  return <canvas ref={ref} width={600 * k} height={1000 * k} style={{ position: "absolute", left: x, top: y }} />;
};
const L: [string, EggPose][] = [
  ["hero", { mode: "stand", expr: "determined", facing: 1 }], ["hero", { mode: "point", expr: "angry", facing: 1 }], ["hero", { mode: "jump", expr: "shocked", facing: 1, tilt: 20 }],
  ["hero", { mode: "wave", expr: "happy", facing: 0 }], ["sword", { mode: "stand", expr: "angry", facing: -1 }], ["sword", { mode: "point", expr: "determined", facing: -1, prop: "katana" }],
  ["sword", { mode: "cheer", expr: "angry", facing: -1, prop: "katana" }], ["sword", { mode: "jump", expr: "determined", facing: -1, prop: "katana" }], ["sword", { mode: "sit", expr: "sad", facing: 1, prop: "katana" }],
  ["kid", { mode: "stand", expr: "sad", facing: 1, tears: true }], ["kid", { mode: "shrug", expr: "panic", facing: 0, tears: true }], ["hero", { mode: "cheer", expr: "angry", facing: 0 }],
];
export const FightChars: React.FC = () => <AbsoluteFill style={{ background: "linear-gradient(180deg,#070a26,#1c1d52 50%,#6a3e78)" }}>
  {L.map(([n, o], i) => <Card key={i} spec={N[n]} pose={{ tick: 3, ...o }} x={(i % 6) * 320} y={Math.floor(i / 6) * 540 + 20} />)}
</AbsoluteFill>;
