// WORLD: procedural painted canvas textures (roof tiles, tower stone, boat hulls, grass blades, nets, smoke).
// "Drawn" detail: thin dark tinted strokes (seams, grain, mortar) so the frame carries many small lines like the ref.
import * as THREE from "three";
import { rngOf } from "./util";

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const toTex = (c: HTMLCanvasElement, srgb = true, rep = true) => {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
};
/** normal map from a height canvas (luma = height) */
function heightToNormal(src: HTMLCanvasElement, k = 2) {
  const w = src.width, h = src.height, d = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h); const out = g.createImageData(w, h);
  const H = (x: number, y: number) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); return toTex(c, false);
}

/** clay/slate roof tiles: 1 texture unit = 2 m. Light neutral base so vertex colour tints it. */
export function roofTiles() {
  const N = 512, [c, g] = canvas(N, N), [hc, hg] = canvas(N, N), r = rngOf(11);
  g.fillStyle = "#d8d2c8"; g.fillRect(0, 0, N, N); hg.fillStyle = "#808080"; hg.fillRect(0, 0, N, N);
  const rows = 16, rh = N / rows, tw = 32;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * tw / 2;
    for (let i = -1; i < N / tw + 1; i++) {
      const x = i * tw + off, y = j * rh, v = 0.82 + r() * 0.3;
      g.fillStyle = `rgb(${200 * v},${192 * v},${182 * v})`; g.fillRect(x + 1, y + 1, tw - 2, rh - 1);
      const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(30,20,30,0.35)");
      g.fillStyle = gr; g.fillRect(x + 1, y + 1, tw - 2, rh - 1);
      const hgr = hg.createLinearGradient(0, y, 0, y + rh); hgr.addColorStop(0, "#606060"); hgr.addColorStop(1, "#c0c0c0"); hg.fillStyle = hgr; hg.fillRect(x + 1, y + 1, tw - 2, rh - 1);
      if (r() < 0.25) { g.fillStyle = `rgba(60,70,40,${0.15 + r() * 0.2})`; g.beginPath(); g.ellipse(x + r() * tw, y + r() * rh, 4 + r() * 8, 2 + r() * 4, 0, 0, 7); g.fill(); }
    }
    g.fillStyle = "rgba(25,18,24,0.85)"; g.fillRect(0, j * rh + rh - 2, N, 2); hg.fillStyle = "#000"; hg.fillRect(0, j * rh + rh - 2, N, 2);
    for (let i = -1; i < N / tw + 1; i++) { g.fillStyle = "rgba(25,18,24,0.6)"; g.fillRect(i * tw + off, j * rh, 1.5, rh); }
  }
  return { map: toTex(c), nor: heightToNormal(hc, 3) };
}

/** tower stone: 1024 x 2048 covers the circumference x the 22 m height. painted = white with red bands */
export function towerStone(painted: boolean, height = 22) {
  const W = 1024, Hh = 2048, [c, g] = canvas(W, Hh), [hc, hg] = canvas(W, Hh), r = rngOf(painted ? 21 : 22);
  const pxm = Hh / height, course = 0.42 * pxm, block = 0.75 * pxm;
  hg.fillStyle = "#909090"; hg.fillRect(0, 0, W, Hh);
  const band = (yM: number) => painted && [[3.2, 6.2], [10.6, 13.6], [18.0, 21.2]].some(([a, b]) => yM >= a && yM < b);
  for (let y = 0, row = 0; y < Hh; y += course, row++) {
    const yM = height - (y + course / 2) / pxm, red = band(yM), off = (row % 2) * block / 2;
    for (let x = -block; x < W + block; x += block) {
      const v = 0.88 + r() * 0.14, xx = x + off;
      if (painted) g.fillStyle = red ? `rgb(${176 * v},${40 * v},${38 * v})` : `rgb(${236 * v},${230 * v},${218 * v})`;
      else g.fillStyle = `rgb(${190 * v},${180 * v},${160 * v})`;
      g.fillRect(xx, y, block, course);
      hg.fillStyle = `rgb(${150 + r() * 40},${150},${150})`; hg.fillRect(xx + 2, y + 2, block - 4, course - 4);
      if (r() < 0.35) { g.fillStyle = `rgba(80,60,50,${0.05 + r() * 0.08})`; g.fillRect(xx + r() * block, y + r() * course, 6 + r() * 30, 3 + r() * 8); }
    }
    g.fillStyle = painted ? (red ? "rgba(70,10,15,0.75)" : "rgba(120,110,100,0.7)") : "rgba(70,60,52,0.85)"; g.fillRect(0, y, W, 2.5);
    hg.fillStyle = "#202020"; hg.fillRect(0, y, W, 3);
    for (let x = -block; x < W + block; x += block) { g.fillRect(x + off, y, 2.5, course); hg.fillRect(x + off, y, 3, course); }
  }
  // weather: rain streaks and rust/stain under the window line
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(50,40,45,${0.03 + r() * 0.06})`; g.fillRect(r() * W, r() * Hh, 1 + r() * 3, 40 + r() * 260); }
  return { map: toTex(c), nor: heightToNormal(hc, 2.5) };
}

/** boat hull paint: u along the length, v keel (0) -> gunwale (1); strakes as seams */
export function hullPaint(top: string, side: string, bottom: string, stripe: string, seed: number) {
  const W = 1024, Hh = 256, [c, g] = canvas(W, Hh), r = rngOf(seed);
  const bands: [number, number, string][] = [[0, 0.3, bottom], [0.3, 0.36, stripe], [0.36, 0.86, side], [0.86, 1, top]];
  for (const [a, b, col] of bands) { g.fillStyle = col; g.fillRect(0, Hh - b * Hh, W, (b - a) * Hh); }
  const strakes = 9;
  for (let s = 1; s < strakes; s++) { const y = Hh - (s / strakes) * Hh; g.fillStyle = "rgba(20,14,18,0.7)"; g.fillRect(0, y, W, 2); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(0, y + 2, W, 2); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(30,20,20,${0.04 + r() * 0.08})`; g.fillRect(r() * W, r() * Hh, 20 + r() * 120, 1); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,250,240,${0.05 + r() * 0.08})`; g.fillRect(r() * W, r() * Hh, 4 + r() * 30, 2 + r() * 5); }
  return toTex(c, true, false);
}

/** grass tuft card: dark-edged blades on transparent */
export function grassBlades() {
  const N = 256, [c, g] = canvas(N, N), r = rngOf(31);
  for (let i = 0; i < 46; i++) {
    const x = 20 + r() * (N - 40), h = 120 + r() * 130, lean = (r() - 0.5) * 70, w = 4 + r() * 5, v = r();
    g.beginPath(); g.moveTo(x - w, N); g.quadraticCurveTo(x + lean * 0.3, N - h * 0.6, x + lean, N - h); g.quadraticCurveTo(x + lean * 0.3 + w * 0.3, N - h * 0.6, x + w, N); g.closePath();
    g.fillStyle = `rgb(${70 + v * 60},${110 + v * 70},${40 + v * 30})`; g.fill();
    g.lineWidth = 1.6; g.strokeStyle = "rgba(20,35,18,0.9)"; g.stroke();
  }
  return toTex(c, true, false);
}

/** fishing net: diamond mesh with knots, alpha */
export function netTex() {
  const N = 256, [c, g] = canvas(N, N);
  g.strokeStyle = "rgba(92,74,48,1)"; g.lineWidth = 2.2; const s = 16;
  for (let i = -N; i < 2 * N; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + N, N); g.stroke(); g.beginPath(); g.moveTo(i, N); g.lineTo(i + N, 0); g.stroke(); }
  return toTex(c, true, true);
}

/** soft puff for steam / smoke cards */
export function puffTex() {
  const N = 128, [c, g] = canvas(N, N), r = rngOf(41);
  for (let i = 0; i < 14; i++) {
    const x = 34 + r() * 60, y = 34 + r() * 60, rad = 18 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  }
  return toTex(c, true, false);
}

/** a painted board for the sign-up table / harbour notices (our own text) */
export function noticeTex() {
  const [c, g] = canvas(256, 320);
  g.fillStyle = "#efe3c4"; g.fillRect(0, 0, 256, 320); g.strokeStyle = "#3a2a20"; g.lineWidth = 6; g.strokeRect(6, 6, 244, 308);
  g.fillStyle = "#2a1c18"; g.font = "bold 34px serif"; g.textAlign = "center"; g.fillText("KEEPER", 128, 62); g.font = "bold 22px serif"; g.fillText("WANTED", 128, 94);
  g.fillStyle = "#8a2a22"; g.fillRect(40, 110, 176, 4);
  g.fillStyle = "#3a2a20"; for (let i = 0; i < 8; i++) g.fillRect(36, 136 + i * 20, 120 + ((i * 37) % 60), 3);
  return toTex(c, true, false);
}
