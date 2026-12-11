import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from "remotion";
import { bostonCast } from "../../videos/chars/boston";
import { Pen, drawChar, drawCharSide, CharSpec, PoseOpts, Expr, ADA, ADA_RAIN, HARBOUR_MASTER, WORKER, TOWNSFOLK, FISHERMAN, headBox, handPos } from "../../videos/chars/toon2";

const GREY = "#7d7d80", BLUE = "#13234a";

/** one card: crop = [x, y, w, h] in design units (default the full 600 x 1000) drawn at scale k */
const Card: React.FC<{ spec: CharSpec; pose?: PoseOpts; k: number; crop?: [number, number, number, number]; side?: boolean; x: number; y: number; mark?: boolean }> = ({ spec, pose = {}, k, crop = [0, 0, 600, 1000], side, x, y, mark }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [cx, cy, cw, ch] = crop;
  useLayoutEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(k, 0, 0, k, -cx * k, -cy * k);
    const p = new Pen(g);
    if (side) drawCharSide(p, spec, pose); else drawChar(p, spec, pose);
    if (mark) { // hand / prop anchor check
      const h = handPos(spec, pose, !!side);
      g.fillStyle = "#00ff88"; g.beginPath(); g.arc(h.prop[0], h.prop[1], 6, 0, 7); g.fill();
    }
  }, [spec, pose, k, cx, cy, side, mark]);
  return <canvas ref={ref} width={Math.round(cw * k)} height={Math.round(ch * k)} style={{ position: "absolute", left: x, top: y }} />;
};

const Label: React.FC<{ x: number; y: number; t: string; c?: string }> = ({ x, y, t, c = "#ffffffcc" }) =>
  <div style={{ position: "absolute", left: x, top: y, color: c, font: "16px sans-serif" }}>{t}</div>;

const Half: React.FC<{ bg: string; top: number; h: number; children?: React.ReactNode }> = ({ bg, top, h, children }) =>
  <div style={{ position: "absolute", left: 0, top, width: 1920, height: h, background: bg, overflow: "hidden" }}>{children}</div>;

const EXPRS: Expr[] = ["neutral", "stern", "worried", "determined", "pained", "relief", "smile", "laugh", "shock", "talk", "grief", "grim", "smug", "awe", "tired", "strike"];

const Lineup: React.FC = () => {
  const top = [ADA, ADA_RAIN, HARBOUR_MASTER, WORKER(0), WORKER(1), WORKER(2), FISHERMAN(0), FISHERMAN(1)];
  const bot = [FISHERMAN(2), TOWNSFOLK(0), TOWNSFOLK(1), TOWNSFOLK(2), TOWNSFOLK(3), TOWNSFOLK(4), TOWNSFOLK(5), TOWNSFOLK(6)];
  const poseOf = (s: CharSpec, i: number): PoseOpts => ({ facing: i % 2 ? -1 : 1, expr: (["neutral", "smile", "smug", "stern", "neutral", "grim", "smile", "talk"] as Expr[])[i % 8], hood: s.id === "ada_rain", prop: s.id === "ada_rain" ? "lantern" : undefined, mode: s.id === "ada_rain" ? "lantern" : "stand" });
  return <>
    <Half bg={GREY} top={0} h={540}>{top.map((s, i) => <React.Fragment key={i}><Card spec={s} pose={poseOf(s, i)} k={0.5} x={i * 240 - 30} y={30} /><Label x={i * 240 + 10} y={8} t={s.id} /></React.Fragment>)}</Half>
    <Half bg={BLUE} top={540} h={540}>{bot.map((s, i) => <React.Fragment key={i}><Card spec={s} pose={poseOf(s, i + 1)} k={0.5} x={i * 240 - 30} y={30} /><Label x={i * 240 + 10} y={8} t={s.id} /></React.Fragment>)}</Half>
  </>;
};

const HeadSheet: React.FC<{ spec: CharSpec; exprs: Expr[]; bgs: string[] }> = ({ spec, exprs, bgs }) => {
  const hb = headBox(spec, { facing: 1 });
  const crop: [number, number, number, number] = [hb.cx - 190, hb.top - 20, 380, 400];
  const k = 236 / 380;
  return <>{bgs.map((bg, r) => <Half key={r} bg={bg} top={r * 540} h={540}>
    {exprs.slice(r * 8, r * 8 + 8).map((e, i) => <React.Fragment key={e}>
      <Card spec={spec} pose={{ expr: e, facing: i % 2 ? -1 : 1, look: e === "talk" ? 0.3 : 0 }} k={k} crop={crop} x={i * 240 + 2} y={20} />
      <Card spec={spec} pose={{ expr: e, facing: 1, viseme: e === "talk" ? "ee" : undefined, blink: e === "neutral" ? 0.5 : 0, hood: r === 1 && spec.id === "ada" }} k={k} crop={crop} x={i * 240 + 2} y={280} />
      <Label x={i * 240 + 10} y={2} t={e} />
    </React.Fragment>)}
  </Half>)}</>;
};

const Poses: React.FC = () => {
  const P: [CharSpec, PoseOpts, boolean?][] = [
    [ADA, { mode: "stand", facing: 1 }], [ADA, { mode: "walk", phase: 0.25, facing: 1, expr: "stern" }], [ADA, { mode: "sit", expr: "grief", facing: -1 }],
    [ADA, { mode: "carry", expr: "determined", facing: 1, prop: "rope" }], [ADA, { mode: "point", expr: "stern", facing: 1 }],
    [ADA, { mode: "hold-match", expr: "determined", facing: 1, flame: 1 }], [ADA_RAIN, { mode: "row", phase: 0.25, expr: "grim", facing: 1, hood: true }],
    [ADA, { mode: "cheer", expr: "laugh" }],
    [ADA_RAIN, { mode: "raise", expr: "determined", facing: 1, hood: true, prop: "lantern" }], [HARBOUR_MASTER, { mode: "laugh", expr: "laugh", facing: -1, prop: null }],
    [HARBOUR_MASTER, { mode: "walk", phase: 0.1, expr: "shock", facing: 1 }, true], [ADA, { mode: "walk", phase: 0.1, expr: "stern" }, true],
    [ADA_RAIN, { mode: "row", phase: 0.3, expr: "grim", hood: true }, true], [WORKER(0), { mode: "run", phase: 0.2, expr: "shock" }, true],
    [FISHERMAN(1), { mode: "shrug", expr: "smile", facing: 1 }], [TOWNSFOLK(2), { mode: "hips", expr: "worried", facing: -1 }],
  ];
  return <>{[GREY, BLUE].map((bg, r) => <Half key={r} bg={bg} top={r * 540} h={540}>
    {P.slice(r * 8, r * 8 + 8).map(([s, o, side], i) => <React.Fragment key={i}><Card spec={s} pose={o} side={side} k={0.5} x={i * 240 - 30} y={30} mark /><Label x={i * 240 + 10} y={8} t={`${s.id} ${o.mode}${side ? " side" : ""}`} /></React.Fragment>)}
  </Half>)}</>;
};

const CastHeads: React.FC = () => {
  const L: [CharSpec, Expr][] = [[HARBOUR_MASTER, "smug"], [HARBOUR_MASTER, "laugh"], [HARBOUR_MASTER, "shock"], [WORKER(0), "grim"], [WORKER(1), "smug"], [WORKER(2), "tired"], [WORKER(3), "laugh"], [WORKER(4), "stern"],
    [FISHERMAN(0), "smile"], [FISHERMAN(1), "talk"], [FISHERMAN(2), "awe"], [TOWNSFOLK(0), "worried"], [TOWNSFOLK(1), "awe"], [TOWNSFOLK(2), "relief"], [TOWNSFOLK(3), "neutral"], [TOWNSFOLK(4), "smile"]];
  return <>{[GREY, BLUE].map((bg, r) => <Half key={r} bg={bg} top={r * 540} h={540}>
    {L.slice(r * 8, r * 8 + 8).map(([s, e], i) => {
      const hb = headBox(s, { facing: 1 }), crop: [number, number, number, number] = [hb.cx - 200, hb.top - 20, 400, 460];
      return <React.Fragment key={i}><Card spec={s} pose={{ expr: e, facing: i % 2 ? -1 : 1 }} k={236 / 400} crop={crop} x={i * 240 + 2} y={30} />
        <Card spec={s} pose={{ expr: e, facing: 1 }} side k={236 / 400} crop={[hb.cx - 200, hb.top - 20, 400, 300]} x={i * 240 + 2} y={330} />
        <Label x={i * 240 + 10} y={6} t={`${s.id} ${e}`} /></React.Fragment>;
    })}
  </Half>)}</>;
};

/** big close-ups at the reference's framing: head W ≈ 0.67 of a 960-wide panel */
const Close: React.FC = () => {
  const hb = headBox(ADA, { facing: 1 });
  const k = (0.67 * 576) / ADA.head.w; // a 576-wide frame-equivalent
  const crop: [number, number, number, number] = [hb.cx - 288 / k, hb.top - 60, 576 / k, 1024 / k];
  return <AbsoluteFill style={{ background: "#000" }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 576, height: 1024, background: GREY, overflow: "hidden" }}><Card spec={ADA} pose={{ expr: "neutral", facing: 1, mode: "stand" }} k={k} crop={crop} x={0} y={0} /></div>
    <div style={{ position: "absolute", left: 600, top: 0, width: 576, height: 1024, background: BLUE, overflow: "hidden" }}><Card spec={ADA} pose={{ expr: "determined", facing: 1, mode: "hold-match", flame: 1 }} k={k} crop={crop} x={0} y={0} /></div>
    <div style={{ position: "absolute", left: 1200, top: 0, width: 576, height: 1024, background: GREY, overflow: "hidden" }}><Card spec={ADA} pose={{ expr: "smile", facing: -1, mode: "shrug" }} k={k} crop={crop} x={0} y={0} /></div>
  </AbsoluteFill>;
};

/** measurement frame: big heads on flat grey (facing 0, neutral) for compare/ scripts */
const Measure: React.FC = () => {
  const L: CharSpec[] = [ADA, HARBOUR_MASTER, WORKER(0)];
  return <AbsoluteFill style={{ background: GREY }}>{L.map((s, i) => {
    const hb = headBox(s, {}), k = 400 / s.head.w;
    return <Card key={i} spec={s} pose={{ expr: "neutral", facing: 0 }} k={k} crop={[hb.cx - 300, hb.top - 40, 600, 1000 * 0.62]} x={i * 640 - 0} y={30} />;
  })}</AbsoluteFill>;
};

const STICK_WHO = ["kid0", "kid1", "kid2", "painter", "company", "judge", "accountant", "rescuer", "fireman", "lawyer", "worker0", "worker1", "worker2", "towns0", "towns1", "towns2"];
const StickLineup: React.FC = () => <>{[GREY, BLUE].map((bg, r) => <Half key={r} bg={bg} top={r * 540} h={540}>
  {STICK_WHO.slice(r * 8, r * 8 + 8).map((w, i) => { const s = bostonCast(w); return <React.Fragment key={w}>
    <Card spec={s} pose={{ facing: i % 2 ? -1 : 1, expr: (["smile", "worried", "grin", "neutral", "smug", "stern", "sour", "determined"] as Expr[])[i], mode: ["hold", "stand", "stand", "paint", "hold", "stand", "hold", "point"][i] as PoseOpts["mode"] }} k={0.5} x={i * 240 - 30} y={30} mark />
    <Label x={i * 240 + 10} y={8} t={w} /></React.Fragment>; })}
</Half>)}</>;
const STICK_POSES: [string, PoseOpts][] = [
  ["towns3", { mode: "walk", phase: 0.15, facing: 1, expr: "neutral" }], ["worker0", { mode: "run", phase: 0.2, facing: 1, expr: "shout" }], ["kid2", { mode: "flee", phase: 0.1, facing: -1, expr: "shock" }],
  ["towns4", { mode: "stuck", expr: "strain", facing: 1 }], ["kid0", { mode: "drink", expr: "neutral", facing: 1 }], ["painter", { mode: "paint", phase: 0.2, expr: "smile", facing: 1 }],
  ["towns5", { mode: "fall", expr: "shock", facing: 1 }], ["judge", { mode: "sit", expr: "sour", facing: 1 }],
  ["accountant", { mode: "write", expr: "worried", facing: -1, prop: "pen" }], ["worker1", { mode: "pour", expr: "determined", facing: 1 }], ["worker2", { mode: "lift", expr: "pained", prop: "crate" }],
  ["rescuer", { mode: "climb", phase: 0.3, expr: "determined" }], ["company", { mode: "laugh", expr: "laugh", facing: -1 }], ["kid1", { mode: "cheer", expr: "grin" }],
  ["fireman", { mode: "hold", expr: "stern", facing: 1 }], ["towns1", { mode: "hold", expr: "relief", facing: 1, prop: "jarspoon" }],
];
const StickPoses: React.FC = () => <>{[GREY, BLUE].map((bg, r) => <Half key={r} bg={bg} top={r * 540} h={540}>
  {STICK_POSES.slice(r * 8, r * 8 + 8).map(([w, o], i) => <React.Fragment key={i}><Card spec={bostonCast(w)} pose={o} k={0.5} x={i * 240 - 30} y={30} mark /><Label x={i * 240 + 10} y={8} t={`${w} ${o.mode}`} /></React.Fragment>)}
</Half>)}</>;

const Sheet: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ background: "#222" }}>
    {f === 0 ? <Lineup /> : f === 1 ? <HeadSheet spec={ADA} exprs={EXPRS} bgs={[GREY, BLUE]} /> : f === 2 ? <Poses /> : f === 3 ? <CastHeads /> : f === 4 ? <Close /> : f === 5 ? <Measure /> : f === 6 ? <StickLineup /> : <StickPoses />}
  </AbsoluteFill>;
};

const Root: React.FC = () => <Composition id="CharSheet" component={Sheet} durationInFrames={8} fps={30} width={1920} height={1080} />;
registerRoot(Root);
