// WORLD: small shared helpers (seeded rng, noise, geometry utils). Everything deterministic.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** mulberry32 seeded rng in [0,1) */
export const rngOf = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** value noise 0..1 */
export const vnoise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
};
export const fbm = (x: number, y: number, oct = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x, y); n += a; x *= 2.03; y *= 2.03; a *= 0.5; } return s / n; };

/** Box-project UVs in world metres (for meshes already placed in world coords): side faces use (x|z, y), tops use (x, z). */
export function boxUV(g: THREE.BufferGeometry, scale = 1, ox = 0, oy = 0) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i) * Math.sign(n.getX(i) || 1); v = p.getY(i); }
    else { u = -p.getX(i) * Math.sign(n.getZ(i) || 1); v = p.getY(i); }
    uv[i * 2] = (u + ox) / scale; uv[i * 2 + 1] = (v + oy) / scale;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
/** paint a whole geometry one vertex colour */
export function tint(g: THREE.BufferGeometry, c: THREE.ColorRepresentation) {
  const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
/** non-indexed clone with position/normal/uv/color only (so different primitives merge) */
export function norm(g: THREE.BufferGeometry) {
  const h = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(h.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) h.deleteAttribute(k);
  if (!h.attributes.uv) h.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(h.attributes.position.count * 2), 2));
  if (!h.attributes.color) tint(h, "#ffffff");
  return h;
}
/** a geometry bucket per material key; `add` takes a geometry in local space plus a matrix */
export class Buckets {
  parts: Record<string, THREE.BufferGeometry[]> = {};
  add(key: string, g: THREE.BufferGeometry, m?: THREE.Matrix4, color?: THREE.ColorRepresentation, uvScale?: number) {
    let h = g.clone();
    if (m) h.applyMatrix4(m);
    h = norm(h);
    if (uvScale) boxUV(h, uvScale);
    if (color !== undefined) tint(h, color);
    (this.parts[key] ??= []).push(h);
  }
  build(mats: Record<string, THREE.Material>, parent: THREE.Object3D, cast = true) {
    const out: Record<string, THREE.Mesh> = {};
    for (const [k, list] of Object.entries(this.parts)) {
      if (!list.length) continue;
      const g = mergeGeometries(list, false); if (!g) continue;
      const mesh = new THREE.Mesh(g, mats[k]); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.name = k;
      parent.add(mesh); out[k] = mesh;
    }
    return out;
  }
}
export const M4 = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: number | [number, number, number] = 1) => {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ"));
  const sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return m.compose(new THREE.Vector3(x, y, z), q, sc);
};
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** set cast/receive on a subtree */
export const shadowAll = (o: THREE.Object3D, cast = true, recv = true) => o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } });
