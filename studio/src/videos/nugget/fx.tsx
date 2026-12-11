// "The Last Nugget" overlays: anime speed lines, aura colour washes, white impact flashes, sepia (flashback + the
// TO BE CONTINUED freeze), and the big meme cards (pop in on the vine boom). Pure functions of the frame.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1080, H = 1920;
const seg = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / (b - a)));
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** [from, to, strength, ramp-in frames] */
const SPEED: [number, number, number, number][] = [[352, 450, 0.55, 30], [450, 600, 1, 2], [600, 612, 0.6, 0], [660, 690, 0.9, 0], [900, 1060, 0.8, 20], [1064, 1080, 1, 0], [1205, 1350, 0.35, 20]];
const FLASH: [number, number][] = [[291, 0.35], [443, 0.9], [932, 1], [1012, 0.55], [1068, 0.85], [1072, 0.4], [1396, 0.25], [1548, 0.7]];
const WASH: [number, number, string, number][] = [[345, 600, "#b44aff", 0.22], [900, 1060, "#5fd8ff", 0.12]];
const SEPIA: [number, number][] = [[696, 820], [1722, 1800]];

export const sepiaAt = (f: number) => SEPIA.some(([a, b]) => f >= a && f < b) ? "sepia(0.92) saturate(0.85) contrast(1.06) brightness(1.03)" : "none";

type Card = { t: string; f0: number; f1: number; col: string; stroke: string; size: number; y: number; rot: number; sub?: string };
const CARDS: Card[] = [
  { t: "OHIO.", sub: "3:47 PM", f0: 8, f1: 104, col: "#ffffff", stroke: "#1a1020", size: 120, y: 0.17, rot: 0 },
  { t: "+1000 AURA", f0: 291, f1: 338, col: "#ffd84a", stroke: "#3a1060", size: 128, y: 0.24, rot: -5 },
  { t: "TRAUMA", sub: "UNLOCKED", f0: 784, f1: 824, col: "#ff4a4a", stroke: "#1a0a0a", size: 132, y: 0.2, rot: 4 },
  { t: "AURA: ∞", f0: 1012, f1: 1060, col: "#8ff0ff", stroke: "#0a2440", size: 150, y: 0.22, rot: -4 },
  { t: "−1,000,000", sub: "AURA", f0: 1402, f1: 1464, col: "#ff3b3b", stroke: "#1a0a0a", size: 124, y: 0.2, rot: 5 },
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

const BigCard: React.FC<{ c: Card; f: number }> = ({ c, f }) => {
  const d = f - c.f0, pop = d < 6 ? 1.7 - 0.7 * (1 - (1 - d / 6) ** 3) : 1, shake = d < 10 ? (hash(f) - 0.5) * 18 * (1 - d / 10) : 0;
  const out = seg(f, c.f1 - 4, c.f1);
  const st: React.CSSProperties = { fontFamily: "CapSans, sans-serif", fontWeight: 900, fontStyle: "italic", color: c.col, WebkitTextStroke: `${Math.round(c.size * 0.12)}px ${c.stroke}`,
    paintOrder: "stroke fill", letterSpacing: -1, lineHeight: 1.0, filter: "drop-shadow(6px 9px 0px rgba(0,0,0,0.55))", whiteSpace: "nowrap" };
  return <div style={{ position: "absolute", left: 0, right: 0, top: c.y * H - c.size * 0.6, textAlign: "center", opacity: 1 - out,
    transform: `translate(${shake}px, ${shake * 0.5}px) rotate(${c.rot}deg) scale(${pop})` }}>
    <div style={{ ...st, fontSize: c.size }}>{c.t}</div>
    {c.sub && <div style={{ ...st, fontSize: c.size * (c.t === "OHIO." ? 0.5 : 0.82), marginTop: 6 }}>{c.sub}</div>}
  </div>;
};

const ToBeContinued: React.FC<{ f: number }> = ({ f }) => {
  if (f < 1724) return null;
  const u = Math.min(1, (f - 1724) / 7), x = -620 + 650 * (1 - (1 - u) ** 3);
  return <svg width={W} height={240} style={{ position: "absolute", left: x, top: H * 0.8 }}>
    <polygon points="20,40 560,40 560,10 680,120 560,230 560,200 20,200" fill="#f2c230" stroke="#2a1a10" strokeWidth={10} strokeLinejoin="round" />
    <text x={310} y={146} textAnchor="middle" style={{ fontFamily: "CapSans, sans-serif", fontWeight: 900, fontStyle: "italic", fontSize: 54, fill: "#2a1a10", letterSpacing: -1 }}>TO BE CONTINUED</text>
  </svg>;
};

export const Overlay: React.FC<{ f: number }> = ({ f }) => {
  let sp = 0;
  for (const [a, b, k, r] of SPEED) if (f >= a && f < b) sp = Math.max(sp, k * (r ? seg(f, a, a + r) : 1));
  let fl = 0;
  for (const [a, k] of FLASH) { const d = f - a; if (d >= 0 && d < 5) fl = Math.max(fl, k * [1, 0.65, 0.4, 0.2, 0.08][d]); }
  const wash = WASH.find(([a, b]) => f >= a && f < b);
  const sep = SEPIA.find(([a, b]) => f >= a && f < b);
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    {wash && <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, transparent 35%, ${wash[2]} 120%)`, opacity: wash[3] / 0.22 * Math.min(1, seg(f, wash[0], wash[0] + 25)), mixBlendMode: "screen" }} />}
    {sep && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, transparent 45%, rgba(60,30,10,0.75) 115%)" }} />}
    {sep && <AbsoluteFill style={{ opacity: 0.12, background: `repeating-linear-gradient(90deg, transparent 0 ${180 + Math.floor(hash(f) * 300)}px, rgba(40,20,0,0.9) ${181 + Math.floor(hash(f) * 300)}px ${183 + Math.floor(hash(f) * 300)}px)` }} />}
    {sp > 0.01 && <SpeedLines f={f} k={sp} />}
    {fl > 0.01 && <AbsoluteFill style={{ background: "#ffffff", opacity: fl }} />}
    {CARDS.filter((c) => f >= c.f0 && f < c.f1).map((c) => <BigCard key={c.t} c={c} f={f} />)}
    <ToBeContinued f={f} />
  </AbsoluteFill>;
};
