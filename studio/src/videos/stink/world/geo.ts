// STINK WORLD: geometry helpers (gothic arches, profile extrusions, curve sweeps, simple procedural props).
import * as THREE from "three";

export const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) => {
  const sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sc);
};
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r0: number, r1: number, h: number, n = 12, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open);

/** pointed (gothic) arch curve from the left springing point over the apex to the right one. k = radius / span
 *  (1 = equilateral, >1 lancet, 0.5 = round). Points in (x, y), springing at y = spring, span w centred on x = 0. */
export function archCurve(w: number, spring: number, k = 1, n = 12): THREE.Vector2[] {
  const r = Math.max(k * w, w / 2), cx = r - w / 2, apexH = Math.sqrt(Math.max(0, r * r - cx * cx));
  const a0 = Math.atan2(apexH, -cx); // angle on the right-centred circle at the apex
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI + (a0 - Math.PI) * (i / n); pts.push(new THREE.Vector2(cx + r * Math.cos(a), spring + r * Math.sin(a))); }
  for (let i = n - 1; i >= 0; i--) { const p = pts[i]; pts.push(new THREE.Vector2(-p.x, p.y)); }
  return pts;
}
export const archApex = (w: number, k = 1) => { const r = Math.max(k * w, w / 2), cx = r - w / 2; return Math.sqrt(Math.max(0, r * r - cx * cx)); };

/** closed arch-headed opening (bottom at y0) as a Shape or Path */
export function archShape(w: number, y0: number, spring: number, k = 1, hole = false): THREE.Shape | THREE.Path {
  const s = hole ? new THREE.Path() : new THREE.Shape();
  s.moveTo(-w / 2, y0); s.lineTo(-w / 2, spring);
  for (const p of archCurve(w, spring, k, 10).slice(1)) s.lineTo(p.x, p.y);
  s.lineTo(w / 2, y0); s.lineTo(-w / 2, y0);
  return s;
}

/** wall panel (in local x-y, extruded along +z by `depth`) with arch-headed holes. holes: [cx, w, y0, spring, k] */
export function wallWithHoles(w: number, h: number, depth: number, holes: [number, number, number, number, number][]) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const [cx, hw, y0, sp, k] of holes) {
    const p = new THREE.Path(); p.moveTo(cx - hw / 2, y0); p.lineTo(cx + hw / 2, y0);
    const c = archCurve(hw, sp, k, 8); for (let i = c.length - 1; i >= 0; i--) p.lineTo(cx + c[i].x, c[i].y);
    p.lineTo(cx - hw / 2, y0); s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  return g;
}

/** arch ring (rib / surround) of thickness t across the arch and depth d, as an extrusion */
export function archRing(w: number, spring: number, k: number, t: number, d: number, y0 = 0) {
  const outer = archCurve(w + 2 * t, spring, (Math.max(k * w, w / 2) + t) / (w + 2 * t), 12), inner = archCurve(w, spring, k, 12);
  const s = new THREE.Shape(); s.moveTo(-w / 2 - t, y0);
  for (const p of outer) s.lineTo(p.x, p.y);
  s.lineTo(w / 2 + t, y0); s.lineTo(w / 2, y0);
  for (let i = inner.length - 1; i >= 0; i--) s.lineTo(inner[i].x, inner[i].y);
  s.lineTo(-w / 2, y0); s.lineTo(-w / 2 - t, y0);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 });
}

/** extrude an open 2D profile (x, y) straight along z (z0..z1): UV u = arc length / uvs, v = z / uvs. Normals face the
 *  left of the walking direction (flip with `flip`). */
export function extrudeProfileZ(profile: THREE.Vector2[], z0: number, z1: number, segZ = 1, uvs = 1, flip = false) {
  const n = profile.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const L: number[] = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + profile[i].distanceTo(profile[i - 1]));
  for (let j = 0; j <= segZ; j++) { const z = z0 + (z1 - z0) * (j / segZ); for (let i = 0; i < n; i++) { pos.push(profile[i].x, profile[i].y, z); uv.push(L[i] / uvs, z / uvs); } }
  for (let j = 0; j < segZ; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** sweep a cross-section along a 3D polyline/curve. section(u) returns points (a, b): a along the side vector, b along
 *  the up-ish normal. UV u = section arc length / uvs, v = path length / uvs. */
export function sweep(curve: THREE.Curve<THREE.Vector3>, steps: number, section: (u: number) => THREE.Vector2[], uvs = 1, flip = false) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let m = 0, len = 0, prev: THREE.Vector3 | null = null;
  const up = new THREE.Vector3(0, 1, 0);
  for (let j = 0; j <= steps; j++) {
    const u = j / steps, P = curve.getPoint(u), Tn = curve.getTangent(u).normalize();
    if (prev) len += P.distanceTo(prev); prev = P;
    const side = new THREE.Vector3().crossVectors(Tn, up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    const nrm = new THREE.Vector3().crossVectors(side, Tn).normalize();
    const sec = section(u); m = sec.length; let sl = 0;
    for (let i = 0; i < m; i++) { if (i) sl += sec[i].distanceTo(sec[i - 1]); const q = P.clone().addScaledVector(side, sec[i].x).addScaledVector(nrm, sec[i].y); pos.push(q.x, q.y, q.z); uv.push(sl / uvs, len / uvs); }
  }
  for (let j = 0; j < steps; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i, b = a + 1, c = a + m, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** half / partial circle section (angles in radians, 0 = +side, PI/2 = up) */
export const arcSection = (r: number, a0: number, a1: number, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i / n); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });

/** square pyramid (spire/pinnacle cap), base w at y = 0, apex at h */
export const pyramid = (w: number, h: number) => new THREE.ConeGeometry(w * 0.7071, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0);

/** quick fake AO: darken vertex colours toward the bottom of a geometry (y below `y0 + h`) */
export function aoBottom(g: THREE.BufferGeometry, y0: number, h: number, k = 0.45) {
  const p = g.attributes.position, c = g.attributes.color as THREE.BufferAttribute | undefined; if (!c) return g;
  for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / h)); const f = 1 - k * (1 - t) * (1 - t); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); }
  c.needsUpdate = true; return g;
}
