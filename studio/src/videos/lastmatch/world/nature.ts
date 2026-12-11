// WORLD: stylised trees (dark clumped crowns with lit tops, like the ref's tree silhouettes) and dry-stone field walls on
// the hills. Instanced / merged, deterministic.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WorldKit } from "./assets";
import { textured } from "./mats";
import { GRAVES, H, TOWER } from "./terrain";
import { norm, rngOf, tint } from "./util";

export function buildNature(kit: WorldKit, root: THREE.Object3D) {
  const r = rngOf(808);
  // crown: 5 noisy blobs, vertex colours dark below / lighter on top
  const blobs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const n = 0.86 + 0.22 * Math.sin(p.getX(k) * 4.1 + i) * Math.cos(p.getZ(k) * 3.7 + i * 2); p.setXYZ(k, p.getX(k) * n, p.getY(k) * n, p.getZ(k) * n); }
    const a = (i / 6) * Math.PI * 2, rad = i === 0 ? 0 : 0.85, s = i === 0 ? 1.25 : 0.85 + r() * 0.25;
    g.scale(s, s * 0.9, s); g.translate(Math.cos(a) * rad, (i === 0 ? 1.0 : 0.25 + r() * 0.6), Math.sin(a) * rad);
    blobs.push(norm(g));
  }
  const crown = mergeGeometries(blobs, false)!; crown.computeVertexNormals();
  const cp = crown.attributes.position, cc = new Float32Array(cp.count * 3);
  for (let k = 0; k < cp.count; k++) { const t = THREE.MathUtils.clamp((cp.getY(k) + 0.6) / 2.6, 0, 1); cc[k * 3] = 0.16 + 0.22 * t; cc[k * 3 + 1] = 0.3 + 0.32 * t; cc[k * 3 + 2] = 0.14 + 0.1 * t; }
  crown.setAttribute("color", new THREE.BufferAttribute(cc, 3));
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 2.4, 6); trunk.translate(0, 1.2, 0);
  const spots: [number, number, number][] = [];
  const ok = (x: number, z: number) => {
    if (Math.hypot(x - TOWER.x, z - TOWER.z) < 16 || Math.hypot(x - GRAVES.x, z - GRAVES.z) < 9) return false;
    if (x > -30 && x < 28 && z > 12 && z < 62) return false; // the town
    if (x > -40 && x < -28 && z > -30 && z < 14) return false; // harbour cliff edge
    return H(x, z) > 2.5;
  };
  for (let i = 0; i < 900 && spots.length < 260; i++) {
    // clumps: pick a centre, a few trees round it
    const cx = -140 + r() * 260, cz = -40 + r() * 170;
    if (!ok(cx, cz)) continue;
    const n = 2 + Math.floor(r() * 5);
    for (let j = 0; j < n; j++) { const x = cx + (r() - 0.5) * 9, z = cz + (r() - 0.5) * 9; if (ok(x, z)) spots.push([x, z, 0.8 + r() * 0.9]); }
  }
  // a few trees inside the town gardens
  for (const [x, z] of [[-20, 33], [6, 42], [21, 30], [-8, 51], [16, 52], [-26, 42], [27, 46]]) spots.push([x, z, 0.8]);
  const crownM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: kit.tex.aerial_grass_rock.map, color: "#9fc08a" });
  const trunkM = textured(kit, "wood_planks_dirt", { color: "#6a4a34" });
  const ci = new THREE.InstancedMesh(crown, crownM, spots.length), ti = new THREE.InstancedMesh(trunk, trunkM, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  spots.forEach(([x, z, s], i) => {
    const y = H(x, z) - 0.2, yaw = r() * 6.28;
    q.setFromEuler(new THREE.Euler(0, yaw, 0));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.9 + r() * 0.5), s)); ti.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(x, y + 2.2 * s, z), q, new THREE.Vector3(s * 1.3, s * (1.2 + r() * 0.5), s * 1.3)); ci.setMatrixAt(i, m);
  });
  ci.castShadow = ti.castShadow = true; ci.receiveShadow = true;
  root.add(ci, ti);
  // dry-stone field walls along gentle curves on the hills
  const walls: THREE.BufferGeometry[] = [];
  for (let w = 0; w < 14; w++) {
    let x = -90 + r() * 180, z = 60 + r() * 70; const dir = r() * Math.PI;
    if (w < 4) { x = -110 + r() * 50; z = -5 + r() * 40; }
    for (let k = 0; k < 18; k++) {
      const a = dir + Math.sin(k * 0.3 + w) * 0.3, nx = x + Math.cos(a) * 3, nz = z + Math.sin(a) * 3;
      const y0 = H(x, z), y1 = H(nx, nz);
      if (y0 > 1.5 && !(x > -30 && x < 28 && z > 12 && z < 62)) {
        const b = new THREE.BoxGeometry(3.1, 0.9, 0.55); b.rotateZ(Math.atan2(y1 - y0, 3)); b.rotateY(-a); b.translate((x + nx) / 2, (y0 + y1) / 2 + 0.3, (z + nz) / 2);
        walls.push(tint(norm(b), "#d8d0c4"));
      }
      x = nx; z = nz;
    }
  }
  if (walls.length) {
    const g = mergeGeometries(walls, false)!;
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const hz = Math.abs(n.getY(i)) > 0.7; uv.setXY(i, (hz ? p.getX(i) : p.getX(i) + p.getZ(i)) / 2.2, (hz ? p.getZ(i) : p.getY(i)) / 2.2); }
    const wm = new THREE.Mesh(g, textured(kit, "rock_wall_08", { vc: true, nscale: 1.3 })); wm.castShadow = wm.receiveShadow = true; root.add(wm);
  }
}
