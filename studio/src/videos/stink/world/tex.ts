// STINK WORLD: procedural canvas textures (puffs, clock face, calendar pages, law paper, papers, book spines, maps).
import * as THREE from "three";
import { rngOf } from "../../lastmatch/world/util";
import { canvas, toTex, spines, heightToNormal } from "../../molasses/world/tex";
export { canvas, toTex, spines };

/** soft puffy cloud sprite: several overlapping blobs, lighter on top (alpha in a, luma shading in rgb) */
export function puffTex(seed = 1) {
  const S = 256, [c, g] = canvas(S, S), r = rngOf(seed);
  g.clearRect(0, 0, S, S);
  const blobs = Array.from({ length: 9 }, () => ({ x: S * (0.28 + r() * 0.44), y: S * (0.36 + r() * 0.3), rad: S * (0.13 + r() * 0.13) }));
  for (const b of blobs) {
    const gr = g.createRadialGradient(b.x, b.y - b.rad * 0.3, b.rad * 0.1, b.x, b.y, b.rad);
    gr.addColorStop(0, "rgba(255,255,255,0.95)"); gr.addColorStop(0.55, "rgba(215,215,215,0.75)"); gr.addColorStop(1, "rgba(170,170,170,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.rad, 0, 7); g.fill();
  }
  return toTex(c, true, false);
}

/** steam wisp sprite */
export function wispTex() {
  const S = 128, [c, g] = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  gr.addColorStop(0, "rgba(255,255,255,0.55)"); gr.addColorStop(0.5, "rgba(255,255,255,0.22)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return toTex(c, true, false);
}

/** clock face: opal white with gold/black roman numerals, gilded surround (radius 0.5 of the square) */
export function clockFace() {
  const S = 512, [c, g] = canvas(S, S), m = S / 2;
  g.fillStyle = "#c8a248"; g.fillRect(0, 0, S, S);
  g.fillStyle = "#2a2a3a"; g.beginPath(); g.arc(m, m, S * 0.49, 0, 7); g.fill();
  g.fillStyle = "#f6f0dc"; g.beginPath(); g.arc(m, m, S * 0.44, 0, 7); g.fill();
  g.strokeStyle = "#20202a"; g.lineWidth = 3;
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, r0 = S * (i % 5 ? 0.415 : 0.395); g.beginPath(); g.moveTo(m + Math.sin(a) * r0, m - Math.cos(a) * r0); g.lineTo(m + Math.sin(a) * S * 0.435, m - Math.cos(a) * S * 0.435); g.stroke(); }
  const R = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  g.fillStyle = "#20202a"; g.font = `bold ${S * 0.07}px serif`; g.textAlign = "center"; g.textBaseline = "middle";
  R.forEach((t, i) => { const a = (i / 12) * Math.PI * 2; g.save(); g.translate(m + Math.sin(a) * S * 0.33, m - Math.cos(a) * S * 0.33); g.rotate(a); g.fillText(t, 0, 0); g.restore(); });
  // tracery rings
  g.strokeStyle = "rgba(60,60,80,0.35)"; g.lineWidth = 2; g.beginPath(); g.arc(m, m, S * 0.25, 0, 7); g.stroke(); g.beginPath(); g.arc(m, m, S * 0.12, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(m + Math.sin(a) * S * 0.12, m - Math.cos(a) * S * 0.12); g.lineTo(m + Math.sin(a) * S * 0.25, m - Math.cos(a) * S * 0.25); g.stroke(); }
  // hands: 10:10-ish (12:52 historic). hour + minute
  const hand = (a: number, len: number, w: number) => { g.save(); g.translate(m, m); g.rotate(a); g.fillStyle = "#16161e"; g.beginPath(); g.moveTo(-w, 10); g.lineTo(0, -len); g.lineTo(w, 10); g.fill(); g.restore(); };
  hand((10.2 / 12) * Math.PI * 2, S * 0.22, 10); hand((10 / 60) * Math.PI * 2, S * 0.36, 7);
  g.fillStyle = "#16161e"; g.beginPath(); g.arc(m, m, 10, 0, 7); g.fill();
  return toTex(c, true, false);
}

export const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
/** one calendar page: month name band in red, year, 5x7 day grid with one circled date */
export function calendarPage(month: number, year: number, circle = -1) {
  const W = 256, H = 320, [c, g] = canvas(W, H), r = rngOf(month * 31 + year);
  g.fillStyle = "#f4ecd6"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(120,90,50,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 3); }
  g.fillStyle = "#a8222a"; g.fillRect(0, 0, W, 78);
  g.fillStyle = "#fbf3dc"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `bold ${MONTHS[month].length > 7 ? 30 : 36}px Georgia, serif`; g.fillText(MONTHS[month], W / 2, 32);
  g.font = "bold 24px Georgia, serif"; g.fillText(String(year), W / 2, 62);
  g.fillStyle = "#3a2a28"; g.font = "bold 22px Georgia, serif";
  const first = (month * 3 + year) % 7, days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];
  for (let d = 1; d <= days; d++) {
    const k = d - 1 + first, cx = 22 + (k % 7) * 35, cy = 104 + Math.floor(k / 7) * 42;
    g.fillStyle = k % 7 === 0 ? "#a8222a" : "#3a2a28"; g.fillText(String(d), cx, cy);
    if (d === circle) { g.strokeStyle = "#c0282a"; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, 17, 14, 0.2, 0, 7); g.stroke(); }
  }
  g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  return toTex(c, true, false);
}

/** a tear-off day page: red month band, big day number (for "eighteen days" counting) */
export function dayPage(month: number, day: number, year: number, mark = false) {
  const W = 256, H = 320, [c, g] = canvas(W, H), r = rngOf(month * 31 + day);
  g.fillStyle = "#f4ecd6"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(120,90,50,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 3); }
  g.fillStyle = "#a8222a"; g.fillRect(0, 0, W, 78);
  g.fillStyle = "#fbf3dc"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 36px Georgia, serif"; g.fillText(MONTHS[month], W / 2, 32); g.font = "bold 24px Georgia, serif"; g.fillText(String(year), W / 2, 62);
  g.fillStyle = "#3a2a28"; g.font = "bold 150px Georgia, serif"; g.fillText(String(day), W / 2, 196);
  if (mark) { g.strokeStyle = "#c0282a"; g.lineWidth = 7; g.beginPath(); g.ellipse(W / 2, 196, 96, 82, 0.15, 0, 7); g.stroke(); }
  g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  return toTex(c, true, false);
}

/** the stamped law paper: heading, copperplate lines, a red wax seal + a big red stamp */
export function lawPaper() {
  const W = 512, H = 700, [c, g] = canvas(W, H), r = rngOf(1858);
  g.fillStyle = "#f2e8cc"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(140,100,50,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 3 + r() * 14, 1 + r() * 4); }
  g.fillStyle = "#2a2230"; g.textAlign = "center"; g.font = "bold 30px Georgia, serif"; g.fillText("METROPOLIS MANAGEMENT", W / 2, 70);
  g.fillText("AMENDMENT ACT", W / 2, 108); g.font = "italic 22px Georgia, serif"; g.fillText("Royal Assent, 2nd August 1858", W / 2, 146);
  g.strokeStyle = "#2a2230"; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 166); g.lineTo(W - 60, 166); g.stroke();
  g.strokeStyle = "rgba(40,34,48,0.75)"; g.lineWidth = 2.2;
  for (let y = 200; y < 560; y += 26) { let x = 50 + (y === 200 ? 30 : 0); while (x < W - 60) { const w = 12 + r() * 40; g.beginPath(); g.moveTo(x, y + (r() - 0.5) * 2); g.bezierCurveTo(x + w * 0.3, y - 5, x + w * 0.6, y + 5, x + w, y); g.stroke(); x += w + 8; } }
  // signature
  g.lineWidth = 3; g.beginPath(); g.moveTo(80, 620); g.bezierCurveTo(130, 580, 150, 650, 200, 610); g.bezierCurveTo(230, 590, 250, 640, 280, 615); g.stroke();
  // wax seal
  const sx = 400, sy = 615; const gr = g.createRadialGradient(sx - 8, sy - 8, 4, sx, sy, 42); gr.addColorStop(0, "#e0403a"); gr.addColorStop(1, "#7a1010");
  g.fillStyle = gr; g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, rr = 40 + (i % 2) * 5; g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } g.fill();
  g.strokeStyle = "rgba(255,200,180,0.5)"; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 24, 0, 7); g.stroke();
  // big stamp "APPROVED"
  g.save(); g.translate(W / 2 + 20, 380); g.rotate(-0.22); g.strokeStyle = "rgba(196,30,40,0.85)"; g.lineWidth = 7; g.strokeRect(-150, -42, 300, 84);
  g.fillStyle = "rgba(196,30,40,0.85)"; g.font = "bold 50px Georgia, serif"; g.textBaseline = "middle"; g.fillText("ENACTED", 0, 4); g.restore();
  return toTex(c, true, false);
}

/** generic handwritten paper sheet (for desks, benches) */
export function paperSheet(seed = 3) {
  const W = 128, H = 170, [c, g] = canvas(W, H), r = rngOf(seed);
  g.fillStyle = "#f4ead2"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(40,36,60,0.7)"; g.lineWidth = 1.4;
  for (let y = 18; y < H - 12; y += 9) { let x = 10; while (x < W - 14) { const w = 6 + r() * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + (r() - 0.5) * 1.5); g.stroke(); x += w + 4; } }
  return toTex(c, true, false);
}

/** anatomical chart / map for the study wall */
export function mapChart() {
  const W = 384, H = 288, [c, g] = canvas(W, H), r = rngOf(54);
  g.fillStyle = "#eadcb4"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#5a3a2a"; g.lineWidth = 6; g.strokeRect(6, 6, W - 12, H - 12);
  // a street map with a pump marked (Snow's map nod) and dots
  g.strokeStyle = "rgba(70,50,40,0.8)"; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(20, 30 + i * 30 + r() * 10); g.lineTo(W - 20, 26 + i * 30 + r() * 14); g.stroke(); }
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(30 + i * 55 + r() * 10, 20); g.lineTo(24 + i * 55 + r() * 14, H - 20); g.stroke(); }
  g.fillStyle = "#1a1a1a"; for (let i = 0; i < 90; i++) { const a = r() * 7, d = r() * r() * 110; g.fillRect(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d * 0.8, 5, 3); }
  g.fillStyle = "#b02020"; g.beginPath(); g.arc(W / 2, H / 2, 8, 0, 7); g.fill();
  g.fillStyle = "#3a2a20"; g.font = "bold 18px Georgia, serif"; g.textAlign = "center"; g.fillText("BROAD STREET", W / 2, 24);
  return toTex(c, true, false);
}

/** stained glass / leaded lights: diamond quarries with tinted panes (rgb), used by the gothic windows */
export function leadedGlass() {
  const W = 128, H = 256, [c, g] = canvas(W, H), r = rngOf(8);
  g.fillStyle = "#c8d8e8"; g.fillRect(0, 0, W, H);
  for (let y = -16; y < H + 16; y += 16) for (let x = -16; x < W + 16; x += 16) {
    const k = r(); g.fillStyle = k < 0.08 ? "#e8c070" : k < 0.14 ? "#b04a4a" : `rgb(${190 + r() * 40},${205 + r() * 35},${220 + r() * 30})`;
    g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 8, y); g.lineTo(x, y + 8); g.lineTo(x - 8, y); g.fill();
  }
  g.strokeStyle = "#3a3440"; g.lineWidth = 1.6;
  for (let k = -H; k < W + H; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + H, H); g.stroke(); g.beginPath(); g.moveTo(k, 0); g.lineTo(k - H, H); g.stroke(); }
  return toTex(c, true, true);
}

/** blind gothic panel tracery (tile = 1 m wide x 2 m tall): two cusped lancet panels per tile; returns map + normal.
 *  Luma ~0.8 so it multiplies a vertex colour without darkening much. */
export function traceryTex() {
  const W = 128, H = 256, [c, g] = canvas(W, H), [hc, hg] = canvas(W, H);
  g.fillStyle = "#d0d0d0"; g.fillRect(0, 0, W, H); hg.fillStyle = "#909090"; hg.fillRect(0, 0, W, H);
  const lancet = (ctx: CanvasRenderingContext2D, x0: number, w: number, y0: number, y1: number) => {
    ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0 + w * 0.9);
    ctx.quadraticCurveTo(x0, y0 + w * 0.1, x0 + w / 2, y0); ctx.quadraticCurveTo(x0 + w, y0 + w * 0.1, x0 + w, y0 + w * 0.9); ctx.lineTo(x0 + w, y1); ctx.closePath();
  };
  for (const x0 of [10, 70]) {
    lancet(g, x0, 48, 14, 244); g.fillStyle = "#a8a2a8"; g.fill(); g.strokeStyle = "#5a4a50"; g.lineWidth = 2.5; g.stroke();
    lancet(hg, x0, 48, 14, 244); hg.fillStyle = "#404040"; hg.fill();
    // cusps + a quatrefoil in the head
    g.strokeStyle = "rgba(255,250,240,0.7)"; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + 24, 44, 10, 0, 7); g.stroke();
    g.fillStyle = "#5a4a50"; g.fillRect(x0 + 2, 128, 44, 3); hg.fillStyle = "#909090"; hg.fillRect(x0, 127, 48, 5);
  }
  g.fillStyle = "#f0ece4"; g.fillRect(0, 0, W, 4); g.fillRect(0, 0, 4, H); g.fillStyle = "#6a5a60"; g.fillRect(0, H - 3, W, 3); g.fillRect(W - 3, 0, 3, H);
  return { map: toTex(c), nor: heightToNormal(hc, 3) };
}

/** warehouse / wharf sign boards (atlas of 6 rows) */
export const SIGNS = ["DOULTON & CO.", "PRICE'S CANDLES", "COAL WHARF", "TIMBER WHARF", "LAMBETH LEAD WORKS", "BREWERY"];
export function signAtlas() {
  const W = 512, H = 6 * 64, [c, g] = canvas(W, H);
  const bg = ["#1f3a2a", "#6a1e1e", "#1a1a22", "#2a3a5a", "#3a2a1a", "#5a3a12"];
  SIGNS.forEach((s, i) => { g.fillStyle = bg[i]; g.fillRect(0, i * 64, W, 64); g.strokeStyle = "#e8d8a0"; g.lineWidth = 4; g.strokeRect(6, i * 64 + 6, W - 12, 52);
    g.fillStyle = "#f4e8c0"; g.font = "bold 36px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, W / 2, i * 64 + 34); });
  return toTex(c, true, false);
}

/** a union flag */
export function flagTex() {
  const W = 256, H = 128, [c, g] = canvas(W, H);
  g.fillStyle = "#1f3a8a"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#ffffff"; g.lineWidth = 26; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, H); g.moveTo(W, 0); g.lineTo(0, H); g.stroke();
  g.strokeStyle = "#c8202a"; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, H); g.moveTo(W, 0); g.lineTo(0, H); g.stroke();
  g.fillStyle = "#ffffff"; g.fillRect(W / 2 - 22, 0, 44, H); g.fillRect(0, H / 2 - 22, W, 44);
  g.fillStyle = "#c8202a"; g.fillRect(W / 2 - 13, 0, 26, H); g.fillRect(0, H / 2 - 13, W, 26);
  return toTex(c, true, false);
}

/** leafy canopy mottling (tileable, luma ~0.75) */
export function leafTex() {
  const S = 256, [c, g] = canvas(S, S), r = rngOf(77);
  g.fillStyle = "#c0c0c0"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S, k = r(); g.fillStyle = k < 0.5 ? `rgba(70,70,70,${0.2 + r() * 0.3})` : `rgba(255,255,240,${0.2 + r() * 0.35})`;
    g.beginPath(); g.ellipse(x, y, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 7); g.fill(); }
  return toTex(c, true, true);
}
