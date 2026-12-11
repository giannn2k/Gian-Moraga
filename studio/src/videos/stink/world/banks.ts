// STINK WORLD: river walls and banks. North wall (stone at the palace, brick at the street, the brick outfall pipe),
// mud foreshores and slime line (1858), the south bank (timber camp-shedding, jetties, barges, wharf yards, warehouses
// with signs, chimneys with smoke, the Lambeth shot tower), the clean future (granite Albert Embankment with
// promenade, lamps, plane trees, benches; granite facing + grated outfall on the north side), and the hazy skyline
// (Westminster Abbey behind the palace, St Paul's dome far down river, terraces and spires).
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { StinkKit, cloneGlb } from "./assets";
import { Mats } from "./mats";
import { T, box, cyl, pyramid } from "./geo";
import { lampPost, tree } from "./props";
import { signAtlas } from "./tex";
import { PuffField } from "./river";
import { puffTex } from "./tex";
import { NWALL_Z, SWALL_Z, BANK_Y, SBANK_Y, OUTFALL, BRIDGE, PALACE } from "./layout";

const WX0 = -320, WX1 = 330;

function mudStrip(B: Buckets, x0: number, x1: number, zWall: number, dir: number, w: number, seed: number) {
  const nx = Math.ceil((x1 - x0) / 2), nz = 8, g = new THREE.PlaneGeometry(x1 - x0, w, nx, nz); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, r = rngOf(seed);
  const bumps = Array.from({ length: 12 }, () => [r() * 6, r() * 0.4 + 0.1]);
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), lz = p.getZ(i), u = (lz / w + 0.5); // 0 at -w/2
    const d = dir > 0 ? (1 - u) : u; // 0 at the wall, 1 at the water side
    let y = 0.75 - d * 1.3; for (const [ph, a] of bumps) y += Math.sin(lx * (0.05 + ph * 0.02) + ph) * a * 0.25 * d;
    p.setY(i, y);
  }
  g.computeVertexNormals(); g.translate((x0 + x1) / 2, 0, zWall + dir * w / 2);
  B.add("mud", g, undefined, "#8a6a4c", 3);
}

export class Banks {
  group = new THREE.Group();
  dirtyOnly = new THREE.Group(); cleanOnly = new THREE.Group();
  smoke: PuffField;
  practicals: THREE.Vector3[] = [];
  constructor(kit: StinkKit, M: Mats) {
    const S = new Buckets(), D = new Buckets(), C = new Buckets(), F = new Buckets(); // static, dirty-only, clean-only, far skyline
    const r = rngOf(77);
    this.group.add(this.dirtyOnly, this.cleanOnly);
    // ---------------- north river wall
    const xs = -122;
    S.add("stone", box(BRIDGE.x - BRIDGE.w / 2 - xs, 6.4, 3), T((xs + BRIDGE.x - BRIDGE.w / 2) / 2, BANK_Y - 3.2, NWALL_Z - 1.5), "#d8b888", 3);
    S.add("brick2", box(xs - WX0, 6.4, 3), T((WX0 + xs) / 2, BANK_Y - 3.2, NWALL_Z - 1.5), "#c08068", 2.2);
    S.add("stone2", box(xs - WX0, 0.35, 3.3), T((WX0 + xs) / 2, BANK_Y + 0.05, NWALL_Z - 1.5), "#d0c0a8", 2);
    S.add("stone2", box(BRIDGE.x + 120 - (BRIDGE.x + BRIDGE.w / 2), 6.4, 3), T((BRIDGE.x + BRIDGE.w / 2 + BRIDGE.x + 120) / 2, BANK_Y - 3.2, NWALL_Z - 1.5), "#d8c0a0", 3);
    // slime + tide line along the whole north wall (dirty)
    D.add("mud", box(BRIDGE.x + 120 - WX0, 1.5, 0.08), T((WX0 + BRIDGE.x + 120) / 2, 0.45, NWALL_Z + 0.04), "#4f5a34", 2);
    D.add("mud", box(BRIDGE.x + 120 - WX0, 0.25, 0.1), T((WX0 + BRIDGE.x + 120) / 2, 1.3, NWALL_Z + 0.05), "#6a6a44", 2);
    mudStrip(D, WX0, BRIDGE.x - 8, NWALL_Z, 1, 6, 3);
    // watermen's stairs down to the river (street end)
    for (let i = 0; i < 12; i++) S.add("stone2", box(2.2, 0.27 * (i + 1), 0.4), T(-196, -0.5 + 0.135 * (i + 1), NWALL_Z + 4.6 - i * 0.4), "#c8b8a0", 1.5);
    // outfall: brick pipe sticking out of the wall, stone ring, dark mouth
    {
      const o = OUTFALL;
      S.add("brick", cyl(o.r + 0.3, o.r + 0.3, 2.0, 18, true), T(o.x, o.y, NWALL_Z + 0.9, Math.PI / 2), "#c87a5a", 0.6);
      S.add("brick", new THREE.RingGeometry(o.r, o.r + 0.3, 18), T(o.x, o.y, NWALL_Z + 1.9), "#a86048", 0.6);
      S.add("dark", new THREE.CircleGeometry(o.r + 0.02, 18), T(o.x, o.y, NWALL_Z + 0.2), "#2a1c18");
      S.add("stone2", new THREE.TorusGeometry(o.r + 0.55, 0.28, 6, 20), T(o.x, o.y, NWALL_Z + 0.05), "#d8c8a8", 1.5);
      D.add("mud", new THREE.CylinderGeometry(o.r * 0.95, o.r * 0.95, 1.9, 14, 1, false, Math.PI / 2, Math.PI), T(o.x, o.y - 0.05, NWALL_Z + 0.95, Math.PI / 2, 0, 0, [1, 1, 0.35]), "#5a3a1c", 1);
      for (let i = -3; i <= 3; i++) C.add("iron", cyl(0.05, 0.05, 2 * Math.sqrt(Math.max(0.01, (o.r + 0.3) ** 2 - (i * 0.3) ** 2)), 5), T(o.x + i * 0.3, o.y, NWALL_Z + 1.92), "#2a2a30");
      for (let j = -2; j <= 2; j++) C.add("iron", box(2.4, 0.08, 0.08), T(o.x, o.y + j * 0.38, NWALL_Z + 1.95), "#2a2a30");
    }
    // clean: granite facing + coping + lamps on the street-side north wall
    C.add("granite", box(xs - WX0, 6.6, 0.3), T((WX0 + xs) / 2, BANK_Y - 3.1, NWALL_Z + 0.12), "#d8d4d0", 2.5);
    C.add("granite", box(xs - WX0, 1.0, 0.7), T((WX0 + xs) / 2, BANK_Y + 0.5, NWALL_Z - 0.1), "#e4e0dc", 2.5);
    for (let x = WX0 + 8; x < xs; x += 14) lampPost(C, x, BANK_Y + 1.0, NWALL_Z - 0.1, 3.8);
    // ---------------- south bank
    const sTop = SBANK_Y;
    S.add("timber", box(WX1 - WX0, 7, 4), T((WX0 + WX1) / 2, sTop - 3.5, SWALL_Z + 2), "#9a7a5a", 2);
    S.add("cobble", box(WX1 - WX0, 0.4, 600), T((WX0 + WX1) / 2, sTop - 0.2, SWALL_Z + 300), "#b0a090", 3);
    // big ground planes so nothing floats over the sky below the horizon
    for (const [x0, x1, z0, z1, y] of [[-3000, WX0, SWALL_Z + 2, 3000, sTop - 0.05], [WX1, 3000, SWALL_Z + 2, 3000, sTop - 0.05], [-3000, 3000, -3000, NWALL_Z - 3, BANK_Y - 0.1]] as const) {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); F.add("far", g, undefined, "#b8a890"); }
    // dirty: piles, foreshore, jetties, barges, wharf yard clutter, cranes
    for (let x = WX0 + 2; x < WX1; x += 2.6) D.add("timber", cyl(0.17, 0.2, 6.5, 6), T(x + r() * 0.4, sTop - 3.1 + r() * 0.3, SWALL_Z - 0.05, (r() - 0.5) * 0.05), "#6a5038", 1);
    mudStrip(D, WX0, WX1, SWALL_Z, -1, 8, 9);
    for (const jx of [-170, -95, -25, 50, 160]) {
      D.add("timber", box(4, 0.3, 14), T(jx, 2.6, SWALL_Z - 7), "#b08a60", 1.5);
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) D.add("timber", cyl(0.15, 0.15, 5, 6), T(jx + s * 1.8, 0.3, SWALL_Z - 1 - k * 3.2), "#5a4030", 1);
      D.add("timber", box(0.12, 1, 14), T(jx - 1.95, 3.2, SWALL_Z - 7), "#8a6a48", 1.5);
      // a barge moored alongside with a cargo heap
      const bx = jx + 6.5, bz = SWALL_Z - 9;
      D.add("timber", box(4.2, 1.8, 15), T(bx, 0.2, bz), "#4a3a32", 1.5);
      D.add("timber", box(4.4, 0.25, 15.2), T(bx, 1.15, bz), "#8a6248", 1.5);
      D.add("dark", new THREE.SphereGeometry(1, 10, 6), T(bx, 1.2, bz, 0, 0, 0, [1.8, 1.1, 6]), r() < 0.5 ? "#3a3438" : "#b0905a");
    }
    for (let i = 0; i < 26; i++) {
      const x = -230 + r() * 320, z = SWALL_Z + 3 + r() * 9; if (Math.abs(x - BRIDGE.x) < 12) continue;
      const k = r();
      if (k < 0.35) D.add("timber", box(3 + r() * 3, 0.6 + r() * 0.8, 1.4), T(x, sTop + 0.4, z, 0, r() * 0.3), "#b89268", 1.2);
      else if (k < 0.6) D.add("dark", new THREE.SphereGeometry(1.6, 9, 6), T(x, sTop, z, 0, 0, 0, [1.4, 0.75, 1.1]), "#353036");
      else if (k < 0.8) this.dirtyOnly.add(cloneGlb(kit, "wooden_barrels_01", x, sTop, z, r() * 6, 1));
      else this.dirtyOnly.add(cloneGlb(kit, "wooden_crate_02", x, sTop, z, r() * 6, 1.4));
    }
    for (const cx of [-140, -60, 20]) { // timber jib cranes
      D.add("timber", box(0.5, 7, 0.5), T(cx, sTop + 3.5, SWALL_Z + 2.5), "#7a5a3a", 1);
      D.add("timber", box(0.35, 0.35, 7.5), T(cx, sTop + 6.2, SWALL_Z + 0.2, 0.5), "#8a6a48", 1);
      D.add("iron", cyl(0.02, 0.02, 4, 3), T(cx, sTop + 5.6, SWALL_Z - 3.0), "#2a2a2a");
    }
    // clean: Albert Embankment
    C.add("granite", box(WX1 - WX0, 7.2, 0.4), T((WX0 + WX1) / 2, sTop - 3.0, SWALL_Z - 0.15), "#dcd8d4", 2.5);
    C.add("granite", box(WX1 - WX0, 0.9, 0.9), T((WX0 + WX1) / 2, sTop + 0.45, SWALL_Z + 0.3), "#e6e2de", 2.5);
    C.add("cobble", box(WX1 - WX0, 0.1, 13), T((WX0 + WX1) / 2, sTop + 0.05, SWALL_Z + 7.5), "#d8a888", 1.6);
    C.add("granite", box(WX1 - WX0, 0.18, 0.35), T((WX0 + WX1) / 2, sTop + 0.09, SWALL_Z + 14), "#c8c4c0", 2);
    for (let x = WX0 + 6; x < WX1; x += 12) { if (Math.abs(x - BRIDGE.x) < 9) continue; lampPost(C, x, sTop + 0.9, SWALL_Z + 0.3, 3.9); this.practicals.push(new THREE.Vector3(x, sTop + 4.8, SWALL_Z + 0.3)); }
    for (let x = WX0 + 12; x < WX1; x += 12) { if (Math.abs(x - BRIDGE.x) < 10) continue; tree(C, x, sTop, SWALL_Z + 11.5, Math.floor(x * 7 + 1000), 1.0 + r() * 0.15); }
    for (let x = WX0 + 18; x < WX1; x += 24) { if (Math.abs(x - BRIDGE.x) < 10 || x < -200 || x > 120) continue; this.cleanOnly.add(cloneGlb(kit, "painted_wooden_bench", x, sTop + 0.1, SWALL_Z + 9.5, Math.PI, 1)); }
    // ---------------- warehouses (both states), signs, chimneys, shot tower
    const signs: { x: number; y: number; z: number; w: number; row: number }[] = [];
    const cols = { brick: ["#d88a68", "#c87a5a", "#e0a080"], brick3: ["#e8c898", "#d8b888", "#f0d0a0"], plaster: ["#f0e0c0", "#e8d4b8", "#f4e8d0"] };
    const chimneys: THREE.Vector3[] = [];
    for (const [a, b] of [[WX0, BRIDGE.x - BRIDGE.w / 2 - 4], [BRIDGE.x + BRIDGE.w / 2 + 4, WX1]] as const) {
      let x = a;
      while (x < b - 8) {
        const w = Math.min(b - x, 12 + r() * 14), h = 9 + r() * 13, d = 16 + r() * 8, cx = x + w / 2, z0 = SWALL_Z + 14 + r() * 2;
        const kind = (["brick", "brick3", "plaster"] as const)[Math.floor(r() * 3)], col = cols[kind][Math.floor(r() * 3)];
        S.add(kind, box(w - 0.3, h, d), T(cx, sTop + h / 2, z0 + d / 2), col, kind === "plaster" ? 3 : 2.2);
        const gable = r() < 0.55;
        if (gable) { const gg = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4); gg.scale((w - 0.3) * 0.7071, 5 + r() * 3, d * 0.7071 * 0.92); gg.translate(0, 0.5, 0); S.add("slateRoof", gg, T(cx, sTop + h, z0 + d / 2), "#6a6a88", 2); }
        else S.add("stone2", box(w, 0.6, 0.6), T(cx, sTop + h + 0.3, z0 + 0.2), "#e8dcc8", 2);
        const nc = Math.max(2, Math.floor((w - 2) / 2.6)), nr = Math.max(2, Math.floor((h - 3) / 3.2));
        for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
          const wx = cx - w / 2 + 1.5 + (i + 0.5) * ((w - 3) / nc), wy = sTop + 2.6 + j * 3.2; if (i === Math.floor(nc / 2) && r() < 0.6) continue;
          S.add("dark", box(1.2, 1.8, 0.1), T(wx, wy, z0 - 0.02), r() < 0.15 ? "#6a5040" : "#2c3050");
          S.add("stone2", box(1.5, 0.22, 0.25), T(wx, wy + 1.0, z0 - 0.05), "#f0e4cc", 2);
        }
        // loading doors + hoist beam
        const lx = cx + (r() - 0.5) * w * 0.3;
        for (let j = 0; j < nr; j++) S.add("wood", box(1.8, 2.5, 0.15), T(lx, sTop + 1.4 + j * 3.2, z0 - 0.05), ["#5a7a5a", "#7a4a3a", "#4a5a7a"][j % 3], 1);
        S.add("timber", box(0.3, 0.3, 2.2), T(lx, sTop + h - 0.6, z0 - 1.0), "#5a4030", 1);
        if (r() < 0.75 && w > 13) signs.push({ x: cx, y: sTop + h - 1.8, z: z0 - 0.12, w: Math.min(w - 2, 13), row: Math.floor(r() * 6) });
        if (r() < 0.4) chimneys.push(new THREE.Vector3(cx + (r() - 0.5) * w * 0.5, sTop, z0 + d + 4 + r() * 10));
        x += w + (r() < 0.3 ? 2 + r() * 4 : 0);
      }
    }
    for (const c of chimneys.slice(0, 9)) {
      const h = 26 + r() * 16; S.add("brick3", cyl(0.9, 1.5, h, 12), T(c.x, c.y + h / 2, c.z), "#d8a880", 2); S.add("dark", cyl(1.15, 1.1, 1.2, 12), T(c.x, c.y + h, c.z), "#3a3036"); c.y += h + 0.8;
    }
    { // Lambeth shot tower
      const x = 160, z = SWALL_Z + 30, h = 50;
      S.add("brick3", cyl(3.2, 4.4, h, 16), T(x, sTop + h / 2, z), "#ead2a8", 2.5);
      S.add("stone2", cyl(4.2, 4.0, 0.8, 16), T(x, sTop + h - 6, z), "#e8dcc8", 2); S.add("iron", cyl(4.3, 4.3, 1.0, 16, true), T(x, sTop + h - 5.1, z), "#2a2a30");
      S.add("slateRoof", cyl(0.3, 3.4, 4, 16), T(x, sTop + h + 2, z), "#6a6a88", 2);
      for (let i = 0; i < 10; i++) { const a = i * 1.1; S.add("dark", box(0.6, 1.4, 0.2), T(x + Math.sin(a) * (4.3 - i * 0.1), sTop + 5 + i * 4, z + Math.cos(a) * (4.3 - i * 0.1), 0, a), "#2c3050"); }
      chimneys.push(new THREE.Vector3(1e5, 0, 0));
    }
    // ---------------- skyline (hazy): terraces + spires south and north, Westminster Abbey, St Paul's
    const far = (x: number, z: number, w: number, h: number, d: number, col: string, roof?: number) => {
      F.add("far", box(w, h, d), T(x, h / 2, z), col); if (roof) { const g = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4); g.scale(w * 0.71, roof, d * 0.71); g.translate(0, 0.5, 0); F.add("far", g, T(x, h, z), "#8a8aa6"); }
    };
    const fc = ["#d8b8a0", "#e0c8a8", "#c8a898", "#e8d8c0", "#b8a0a0"];
    for (let i = 0; i < 340; i++) {
      const south = i < 170, x = -700 + r() * 1400, z = south ? SWALL_Z + 45 + r() * 330 : -100 - r() * 280;
      if (!south && x > PALACE.x0 - 30 && x < 110 && z > -140) continue;
      const w = 10 + r() * 26, h = 7 + r() * 18; far(x, z, w, h, 8 + r() * 16, fc[i % 5], r() < 0.6 ? 3 + r() * 4 : undefined);
      if (r() < 0.08) { F.add("far", box(4, 22, 4), T(x, 11, z), "#e0d0bc"); F.add("far", pyramid(4.4, 16), T(x, 22, z), "#8a8aa6"); }
      if (r() < 0.12) F.add("far", cyl(0.8, 1.2, 22, 6), T(x + w / 3, 11, z), "#c89878");
    }
    { // Westminster Abbey behind the palace (west towers + nave + transept)
      const ax = -205, az = -150;
      F.add("far", box(18, 30, 80), T(ax, 15, az - 40), "#e8d0b0"); F.add("far", box(60, 26, 14), T(ax, 13, az - 50), "#e8d0b0");
      const rf = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4); rf.scale(13, 8, 57); rf.translate(0, 0.5, 0); F.add("far", rf, T(ax, 30, az - 40), "#7a7a98");
      for (const s of [-1, 1]) { F.add("far", box(9, 62, 9), T(ax + s * 7, 31, az), "#f0dcc0"); for (const t of [-1, 1]) for (const u of [-1, 1]) F.add("far", pyramid(1.4, 6), T(ax + s * 7 + t * 4, 62, az + u * 4), "#f0dcc0"); }
    }
    { // St Paul's far down river
      const sx = 720, sz = -150;
      F.add("far", box(150, 30, 42), T(sx, 15, sz), "#dcd0c8"); F.add("far", cyl(17, 18, 16, 24), T(sx, 38, sz), "#dcd0c8");
      F.add("far", new THREE.SphereGeometry(17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), T(sx, 46, sz, 0, 0, 0, [1, 1.15, 1]), "#a8a8b8");
      F.add("far", cyl(2.5, 3, 12, 8), T(sx, 71, sz), "#dcd0c8"); for (const s of [-1, 1]) F.add("far", box(9, 52, 9), T(sx - 70, 26, sz + s * 14), "#dcd0c8");
    }
    S.build(M, this.group); D.build(M, this.dirtyOnly); C.build(M, this.cleanOnly);
    const farMeshes = F.build(M, this.group, false); for (const m of Object.values(farMeshes)) m.receiveShadow = false;
    // sign boards (atlas rows)
    const atlas = signAtlas(), sm = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.6 });
    for (const s of signs) {
      const g = new THREE.PlaneGeometry(s.w, 1.6), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (s.row + 1 - uv.getY(i)) / 6);
      const m = new THREE.Mesh(g, sm); m.position.set(s.x, s.y, s.z); m.rotation.y = Math.PI; m.receiveShadow = true; this.group.add(m);
    }
    // chimney smoke (rising puffs)
    const puffs = chimneys.filter((c) => c.x < 1e4).slice(0, 9).flatMap((c, ci) => Array.from({ length: 7 }, (_, k) => ({ p: c.clone(), s: 3 + r() * 2, col: new THREE.Color(ci % 2 ? "#a49cb4" : "#9a92a6"), a: 0.75, ph: k / 7 + r() * 0.05, sp: 0, x0: 0, x1: 0 })));
    this.smoke = new PuffField(puffs, puffTex(11)); this.group.add(this.smoke.mesh);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== this.smoke.mesh && !Object.values(farMeshes).includes(m)) { m.castShadow = true; m.receiveShadow = true; } });
  }
  update(t: number, clean: boolean, cam: THREE.Camera, smokeK: number) {
    this.dirtyOnly.visible = !clean; this.cleanOnly.visible = clean;
    this.smoke.update(t, smokeK, cam, 0.06);
  }
}
