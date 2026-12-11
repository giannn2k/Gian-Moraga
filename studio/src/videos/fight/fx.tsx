// Rooftop fight overlays: white impact flashes, anime speed lines, colour washes (flame / calm hush / green power),
// blown-out window glass, danger-sense tingle lines, the sky splitting, and the big caption cards. Pure functions of the frame.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1080, H = 1920;
const seg = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / (b - a)));
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** [from, to, strength, ramp-in frames] */
const SPEED: [number, number, number, number][] = [[272, 330, 0.6, 10], [396, 420, 0.5, 0], [562, 592, 0.7, 0], [722, 760, 1, 0], [1376, 1440, 0.8, 10], [1462, 1500, 1, 0]];
const FLASH: [number, number][] = [[62, 0.3], [330, 1], [590, 0.6], [738, 1], [746, 0.5], [1215, 0.7], [1442, 1], [1462, 0.8], [1500, 0.6], [1530, 0.35]];
const WASH: [number, number, string, number][] = [[662, 800, "#ff8a3a", 0.16], [900, 1048, "#3a5cff", 0.22], [1362, 1462, "#46e07a", 0.2]];
/** danger-sense tingles: [from, to, centre x, centre y, radius] */
const TINGLE: [number, number, number, number, number][] = [[334, 392, 540, 930, 380], [1940, 1986, 560, 930, 380]];

type Card = { t: string; f0: number; f1: number; col: string; stroke: string; size: number; y: number; rot: number; sub?: string };
const CARDS: Card[] = [
  { t: "DANGER", sub: "SENSE", f0: 336, f1: 392, col: "#ffe24a", stroke: "#1a1020", size: 140, y: 0.16, rot: -4 },
  { t: "NO KILLING INTENT", sub: "DETECTED", f0: 996, f1: 1046, col: "#9fd8ff", stroke: "#0a1430", size: 92, y: 0.17, rot: 0 },
  { t: "FIRST BLOOD", f0: 1220, f1: 1270, col: "#ff4a4a", stroke: "#1a0a0a", size: 118, y: 0.2, rot: 5 },
  { t: "WINNER:", sub: "THE HERO", f0: 1864, f1: 1900, col: "#7dff9a", stroke: "#0a2a14", size: 130, y: 0.17, rot: -3 },
];

const SpeedLines: React.FC<{ f: number; k: number }> = ({ f, k }) => {
  const cx = W / 2, cy = H * 0.46, n = 64, s = Math.floor(f / 2) * 13, R = 1400;
  const polys: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (hash(s + i) - 0.5) * 0.09, r0 = 430 + hash(s + i * 3) * 340, w = 0.006 + hash(s + i * 7) * 0.016;
    if (hash(s + i * 11) < 0.25) continue;
    const p = (ang: number, r: number) => `${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r * 1.15).toFixed(1)}`;
    polys.push(`${p(a, r0)} ${p(a - w, R)} ${p(a + w, R)}`);
  }
  return <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>{polys.map((q, i) => <polygon key={i} points={q} fill="#ffffff" opacity={0.75 * k} />)}</svg>;
};

/** glass shards flung outward from the clash (window blow-out) */
const Glass: React.FC<{ f: number }> = ({ f }) => {
  const u = seg(f, 740, 800); if (u <= 0 || u >= 1) return null;
  const shards = [];
  for (let i = 0; i < 70; i++) {
    const a = hash(i * 3.1) * Math.PI * 2, sp = 500 + hash(i * 5.7) * 1300, d = sp * u, g = 900 * u * u;
    const x = W / 2 + Math.cos(a) * d, y = H * 0.5 + Math.sin(a) * d * 0.8 + g, s = 8 + hash(i * 9.3) * 22, rot = (hash(i) * 720 + f * 25 * (hash(i * 2) - 0.5));
    shards.push(<polygon key={i} points={`0,${-s} ${s * 0.6},${s * 0.7} ${-s * 0.7},${s * 0.4}`} transform={`translate(${x.toFixed(0)},${y.toFixed(0)}) rotate(${rot.toFixed(0)})`}
      fill={i % 3 ? "#d8f4ff" : "#ffffff"} stroke="#5a8ab8" strokeWidth={1.5} opacity={0.9 * (1 - u)} />);
  }
  return <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>{shards}</svg>;
};

/** danger-sense: jagged tingle lines around the head */
const Tingle: React.FC<{ f: number; t: [number, number, number, number, number] }> = ({ f, t }) => {
  const [a, , cx, cy, R] = t, k = seg(f, a, a + 4), s = Math.floor(f / 2);
  const lines = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + 0.3, r0 = R * (0.92 + 0.08 * hash(s + i)), r1 = r0 + 110 + 40 * hash(s + i * 2);
    const pts: string[] = [];
    for (let j = 0; j <= 4; j++) { const r = r0 + (r1 - r0) * (j / 4), o = (j % 2 ? 1 : -1) * 16; pts.push(`${(cx + Math.cos(ang) * r - Math.sin(ang) * o).toFixed(0)},${(cy + Math.sin(ang) * r * 1.1 + Math.cos(ang) * o).toFixed(0)}`); }
    lines.push(<polyline key={i} points={pts.join(" ")} fill="none" stroke="#ffe24a" strokeWidth={10} strokeLinejoin="miter" strokeLinecap="round" />);
    lines.push(<polyline key={`b${i}`} points={pts.join(" ")} fill="none" stroke="#2a1a10" strokeWidth={3} strokeLinejoin="miter" />);
  }
  return <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: k }}>{lines}</svg>;
};

/** the clouds split: a widening blade of light through the top of the sky */
const SkySplit: React.FC<{ f: number }> = ({ f }) => {
  const u = seg(f, 1528, 1556); if (f < 1528 || f >= 1562) return null;
  const w = 20 + 260 * (1 - (1 - u) ** 3), cx = W / 2 + 30;
  const edge = (sd: number) => { const pts: string[] = []; for (let j = 0; j <= 16; j++) { const y = j * 75, x = cx + sd * (w / 2 + 22 * Math.sin(j * 1.7 + sd)); pts.push(`${x.toFixed(0)},${y}`); } return pts; };
  const L = edge(-1), R = edge(1).reverse();
  return <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
    <defs><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffbe8" /><stop offset="0.7" stopColor="#c8f8ff" stopOpacity="0.85" /><stop offset="1" stopColor="#c8f8ff" stopOpacity="0" /></linearGradient></defs>
    <polygon points={[...L, ...R].join(" ")} fill="url(#beam)" opacity={0.9} />
    <rect x={0} y={0} width={W} height={H} fill="#e8fff0" opacity={0.18 * u} />
  </svg>;
};

const BigCard: React.FC<{ c: Card; f: number }> = ({ c, f }) => {
  const d = f - c.f0, pop = d < 6 ? 1.7 - 0.7 * (1 - (1 - d / 6) ** 3) : 1, shake = d < 10 ? (hash(f) - 0.5) * 18 * (1 - d / 10) : 0;
  const out = seg(f, c.f1 - 4, c.f1);
  const st: React.CSSProperties = { fontFamily: "CapSans, sans-serif", fontWeight: 900, fontStyle: "italic", color: c.col, WebkitTextStroke: `${Math.round(c.size * 0.12)}px ${c.stroke}`,
    paintOrder: "stroke fill", letterSpacing: -1, lineHeight: 1.0, filter: "drop-shadow(6px 9px 0px rgba(0,0,0,0.55))", whiteSpace: "nowrap" };
  return <div style={{ position: "absolute", left: 0, right: 0, top: c.y * H - c.size * 0.6, textAlign: "center", opacity: 1 - out,
    transform: `translate(${shake}px, ${shake * 0.5}px) rotate(${c.rot}deg) scale(${pop})` }}>
    <div style={{ ...st, fontSize: c.size }}>{c.t}</div>
    {c.sub && <div style={{ ...st, fontSize: c.size * 0.82, marginTop: 6 }}>{c.sub}</div>}
  </div>;
};

export const Overlay: React.FC<{ f: number }> = ({ f }) => {
  let sp = 0;
  for (const [a, b, k, r] of SPEED) if (f >= a && f < b) sp = Math.max(sp, k * (r ? seg(f, a, a + r) : 1));
  let fl = 0;
  for (const [a, k] of FLASH) { const d = f - a; if (d >= 0 && d < 5) fl = Math.max(fl, k * [1, 0.65, 0.4, 0.2, 0.08][d]); }
  const wash = WASH.find(([a, b]) => f >= a && f < b);
  const tg = TINGLE.find(([a, b]) => f >= a && f < b);
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    {wash && <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, transparent 35%, ${wash[2]} 120%)`, opacity: wash[3] / 0.22 * Math.min(1, seg(f, wash[0], wash[0] + 20)), mixBlendMode: "screen" }} />}
    {sp > 0.01 && <SpeedLines f={f} k={sp} />}
    <Glass f={f} />
    <SkySplit f={f} />
    {tg && <Tingle f={f} t={tg} />}
    {fl > 0.01 && <AbsoluteFill style={{ background: "#ffffff", opacity: fl }} />}
    {CARDS.filter((c) => f >= c.f0 && f < c.f1).map((c) => <BigCard key={c.t} c={c} f={f} />)}
  </AbsoluteFill>;
};
