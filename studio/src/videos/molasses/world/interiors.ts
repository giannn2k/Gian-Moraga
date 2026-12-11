// MOLASSES WORLD: three small interior sets, far from the town (x 500 / 600 / 700) so they never show in exteriors.
//  - courtroom: wood panelling, coffered ceiling, judge's bench on a dais, rail with balusters, counsel tables, pews,
//    tall windows on the -x wall with sun shafts (light cards) and dust, pendant globes.
//  - office: the accountant's office seen from the corridor door (state.door swings it open), desk with a tower of
//    ledgers, green banker's lamp, shelves of ledgers, window, clock, a little cup of syrup.
//  - kitchen: cosy cutaway (front open), wallpaper, counter with a honey jar, an oak icebox whose upper door opens with
//    state.door, cast-iron range, shelves with jars and pots, window onto snow.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MolKit, painted, pbr, cloneGlb } from "./assets";
import { spines, wallpaper, canvas, toTex } from "./tex";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { NOINK } from "../../lighthouse/ink";
import { ANCHORS } from "./layout";
import { addMolAttrs } from "./tank";

const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

export type Practical = { p: THREE.Vector3; color: string; i: number; dist: number; set: "court" | "office" | "kitchen" };

function shaftTex() {
  const [c, g] = canvas(64, 256); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "rgba(255,240,210,0.0)"); gr.addColorStop(0.15, "rgba(255,240,210,0.55)"); gr.addColorStop(1, "rgba(255,240,210,0.0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const g2 = g.createLinearGradient(0, 0, 64, 0); g2.addColorStop(0, "rgba(0,0,0,1)"); g2.addColorStop(0.2, "rgba(0,0,0,0)"); g2.addColorStop(0.8, "rgba(0,0,0,0)"); g2.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = g2; g.fillRect(0, 0, 64, 256); return toTex(c, true, false);
}

export class Interiors {
  group = new THREE.Group();
  practicals: Practical[] = [];
  private officeDoor = new THREE.Group(); private iceDoor = new THREE.Group();
  private glow: THREE.MeshBasicMaterial[] = [];
  constructor(kit: MolKit, mol: THREE.Material) {
    const mats = {
      floor: pbr(kit, "wood_floor_worn", { vertexColors: true, nscale: 1, roughness: 0.6 }),
      panel: painted(kit, "dark_wooden_planks", { gain: 2.4, base: 0.25, nscale: 1.0, rough: 0.45 }),
      wood: painted(kit, "wood_table_worn", { gain: 1.6, base: 0.3, nscale: 0.8, rough: 0.4 }),
      plaster: painted(kit, "painted_plaster_wall", { gain: 1.0, base: 0.4, nscale: 0.7, rough: 0.85 }),
      paper: new THREE.MeshStandardMaterial({ map: wallpaper(), vertexColors: true, roughness: 0.85 }),
      brass: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.3 }),
      iron: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.45 }),
      books: new THREE.MeshStandardMaterial({ map: spines(9), vertexColors: true, roughness: 0.7 }),
      cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      glassy: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5 }),
      tile: new THREE.MeshStandardMaterial({ map: checker(), vertexColors: true, roughness: 0.5 }),
    };
    (mats.books.map as THREE.Texture).wrapS = THREE.RepeatWrapping;
    this.court(kit, mats); this.office(kit, mats, mol); this.kitchen(kit, mats, mol);
    this.group.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && !m.layers.isEnabled(NOINK)) { m.castShadow = true; m.receiveShadow = true; } });
  }
  private bulb(p: THREE.Vector3, r: number, col: THREE.Color) { const m = new THREE.MeshBasicMaterial({ color: col }); this.glow.push(m); const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); s.position.copy(p); this.group.add(s); return s; }
  private room(B: Buckets, cx: number, cz: number, w: number, d: number, h: number, wallKey: string, wallCol: string, openFront = false, winX: number[] = []) {
    B.add("floor", box(w, 0.1, d), T(cx, -0.05, cz), "#ffffff", 2.2);
    B.add("plaster", box(w, 0.2, d), T(cx, h + 0.1, cz), "#efe6d6", 2);
    B.add(wallKey, box(w, h, 0.2), T(cx, h / 2, cz - d / 2 - 0.1), wallCol, 2);
    if (!openFront) B.add(wallKey, box(w, h, 0.2), T(cx, h / 2, cz + d / 2 + 0.1), wallCol, 2);
    B.add(wallKey, box(0.2, h, d), T(cx + w / 2 + 0.1, h / 2, cz), wallCol, 2);
    // -x wall with window openings (built as pieces around the openings)
    const xw = cx - w / 2 - 0.1, wy0 = 1.0, wy1 = Math.min(h - 0.5, wy0 + 3.6);
    if (!winX.length) B.add(wallKey, box(0.2, h, d), T(xw, h / 2, cz), wallCol, 2);
    else {
      B.add(wallKey, box(0.2, wy0, d), T(xw, wy0 / 2, cz), wallCol, 2); B.add(wallKey, box(0.2, h - wy1, d), T(xw, (h + wy1) / 2, cz), wallCol, 2);
      const edges = [cz - d / 2, ...winX.flatMap((z) => [z - 0.75, z + 0.75]), cz + d / 2];
      for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] > edges[i]) B.add(wallKey, box(0.2, wy1 - wy0, edges[i + 1] - edges[i]), T(xw, (wy0 + wy1) / 2, (edges[i] + edges[i + 1]) / 2), wallCol, 2);
      for (const z of winX) { // frames + muntins
        for (const y of [wy0, wy1, (wy0 + wy1) / 2 + 0.6]) B.add("wood", box(0.25, 0.08, 1.6), T(xw, y, z), "#f2ead8", 2);
        for (const dz of [-0.75, 0, 0.75]) B.add("wood", box(0.25, wy1 - wy0, 0.07), T(xw, (wy0 + wy1) / 2, z + dz), "#f2ead8", 2);
        for (let y = wy0 + 0.9; y < wy1 - 0.2; y += 0.9) B.add("wood", box(0.22, 0.04, 1.5), T(xw, y, z), "#f2ead8", 2);
      }
    }
  }
  private court(kit: MolKit, mats: Record<string, THREE.Material>) {
    const o = ANCHORS.courtroomFloor, cx = o.x, cz = -1.5, W = 14, D = 18, H = 7.5, B = new Buckets(), r = rngOf(3);
    this.room(B, cx, cz, W, D, H, "plaster", "#c9d3b8", false, [-4, 0.5, 5]);
    // wainscot panelling with raised panels
    const wains = (x0: number, z0: number, x1: number, z1: number) => {
      const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2, n = Math.floor(L / 1.1);
      B.add("panel", box(L, 1.6, 0.08), T((x0 + x1) / 2, 0.8, (z0 + z1) / 2, 0, yaw), "#a0603a", 1.5);
      B.add("wood", box(L, 0.1, 0.16), T((x0 + x1) / 2, 1.62, (z0 + z1) / 2, 0, yaw), "#6a3a22", 2);
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; B.add("panel", box(L / n - 0.25, 1.0, 0.05), T(x0 + (x1 - x0) * t, 0.85, z0 + (z1 - z0) * t, 0, yaw).multiply(T(0, 0, 0.05)), "#b8744a", 1.5); }
    };
    wains(cx - W / 2 + 0.01, cz + D / 2, cx + W / 2, cz + D / 2); wains(cx + W / 2 - 0.05, cz - D / 2, cx + W / 2 - 0.05, cz + D / 2);
    // back wall behind the bench: full-height panelling + pilasters + pediment shape
    B.add("panel", box(W, 4.6, 0.1), T(cx, 2.3, cz - D / 2 + 0.06), "#8a4a2a", 1.5);
    for (const dx of [-5, -2.2, 2.2, 5]) B.add("wood", box(0.45, 4.8, 0.25), T(cx + dx, 2.4, cz - D / 2 + 0.15), "#6a3a22", 2);
    B.add("wood", box(W, 0.35, 0.4), T(cx, 4.8, cz - D / 2 + 0.2), "#6a3a22", 2);
    const ped = new THREE.Shape([new THREE.Vector2(-2.4, 0), new THREE.Vector2(2.4, 0), new THREE.Vector2(0, 1.1)]);
    B.add("wood", new THREE.ExtrudeGeometry(ped, { depth: 0.2, bevelEnabled: false }), T(cx, 4.95, cz - D / 2 + 0.1), "#6a3a22", 2);
    B.add("brass", new THREE.CircleGeometry(0.5, 24), T(cx, 5.35, cz - D / 2 + 0.32), "#e8c060", 2);
    // dais + judge's bench
    const bz = ANCHORS.courtroomBench.z;
    B.add("panel", box(7.5, 0.8, 4), T(cx, 0.4, bz - 1.2), "#8a4a2a", 1.5);
    B.add("panel", box(6.2, 1.35, 0.5), T(cx, 0.8 + 0.67, bz + 0.9), "#9a5432", 1.5);
    B.add("wood", box(6.6, 0.1, 1.0), T(cx, 0.8 + 1.38, bz + 0.75), "#5a2e1a", 2);
    for (let i = -2; i <= 2; i++) B.add("panel", box(1.0, 0.8, 0.06), T(cx + i * 1.2, 0.8 + 0.65, bz + 1.17), "#b06a40", 1.5);
    B.add("panel", box(2.2, 1.0, 0.9), T(cx + 4.6, 0.95, bz + 1.6), "#9a5432", 1.5); // witness box
    // the bar rail with balusters across the room
    const rz = cz + 5.3; // the bar: the well (courtroomFloor) in front, the public behind
    for (const [a, b] of [[cx - W / 2, cx - 0.8], [cx + 0.8, cx + W / 2]]) { B.add("wood", box(b - a, 0.12, 0.18), T((a + b) / 2, 1.0, rz), "#6a3a22", 2); B.add("wood", box(b - a, 0.1, 0.18), T((a + b) / 2, 0.08, rz), "#6a3a22", 2); }
    for (let x = cx - W / 2 + 0.2; x < cx + W / 2; x += 0.22) if (Math.abs(x - cx) > 0.85) B.add("wood", new THREE.CylinderGeometry(0.035, 0.05, 0.9, 6), T(x, 0.53, rz), "#7a4a2a", 2);
    // counsel tables + chairs
    for (const dx of [-3.2, 3.2]) { B.add("wood", box(2.4, 0.08, 1.1), T(cx + dx, 0.78, cz - 0.5), "#6a3a22", 2); for (const s of [-1, 1]) for (const t of [-1, 1]) B.add("wood", box(0.08, 0.76, 0.08), T(cx + dx + s * 1.1, 0.38, cz - 0.5 + t * 0.45), "#5a2e1a", 2);
      B.add("cloth", box(0.4, 0.03, 0.3), T(cx + dx + 0.3, 0.83, cz - 0.4, 0, 0.2), "#f2ead6", 2); }
    // pews behind the rail
    for (let k = 0; k < 2; k++) for (const s of [-1, 1]) { const z = rz + 1.0 + k * 1.3, x = cx + s * 4.6;
      B.add("wood", box(3.8, 0.08, 0.45), T(x, 0.45, z), "#7a4a2a", 2); B.add("wood", box(3.8, 0.6, 0.06), T(x, 0.85, z + 0.25), "#7a4a2a", 2); B.add("wood", box(0.08, 0.95, 0.6), T(x - s * 1.9, 0.47, z), "#5a2e1a", 2); }
    // coffered ceiling beams + crown
    for (let x = cx - W / 2 + 2; x < cx + W / 2; x += 2.5) B.add("wood", box(0.3, 0.4, D), T(x, H - 0.2, cz), "#e8dcc0", 2);
    for (let z = cz - D / 2 + 2; z < cz + D / 2; z += 2.5) B.add("wood", box(W, 0.4, 0.3), T(cx, H - 0.2, z), "#e8dcc0", 2);
    B.build(mats, this.group);
    const gs = cloneGlb(kit, "WoodenChair_01", cx, 0.8, bz - 0.3, 0, 0.62); this.group.add(gs); // the judge's high-backed chair
    this.group.add(cloneGlb(kit, "vintage_grandfather_clock_01", cx + W / 2 - 0.6, 0, cz + 4, -Math.PI / 2, 1));
    this.group.add(cloneGlb(kit, "brass_candleholders", cx - 1.8, 0.8 + 1.43, bz + 0.75, 0, 0.45));
    this.group.add(cloneGlb(kit, "book_encyclopedia_set_01", cx + 1.2, 0.8 + 1.43, bz + 0.6, 0.2, 1));
    // pendant globes (practicals)
    for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 4], [3, 4]]) {
      const p = new THREE.Vector3(cx + dx, H - 1.6, cz + dz); this.bulb(p, 0.28, new THREE.Color(2.2, 1.7, 1.1));
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 4), mats.iron); rod.position.set(p.x, H - 0.75, p.z); this.group.add(rod);
      this.practicals.push({ p, color: "#ffc890", i: 6, dist: 12, set: "court" });
    }
    // sun shafts through the three windows + floor patches + dust
    const st = shaftTex(), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0.22, 0.18, 0.12), side: THREE.DoubleSide, fog: false });
    for (const wz of [-4, 0.5, 5]) for (let k = 0; k < 2; k++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 9), sm); s.layers.set(NOINK);
      s.position.set(cx - W / 2 + 3.0, 2.6, cz + wz - 1.2); s.rotation.set(0, Math.PI / 2 + k * 0.6 - 0.3 + 0.4, 0.95); s.renderOrder = 6; this.group.add(s);
    }
    const dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.012, 0.012), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.1), transparent: true, opacity: 0.7, depthWrite: false }), 160);
    for (let i = 0; i < 160; i++) dust.setMatrixAt(i, T(cx - W / 2 + 1 + r() * 4, 0.5 + r() * 4, cz - 6 + r() * 12)); dust.layers.set(NOINK); this.group.add(dust);
    // outside the windows: bright winter sky card
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1, D), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 2.4) })); sky.position.set(cx - W / 2 - 3, 2.8, cz); sky.rotation.y = Math.PI / 2; sky.scale.set(8, 1, 1); this.group.add(sky);
  }
  private office(kit: MolKit, mats: Record<string, THREE.Material>, mol: THREE.Material) {
    const d0 = ANCHORS.officeDoor, desk = ANCHORS.officeDesk, cx = d0.x, B = new Buckets(), r = rngOf(17);
    const W = 5.6, D = 6.2, H = 3.4, cz = d0.z - D / 2;
    this.room(B, cx, cz, W, D, H, "paper", "#d8c8a0", true, [-1.4]);
    // front wall (+z) with the door opening (1.1 m wide), corridor outside
    const zf = d0.z + 0.1;
    B.add("panel", box((W - 1.2) / 2, H, 0.2), T(cx - (W + 1.2) / 4, H / 2, zf), "#7a4a2a", 1.5);
    B.add("panel", box((W - 1.2) / 2, H, 0.2), T(cx + (W + 1.2) / 4, H / 2, zf), "#7a4a2a", 1.5);
    B.add("panel", box(1.2, H - 2.3, 0.2), T(cx, 2.3 + (H - 2.3) / 2, zf), "#7a4a2a", 1.5);
    for (const s of [-1, 1]) B.add("wood", box(0.12, 2.35, 0.3), T(cx + s * 0.62, 1.17, zf), "#4a2a1a", 2);
    B.add("wood", box(1.4, 0.14, 0.3), T(cx, 2.37, zf), "#4a2a1a", 2);
    // corridor: floor, walls, ceiling
    B.add("floor", box(6, 0.1, 4), T(cx, -0.05, zf + 2.1), "#c8b8a0", 2.2);
    for (const s of [-1, 1]) B.add("panel", box(0.2, H, 4), T(cx + s * 3, H / 2, zf + 2.1), "#7a4a2a", 1.5);
    B.add("plaster", box(6, 0.2, 4), T(cx, H + 0.1, zf + 2.1), "#e8dcc4", 2);
    // wainscot in the office
    B.add("panel", box(W, 1.0, 0.06), T(cx, 0.5, cz - D / 2 + 0.04), "#7a4a2a", 1.5); B.add("panel", box(0.06, 1.0, D), T(cx + W / 2 - 0.04, 0.5, cz), "#7a4a2a", 1.5);
    // desk
    const dz = desk.z;
    B.add("wood", box(1.9, 0.07, 0.95), T(cx, 0.78, dz), "#5a2e1a", 2);
    for (const s of [-1, 1]) B.add("wood", box(0.5, 0.74, 0.85), T(cx + s * 0.68, 0.37, dz), "#6a3a22", 2);
    B.add("wood", box(0.9, 0.6, 0.04), T(cx, 0.42, dz + 0.42), "#6a3a22", 2);
    B.add("cloth", box(1.0, 0.01, 0.6), T(cx, 0.82, dz + 0.05), "#2a5a3a", 2); // green blotter
    // the tower of ledgers (leaning stacks)
    let y = 0.815; for (let i = 0; i < 27; i++) { const h = 0.06 + r() * 0.04, w = 0.36 + r() * 0.08;
      B.add("books", box(w, h, 0.28), T(cx - 0.6 + Math.sin(i * 0.7) * 0.03, y + h / 2, dz - 0.15, 0, (r() - 0.5) * 0.3, 0), ["#7a1f1f", "#1f3f6a", "#2f5a2a", "#5a3a1a", "#2a2a2a"][i % 5], 0.3); y += h; }
    let y2 = 0.815; for (let i = 0; i < 10; i++) { const h = 0.06 + r() * 0.04; B.add("books", box(0.34, h, 0.26), T(cx + 0.62, y2 + h / 2, dz - 0.2, 0, (r() - 0.5) * 0.4, 0), ["#5a3a1a", "#7a1f1f", "#1f3f6a"][i % 3], 0.3); y2 += h; }
    // bookshelves of ledgers on the back wall
    for (const sx of [-1.6, 1.6]) { B.add("wood", box(1.5, 2.4, 0.4), T(cx + sx, 1.2, cz - D / 2 + 0.25), "#4a2a1a", 2);
      for (let k = 0; k < 5; k++) { B.add("wood", box(1.4, 0.04, 0.36), T(cx + sx, 0.25 + k * 0.48, cz - D / 2 + 0.28), "#5a3a22", 2);
        B.add("books", box(1.36, 0.36, 0.3), T(cx + sx, 0.25 + k * 0.48 + 0.2, cz - D / 2 + 0.3), "#ffffff", 1.4); } }
    B.build(mats, this.group);
    this.group.add(cloneGlb(kit, "vintage_grandfather_clock_01", cx + W / 2 - 0.4, 0, cz + 1.2, -Math.PI / 2, 1));
    this.group.add(cloneGlb(kit, "WoodenChair_01", cx, 0, dz - 0.85, Math.PI, 0.45));
    { const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.7), new THREE.MeshStandardMaterial({ map: paintingTex(), roughness: 0.6 })); pic.position.set(cx, 1.95, cz - D / 2 + 0.03); this.group.add(pic);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.82, 0.04), mats.brass); fr.position.set(cx, 1.95, cz - D / 2 + 0.01); (fr.geometry as THREE.BufferGeometry).setAttribute("color", new THREE.BufferAttribute(new Float32Array(fr.geometry.attributes.position.count * 3).fill(0.75), 3)); this.group.add(fr); }
    // banker's lamp: brass stem + green glass shade (emissive underside) + bulb
    const lx = cx + 0.25, lz = dz - 0.15;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), mats.brass); stem.position.set(lx, 0.99, lz); this.group.add(stem);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 16), mats.brass); base.position.set(lx, 0.835, lz); this.group.add(base);
    // half-cylinder shade lying along x, open side down
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.34, 20, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#0f7a30", roughness: 0.12, emissive: new THREE.Color("#0c5a20"), side: THREE.DoubleSide }));
    shade.position.set(lx, 1.2, lz + 0.02); this.group.add(shade);
    this.bulb(new THREE.Vector3(lx, 1.16, lz + 0.02), 0.05, new THREE.Color(4, 3, 1.8));
    this.practicals.push({ p: new THREE.Vector3(lx, 1.1, lz + 0.15), color: "#ffcf8a", i: 2.2, dist: 5, set: "office" });
    this.practicals.push({ p: new THREE.Vector3(cx, H - 0.6, cz + 0.5), color: "#ffd8a8", i: 2.5, dist: 9, set: "office" });
    this.bulb(new THREE.Vector3(cx, H - 0.45, cz + 0.5), 0.16, new THREE.Color(2.2, 1.8, 1.2));
    // the little cup of syrup
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.08, 16), new THREE.MeshStandardMaterial({ color: "#f2ece0", roughness: 0.3 })); cup.position.set(cx + 0.55, 0.855, dz + 0.25); this.group.add(cup);
    const syr = new THREE.Mesh(addMolAttrs(new THREE.CircleGeometry(0.04, 16).rotateX(-Math.PI / 2), 0.3, (p) => [p.x * 20, p.z * 20]), mol); syr.position.set(cx + 0.55, 0.89, dz + 0.25); this.group.add(syr);
    // the door (hinged at the -x jamb, swings into the office) with frosted glass and brass knob
    const dg = new Buckets();
    dg.add("panel", box(1.08, 2.28, 0.06), T(0.54, 1.14, 0), "#5a3220", 1.5);
    dg.add("glassy", box(0.7, 0.8, 0.07), T(0.54, 1.62, 0), "#e8f0f0", 2);
    for (const y of [0.45, 0.95]) dg.add("panel", box(0.8, 0.35, 0.08), T(0.54, y, 0), "#6a3c26", 1.5);
    dg.add("brass", new THREE.SphereGeometry(0.04, 10, 8), T(0.95, 1.0, 0.07), "#e0b860", 2); dg.add("brass", new THREE.SphereGeometry(0.04, 10, 8), T(0.95, 1.0, -0.07), "#e0b860", 2);
    dg.build(mats, this.officeDoor); this.officeDoor.position.set(cx - 0.55, 0, zf); this.group.add(this.officeDoor);
    // window light: sky card + shaft
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(4, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.8, 2.3) })); sky.position.set(cx - W / 2 - 1.5, 2, cz); sky.rotation.y = Math.PI / 2; this.group.add(sky);
  }
  private kitchen(kit: MolKit, mats: Record<string, THREE.Material>, mol: THREE.Material) {
    const k0 = ANCHORS.kitchenCounter, cx = k0.x, B = new Buckets();
    const W = 6, D = 4.2, H = 3.0, cz = 0.2 - D / 2 + 1.4;
    this.room(B, cx, cz, W, D, H, "paper", "#ffffff", true, [cz - 0.2]);
    B.add("tile", box(W, 0.02, D), T(cx, 0.01, cz), "#ffffff", 1);
    // cutaway section edges (thick cut walls read as a doll's house)
    for (const s of [-1, 1]) B.add("plaster", box(0.25, H + 0.2, 0.3), T(cx + s * (W / 2 + 0.12), H / 2, cz + D / 2), "#e8dcc8", 2);
    B.add("plaster", box(W + 0.5, 0.3, 0.3), T(cx, H + 0.15, cz + D / 2), "#e8dcc8", 2);
    // counter along the back wall with cupboards, top at 0.92
    const zb = cz - D / 2;
    B.add("wood", box(3.6, 0.88, 0.6), T(cx + 0.6, 0.44, zb + 0.3), "#7a9a7a", 1.5);
    for (let i = 0; i < 4; i++) { B.add("wood", box(0.8, 0.6, 0.04), T(cx - 0.9 + i * 0.9 + 0.15, 0.45, zb + 0.61), "#8aaa88", 1.5); B.add("brass", new THREE.SphereGeometry(0.025, 8, 6), T(cx - 0.6 + i * 0.9 + 0.15, 0.62, zb + 0.64), "#d8b060", 2); }
    B.add("wood", box(3.7, 0.05, 0.66), T(cx + 0.6, 0.905, zb + 0.32), "#c8a070", 2);
    // shelves with jars on the back wall
    for (const y of [1.5, 1.95]) { B.add("wood", box(2.2, 0.04, 0.25), T(cx + 0.9, y, zb + 0.13), "#7a5a3a", 2);
      for (let i = 0; i < 6; i++) B.add("glassy", new THREE.CylinderGeometry(0.06, 0.06, 0.16 + (i % 3) * 0.04, 12), T(cx + 0.0 + i * 0.35, y + 0.1, zb + 0.13), ["#e8d8a0", "#c06040", "#f0f0e0"][i % 3], 2); }
    B.build(mats, this.group);
    // icebox: oak cabinet at the left, brass hinges; the upper door opens (state.door)
    const ix = cx - 2.0, iz = zb + 0.45, IW = 0.95, IH = 1.55, ID = 0.7;
    const I = new Buckets();
    I.add("wood", box(IW, IH, ID), T(ix, IH / 2 + 0.08, iz), "#a8743e", 1.2);
    I.add("wood", box(IW + 0.06, 0.06, ID + 0.06), T(ix, IH + 0.1, iz), "#8a5a2e", 1.2);
    I.add("wood", box(IW - 0.12, IH * 0.52, 0.03), T(ix, IH * 0.28 + 0.08, iz + ID / 2 + 0.015), "#b88450", 1.2);
    I.add("iron", box(IW - 0.25, IH * 0.42 - 0.06, ID - 0.06), T(ix, IH * 0.77 + 0.08, iz + 0.04), "#dfe6ea", 2); // zinc liner (visible when open)
    I.add("cloth", box(0.4, 0.3, 0.35), T(ix - 0.15, IH * 0.68 + 0.1, iz), "#cfe8f4", 2); // ice block
    I.add("cloth", box(IW - 0.3, 0.02, ID - 0.15), T(ix, IH * 0.62 + 0.1, iz), "#9aa6ac", 2); // shelf
    I.build(mats, this.group);
    const jarCold = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.15, 14), mats.glassy); jarCold.position.set(ix + 0.18, IH * 0.62 + 0.19, iz + 0.05); this.group.add(jarCold);
    const dB = new Buckets();
    dB.add("wood", box(IW - 0.1, IH * 0.42, 0.05), T((IW - 0.1) / 2, 0, 0), "#b88450", 1.2);
    dB.add("wood", box(IW - 0.3, IH * 0.3, 0.02), T((IW - 0.1) / 2, 0, 0.035), "#c89460", 1.2);
    dB.add("brass", box(0.06, 0.18, 0.06), T(IW - 0.18, 0, 0.06), "#e0b860", 2);
    for (const y of [-0.22, 0.22]) dB.add("brass", box(0.08, 0.1, 0.05), T(0.02, y, 0.03), "#e0b860", 2);
    dB.build(mats, this.iceDoor); this.iceDoor.position.set(ix - IW / 2 + 0.05, IH * 0.77 + 0.08, iz + ID / 2 + 0.03); this.group.add(this.iceDoor);
    // honey jar on the counter: glass jar + amber honey + lid
    const jx = cx + 0.35, jz = zb + 0.42; // ~ (700.35, 0.93, -2.18)
    const honey = new THREE.Mesh(addMolAttrs(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 20), 0.8, (p) => [p.x * 10, p.y * 10]), mol); honey.position.set(jx, 0.93 + 0.1, jz); this.group.add(honey);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.26, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, transmission: 0, transparent: true, opacity: 0.14, depthWrite: false })); jar.position.set(jx, 0.93 + 0.13, jz); this.group.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.05, 20), new THREE.MeshStandardMaterial({ color: "#c8a040", metalness: 0.8, roughness: 0.3 })); lid.position.set(jx, 0.93 + 0.285, jz); this.group.add(lid);
    this.group.add(cloneGlb(kit, "barrel_stove", cx + 2.4, 0, zb + 0.6, 0, 1.1));
    this.group.add(cloneGlb(kit, "wooden_cutting_board", cx + 1.2, 0.93, zb + 0.32, 0.1, 1));
    this.group.add(cloneGlb(kit, "pot_enamel_01", cx + 1.7, 0.93, zb + 0.3, 0, 1));
    this.group.add(cloneGlb(kit, "jug_01", cx - 0.2, 0.93, zb + 0.3, 0.6, 1));
    this.group.add(cloneGlb(kit, "WoodenChair_01", cx + 1.6, 0, cz + 0.9, -0.5, 0.45));
    // pendant lamp
    const lp = new THREE.Vector3(cx + 0.2, H - 0.75, cz + 0.2); this.bulb(lp, 0.12, new THREE.Color(3, 2.2, 1.2));
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.25, 20, 1, true), new THREE.MeshStandardMaterial({ color: "#2f5a3a", side: THREE.DoubleSide, roughness: 0.5 })); sh.position.set(lp.x, lp.y + 0.12, lp.z); this.group.add(sh);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), mats.iron); cord.position.set(lp.x, H - 0.3, lp.z); this.group.add(cord);
    this.practicals.push({ p: lp.clone().add(new THREE.Vector3(0, -0.2, 0)), color: "#ffcf90", i: 4, dist: 8, set: "kitchen" });
    // window view: snowy roofs card + sky
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.8, 2.3) })); sky.position.set(cx - W / 2 - 1.2, 2, cz); sky.rotation.y = Math.PI / 2; this.group.add(sky);
  }
  update(door: number) {
    this.officeDoor.rotation.y = door * 1.75;  // swings into the office
    this.iceDoor.rotation.y = -door * 1.9;     // icebox door swings out toward the camera-left
  }
}

function checker() {
  const [c, g] = canvas(128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? "#2a3a4a" : "#efe6d2"; g.fillRect(x * 32, y * 32, 32, 32); }
  g.strokeStyle = "rgba(0,0,0,0.35)"; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); }
  const t = toTex(c, true, true); return t;
}
void mergeGeometries;

/** a small oil painting of the tank by the harbour (the company's pride), for the office wall */
function paintingTex() {
  const [c, g] = canvas(256, 180), r = rngOf(5);
  const sky = g.createLinearGradient(0, 0, 0, 110); sky.addColorStop(0, "#3a6ab8"); sky.addColorStop(1, "#bcd4e8"); g.fillStyle = sky; g.fillRect(0, 0, 256, 120);
  g.fillStyle = "#2a4a7a"; g.fillRect(0, 120, 256, 60);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.2})`; g.fillRect(r() * 256, 125 + r() * 50, 10 + r() * 30, 2); }
  g.fillStyle = "#5a3220"; g.fillRect(70, 52, 110, 70); g.beginPath(); g.moveTo(66, 54); g.lineTo(125, 36); g.lineTo(184, 54); g.fill();
  g.strokeStyle = "rgba(0,0,0,0.4)"; for (let y = 62; y < 122; y += 10) { g.beginPath(); g.moveTo(70, y); g.lineTo(180, y); g.stroke(); }
  g.fillStyle = "#8a3a2a"; g.fillRect(0, 90, 60, 32); g.fillRect(196, 84, 60, 38);
  return toTex(c, true, false);
}
