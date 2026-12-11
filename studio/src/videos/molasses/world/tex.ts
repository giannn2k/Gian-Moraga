// MOLASSES WORLD: procedural canvas textures (tank plates with rivets + laps, leak streaks, girder rivet strips,
// awning stripes, ledger spines, wallpaper). Thin dark strokes everywhere so the frame carries many small "drawn" lines.
import * as THREE from "three";
import { rngOf } from "../../lastmatch/world/util";

export const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
export const toTex = (c: HTMLCanvasElement, srgb = true, rep = true) => {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
};
/** normal map from a height canvas (luma = height) */
export function heightToNormal(src: HTMLCanvasElement, k = 2) {
  const w = src.width, h = src.height, d = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h); const out = g.createImageData(w, h);
  const H = (x: number, y: number) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); return toTex(c, false);
}

/** one tank plate (tiles 1:1 per plate): rivet rows along every edge, lap shadow at the bottom, a little mottling */
export function tankPlate() {
  const W = 256, H = 224, [c, g] = canvas(W, H), [hc, hg] = canvas(W, H), r = rngOf(5);
  g.fillStyle = "#c8c8c8"; g.fillRect(0, 0, W, H); hg.fillStyle = "#808080"; hg.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "90,80,70" : "235,235,235"},${0.03 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * W, r() * H, 6 + r() * 30, 3 + r() * 14, r() * 3, 0, 7); g.fill(); }
  // lap joints: the plate above overlaps this one -> a dark line + light lip at the top, shadow line at the left seam
  g.fillStyle = "rgba(20,16,14,0.9)"; g.fillRect(0, 0, W, 3); g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, 3, W, 2);
  g.fillStyle = "rgba(20,16,14,0.8)"; g.fillRect(0, 0, 3, H);
  hg.fillStyle = "#303030"; hg.fillRect(0, 0, W, 3); hg.fillRect(0, 0, 3, H); hg.fillStyle = "#b0b0b0"; hg.fillRect(0, 3, W, 8); hg.fillRect(3, 0, 8, H);
  const rivet = (x: number, y: number) => {
    const gr = g.createRadialGradient(x - 1.2, y - 1.2, 0.3, x, y, 3.4); gr.addColorStop(0, "#f2f2f2"); gr.addColorStop(0.6, "#a0a0a0"); gr.addColorStop(1, "#2a2a2a");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill();
    const hg2 = hg.createRadialGradient(x, y, 0, x, y, 3.8); hg2.addColorStop(0, "#ffffff"); hg2.addColorStop(1, "#808080"); hg.fillStyle = hg2; hg.beginPath(); hg.arc(x, y, 3.8, 0, 7); hg.fill();
  };
  for (let x = 6; x < W; x += 11) { rivet(x, 10); rivet(x + 5, 19); rivet(x, H - 8); }
  for (let y = 26; y < H - 12; y += 11) { rivet(10, y); rivet(W - 8, y); }
  return { map: toTex(c), nor: heightToNormal(hc, 3) };
}

/** leak streaks over the whole cylinder (u around, v up): dark glossy runs from seams, drying lighter at the tips.
 *  r = streak strength (0..1), g = wet/gloss, b = paint-drip lighter edge */
export function leakStreaks(courses: number, cols: number) {
  const W = 2048, H = 512, [c, g] = canvas(W, H), r = rngOf(77);
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const streak = (x: number, y0: number, len: number, w: number, k: number) => {
    let xx = x;
    for (let y = y0; y < Math.min(H, y0 + len); y += 1) {
      const t = (y - y0) / len, ww = w * (1 - t * 0.6) * (0.8 + 0.4 * Math.sin(y * 0.3 + x));
      xx += (r() - 0.5) * 0.4;
      g.fillStyle = `rgba(${Math.round(255 * k * (1 - t * 0.5))},${Math.round(255 * k * (1 - t))},${Math.round(120 * t)},1)`;
      g.fillRect(xx - ww / 2, y, ww, 1.2);
    }
    // drop bulb at the end
    g.fillStyle = `rgba(${Math.round(200 * k)},${Math.round(90 * k)},40,1)`; g.beginPath(); g.ellipse(xx, Math.min(H - 2, y0 + len), w * 0.6, w * 0.9, 0, 0, 7); g.fill();
  };
  const cw = W / cols, ch = H / courses;
  // canvas y=0 is the TOP of the tank (flipY): streaks run downward = +y
  for (let s = 1; s < courses; s++) for (let i = 0; i < cols; i++) {
    const n = r() < 0.7 ? 1 + Math.floor(r() * 5) : 0;
    for (let k = 0; k < n; k++) streak(i * cw + r() * cw, s * ch + 2, 30 + r() * 300, 2 + r() * 5, 0.6 + r() * 0.4);
  }
  for (let i = 0; i < cols; i++) if (r() < 0.6) streak(i * cw + 1, r() * H * 0.5, 40 + r() * 260, 2 + r() * 3, 0.6 + r() * 0.4);
  return toTex(c, false, true);
}

/** El girder: rivet rows at the flange lines (tiles 1 m along x, 1.5 m tall = girder depth) */
export function girderRivets() {
  const W = 128, H = 192, [c, g] = canvas(W, H), [hc, hg] = canvas(W, H);
  g.fillStyle = "#bdbdbd"; g.fillRect(0, 0, W, H); hg.fillStyle = "#808080"; hg.fillRect(0, 0, W, H);
  const rivet = (x: number, y: number) => { g.fillStyle = "#e8e8e8"; g.beginPath(); g.arc(x - 0.6, y - 0.6, 2.4, 0, 7); g.fill(); g.fillStyle = "#3a3a3a"; g.beginPath(); g.arc(x + 0.8, y + 0.8, 1.6, 0, 7); g.fill();
    hg.fillStyle = "#e0e0e0"; hg.beginPath(); hg.arc(x, y, 3, 0, 7); hg.fill(); };
  for (let x = 4; x < W; x += 10.67) { rivet(x, 8); rivet(x, 18); rivet(x, H - 8); rivet(x, H - 18); }
  g.fillStyle = "rgba(30,30,30,0.85)"; g.fillRect(0, 26, W, 2); g.fillRect(0, H - 28, W, 2);
  for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(90,60,40,${0.05 + (i % 3) * 0.03})`; g.fillRect((i * 37) % W, 30 + ((i * 53) % 120), 2 + (i % 4), 20 + (i % 5) * 12); }
  return { map: toTex(c), nor: heightToNormal(hc, 2.5) };
}

/** striped awning canvas, u across (1 unit = 1 m), v down */
export function stripes() {
  const [c, g] = canvas(64, 16);
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 64, 16); g.fillStyle = "#3a3a3a"; g.fillRect(0, 0, 32, 16);
  g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(31, 0, 2, 16); g.fillRect(63, 0, 1, 16);
  const t = toTex(c, true); t.magFilter = THREE.LinearFilter; return t;
}

/** a shelf of ledger / book spines (colourful, gold bands) */
export function spines(seed = 9) {
  const W = 512, H = 128, [c, g] = canvas(W, H), r = rngOf(seed);
  const cols = ["#7a1f1f", "#1f3f6a", "#2f5a2a", "#5a3a1a", "#2a2a2a", "#8a5a1a", "#4a1f4a"];
  let x = 0;
  while (x < W) {
    const w = 10 + r() * 16, h = H * (0.75 + r() * 0.25);
    g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, H - h, w - 1, h);
    g.fillStyle = "rgba(230,190,90,0.9)"; g.fillRect(x + 1, H - h + 8, w - 3, 2); g.fillRect(x + 1, H - 14, w - 3, 2);
    g.fillStyle = "rgba(240,220,170,0.75)"; g.fillRect(x + 3, H - h + 18, w - 7, 6);
    g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(x + w - 1, H - h, 1, h);
    x += w;
  }
  return toTex(c, true, true);
}

/** kitchen wallpaper: cream with small sprigs and stripes */
export function wallpaper() {
  const [c, g] = canvas(256, 256), r = rngOf(12);
  g.fillStyle = "#e9d9b0"; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) { g.fillStyle = "rgba(160,90,60,0.25)"; g.fillRect(x, 0, 3, 256); g.fillStyle = "rgba(90,120,80,0.2)"; g.fillRect(x + 14, 0, 1, 256); }
  for (let i = 0; i < 40; i++) { const x = (i % 8) * 32 + 16 + (r() - 0.5) * 4, y = Math.floor(i / 8) * 52 + 26; g.fillStyle = "#b5553a"; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    g.strokeStyle = "#5d7a4a"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 3); g.quadraticCurveTo(x + 5, y + 10, x + 2, y + 16); g.stroke(); }
  return toTex(c, true, true);
}
