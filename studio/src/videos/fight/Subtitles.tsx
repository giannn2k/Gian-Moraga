// Reference-style captions (measured on the reference channel): 1-2 words per card, sentence case, white with a thin dark
// stroke + soft drop shadow, one line, centred at ~0.70 H, line height ~5% H, hard swap on the word onset, no highlight, no pop.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, continueRender, delayRender } from "remotion";
import WORDS from "./words.json";

type W = { w: string; t0: number; t1: number };
const FPS = 30;
const SHORT = /^(a|an|the|in|of|to|on|it's|its|and|but|so|by|for|at|is|are|who|my|no|yep\.?)$/i;
/** a card is one word; a short function word joins the word after it (unless it ends a sentence) */
export const CARDS: { text: string; t0: number; t1: number }[] = (() => {
  const ws = WORDS as W[], out: { text: string; t0: number; t1: number }[] = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    if (SHORT.test(w.w) && !/[.,!?]$/.test(w.w) && i + 1 < ws.length) {
      out.push({ text: `${w.w} ${ws[i + 1].w}`, t0: w.t0, t1: ws[i + 1].t1 }); i++;
    } else out.push({ text: w.w, t0: w.t0, t1: w.t1 });
  }
  // no card may flash: anything on screen < 0.25 s is merged into its neighbour (forward if it ends no sentence)
  for (let i = 0; i < out.length; i++) {
    const nx = out[i + 1], vis = Math.min(out[i].t1 + 0.45, nx?.t0 ?? 1e9) - out[i].t0;
    if (vis >= 0.25 || !nx) continue;
    if (!/[.!?]$/.test(out[i].text)) { out.splice(i, 2, { text: `${out[i].text} ${nx.text}`, t0: out[i].t0, t1: nx.t1 }); i--; }
    else if (i > 0) { const pv = out[i - 1]; out.splice(i - 1, 2, { text: `${pv.text} ${out[i].text}`, t0: pv.t0, t1: out[i].t1 }); i -= 2; }
  }
  return out;
})();

let fontReady = false;
const useFont = () => {
  const [h] = React.useState(() => (fontReady ? null : delayRender("caption font")));
  React.useEffect(() => {
    if (fontReady || h === null) return;
    const ff = new FontFace("CapSans", `url(${staticFile("fonts/Montserrat-VF.ttf")})`, { weight: "100 900" });
    ff.load().then((f) => { document.fonts.add(f); fontReady = true; continueRender(h); });
  }, [h]);
};

export const Subtitles: React.FC<{ step?: number }> = ({ step = 1 }) => {
  useFont();
  const t = (useCurrentFrame() * step) / FPS;
  let c = -1;
  for (let i = 0; i < CARDS.length; i++) {
    const end = Math.min(CARDS[i].t1 + 0.45, CARDS[i + 1]?.t0 ?? 1e9);
    if (t >= CARDS[i].t0 - 0.02 && t < end) { c = i; break; }
  }
  if (c < 0) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0.70 * 1920 - 48, textAlign: "center", fontFamily: "CapSans, sans-serif",
        fontWeight: 800, fontSize: 84, lineHeight: "96px", color: "#f8f8f8", letterSpacing: -0.5, whiteSpace: "nowrap",
        WebkitTextStroke: "9px #120a0c", paintOrder: "stroke fill", filter: "drop-shadow(4px 6px 5px rgba(0,0,0,0.55))" }}>
        {CARDS[c].text}
      </div>
    </AbsoluteFill>
  );
};
