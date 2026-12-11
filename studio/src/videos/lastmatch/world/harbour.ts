// WORLD: the harbour front and the rest of the dressing. Stone quay with a sea wall, coping, bollards, mooring rings,
// steps and ladders; the Poly Haven pier; dock props (sign-up table, nets corner, crates, barrels, lanterns); quay lamp
// posts; graves with mounds, crosses, picket fence and a gate lantern; the offshore "point" sea stacks; the landing
// below the headland with a stair up the cliff; coastal cliff / rock GLBs; distant headland silhouettes; grass tufts.
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { GlbName, WorldKit } from "./assets";
import { painted, textured } from "./mats";
import { grassBlades, netTex, noticeTex } from "./tex";
import { GRAVES, H, LANDING, TOWER } from "./terrain";
import { Practical } from "./town";
import { Buckets, rngOf, shadowAll, smooth } from "./util";

export const DECK = 1.3;
export const LAMPS: [number, number][] = [[-20, 2], [-6, 2], [8, 2]];
export const POINT = { x: 35, z: -110 };
export const STACKS: { x: number; z: number; r: number; h: number }[] = [
  { x: 35, z: -110, r: 5.5, h: 11 }, { x: 43, z: -104, r: 3.6, h: 7 }, { x: 27, z: -115, r: 3.2, h: 6 }, { x: 39, z: -119, r: 2.6, h: 4.5 }, { x: 31, z: -102, r: 2.2, h: 3.2 }, { x: 48, z: -112, r: 1.8, h: 2.6 },
];

export class Harbour {
  group = new THREE.Group(); practicals: Practical[] = []; heavy: THREE.Object3D[] = [];
  lampGlass: THREE.MeshBasicMaterial; lanternGlass: THREE.MeshBasicMaterial;
  grass: THREE.InstancedMesh;
  constructor(kit: WorldKit) {
    const G = this.group, r = rngOf(42);
    const put = (name: GlbName, x: number, y: number, z: number, yaw = 0, s = 1) => {
      const g = new THREE.Group(); g.add(kit.glb[name].clone(true)); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(s); shadowAll(g); G.add(g);
      g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mn = (m.material as THREE.Material).name || "";
        if (/street_lamp_01_(glass|bulb)/.test(mn)) { m.material = this.lampGlass; m.castShadow = false; }
        else if (/(lantern_01_glass|oil_lamp_(glass|flame))/.test(mn)) { m.material = this.lanternGlass; m.castShadow = false; } });
      if (/coast_rocks|coast_land|stump|dead_tree|barrels_01/.test(name)) this.heavy.push(g);
      return g;
    };
    this.lampGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.7) });
    this.lanternGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.7) });
    // ---------- quay ----------
    const B = new Buckets(), T = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    B.add("wall", new THREE.BoxGeometry(44.4, 7.3, 14.2), T(-8, DECK - 3.65 - 0.25, 7.1), undefined, 3.0);
    B.add("cope", new THREE.BoxGeometry(44.8, 0.32, 0.9), T(-8, DECK - 0.1, 0.2), "#d6cfc2", 1.6);
    B.add("cope", new THREE.BoxGeometry(0.9, 0.32, 14.2), T(14.2, DECK - 0.1, 7.1), "#d6cfc2", 1.6);
    B.add("flag", new THREE.BoxGeometry(44, 0.1, 13.2), T(-8, DECK - 0.05, 7.6), "#ffffff", 3.2);
    // steps down to the water along the wall face at x = -14
    for (let i = 0; i < 6; i++) B.add("cope", new THREE.BoxGeometry(0.45, 0.24 + i * 0.22 + 3, 1.1), T(-14 - i * 0.45, DECK - 0.22 * (i + 1) - (0.24 + i * 0.22 + 3) / 2 + 0.12, -0.55), "#cfc8bb", 1.6);
    // bollards + rings
    for (const x of [-27, -18, -10, 4, 11]) {
      B.add("iron", new THREE.CylinderGeometry(0.22, 0.26, 0.6, 12), T(x, DECK + 0.3, 0.6), "#2a2c33");
      B.add("iron", new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), T(x, DECK + 0.58, 0.6), "#2a2c33");
    }
    for (const x of [-24, -15, -3, 7]) B.add("iron", new THREE.TorusGeometry(0.18, 0.035, 6, 16), T(x, DECK - 0.6, -0.06), "#2a2c33");
    const qm = B.build({ wall: textured(kit, "rock_wall_08", { nscale: 1.4, vc: true }), cope: textured(kit, "rock_wall_08", { color: "#ffffff", vc: true, nscale: 0.6 }),
      flag: textured(kit, "rock_wall_08", { color: "#e4ddd0", vc: true, nscale: 1.1 }), iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }) }, G);
    void qm;
    // ---------- pier (Poly Haven, native metres) from the quay at z = 0 out to z ~ -19 ----------
    const pier = put("modular_wooden_pier", 0, 0, -7.0);
    pier.updateMatrixWorld(true);
    const rc = new THREE.Raycaster(new THREE.Vector3(0, 30, -3), new THREE.Vector3(0, -1, 0));
    const hit = rc.intersectObject(pier, true)[0]; pier.position.y = DECK - (hit ? hit.point.y : 1);
    // ---------- lamp posts along the quay ----------
    for (const [x, z] of LAMPS) {
      put("street_lamp_01", x, DECK, z, 0);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), this.lampGlass); b.position.set(x, DECK + 3.42, z); b.layers.set(NOINK); G.add(b);
      this.practicals.push({ p: new THREE.Vector3(x, DECK + 3.3, z), color: new THREE.Color("#ffb060"), i: 9, dist: 16, kind: "lamp" });
      this.halo(x, DECK + 3.4, z, 2.6);
    }
    this.halo(1.2, DECK + 3.4, -17.5, 2.6);
    // two more lamps on the pier end and at the town street
    put("street_lamp_01", 1.2, DECK, -17.5, Math.PI);
    { const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), this.lampGlass); b.position.set(1.2, DECK + 3.42, -17.5); b.layers.set(NOINK); G.add(b); }
    this.practicals.push({ p: new THREE.Vector3(1.2, DECK + 3.3, -17.5), color: new THREE.Color("#ffb060"), i: 9, dist: 16, kind: "lamp" });
    // ---------- dock props ----------
    const D = DECK;
    // sign-up table at (5, 5): plank table, papers, ink pot, a notice board, bench, stool
    const wood = painted(kit, "weathered_planks", { gain: 2.4, base: 0.25 });
    const TB = new Buckets();
    TB.add("w", new THREE.BoxGeometry(2.0, 0.08, 0.95), T(5, D + 0.78, 5), "#9a6a44", 1.0);
    for (const [dx, dz] of [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]]) TB.add("w", new THREE.BoxGeometry(0.08, 0.76, 0.08), T(5 + dx, D + 0.38, 5 + dz), "#7a5238", 1.0);
    TB.add("w", new THREE.BoxGeometry(0.1, 2.2, 0.1), T(6.4, D + 1.1, 6.0), "#7a5238", 1.0);
    TB.add("w", new THREE.BoxGeometry(0.1, 2.2, 0.1), T(7.6, D + 1.1, 6.0), "#7a5238", 1.0);
    TB.add("w", new THREE.BoxGeometry(1.45, 0.12, 0.16), T(7.0, D + 2.25, 6.0), "#5a3a28", 1.0);
    TB.build({ w: wood }, G);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.52), new THREE.MeshStandardMaterial({ color: "#f3ead6", roughness: 0.9 })); paper.rotation.set(-Math.PI / 2, 0, 0.2); paper.position.set(5.1, D + 0.825, 5.05); G.add(paper);
    const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.32), new THREE.MeshStandardMaterial({ color: "#7a1f22", roughness: 0.7 })); ledger.position.set(4.5, D + 0.85, 4.9); ledger.rotation.y = -0.3; G.add(ledger);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 10), new THREE.MeshStandardMaterial({ color: "#14161c", roughness: 0.2 })); pot.position.set(5.6, D + 0.86, 4.8); G.add(pot);
    const notice = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), new THREE.MeshBasicMaterial({ map: noticeTex() })); notice.position.set(7.0, D + 1.5, 5.93); notice.rotation.y = Math.PI; G.add(notice);
    put("painted_wooden_bench", 2.6, D, 6.4, 0.2);
    put("wooden_stool_01", 4.6, D, 5.8, 0.4);
    put("vintage_oil_lamp", 5.75, D + 0.82, 5.25, 0.3);
    // nets corner at (-8, 4): crates, barrels, net heaps, a drying rack with a hung net, floats, lantern, bucket
    put("wooden_barrels_01", -11.2, D, 6.8, 0.5, 0.8);
    put("wooden_crate_01", -6.6, D, 3.0, 0.3); put("wooden_crate_02", -6.4, D, 4.4, -0.2); put("wooden_crate_01", -6.55, D + 0.34, 3.1, 1.0);
    put("barrel_03", -9.6, D, 2.6, 0.4); put("wooden_bucket_01", -7.3, D, 5.3);
    put("wooden_lantern_01", -6.5, D + 0.79, 3.05, 0.3);
    { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.lanternGlass); b.position.set(-6.5, D + 0.79 + 0.22, 3.05); b.layers.set(NOINK); G.add(b); }
    this.practicals.push({ p: new THREE.Vector3(-6.5, D + 1.1, 3.0), color: new THREE.Color("#ff9a40"), i: 3, dist: 6, kind: "lantern" });
    put("wooden_stool_01", -8.0, D, 4.0, 0.2);
    put("lifebuoy", -2.2, D + 0.75, 0.2 + 0.08, 0);
    const netM = new THREE.MeshStandardMaterial({ map: netTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, color: "#c9a77a" });
    (netM.map as THREE.Texture).repeat.set(4, 3);
    const rack = new Buckets();
    for (const x of [-12.2, -9.0]) rack.add("w", new THREE.BoxGeometry(0.12, 2.3, 0.12), T(x, D + 1.15, 9.2), "#7a5238", 1);
    rack.add("w", new THREE.BoxGeometry(3.6, 0.1, 0.1), T(-10.6, D + 2.25, 9.2), "#6a4430", 1);
    rack.build({ w: wood }, G);
    const hung = new THREE.Mesh(netDrape(3.2, 2.0, 18, 12, 0.25), netM); hung.position.set(-10.6, D + 2.2, 9.2); G.add(hung);
    for (const [x, z, s] of [[-8.9, 4.6, 1.0], [-9.8, 3.5, 0.8], [-5.2, 1.6, 0.7], [3.2, 2.2, 0.8]] as const) {
      const heap = new THREE.Mesh(netHeap(s, r), new THREE.MeshStandardMaterial({ color: "#8a6e4c", roughness: 0.95, map: netTex(), alphaTest: 0.0 })); heap.position.set(x, D, z); G.add(heap);
      for (let k = 0; k < 6; k++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: "#e8a83a", roughness: 0.6 })); fl.position.set(x + (r() - 0.5) * s * 1.4, D + 0.15 + r() * 0.25 * s, z + (r() - 0.5) * s); G.add(fl); }
    }
    // crates + barrels along the quay and pier
    for (const [n, x, z, yaw] of [["wooden_crate_02", 12.5, 3.4, 0.2], ["wooden_crate_01", 12.2, 2.2, -0.3], ["barrel_03", 10.8, 8.5, 0], ["barrel_03", 11.5, 8.9, 0.5], ["wooden_crate_01", -22, 5.0, 0.7], ["wooden_crate_02", -23, 6.0, 0.1], ["barrel_03", -26.5, 4.0, 0], ["wooden_barrels_01", -17.0, 10.5, -0.4], ["wooden_crate_01", 0.95, -3.6, 0.3], ["barrel_03", -1.0, -9.5, 0.2], ["wooden_crate_02", 0.9, -12.5, 0.1]] as const)
      put(n as GlbName, x, D, z, yaw);
    put("ocean_buoy", 9, -0.9, -24, 0.3); put("ocean_buoy", -14, -0.9, -38, 1.3); put("ocean_buoy", 24, -0.9, -60, 2.0);
    // ---------- graves: mounds, crosses, fence, gate lantern ----------
    const gy = (x: number, z: number) => H(x, z);
    const GB = new Buckets();
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / 4), k = i % 4, x = GRAVES.x - 3.3 + k * 2.2 + (row % 2) * 0.5 + (r() - 0.5) * 0.3, z = GRAVES.z - 2.2 + row * 2.3 + (r() - 0.5) * 0.3, y = gy(x, z);
      const tilt = (r() - 0.5) * 0.14, yaw = Math.PI + (r() - 0.5) * 0.3;
      const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, (r() - 0.5) * 0.12)), new THREE.Vector3(1, 1, 1));
      GB.add("w", new THREE.BoxGeometry(0.13, 1.35, 0.11), M.clone().multiply(T(0, 0.62, 0)), "#8a6a50", 1);
      GB.add("w", new THREE.BoxGeometry(0.72, 0.12, 0.11), M.clone().multiply(T(0, 0.95, 0)), "#8a6a50", 1);
      const mound = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); mound.scale(0.55, 0.28, 0.95);
      GB.add("dirt", mound, new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.06, z + 0.85), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1)), "#9a7a5c", 1.2);
    }
    // picket fence around the plot with a gate
    for (let i = 0; i < 26; i++) {
      const side = Math.floor(i / 7), u = (i % 7) / 6;
      const pts: [number, number][] = [[-5, -4], [5.5, -4], [5.5, 5.5], [-5, 5.5], [-5, -4]];
      const [ax, az] = pts[side % 4], [bx, bz] = pts[(side % 4) + 1];
      const x = GRAVES.x + ax + (bx - ax) * u, z = GRAVES.z + az + (bz - az) * u; if (side === 0 && u > 0.45 && u < 0.7) continue;
      const y = gy(x, z), lean = (r() - 0.5) * 0.12;
      const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, lean)), new THREE.Vector3(1, 1, 1));
      GB.add("w", new THREE.BoxGeometry(0.09, 1.0, 0.06), M.clone().multiply(T(0, 0.5, 0)), "#d8d0c0", 1);
      if (u < 0.99 && !(side === 0 && u > 0.3 && u < 0.7)) {
        const nx = GRAVES.x + ax + (bx - ax) * (u + 1 / 6), nz = GRAVES.z + az + (bz - az) * (u + 1 / 6), L = Math.hypot(nx - x, nz - z), ny = gy(nx, nz);
        for (const hh of [0.3, 0.75]) {
          const MM = new THREE.Matrix4().compose(new THREE.Vector3((x + nx) / 2, (y + ny) / 2 + hh, (z + nz) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.atan2(nz - z, nx - x), Math.atan2(ny - y, L))), new THREE.Vector3(1, 1, 1));
          GB.add("w", new THREE.BoxGeometry(L, 0.07, 0.04), MM, "#cfc6b4", 1);
        }
      }
    }
    // gate posts + lantern post
    const gx = GRAVES.x - 5 + 10.5 * 0.55, gz = GRAVES.z - 4;
    for (const dx of [-1.2, 1.2]) GB.add("w", new THREE.BoxGeometry(0.16, 1.5, 0.16), T(gx + dx, gy(gx + dx, gz) + 0.75, gz), "#7a5a40", 1);
    GB.add("w", new THREE.BoxGeometry(0.1, 2.3, 0.1), T(gx - 1.7, gy(gx - 1.7, gz) + 1.15, gz - 0.3), "#5a4030", 1);
    GB.add("w", new THREE.BoxGeometry(0.5, 0.08, 0.08), T(gx - 1.5, gy(gx - 1.7, gz) + 2.25, gz - 0.3), "#5a4030", 1);
    GB.build({ w: wood, dirt: textured(kit, "aerial_grass_rock", { color: "#c8a888", vc: true }) }, G);
    put("wooden_lantern_01", gx - 1.3, gy(gx - 1.7, gz) + 1.62, gz - 0.3, 0.3);
    { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.lanternGlass); b.position.set(gx - 1.3, gy(gx - 1.7, gz) + 1.62 + 0.22, gz - 0.3); b.layers.set(NOINK); G.add(b); }
    this.practicals.push({ p: new THREE.Vector3(gx - 1.3, gy(gx - 1.7, gz) + 1.8, gz - 0.6), color: new THREE.Color("#ffa04a"), i: 6, dist: 12, kind: "lantern" });
    put("dead_tree_trunk", GRAVES.x + 6.5, gy(GRAVES.x + 6.5, GRAVES.z + 3), GRAVES.z + 3, 0.8);
    put("tree_stump_01", GRAVES.x - 6.3, gy(GRAVES.x - 6.3, GRAVES.z + 1), GRAVES.z + 1, 0.3);
    // ---------- the point: sea stacks + flat rock beds ----------
    const rockM = textured(kit, "rock_wall_08", { color: "#f0e8e0", nscale: 1.6, rough: 0.7 });
    for (const [i, s] of STACKS.entries()) { const m = new THREE.Mesh(stackGeom(s.r, s.h, 900 + i), rockM); m.position.set(s.x, -2, s.z); m.castShadow = m.receiveShadow = true; G.add(m); }
    put("coast_rocks_03", POINT.x + 2, -1.2, POINT.z - 4, 0.6, 0.8);
    // headland foot rocks + cliff GLBs
    put("coast_rocks_01", -52, -1.4, -50, 0.4, 0.55);
    put("coast_rocks_02", -26, -1.2, -28, 2.0, 0.45);
    put("coast_land_rocks_02", 24, -0.2, -2.5, 1.3);
    put("coast_land_rocks_02", 36, -0.4, -6, 0.6, 1.3);
    put("rock_moss_set_01", 16, 0.2, 2.5, 1.7);
    put("rock_moss_set_01", -33, 0.2, -12, 0.5);
    { const c = put("coastal_cliff_02", -31.7, -1.7, -7.5, Math.PI / 2, 1); c.scale.set(1, 1, 1); }
    { const c = put("coastal_cliff_01", -59, -1.7, -40.5, Math.PI, 1); c.scale.set(0.36, 1, 1); }
    { const c = put("coastal_cliff_02", -70, -1.7, -24, -Math.PI / 2 + 0.3, 1); c.scale.set(0.8, 1, 1); }
    { const c = put("coastal_cliff_02", -33.0, -1.7, -27.2, 1.99, 1); c.scale.set(0.5, 1, 1); }
    put("coastal_cliff_02", 75, -2, -30, -0.9, 1.5);
    put("coastal_cliff_01", 120, -2, 10, -0.6, 1.6);
    put("coastal_cliff_01", -95, -2, -24, 0.25, 1.4);
    // landing below the headland + a stair up the cliff
    const LB = new Buckets();
    LB.add("s", new THREE.BoxGeometry(4.2, 2.6, 3.2), T(LANDING.x, LANDING.y - 1.3, LANDING.z, 0.6), "#ffffff", 2);
    const stairFrom = new THREE.Vector3(LANDING.x - 1.2, LANDING.y, LANDING.z + 1.3), stairTo = new THREE.Vector3(-40.8, 8.0, -36.2);
    const n = 24;
    for (let i = 1; i <= n; i++) { const p = stairFrom.clone().lerp(stairTo, i / n); LB.add("s", new THREE.BoxGeometry(1.5, p.y + 2.5, 0.75), T(p.x, (p.y - 2.5) / 2, p.z, Math.atan2(stairTo.x - stairFrom.x, stairTo.z - stairFrom.z)), "#e0d8cc", 2); }
    LB.build({ s: textured(kit, "rock_wall_08", { vc: true, nscale: 1.2 }) }, G);
    for (let i = 0; i < 2; i++) put("wooden_crate_01", LANDING.x + 0.8 - i * 0.5, LANDING.y, LANDING.z - 0.4, i);
    // ---------- distant headland silhouettes (horizon detail band) ----------
    const far = new THREE.MeshStandardMaterial({ color: "#5a6a5a", roughness: 1 });
    for (const [x, z, w, h, yaw] of [[-420, -380, 520, 60, 0.5], [380, -460, 600, 75, -0.4], [-60, -720, 900, 45, 0], [650, -120, 500, 90, -1.2], [-650, 60, 500, 80, 1.3]] as const) {
      const g = ridgeGeom(w, h, 700 + x); const m = new THREE.Mesh(g, far); m.position.set(x, -1, z); m.rotation.y = yaw; G.add(m);
    }
    // ---------- grass tufts (instanced cards; ink outlines them like drawn blades) ----------
    const gm = new THREE.MeshStandardMaterial({ map: grassBlades(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
    const tuft = new THREE.PlaneGeometry(0.9, 0.55); tuft.translate(0, 0.27, 0);
    const t2 = tuft.clone().rotateY(Math.PI / 2); const tg = mergeTwo(tuft, t2);
    const spots: THREE.Vector3[] = [];
    const scatter = (cx: number, cz: number, rad: number, cnt: number) => { for (let i = 0; i < cnt; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = H(x, z); if (y > 1.5 && !(x > -31 && x < 15 && z < 14.6 && z > -1)) spots.push(new THREE.Vector3(x, y, z)); } };
    scatter(GRAVES.x, GRAVES.z, 9, 220); scatter(TOWER.x + 4, TOWER.z + 6, 14, 380); scatter(-36, -14, 9, 120); 
    this.grass = new THREE.InstancedMesh(tg, gm, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    spots.forEach((p, i) => { q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.2, r() * 6.28, (r() - 0.5) * 0.2)); const s = 0.45 + r() * 0.6; m4.compose(p, q, new THREE.Vector3(s, s * (0.8 + r() * 0.6), s)); this.grass.setMatrixAt(i, m4); });
    this.grass.receiveShadow = true; G.add(this.grass);
    void smooth;
  }
  halos: THREE.Sprite[] = []; haloMat = new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 0.62, 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  halo(x: number, y: number, z: number, s: number) { const h = new THREE.Sprite(this.haloMat); h.position.set(x, y, z); h.scale.setScalar(s); h.layers.set(NOINK); this.group.add(h); this.halos.push(h); }
  update(night: number) {
    this.haloMat.opacity = night; for (const h of this.halos) h.visible = night > 0.02;
    this.lampGlass.color.setRGB(0.7 + 7 * night, 0.62 + 4.2 * night, 0.45 + 1.6 * night);
    this.lanternGlass.color.setRGB(0.7 + 6 * night, 0.6 + 3.4 * night, 0.4 + 1.2 * night);
  }
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry(), A = a.toNonIndexed(), Bb = b.toNonIndexed();
  for (const k of ["position", "normal", "uv"]) {
    const x = A.attributes[k].array as Float32Array, y = Bb.attributes[k].array as Float32Array, z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length);
    g.setAttribute(k, new THREE.BufferAttribute(z, A.attributes[k].itemSize));
  }
  return g;
}
/** a lumpy sea stack: displaced cylinder, smooth normals */
function stackGeom(r: number, h: number, seed: number) {
  const g = new THREE.CylinderGeometry(r * 0.55, r, h + 2, 28, 14); g.translate(0, (h + 2) / 2, 0);
  const p = g.attributes.position, rr = rngOf(seed), ph = rr() * 10;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = y / (h + 2);
    const k = 1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 7 + y * 0.8) + 0.08 * Math.sin(y * 1.9 + ph) - (t > 0.97 ? 0.3 : 0);
    p.setXYZ(i, x * k, y + (t > 0.97 ? Math.sin(a * 4) * 0.5 : 0), z * k);
  }
  g.computeVertexNormals(); return g;
}
/** distant ridge: an extruded noisy profile */
function ridgeGeom(w: number, h: number, seed: number) {
  const rr = rngOf(seed), pts: THREE.Vector2[] = [new THREE.Vector2(-w / 2, 0)], ph = [rr() * 6, rr() * 6, rr() * 6];
  for (let i = 0; i <= 40; i++) { const u = i / 40, x = -w / 2 + u * w; const y = h * Math.sin(Math.PI * u) ** 0.6 * (0.75 + 0.15 * Math.sin(u * 9 + ph[0]) + 0.1 * Math.sin(u * 23 + ph[1])); pts.push(new THREE.Vector2(x, y)); }
  pts.push(new THREE.Vector2(w / 2, 0));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 60, bevelEnabled: false }); return g;
}
/** net hung on a rack: a sagging grid */
function netDrape(w: number, h: number, nx: number, ny: number, sag: number) {
  const g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setY(i, y - h / 2); p.setZ(i, Math.sin(x * 2.1) * 0.08 + Math.cos((x / w) * Math.PI) * sag * (0.5 - y / h)); }
  g.computeVertexNormals(); return g;
}
/** heaped net: a squashed lumpy dome */
function netHeap(s: number, r: () => number) {
  const g = new THREE.SphereGeometry(0.6 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.85 + r() * 0.3; p.setXYZ(i, p.getX(i) * (1.3 + r() * 0.1), p.getY(i) * 0.55 * k, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

function haloTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.12, "rgba(255,255,255,0.55)"); gr.addColorStop(0.4, "rgba(255,255,255,0.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
