// Word-timed subtitles: phrases of up to 3 words (break at punctuation), the spoken word highlighted, pop-in on each phrase.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, continueRender, delayRender } from "remotion";
import WORDS from "./words.json";

type W = { w: string; t0: number; t1: number };
const FPS = 30;
const PHRASES: W[][] = (() => {
  const out: W[][] = []; let cur: W[] = [];
  for (const w of WORDS as W[]) {
    cur.push(w);
    if (cur.length >= 3 || /[.,!?]$/.test(w.w)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
})();

let fontReady = false;
const useFont = () => {
  const [h] = React.useState(() => (fontReady ? null : delayRender("font")));
  React.useEffect(() => {
    if (fontReady || h === null) return;
    const ff = new FontFace("SubBlack", `url(${staticFile("fonts/Inter-Black.otf")})`);
    ff.load().then((f) => { document.fonts.add(f); fontReady = true; continueRender(h); });
  }, [h]);
};

export const Subtitles: React.FC<{ step?: number }> = ({ step = 1 }) => {
  useFont();
  const f = useCurrentFrame() * step, t = f / FPS;
  let idx = -1;
  for (let i = 0; i < PHRASES.length; i++) {
    const p = PHRASES[i], next = PHRASES[i + 1];
    const end = Math.min(p[p.length - 1].t1 + 0.35, next ? next[0].t0 : 1e9);
    if (t >= p[0].t0 - 0.03 && t < end) { idx = i; break; }
  }
  if (idx < 0) return null;
  const p = PHRASES[idx];
  const age = f - (p[0].t0 - 0.03) * FPS;
  const pop = age < 4 ? 0.82 + 0.18 * Math.sin((Math.min(age, 4) / 4) * Math.PI / 2) + (age > 2 ? 0.04 * Math.sin(((age - 2) / 2) * Math.PI) : 0) : 1;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 400, pointerEvents: "none" }}>
      <div style={{ transform: `scale(${pop})`, textAlign: "center", maxWidth: 940, lineHeight: 1.08, fontFamily: "SubBlack, Inter, sans-serif", fontSize: 92,
        letterSpacing: -1, textTransform: "uppercase" }}>
        {p.map((w, i) => {
          const on = t >= w.t0 - 0.02 && t < (p[i + 1]?.t0 ?? w.t1 + 0.35);
          return (
            <span key={i} style={{ color: on ? "#ffd23a" : "#ffffff", WebkitTextStroke: "14px #120c10", paintOrder: "stroke fill",
              textShadow: "0 8px 0 rgba(0,0,0,0.55)", margin: "0 12px", display: "inline-block" }}>{w.w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
