// STINK WORLD: procedural props shared by the sets (Victorian lamp posts, plane trees, wheelbarrows, brick stacks,
// a skull, a gavel, books, sheets of paper).
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { T, box, cyl } from "./geo";

/** Embankment-style cast-iron lamp post (base, fluted column, crossbar, lantern). Glass goes to `glass` bucket. */
export function lampPost(B: Buckets, x: number, y: number, z: number, h = 4.2, col = "#2a3a34") {
  B.add("iron", cyl(0.32, 0.4, 0.5, 8), T(x, y + 0.25, z), col);
  B.add("iron", cyl(0.2, 0.3, 0.6, 8), T(x, y + 0.8, z), col);
  B.add("iron", cyl(0.09, 0.13, h - 1.6, 10), T(x, y + 1.1 + (h - 1.6) / 2, z), col);
  B.add("iron", cyl(0.17, 0.12, 0.18, 8), T(x, y + h - 0.45, z), col);
  B.add("iron", box(0.7, 0.05, 0.05), T(x, y + h - 0.55, z), col);
  B.add("iron", cyl(0.07, 0.16, 0.18, 6), T(x, y + h - 0.32, z), col);
  B.add("lampGlass", cyl(0.2, 0.13, 0.55, 6), T(x, y + h, z), "#ffffff");
  B.add("iron", cyl(0.03, 0.27, 0.22, 6), T(x, y + h + 0.38, z), col);
  B.add("iron", new THREE.SphereGeometry(0.06, 6, 4), T(x, y + h + 0.54, z), "#c8a040");
}

/** a cartoon plane tree: trunk + clustered lumpy foliage blobs (vertex coloured, darker underneath) */
export function tree(B: Buckets, x: number, y: number, z: number, seed: number, s = 1) {
  const r = rngOf(seed);
  B.add("bark", cyl(0.16 * s, 0.26 * s, 3.4 * s, 8), T(x, y + 1.7 * s, z, 0, 0, (r() - 0.5) * 0.06), "#8a7a68");
  for (const [a, l] of [[0.6, 1.2], [2.6, 1.0], [4.4, 1.1]]) B.add("bark", cyl(0.06 * s, 0.11 * s, l * s, 6), T(x + Math.cos(a) * 0.35 * s, y + (3.2 + l * 0.3) * s, z + Math.sin(a) * 0.35 * s, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5), "#8a7a68");
  const n = 7 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = (0.4 + r() * 1.3) * s, yy = y + (3.6 + r() * 2.4) * s, rad = (0.9 + r() * 0.8) * s;
    const g = new THREE.IcosahedronGeometry(rad, 1); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(p, k); const f = 1 + 0.16 * Math.sin(v.x * 5 + seed) * Math.cos(v.z * 4 + i); p.setXYZ(k, v.x * f, v.y * f * 0.85, v.z * f); }
    g.computeVertexNormals();
    const c = new THREE.Color().setHSL(0.24 + r() * 0.06, 0.5 + r() * 0.15, 0.3 + r() * 0.08);
    B.add("leaf", g, T(x + Math.cos(a) * d, yy, z + Math.sin(a) * d), c);
  }
}

/** a wooden wheelbarrow (local +x = handles), optional load colour (mud / bricks) */
export function wheelbarrow(B: Buckets, x: number, y: number, z: number, yaw: number, load?: string) {
  const M = T(x, y, z, 0, yaw), at = (lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0) => M.clone().multiply(T(lx, ly, lz, rx, ry, rz));
  B.add("wood", box(0.9, 0.05, 0.6), at(0, 0.45, 0), "#a07a50", 0.7);
  B.add("wood", box(0.9, 0.3, 0.04), at(0, 0.6, 0.3, 0.2), "#a07a50", 0.7); B.add("wood", box(0.9, 0.3, 0.04), at(0, 0.6, -0.3, -0.2), "#a07a50", 0.7);
  B.add("wood", box(0.04, 0.3, 0.6), at(-0.47, 0.6, 0, 0, 0, -0.35), "#a07a50", 0.7);
  for (const s of [-1, 1]) { B.add("wood", box(1.7, 0.05, 0.05), at(0.2, 0.42, s * 0.25, 0, 0, 0.08), "#7a5a3a", 0.7); B.add("wood", box(0.05, 0.4, 0.05), at(0.45, 0.2, s * 0.25), "#7a5a3a", 0.7); }
  B.add("iron", new THREE.TorusGeometry(0.2, 0.04, 6, 14), at(-0.65, 0.22, 0), "#3a3036"); B.add("iron", cyl(0.06, 0.06, 0.52, 6), at(-0.65, 0.22, 0, Math.PI / 2), "#5a4a40");
  if (load) B.add("mud", new THREE.SphereGeometry(0.4, 8, 6), M.clone().multiply(T(0, 0.58, 0, 0, 0, 0, [1.1, 0.35, 0.68])), load);
}

/** a pallet stack of bricks: rows of bricks (one box per row, brick texture gives the joints), crossed per layer */
export function brickStack(B: Buckets, x: number, y: number, z: number, yaw: number, rows = 6, seed = 1) {
  const r = rngOf(seed), M = T(x, y, z, 0, yaw);
  B.add("wood", box(1.0, 0.12, 1.0), M.clone().multiply(T(0, 0.06, 0)), "#9a7a58", 0.7);
  for (let k = 0; k < rows; k++) for (let j = 0; j < 8; j++) {
    if (k === rows - 1 && r() < 0.35) continue;
    const c = new THREE.Color().setHSL(0.025 + r() * 0.02, 0.5, 0.42 + r() * 0.08), off = -0.385 + j * 0.11;
    B.add("brick", box(k % 2 ? 0.1 : 0.88, 0.07, k % 2 ? 0.88 : 0.1), M.clone().multiply(T(k % 2 ? off : 0, 0.16 + k * 0.075, k % 2 ? 0 : off)), c, 0.22);
  }
}

/** a stylised skull (cranium, cheekbones, jaw, dark sockets) ~0.2 m tall, base at y=0 */
export function skull(B: Buckets, x: number, y: number, z: number, yaw: number) {
  const M = T(x, y, z, 0, yaw), at = (a: number, b: number, c: number, s: [number, number, number]) => M.clone().multiply(T(a, b, c, 0, 0, 0, s));
  B.add("bone", new THREE.SphereGeometry(0.1, 16, 12), at(0, 0.13, -0.01, [0.95, 0.9, 1.12]), "#efe4c8");
  B.add("bone", new THREE.SphereGeometry(0.07, 12, 8), at(0, 0.06, 0.05, [1.1, 0.8, 0.9]), "#e8dcbe");
  B.add("bone", box(0.11, 0.035, 0.08), at(0, 0.015, 0.06, [1, 1, 1]), "#e4d6b6");
  for (let i = -2; i <= 2; i++) B.add("bone", box(0.016, 0.02, 0.012), at(i * 0.019, 0.04, 0.1, [1, 1, 1]), "#fff8e8");
  for (const s of [-1, 1]) B.add("dark", new THREE.SphereGeometry(0.028, 10, 8), at(s * 0.036, 0.11, 0.085, [1, 1.05, 0.6]), "#2a1c22");
  B.add("dark", new THREE.SphereGeometry(0.014, 8, 6), at(0, 0.07, 0.1, [1, 1.3, 0.6]), "#2a1c22");
}

/** a row of books (spine texture strip), local x along the shelf */
export function bookRow(B: Buckets, x: number, y: number, z: number, yaw: number, len: number, seed: number) {
  const r = rngOf(seed); let u = -len / 2;
  const cols = ["#8a2a2a", "#2a4a7a", "#3a6a3a", "#6a4a22", "#2a2a2a", "#9a6a22", "#5a2a5a", "#a84a2a"];
  while (u < len / 2 - 0.03) {
    const w = 0.025 + r() * 0.035, h = 0.2 + r() * 0.1, d = 0.16 + r() * 0.06, lean = r() < 0.1 ? 0.15 : 0;
    B.add("book", box(w, h, d), T(x, y, z, 0, yaw).multiply(T(u + w / 2, h / 2, 0, 0, 0, lean)), cols[Math.floor(r() * cols.length)], 0.12);
    u += w + 0.002;
  }
}

/** gavel (head along x) with its sound block; returns {head group, block mesh geometry added to B} */
export function gavel(mat: THREE.Material) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(cyl(0.04, 0.04, 0.15, 14), mat); head.rotation.z = Math.PI / 2; g.add(head);
  for (const s of [-1, 1]) { const band = new THREE.Mesh(cyl(0.043, 0.043, 0.012, 14), mat); band.rotation.z = Math.PI / 2; band.position.x = s * 0.05; g.add(band); }
  const handle = new THREE.Mesh(cyl(0.012, 0.016, 0.26, 8), mat); handle.position.set(0, 0, 0.14); handle.rotation.x = Math.PI / 2; g.add(handle);
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
