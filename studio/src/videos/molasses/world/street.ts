// MOLASSES WORLD: streets and waterfront ground. Granite-sett roadways with snow patches, wheel ruts and melt puddles
// (one ground shader), brick sidewalks, granite kerbs, snowbanks, streetcar rails, the fenced tank lot, the granite quay
// with bollards and fender piles, the wharf deck, gas lamps (instanced GLB + glowing mantles), hydrants, telegraph poles
// with sagging wires, a far Charlestown shore for the aerial.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MolKit, painted, GlbName } from "./assets";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { COMM, FOSTER, LOT, QUAY_Z, SEA_Y, WHARF } from "./layout";
import { snowMat, groundMat } from "./mats";

export class Street {
  group = new THREE.Group();
  grounds: { uSnow: { value: number }; uWet: { value: number } }[] = [];
  lampBulbs: THREE.MeshBasicMaterial;
  lamps: THREE.Vector3[] = [];
  bollards: THREE.Vector3[] = [];
  pierTop = 0;
  constructor(kit: MolKit) {
    const r = rngOf(31);
    const plane = (x0: number, x1: number, z0: number, z1: number, y: number, uvs: number) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvs, -p.getZ(i) / uvs);
      return g;
    };
    const addGround = (gs: THREE.BufferGeometry[], gm: { mat: THREE.Material; u: { uSnow: { value: number }; uWet: { value: number } } }) => {
      const m = new THREE.Mesh(mergeGeometries(gs, false)!, gm.mat); m.receiveShadow = true; this.group.add(m); this.grounds.push(gm.u);
    };
    // roadways (setts)
    addGround([plane(-130, 130, COMM.z0, COMM.z1, 0, 2.2), plane(FOSTER.road0, FOSTER.road1, COMM.z1, 110, 0, 2.2),
      plane(19, 34, LOT.z1, QUAY_Z, 0, 2.2)], groundMat(kit, "cobblestone_floor_04", { tint: "#d8d2cc" }));
    // sidewalks (brick)
    const SW = 0.15;
    addGround([plane(-130, FOSTER.x0 + 2.5 - 0.01 - 0, COMM.z1, COMM.walk1 + 0.3, SW, 1.3), plane(FOSTER.road1, 130, COMM.z1, COMM.walk1 + 0.3, SW, 1.3),
      plane(-130, LOT.x0, COMM.walk0 - 0.6, COMM.z0, SW, 1.3), plane(LOT.x0, 130, COMM.walk0, COMM.z0, SW, 1.3),
      plane(-7.4, FOSTER.road0, COMM.walk1, 110, SW, 1.3), plane(FOSTER.road1, 7.4, COMM.walk1, 110, SW, 1.3)], groundMat(kit, "red_brick_03", { tint: "#e0c8c0", snowBias: 0.08 }));
    // lot + wharf yard + everything else on land (frozen dirt), and the big land plane for the aerial
    addGround([plane(-130, 130, QUAY_Z, COMM.walk0 - 0.01, -0.01, 2.5), plane(-400, 400, 110, 420, -0.02, 3), plane(-400, -130, QUAY_Z, 110, -0.02, 3), plane(130, 400, QUAY_Z, 110, -0.02, 3),
      plane(-130, 130, 6.3, 110, -0.03, 3)], groundMat(kit, "square_cobblestone", { tint: "#b8b0a8", snowBias: 0.12 }));

    // the snowy square east of Foster St (x 8..26.8, z 7..19.4), raised like a little park
    addGround([plane(8.2, 26.6, 7.2, 19.2, 0.16, 2.5)], groundMat(kit, "square_cobblestone", { tint: "#b0a898", snowBias: 0.45 }));
    const P = new Buckets();
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const T = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    // kerbs
    const kerbX = (x0: number, x1: number, z: number) => P.add("granite", box(x1 - x0, 0.2, 0.22), T((x0 + x1) / 2, 0.08, z), "#cfc8be", 1.5);
    const kerbZ = (z0: number, z1: number, x: number) => P.add("granite", box(0.22, 0.2, z1 - z0), T(x, 0.08, (z0 + z1) / 2), "#cfc8be", 1.5);
    kerbX(-130, FOSTER.road0, COMM.z1 + 0.11); kerbX(FOSTER.road1, 130, COMM.z1 + 0.11); kerbX(-130, 130, COMM.z0 - 0.11);
    kerbZ(COMM.z1, 110, FOSTER.road0 - 0.11); kerbZ(COMM.z1, 110, FOSTER.road1 + 0.11);
    // streetcar rails along Commercial St
    for (const z of [-3.6, -2.15, 0.15, 1.6]) P.add("iron", box(260, 0.05, 0.08), T(0, 0.02, z), "#5a5550", 2);
    // snowbanks along the kerbs (lumpy, with gaps at crossings and doors)
    const mound = (x: number, z: number, sx: number, sz: number, h: number) => {
      const g = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), y = p.getY(i); const n = 1 + 0.18 * Math.sin(a * 5 + x) * Math.cos(b * 4 + z); p.setXYZ(i, a * sx * n, y * h * n, b * sz * n); }
      g.computeVertexNormals(); P.add("snow", g, T(x, 0.02, z, r() * 3), "#ffffff", 2.5);
    };
    for (let x = -120; x < 120; x += 2.2 + r() * 2) { if (Math.abs(x) < 9 || r() < 0.3) continue; mound(x, COMM.z1 - 0.4, 1.4 + r(), 0.6 + r() * 0.3, 0.35 + r() * 0.4); }
    for (let x = -120; x < 120; x += 2.2 + r() * 2) { if ((x > LOT.gate[0] - 1 && x < LOT.gate[1] + 1) || (x > 18 && x < 35) || r() < 0.3) continue; mound(x, COMM.z0 + 0.4, 1.4 + r(), 0.6 + r() * 0.3, 0.35 + r() * 0.4); }
    for (const sx of [-1, 1]) for (let z = 8; z < 105; z += 2.2 + r() * 2.5) { if (r() < 0.35) continue; mound(sx * (FOSTER.road1 - 0.45), z, 0.6 + r() * 0.3, 1.3 + r(), 0.3 + r() * 0.35); }
    // tank lot fence: granite base + iron pickets (gate open), side fences to the quay
    const fence = (ax: number, az: number, bx: number, bz: number) => {
      const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az) - Math.PI / 2, cx = (ax + bx) / 2, cz = (az + bz) / 2;
      P.add("granite", box(L, 0.35, 0.35), T(cx, 0.17, cz, yaw), "#bdb6ac", 1.5);
      for (const y of [0.55, 1.55]) P.add("iron", box(L, 0.05, 0.05), T(cx, y, cz, yaw), "#1c1c1e", 2);
      const n = Math.floor(L / 0.16);
      for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; P.add("iron", box(0.03, 1.45, 0.03), T(x, 1.05, z, yaw), "#1c1c1e", 2);
        P.add("iron", new THREE.ConeGeometry(0.035, 0.12, 4), T(x, 1.83, z, yaw), "#1c1c1e", 2); }
      const np = Math.floor(L / 2.6);
      for (let i = 0; i <= np; i++) { const t = i / np, x = ax + (bx - ax) * t, z = az + (bz - az) * t; P.add("iron", box(0.12, 1.9, 0.12), T(x, 0.95, z, yaw), "#1c1c1e", 2); P.add("snow", box(0.14, 0.05, 0.14), T(x, 1.92, z), "#ffffff", 2); }
      P.add("snow", box(L, 0.07, 0.3), T(cx, 0.38, cz, yaw), "#ffffff", 2);
    };
    fence(8.1, 7.1, 26.7, 7.1); fence(26.7, 7.1, 26.7, 19.3); fence(8.1, 19.3, 26.7, 19.3); fence(8.1, 7.1, 8.1, 11.5); fence(8.1, 14.5, 8.1, 19.3);
    P.add("granite", box(1.6, 1.2, 1.6), T(18, 0.6, 13.2), "#c8c0b4", 1.5); P.add("granite", box(1.1, 2.2, 1.1), T(18, 2.3, 13.2), "#c8c0b4", 1.5);
    P.add("snow", box(1.2, 0.12, 1.2), T(18, 3.46, 13.2), "#ffffff", 2); P.add("snow", box(1.7, 0.1, 1.7), T(18, 1.25, 13.2), "#ffffff", 2);
    fence(LOT.x0, LOT.z1, LOT.gate[0], LOT.z1); fence(LOT.gate[1], LOT.z1, LOT.x1, LOT.z1);
    fence(LOT.x0, LOT.z1, LOT.x0, QUAY_Z + 0.6); fence(LOT.x1, LOT.z1, LOT.x1, QUAY_Z + 0.6);
    for (const x of LOT.gate) { P.add("granite", box(0.6, 2.4, 0.6), T(x, 1.2, LOT.z1), "#bdb6ac", 1.5); P.add("snow", box(0.66, 0.12, 0.66), T(x, 2.45, LOT.z1), "#ffffff", 2); }
    // quay wall + coping + bollards + fender piles
    P.add("granite", box(800, -SEA_Y + 2.5, 1.2), T(0, (SEA_Y - 2.5) / 2, QUAY_Z + 0.6), "#a8a29a", 1.6);
    P.add("granite", box(800, 0.3, 1.0), T(0, 0.02, QUAY_Z + 0.5), "#c8c2b8", 1.6);
    for (let x = -126; x < 130; x += 9) {
      if (Math.abs(x - WHARF.x) < 8) continue;
      P.add("iron", new THREE.CylinderGeometry(0.2, 0.26, 0.7, 10), T(x, 0.45, QUAY_Z + 0.6), "#1d1d20", 2);
      P.add("iron", new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), T(x, 0.82, QUAY_Z + 0.6), "#1d1d20", 2);
      P.add("snow", new THREE.CylinderGeometry(0.28, 0.3, 0.06, 10), T(x, 0.9, QUAY_Z + 0.6), "#ffffff", 2);
      this.bollards.push(new THREE.Vector3(x, 0.9, QUAY_Z + 0.6));
    }
    for (let x = -127; x < 130; x += 3.1) P.add("pile", new THREE.CylinderGeometry(0.16, 0.18, 3.4, 8), T(x, SEA_Y + 0.6, QUAY_Z - 0.05), "#6a5442", 1);
    // the wharf: plank deck on piles, from the quay to the pier GLB
    P.add("plank", box(18, 0.25, 9), T(WHARF.x, -0.1, QUAY_Z - 4.5), "#9a7c60", 2);
    for (let x = WHARF.x - 8.5; x <= WHARF.x + 8.6; x += 2.4) for (let z = QUAY_Z - 1; z > QUAY_Z - 9.5; z -= 2.6) P.add("pile", new THREE.CylinderGeometry(0.17, 0.19, 3, 8), T(x, SEA_Y + 0.02, z), "#5e4a3a", 1);
    P.add("plank", box(18, 0.3, 0.3), T(WHARF.x, 0.18, QUAY_Z - 9), "#8a6a52", 2);
    // telegraph poles with crossarms along Foster St (wires added below)
    const poles: THREE.Vector3[] = [];
    for (let z = 12; z < 105; z += 19) { const x = 4.9; poles.push(new THREE.Vector3(x, 9.2, z));
      P.add("pole", new THREE.CylinderGeometry(0.12, 0.17, 9.6, 8), T(x, 4.8, z), "#5a4636", 1);
      for (const y of [8.6, 9.2]) P.add("pole", box(0.12, 0.12, 2.4), T(x, y, z, Math.PI / 2), "#5a4636", 1); }
    const mats: Record<string, THREE.Material> = {
      granite: painted(kit, "rock_wall_08", { gain: 1.2, base: 0.35, nscale: 0.7 }),
      iron: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.45 }),
      snow: snowMat(kit),
      pile: painted(kit, "weathered_planks", { gain: 1.8, base: 0.25, nscale: 1.2 }),
      plank: painted(kit, "wood_planks_dirt", { gain: 1.6, base: 0.2, nscale: 1.2 }),
      pole: painted(kit, "weathered_planks", { gain: 1.6, base: 0.3, nscale: 1.0 }),
    };
    const built = P.build(mats, this.group);
    for (const m of Object.values(built)) { m.castShadow = m.name !== "granite"; m.receiveShadow = true; }
    // wires: sagging catenaries between the poles (thin tubes, inked as solid lines)
    const wires: THREE.BufferGeometry[] = [];
    for (let i = 0; i + 1 < poles.length; i++) for (const [dy, dx] of [[0, -1.0], [0, -0.4], [0, 0.4], [0, 1.0], [-0.6, -0.8], [-0.6, 0.8]]) {
      const a = poles[i].clone().add(new THREE.Vector3(dx, dy + 0.1, 0)), b = poles[i + 1].clone().add(new THREE.Vector3(dx, dy + 0.1, 0));
      const pts = Array.from({ length: 12 }, (_, k) => { const t = k / 11; return a.clone().lerp(b, t).add(new THREE.Vector3(0, -0.9 * 4 * t * (1 - t), 0)); });
      wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.018, 3));
    }
    const wm = new THREE.Mesh(mergeGeometries(wires.map((g) => { g.deleteAttribute("uv"); return g; }), false)!, new THREE.MeshBasicMaterial({ color: "#1a1a1e" })); this.group.add(wm);
    // gas lamps (instanced GLB) + mantles that glow (bloom); positions on the sidewalks
    for (let x = -118; x < 120; x += 17) { this.lamps.push(new THREE.Vector3(x, 0.15, COMM.z1 + 0.5)); if (x < LOT.x0 - 2 || x > LOT.x1 + 2 || Math.abs(x) < 3) this.lamps.push(new THREE.Vector3(x + 8, 0.15, COMM.z0 - 0.5)); }
    for (let z = 16; z < 105; z += 15) for (const sx of [-1, 1]) this.lamps.push(new THREE.Vector3(sx * (FOSTER.road1 + 0.5), 0.15, z + (sx > 0 ? 7 : 0)));
    instanceGlb(kit, "street_lamp_01", this.lamps.map((p) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)), this.group);
    this.lampBulbs = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.7) });
    const bulbG = mergeGeometries(this.lamps.map((p) => new THREE.SphereGeometry(0.11, 10, 8).translate(p.x, p.y + 3.42, p.z)), false)!;
    this.group.add(new THREE.Mesh(bulbG, this.lampBulbs));
    // hydrants, props
    instanceGlb(kit, "fire_hydrant", [[-5.2, 9], [5.2, 41], [-14, -7.4], [40, 5]].map(([x, z]) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0.15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, 0)), new THREE.Vector3(0.9, 0.9, 0.9))), this.group);
    const barrels: THREE.Matrix4[] = [], crates: THREE.Matrix4[] = [];
    const cluster = (x: number, z: number, n: number) => { for (let i = 0; i < n; i++) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x + (i % 3) * 0.75 + r() * 0.1, 0, z + Math.floor(i / 3) * 0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), new THREE.Vector3(1, 1, 1)); (r() < 0.6 ? barrels : crates).push(m); } };
    cluster(-30, -7.6, 5); cluster(38, -7.6, 6); cluster(26, -36, 7); cluster(15.5, -40, 4); cluster(-26, -38, 6); cluster(9.5, -6.8, 2);
    instanceGlb(kit, "barrel_03", barrels, this.group); instanceGlb(kit, "wooden_crate_01", crates, this.group);
    // the pier GLB at the end of the wharf, deck flush with the wharf (raycast the deck top)
    const pier = kit.glb.modular_wooden_pier.clone(true); const pg = new THREE.Group(); pg.add(pier); pg.position.set(WHARF.x, 0, QUAY_Z - 9 - 7); pg.updateMatrixWorld(true);
    const hit = new THREE.Raycaster(new THREE.Vector3(WHARF.x, 30, QUAY_Z - 9 - 7 - 3), new THREE.Vector3(0, -1, 0)).intersectObject(pg, true)[0];
    pg.position.y = 0.03 - (hit ? hit.point.y : 0); this.pierTop = 0.03;
    pg.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.group.add(pg);
    this.farShore();
  }
  private farShore() {
    // Charlestown across the harbour (only seen in wides / the aerial): hills, roofs, spires, the monument, masts
    const r = rngOf(77), P = new Buckets(), box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const T = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    const hill = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) P.add("land", hill, T(-700 + i * 230 + r() * 60, SEA_Y - 2, -470 - r() * 60).multiply(new THREE.Matrix4().makeScale(150 + r() * 80, 18 + r() * 22, 60)), i % 2 ? "#6f7a6a" : "#7a8070", 0);
    for (let i = 0; i < 160; i++) { const x = -650 + r() * 1300, z = -420 - r() * 60, h = 6 + r() * 12, w = 6 + r() * 12;
      P.add("far", box(w, h, 8), T(x, SEA_Y + h / 2 + Math.max(0, 14 - Math.abs(z + 450) * 0.2), z, r() * 0.3), ["#a85a48", "#8a5a4a", "#c8b8a0", "#9a6a58"][i % 4], 0);
      P.add("far", box(w + 0.5, 0.8, 8.5), T(x, SEA_Y + h + 0.4 + Math.max(0, 14 - Math.abs(z + 450) * 0.2), z, r() * 0.3), "#f2f4f8", 0); }
    P.add("far", box(9, 66, 9), T(-120, 30, -500), "#d8d2c4", 0); P.add("far", new THREE.ConeGeometry(6.4, 8, 4), T(-120, 66, -500, Math.PI / 4), "#d8d2c4", 0);
    for (const x of [140, 300, -380]) { P.add("far", box(6, 34, 6), T(x, 17, -455), "#c8bca8", 0); P.add("far", new THREE.ConeGeometry(4.5, 18, 4), T(x, 43, -455, Math.PI / 4), "#4a5566", 0); }
    for (let i = 0; i < 14; i++) { const x = -300 + r() * 600, z = -330 - r() * 60; P.add("far", box(1.2, 24 + r() * 10, 1.2), T(x, 12, z), "#3a3028", 0); P.add("far", box(12, 3, 4), T(x, SEA_Y + 1, z), "#2a2a30", 0); }
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const built = P.build({ land: m, far: m }, this.group, false); for (const k of Object.values(built)) k.receiveShadow = false;
  }
  setLight(snow: number, wet: number, practical: number, night: number) {
    for (const u of this.grounds) { u.uSnow.value = snow; u.uWet.value = wet; }
    const k = 0.4 + practical * (1.5 + 4 * night);
    this.lampBulbs.color.setRGB(1.0 * k + 0.3, 0.78 * k + 0.25, 0.45 * k + 0.2);
  }
}

/** one InstancedMesh per GLB primitive (keeps the GLB's materials), matrices in world space */
export function instanceGlb(kit: MolKit, name: GlbName, ms: THREE.Matrix4[], parent: THREE.Object3D) {
  if (!ms.length) return [];
  const src = kit.glb[name]; src.updateMatrixWorld(true);
  const out: THREE.InstancedMesh[] = [];
  src.traverse((c) => {
    const mesh = c as THREE.Mesh; if (!mesh.isMesh) return;
    const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, ms.length);
    ms.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(mesh.matrixWorld)));
    im.castShadow = true; im.receiveShadow = true; im.name = `${name}_inst`; parent.add(im); out.push(im);
  });
  return out;
}
