// STINK WORLD: interior sets, far from the river (x 500 corridor, 600 chamber, 700 study, 800 desk). Windows are on the
// -x walls so one directional "sun" (interior preset, from -x) lights them through real openings; shafts are additive
// cards along the sun direction with drifting dust motes.
//  - corridor: Parliament basement, ribbed pointed stone vault, lancet windows, the tub of steaming bleach water with a
//    red velvet curtain hanging into it from a pole, another dragged over the rim dripping onto the floor, more curtains
//    on a sagging rope, buckets, barrels, lanterns.
//  - chamber: House-of-Commons-like: green leather benches in 5 tiers each side facing across the floor, dark panelling,
//    gallery, tall leaded windows with sun beams + dust, table of the house with dispatch boxes + papers, Speaker's
//    chair, big double doors at +z (state.door), gasoliers.
//  - study: a doctor's study: bookshelves, desk with skull, papers, candle, magnifying glass, Broad Street map, window.
//  - desk: table close-up: wall calendar (W.calendar.setPage / state.calendar), gavel + block (state.gavel), stamped
//    law paper, glass of slightly cloudy water (state.murk).
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { StinkKit, cloneGlb } from "./assets";
import { Mats } from "./mats";
import { T, box, cyl, archCurve, archShape, archRing, wallWithHoles, extrudeProfileZ, sweep } from "./geo";
import { bookRow, skull, gavel } from "./props";
import { canvas, toTex, wispTex, calendarPage, dayPage, lawPaper, paperSheet, mapChart } from "./tex";
import { PuffField } from "./river";
import { PRESETS, keyDir } from "./presets";
import { ANCHORS } from "./layout";

export type Practical = { p: THREE.Vector3; color: string; i: number; dist: number };

function shaftTex() {
  const [c, g] = canvas(64, 256); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "rgba(255,236,200,0.0)"); gr.addColorStop(0.12, "rgba(255,236,200,0.6)"); gr.addColorStop(0.7, "rgba(255,236,200,0.25)"); gr.addColorStop(1, "rgba(255,236,200,0.0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const g2 = g.createLinearGradient(0, 0, 64, 0); g2.addColorStop(0, "rgba(0,0,0,1)"); g2.addColorStop(0.25, "rgba(0,0,0,0)"); g2.addColorStop(0.75, "rgba(0,0,0,0)"); g2.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = g2; g.fillRect(0, 0, 64, 256); return toTex(c, true, false);
}

/** draped cloth sheet: width along local x, hanging down -y, vertical folds (amp), optional bottom flare */
function cloth(w: number, h: number, folds: number, amp: number, seed: number) {
  const g = new THREE.PlaneGeometry(w, h, Math.max(8, folds * 6), 10), p = g.attributes.position, r = rngOf(seed);
  const ph = r() * 6;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), v = 0.5 - y / h; // 0 top .. 1 bottom
    p.setZ(i, Math.sin((x / w) * folds * Math.PI * 2 + ph) * amp * (0.55 + 0.6 * v) + Math.sin(x * 9 + ph) * 0.015);
    p.setY(i, y - h / 2 - (Math.sin(x * 3 + ph) * 0.04) * v); }
  g.computeVertexNormals(); return g;
}

export class Interiors {
  group = new THREE.Group();
  practicals: Practical[] = [];
  dust: { mesh: THREE.InstancedMesh; base: THREE.Vector3[]; dir: THREE.Vector3 }[] = [];
  shafts: THREE.Mesh[] = []; shaftMat: THREE.MeshBasicMaterial;
  steam: PuffField; drips: THREE.InstancedMesh; dripSrc: THREE.Vector3[] = [];
  bleach: THREE.ShaderMaterial; murkMat: THREE.MeshStandardMaterial;
  doors: THREE.Group[] = []; gavelHead: THREE.Group;
  calendar: { setPage: (p: number) => void; pages: THREE.Mesh[]; page: number };
  constructor(kit: StinkKit, M: Mats) {
    this.shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0.28, 0.22, 0.14), side: THREE.DoubleSide, fog: false });
    this.bleach = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uT; varying vec2 vP;
        float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
        void main(){ float n = vn(vP * 3. + uT * 0.2) * 0.6 + vn(vP * 9. - uT * 0.3) * 0.4;
          vec3 c = mix(vec3(0.62, 0.70, 0.58), vec3(0.85, 0.9, 0.78), n);
          float rip = 0.; for (int i = 0; i < 3; i++) { vec2 o = vec2(float(i) * 0.37 - 0.3, 0.2 - float(i) * 0.25); float ph = fract(uT * 0.7 + float(i) * 0.33); rip += smoothstep(0.03, 0., abs(length(vP - o) - ph * 0.5)) * (1. - ph); }
          float foam = smoothstep(0.72, 0.9, vn(vP * 14. + 3.)) * 0.5 + smoothstep(0.85, 1.0, length(vP) / 1.0) * 0.4;
          c += vec3(0.25) * rip + vec3(0.2) * foam; gl_FragColor = vec4(c, 1.); }` });
    this.murkMat = new THREE.MeshStandardMaterial({ color: "#d8dcb8", transparent: true, opacity: 0.55, roughness: 0.2, depthWrite: false });
    this.corridor(kit, M); this.chamber(kit, M); this.study(kit, M);
    const d = this.desk(kit, M); this.calendar = d.calendar; this.gavelHead = d.gavel;
    // steam over the tub
    const r = rngOf(5), tub = ANCHORS.corridorTub;
    this.steam = new PuffField(Array.from({ length: 14 }, (_, i) => ({ p: new THREE.Vector3(tub.x + (r() - 0.5) * 1.4, 0.95, tub.z + (r() - 0.5) * 1.4), s: 0.7 + r() * 0.6, col: new THREE.Color("#f4f0ff"), a: 0.55, ph: i / 14, sp: 0, x0: 0, x1: 0 })), wispTex());
    this.group.add(this.steam.mesh);
    this.drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 4).scale(1, 1.7, 1), new THREE.MeshStandardMaterial({ color: "#c02838", roughness: 0.1 }), this.dripSrc.length * 2);
    this.group.add(this.drips);
    this.group.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent && !(m.material instanceof THREE.MeshBasicMaterial)) { m.castShadow = true; m.receiveShadow = true; } });
    for (const s of this.shafts) { s.castShadow = false; s.receiveShadow = false; }
  }

  /** add sun-shaft cards + dust from a window centre (light travels along -keyDir of the interior preset) */
  private shaft(c: THREE.Vector3, w: number, L: number, k = 1) {
    const dir = keyDir(PRESETS.interior).negate(), z0 = new THREE.Vector3(0, 0, 1), xa = z0.clone().addScaledVector(dir, -z0.dot(dir)).normalize(), xb = new THREE.Vector3().crossVectors(dir, xa).normalize();
    for (const xAxis of [xa, xb]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, L), this.shaftMat); const zAxis = new THREE.Vector3().crossVectors(xAxis, dir);
      m.matrixAutoUpdate = false; m.matrix.makeBasis(xAxis, dir.clone().negate(), zAxis).setPosition(c.clone().addScaledVector(dir, L / 2)); m.renderOrder = 7; this.group.add(m); this.shafts.push(m);
      void k;
    }
    const n = 60, r = rngOf(Math.floor(c.z * 13 + c.x)), dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.014, 0.014), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.6, 1.25), transparent: true, opacity: 0.8, depthWrite: false }), n);
    const base: THREE.Vector3[] = []; for (let i = 0; i < n; i++) base.push(c.clone().addScaledVector(dir, r() * L * 0.8).addScaledVector(xa, (r() - 0.5) * w).addScaledVector(xb, (r() - 0.5) * w));
    dm.frustumCulled = false; this.group.add(dm); this.dust.push({ mesh: dm, base, dir });
  }
  private lantern(kit: StinkKit, B: Buckets, M: Mats, x: number, y: number, z: number, wallDx: number) {
    B.add("iron", box(Math.abs(wallDx) + 0.05, 0.04, 0.04), T(x - wallDx / 2, y + 0.42, z), "#2a2a30");
    this.group.add(cloneGlb(kit, "wooden_lantern_01", x, y, z, 0, 0.9));
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6).scale(1, 1.6, 1), M.flame); f.position.set(x, y + 0.2, z); this.group.add(f);
    this.practicals.push({ p: new THREE.Vector3(x, y + 0.25, z), color: "#ffb060", i: 5, dist: 9 });
  }

  // ------------------------------------------------------------------ corridor
  private corridor(kit: StinkKit, M: Mats) {
    const B = new Buckets(), cx = 500, W = 5, SP = 3.0, K = 0.6, z0 = -20, z1 = 12, r = rngOf(31), tub = ANCHORS.corridorTub;
    B.add("flags", box(W + 1.2, 0.2, z1 - z0), T(cx, -0.1, (z0 + z1) / 2), "#a88a78", 2.5);
    // walls: -x wall with lancet windows, +x wall plain
    const winZ = [-12.4, -4, 4.4];
    B.add("stone2", wallWithHoles(z1 - z0, 3.5, 0.6, winZ.map((z) => [-(z - (z0 + z1) / 2), 1.1, 1.25, 2.4, 0.9] as [number, number, number, number, number])), T(cx - W / 2 - 0.6, 0, (z0 + z1) / 2, 0, Math.PI / 2), "#d8a878", 2.2);
    B.add("stone2", box(0.6, 3.5, z1 - z0), T(cx + W / 2 + 0.3, 1.75, (z0 + z1) / 2), "#d8a878", 2.2);
    for (const z of winZ) { B.add("stone2", archRing(1.1, 2.4, 0.9, 0.18, 0.3, 1.25), T(cx - W / 2 - 0.05, 0, z, 0, Math.PI / 2), "#f6e0bc", 1.5);
      B.add("glass", new THREE.ShapeGeometry(archShape(1.1, 1.25, 2.4, 0.9) as THREE.Shape, 6), T(cx - W / 2 - 0.45, 0, z, 0, Math.PI / 2), "#ffffff");
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.6, 2.1) })); sky.position.set(cx - W / 2 - 2.2, 2.2, z); sky.rotation.y = Math.PI / 2; this.group.add(sky);
      this.shaft(new THREE.Vector3(cx - W / 2 - 0.3, 1.95, z), 1.0, 7.5); }
    // vault + ribs + end walls
    const prof = archCurve(W, SP, K, 16).map((p) => new THREE.Vector2(p.x + cx, p.y));
    B.add("vault", extrudeProfileZ(prof, z0, z1, 8, 2.0), undefined, "#d0a07c");
    for (let z = z0 + 1.6; z < z1; z += 3.2) B.add("stone2", archRing(W - 0.5, SP, (K * W - 0.25) / (W - 0.5), 0.25, 0.4, 0), T(cx, 0, z - 0.2), "#f2dcb6", 1.5);
    for (const [z, s] of [[z0, 1], [z1, -1]] as const) { const g = wallWithHoles(W + 1.2, 6.5, 0.5, s > 0 ? [[0, 1.6, 0, 2.2, 0.8]] : []); B.add("stone2", g, T(cx, 0, z - (s > 0 ? 0.5 : 0)), "#e0c098", 2.2); }
    B.add("dark", new THREE.ShapeGeometry(archShape(1.6, 0, 2.2, 0.8) as THREE.Shape, 6), T(cx, 0, z0 - 0.6), "#2a2030");
    // tub: staves, hoops, bleach water, pole on trestles, curtains
    B.add("planks", cyl(1.12, 1.0, 0.92, 28, true), T(tub.x, 0.46, tub.z), "#c89a68", 0.5);
    B.add("planks", new THREE.CircleGeometry(1.0, 24), T(tub.x, 0.06, tub.z, -Math.PI / 2), "#a07850", 0.5);
    for (const y of [0.15, 0.5, 0.84]) B.add("iron", new THREE.TorusGeometry(1.0 + y * 0.13 + 0.03, 0.025, 5, 32), T(tub.x, y, tub.z, Math.PI / 2), "#3a3238");
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.08, 32), this.bleach); water.position.set(tub.x, 0.8, tub.z); water.rotation.x = -Math.PI / 2; this.group.add(water);
    for (const dz of [-1.8, 1.8]) { for (const s of [-1, 1]) B.add("timber", box(0.08, 2.5, 0.08), T(tub.x + s * 0.55, 1.2, tub.z + dz, 0, 0, s * 0.25), "#8a6a48", 1); }
    B.add("timber", cyl(0.05, 0.05, 4.0, 8), T(tub.x, 2.35, tub.z, Math.PI / 2), "#9a7a58");
    const vel = (g: THREE.BufferGeometry, m: THREE.Matrix4, col: string) => B.add("velvet", g, m, col, 0.6);
    vel(cloth(1.7, 2.1, 3, 0.09, 3), T(tub.x + 0.02, 2.38, tub.z, 0, Math.PI / 2), "#c41e2c");
    const bunch = new THREE.IcosahedronGeometry(0.5, 2); { const p = bunch.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const f = 1 + 0.2 * Math.sin(v.x * 11) * Math.cos(v.z * 9); p.setXYZ(i, v.x * f * 1.5, v.y * f * 0.25, v.z * f * 1.3); } bunch.computeVertexNormals(); }
    vel(bunch, T(tub.x - 0.2, 0.82, tub.z + 0.15), "#8a1420");
    // second curtain dragged over the rim (+x side) down to a pool on the floor
    const over = new THREE.CatmullRomCurve3([new THREE.Vector3(tub.x + 0.4, 0.78, tub.z), new THREE.Vector3(tub.x + 0.95, 0.98, tub.z), new THREE.Vector3(tub.x + 1.18, 0.9, tub.z), new THREE.Vector3(tub.x + 1.3, 0.35, tub.z + 0.05), new THREE.Vector3(tub.x + 1.5, 0.03, tub.z + 0.1), new THREE.Vector3(tub.x + 2.1, 0.02, tub.z + 0.2)]);
    vel(sweep(over, 30, (u) => Array.from({ length: 17 }, (_, i) => new THREE.Vector2((i / 16 - 0.5) * (1.3 + u * 0.4), Math.sin(i * 1.5 + u * 4) * 0.06)), 0.5), new THREE.Matrix4(), "#a8182a");
    B.add("plainS", new THREE.CircleGeometry(0.9, 20), T(tub.x + 1.9, 0.012, tub.z + 0.3, -Math.PI / 2, 0, 0, [1.3, 1, 1]), "#5a4a50");
    for (let i = 0; i < 7; i++) this.dripSrc.push(new THREE.Vector3(tub.x + 1.27 + (r() - 0.5) * 0.1, 0.55, tub.z - 0.6 + i * 0.2));
    for (let i = 0; i < 5; i++) this.dripSrc.push(new THREE.Vector3(tub.x + (r() - 0.5) * 0.05, 1.2, tub.z - 0.7 + i * 0.35));
    // rope with curtains along the +x wall
    const rope = new THREE.CatmullRomCurve3([new THREE.Vector3(cx + 2.2, 3.0, 8), new THREE.Vector3(cx + 2.0, 2.6, 0), new THREE.Vector3(cx + 2.0, 2.65, -8), new THREE.Vector3(cx + 2.2, 3.0, -16)]);
    B.add("iron", sweep(rope, 40, () => [0, 1, 2, 3, 4, 5].map((i) => new THREE.Vector2(Math.cos(i * 1.05) * 0.02, Math.sin(i * 1.05) * 0.02)), 1), undefined, "#c8b088");
    for (const [z, col, h] of [[5.5, "#b01a28", 2.0], [1.0, "#8a1222", 2.2], [-9.5, "#c42232", 2.1], [-14, "#9a1626", 1.9]] as const) {
      const u = (8 - z) / 24, p = rope.getPoint(u); vel(cloth(2.4, h, 3, 0.1, Math.floor(z * 7 + 50)), T(p.x - 0.05, p.y, z, 0, Math.PI / 2), col);
      B.add("plainS", new THREE.CircleGeometry(0.6, 16), T(p.x - 0.2, 0.012, z, -Math.PI / 2, 0, 0, [1, 2, 1]), "#6a5a60");
    }
    // clutter: buckets, barrels of chloride of lime, crates, mop, lanterns
    this.group.add(cloneGlb(kit, "wooden_bucket_01", tub.x - 1.5, 0, tub.z + 1.2, 0.4, 1), cloneGlb(kit, "wooden_bucket_02", tub.x + 1.1, 0, tub.z - 1.6, 1, 1),
      cloneGlb(kit, "barrel_03", cx - 1.7, 0, -9, 0.3, 1), cloneGlb(kit, "barrel_03", cx - 1.8, 0, -10.1, 1.2, 1), cloneGlb(kit, "wooden_crate_02", cx + 1.6, 0, 9, 0.2, 1.2),
      cloneGlb(kit, "wooden_stool_01", tub.x - 1.6, 0, tub.z - 1.0, 0.6, 1), cloneGlb(kit, "wooden_barrels_01", cx - 1.6, 0, 8.5, 0.7, 1));
    for (const z of [-16, -7, 2, 9]) this.lantern(kit, B, M, cx + W / 2 - 0.35, 2.1, z, 0.35);
    B.build(M, this.group);
  }

  // ------------------------------------------------------------------ chamber
  private chamber(kit: StinkKit, M: Mats) {
    const B = new Buckets(), cx = 600, W = 17, z0 = -15, z1 = 14, H = 12, r = rngOf(51);
    B.add("floorWood", box(W, 0.2, z1 - z0), T(cx, -0.1, (z0 + z1) / 2), "#c89a6a", 2);
    B.add("leather", box(2.2, 0.02, z1 - z0 - 3), T(cx, 0.01, (z0 + z1) / 2 + 1), "#3a7050", 1.5);
    for (const s of [-1, 1]) B.add("plain", box(0.06, 0.025, z1 - z0 - 3), T(cx + s * 1.35, 0.012, (z0 + z1) / 2 + 1), "#c83030");
    // walls: panelling to 4.2 m, gallery, stone above with tall windows on BOTH side walls (sun enters the -x ones)
    const winZ = [-10, -4.5, 1, 6.5];
    for (const s of [-1, 1]) {
      const xw = cx + s * W / 2;
      B.add("panel", box(0.3, 4.2, z1 - z0), T(xw - s * 0.15, 2.1, (z0 + z1) / 2), "#b87048", 1.5);
      B.add("stone2", wallWithHoles(z1 - z0, H - 4.2, 0.5, winZ.map((z) => [-(z - (z0 + z1) / 2), 2.2, 1.4, 5.6, 0.8] as [number, number, number, number, number])), T(xw + (s < 0 ? -0.5 : 0), 4.2, (z0 + z1) / 2, 0, Math.PI / 2), "#e8d4b4", 2.2);
      for (const z of winZ) {
        B.add("stone2", archRing(2.2, 5.6, 0.8, 0.22, 0.35, 1.4), T(xw - s * 0.05 + (s < 0 ? 0 : -0.35), 4.2, z, 0, Math.PI / 2), "#f4e4c8", 1.5);
        B.add("glass", new THREE.ShapeGeometry(archShape(2.2, 1.4, 5.6, 0.8) as THREE.Shape, 6), T(xw + s * 0.3, 4.2, z, 0, Math.PI / 2), "#ffffff");
        B.add("stone2", box(0.14, 6.6, 0.14), T(xw + s * 0.25, 4.2 + 4.5, z), "#f4e4c8", 1.5);
        if (s < 0) this.shaft(new THREE.Vector3(xw - 0.2, 8.6, z), 2.0, 13);
      }
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.65, 2.2) })); sky.position.set(xw + s * 3, 8.5, (z0 + z1) / 2); sky.rotation.y = Math.PI / 2; this.group.add(sky);
      // gallery front
      B.add("panel", box(1.6, 0.25, z1 - z0 - 2), T(xw - s * 0.8, 4.2, (z0 + z1) / 2 - 1), "#7a4428", 1.5);
      B.add("panel", box(0.12, 1.0, z1 - z0 - 2), T(xw - s * 1.6, 4.85, (z0 + z1) / 2 - 1), "#a8643a", 1.5);
      for (let z = z0 + 1.5; z < z1 - 2; z += 0.5) B.add("panel", box(0.08, 0.8, 0.08), T(xw - s * 1.55, 4.75, z), "#6a3a20", 1);
      for (let z = z0 + 2; z < z1 - 2; z += 3) B.add("panel", box(0.2, 0.3, 0.6), T(xw - s * 1.3, 3.95, z), "#6a3a20", 1);
    }
    // benches: 5 tiers each side; gangway at z = 5.5
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const x = cx + s * (3.0 + i * 1.05), fy = i * 0.38;
      B.add("panel", box(1.05, fy + 0.02, z1 - z0 - 4), T(x + s * 0.1, fy / 2, (z0 + z1) / 2 - 0.5), "#a8643a", 1.5);
      for (const [za, zb] of [[z0 + 2.5, 4.9], [6.1, z1 - 3.5]]) {
        const L = zb - za, zc = (za + zb) / 2;
        B.add("leather", box(0.62, 0.16, L), T(x, fy + 0.4, zc), "#3a8a4c", 1);
        B.add("leather", box(0.14, 0.55, L), T(x + s * 0.33, fy + 0.72, zc, 0, 0, s * 0.12), "#33804a", 1);
        B.add("panel", box(0.5, 0.33, L), T(x, fy + 0.16, zc), "#6a3a22", 1.5);
        for (let z = za + 0.4; z < zb; z += 2.2) B.add("leather", new THREE.SphereGeometry(0.03, 6, 4), T(x + s * 0.27, fy + 0.85, z), "#205a30");
        B.add("panel", box(0.7, 0.75, 0.1), T(x, fy + 0.45, za), "#6a3a22", 1.5); B.add("panel", box(0.7, 0.75, 0.1), T(x, fy + 0.45, zb), "#6a3a22", 1.5);
      }
    }
    // table of the house + dispatch boxes + mace + papers
    B.add("table", box(2.0, 0.1, 6.0), T(cx, 0.9, -6), "#7a4a2a", 1.2);
    B.add("panel", box(1.8, 0.8, 5.8), T(cx, 0.45, -6), "#6a3a22", 1.2);
    for (const s of [-1, 1]) { B.add("table", box(0.55, 0.3, 0.38), T(cx + s * 0.6, 1.1, -3.6), "#5a3018", 0.5); B.add("gold", box(0.58, 0.04, 0.4), T(cx + s * 0.6, 1.26, -3.6), "#ffffff"); }
    B.add("gold", cyl(0.035, 0.035, 1.5, 8), T(cx - 0.3, 1.0, -7.2, 0, 0, Math.PI / 2), "#ffffff"); B.add("gold", new THREE.SphereGeometry(0.12, 10, 8), T(cx + 0.45, 1.0, -7.2), "#ffffff");
    // Speaker's chair: high canopied gothic chair at the -z end on a dais
    B.add("panel", box(4, 0.6, 3), T(cx, 0.3, z0 + 2), "#7a4428", 1.5);
    B.add("panel", box(1.4, 3.6, 1.0), T(cx, 0.6 + 1.8, z0 + 1.2), "#5a3018", 1.2);
    B.add("leather", box(1.0, 0.18, 0.8), T(cx, 1.15, z0 + 1.8), "#3a8a4c", 1);
    B.add("panel", box(2.2, 0.3, 1.6), T(cx, 0.6 + 3.75, z0 + 1.5), "#6a3a20", 1.2);
    for (const s of [-1, 1]) B.add("panel", box(0.15, 3.6, 0.15), T(cx + s * 1.0, 0.6 + 1.8, z0 + 2.2), "#6a3a20", 1.2);
    B.add("panel", new THREE.ConeGeometry(0.9, 1.4, 4, 1).rotateY(Math.PI / 4), T(cx, 0.6 + 3.9 + 0.7, z0 + 1.5), "#6a3a20", 1.2);
    for (const s of [-1, 1]) B.add("gold", new THREE.ConeGeometry(0.12, 1.0, 4), T(cx + s * 0.7, 4.7, z0 + 1.4), "#ffffff");
    // end walls: -z panelled with tracery, +z with the big pointed doorway
    B.add("panel", box(W, 4.2, 0.3), T(cx, 2.1, z0 - 0.15), "#a8643a", 1.5);
    B.add("tracery", box(W, H - 4.2, 0.3), T(cx, 4.2 + (H - 4.2) / 2, z0 - 0.15), "#d8c0a0", 2);
    B.add("panel", wallWithHoles(W, H, 0.4, [[0, 3.0, 0, 3.6, 0.75]]), T(cx, 0, z1), "#a8643a", 1.5);
    B.add("stone2", archRing(3.0, 3.6, 0.75, 0.3, 0.5, 0), T(cx, 0, z1 - 0.1), "#f0dcb8", 1.5);
    B.add("dark", box(3.2, 5.6, 0.1), T(cx, 2.8, z1 + 1.2), "#4a3040");
    for (const s of [-1, 1]) { // door leaves on hinges at the jambs
      const g = new THREE.Group(); g.position.set(cx + s * 1.5, 0, z1 + 0.05); this.group.add(g); this.doors.push(g);
      const leaf = new Buckets(), lw = 1.5;
      leaf.add("timber", box(lw, 4.4, 0.12), T(-s * lw / 2, 2.2, 0), "#7a4a2a", 0.8);
      for (const y of [0.6, 2.0, 3.6]) leaf.add("iron", box(lw - 0.1, 0.08, 0.03), T(-s * lw / 2, y, -0.07), "#2a2a30");
      for (let y = 0.3; y < 4.2; y += 0.5) for (let x = 0.2; x < lw; x += 0.4) leaf.add("iron", new THREE.SphereGeometry(0.025, 5, 4), T(-s * x, y, -0.07), "#2a2a30");
      leaf.add("gold", new THREE.TorusGeometry(0.1, 0.02, 5, 12), T(-s * (lw - 0.25), 1.3, -0.09), "#ffffff");
      leaf.build(M, g);
    }
    // ceiling: dark coffered timber with gold bosses
    B.add("panel", box(W, 0.3, z1 - z0), T(cx, H + 0.15, (z0 + z1) / 2), "#8a5634", 2);
    for (let x = cx - W / 2 + 1.7; x < cx + W / 2; x += 3.4) B.add("panel", box(0.3, 0.5, z1 - z0), T(x, H - 0.25, (z0 + z1) / 2), "#7a4628", 2);
    for (let z = z0 + 2; z < z1; z += 3) { B.add("panel", box(W, 0.5, 0.3), T(cx, H - 0.25, z), "#7a4628", 2); for (let x = cx - W / 2 + 1.7; x < cx + W / 2; x += 3.4) B.add("gold", new THREE.SphereGeometry(0.15, 8, 6), T(x, H - 0.5, z), "#ffffff"); }
    // gasoliers
    for (const z of [-7, 2]) {
      B.add("gold", cyl(0.03, 0.03, 3.6, 4), T(cx, H - 1.8, z), "#ffffff"); B.add("gold", new THREE.TorusGeometry(1.0, 0.04, 6, 24), T(cx, H - 3.6, z, Math.PI / 2), "#ffffff");
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, p = new THREE.Vector3(cx + Math.cos(a), H - 3.45, z + Math.sin(a)); const gm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.lampGlass); gm.position.copy(p); this.group.add(gm); }
      this.practicals.push({ p: new THREE.Vector3(cx, H - 3.6, z), color: "#ffc080", i: 9, dist: 16 });
    }
    // order papers scattered on the benches and floor
    const pm = new THREE.MeshStandardMaterial({ map: paperSheet(7), roughness: 0.8, side: THREE.DoubleSide });
    const papers = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.21, 0.29), pm, 40);
    for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, onBench = i < 26, tier = Math.floor(r() * 5), x = onBench ? cx + s * (3.0 + tier * 1.05) : cx + (r() - 0.5) * 3, y = onBench ? tier * 0.38 + 0.49 : 0.015, z = z0 + 3 + r() * (z1 - z0 - 7);
      papers.setMatrixAt(i, T(x + (r() - 0.5) * 0.2, y, z, -Math.PI / 2, r() * 6, 0)); }
    papers.receiveShadow = true; this.group.add(papers);
    for (const [x, z] of [[cx + 0.3, -6.5], [cx - 0.4, -5], [cx + 0.1, -8]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), pm); p.position.set(x, 0.96, z); p.rotation.set(-Math.PI / 2, 0, r()); this.group.add(p); }
    B.build(M, this.group);
  }

  // ------------------------------------------------------------------ study
  private study(kit: StinkKit, M: Mats) {
    const B = new Buckets(), cx = 700, W = 5.4, z0 = -3.6, z1 = 2.6, H = 3.4, d = ANCHORS.doctorDesk;
    B.add("floorWood", box(W, 0.1, z1 - z0), T(cx, -0.05, (z0 + z1) / 2), "#c08a5a", 1.6);
    B.add("velvet", box(2.8, 0.02, 2.0), T(cx + 0.3, 0.012, d.z + 0.3), "#7a2430", 0.5); B.add("velvet", box(2.5, 0.022, 1.7), T(cx + 0.3, 0.013, d.z + 0.3), "#3a5a7a", 0.5);
    B.add("plaster", box(W, 0.2, z1 - z0), T(cx, H + 0.1, (z0 + z1) / 2), "#f0e4d0", 2);
    // walls: lower panelling + green upper
    const wall = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { B.add("plaster", g, m, "#7aa07a", 2); };
    wall(box(W, H, 0.2), T(cx, H / 2, z0 - 0.1)); wall(box(0.2, H, z1 - z0), T(cx + W / 2 + 0.1, H / 2, (z0 + z1) / 2));
    B.add("plaster", wallWithHoles(z1 - z0, H, 0.3, [[-(-1.0 - (z0 + z1) / 2), 1.2, 0.9, 2.3, 0.6]]), T(cx - W / 2 - 0.3, 0, (z0 + z1) / 2, 0, Math.PI / 2), "#7aa07a", 2);
    for (const [g, m] of [[box(W, 1.0, 0.06), T(cx, 0.5, z0 + 0.03)], [box(0.06, 1.0, z1 - z0), T(cx + W / 2 - 0.03, 0.5, (z0 + z1) / 2)]] as const) B.add("panel2", g, m, "#a0603a", 1);
    B.add("panel2", box(W, 0.08, 0.08), T(cx, 1.02, z0 + 0.06), "#6a3a20", 1);
    B.add("glass", new THREE.ShapeGeometry(archShape(1.2, 0.9, 2.3, 0.6) as THREE.Shape, 6), T(cx - W / 2 - 0.15, 0, -1.0, 0, Math.PI / 2), "#ffffff");
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.65, 2.2) })); sky.position.set(cx - W / 2 - 1.5, 1.8, -1); sky.rotation.y = Math.PI / 2; this.group.add(sky);
    this.shaft(new THREE.Vector3(cx - W / 2 - 0.2, 1.6, -1.0), 1.1, 4.5);
    // curtains either side of the window
    for (const s of [-1, 1]) B.add("velvet", cloth(0.6, 2.6, 2, 0.06, 9 + s), T(cx - W / 2 + 0.08, 2.75, -1.0 + s * 0.9, 0, Math.PI / 2), "#8a2030", 0.6);
    // bookshelves (+ procedural book rows) on the back wall, cabinet, armchair
    this.group.add(cloneGlb(kit, "wooden_bookshelf_worn", cx - 1.2, 0, z0 + 0.25, 0, 1), cloneGlb(kit, "wooden_bookshelf_worn", cx + 0.4, 0, z0 + 0.25, 0, 1));
    for (let k = 0; k < 5; k++) bookRow(B, cx + 1.8, 0.1 + k * 0.42, z0 + 0.25, 0, 0.9, 70 + k);
    for (const bx of [cx - 1.2, cx + 0.4]) for (let k = 0; k < 5; k++) bookRow(B, bx, 0.12 + k * 0.4, z0 + 0.3, 0, 1.0, Math.floor(bx * 3) + k);
    B.add("panel2", box(1.1, 2.2, 0.35), T(cx + 1.8, 1.1, z0 + 0.05), "#7a4a2a", 1);
    for (let k = 0; k < 6; k++) B.add("panel2", box(1.0, 0.04, 0.33), T(cx + 1.8, 0.08 + k * 0.42, z0 + 0.2), "#5a3018", 1);
    this.group.add(cloneGlb(kit, "GothicCabinet_01", cx + W / 2 - 0.55, 0, 0.9, -Math.PI / 2, 0.8), cloneGlb(kit, "ArmChair_01", cx - 1.6, 0, 1.4, 2.4, 1));
    this.group.add(cloneGlb(kit, "marble_bust_01", cx + W / 2 - 0.5, 2.25, 0.6, -1.9, 0.9), cloneGlb(kit, "mantel_clock_01", cx + W / 2 - 0.5, 2.25, 1.3, -1.57, 1.1));
    // the map on the wall
    const map = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshStandardMaterial({ map: mapChart(), roughness: 0.8 })); map.position.set(cx + W / 2 - 0.02, 1.9, -1.6); map.rotation.y = -Math.PI / 2; this.group.add(map);
    B.add("panel2", box(0.04, 1.0, 1.3), T(cx + W / 2 - 0.01, 1.9, -1.6), "#3a2010", 1);
    // desk: kneehole desk with drawers, leather top; skull, papers, books, candle, magnifier, chemistry set, inkwell
    const dz = d.z - 0.6, top = 0.78;
    B.add("table", box(1.7, 0.06, 0.85), T(cx, top - 0.03, dz), "#6a3a20", 0.8); B.add("leather", box(1.3, 0.005, 0.6), T(cx, top + 0.003, dz), "#2f6a3a", 0.6);
    for (const s of [-1, 1]) { B.add("table", box(0.5, top - 0.06, 0.8), T(cx + s * 0.6, (top - 0.06) / 2, dz), "#7a4422", 0.8); for (let k = 0; k < 3; k++) B.add("gold", new THREE.SphereGeometry(0.02, 6, 4), T(cx + s * 0.6, 0.15 + k * 0.22, dz + 0.41), "#ffffff"); }
    skull(B, cx - 0.5, top, dz - 0.15, 0.5);
    bookRow(B, cx + 0.62, top, dz - 0.25, Math.PI / 2, 0.4, 91);
    for (let k = 0; k < 4; k++) B.add("book", box(0.3, 0.05, 0.22), T(cx + 0.5, top + 0.025 + k * 0.05, dz + 0.15, 0, k * 0.2), ["#6a2a2a", "#2a4a6a", "#5a4a2a", "#2a5a3a"][k], 0.2);
    B.add("dark", cyl(0.035, 0.04, 0.06, 10), T(cx + 0.25, top + 0.03, dz - 0.2), "#1a1a2a"); B.add("plain", cyl(0.003, 0.006, 0.3, 4), T(cx + 0.27, top + 0.15, dz - 0.2, 0, 0, -0.3), "#f4f0e8");
    const pm = new THREE.MeshStandardMaterial({ map: paperSheet(11), roughness: 0.8 });
    for (const [x, z, a] of [[0.0, 0.05, 0.2], [-0.15, 0.1, -0.3], [0.12, 0.0, 0.5]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), pm); p.position.set(cx + x, top + 0.008, dz + z); p.rotation.set(-Math.PI / 2, 0, a); this.group.add(p); }
    this.group.add(cloneGlb(kit, "wooden_candlestick", cx - 0.2, top, dz - 0.3, 0, 1.2), cloneGlb(kit, "magnifying_glass_01", cx + 0.15, top + 0.01, dz + 0.15, 0.4, 1).rotateX(-Math.PI / 2),
      cloneGlb(kit, "chemistry_set", cx + W / 2 - 0.6, 0.86, -2.9, -0.4, 1.4), cloneGlb(kit, "WoodenChair_01", cx, 0, dz - 0.75, 0, 1));
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.8, 1), M.flame); fl.position.set(cx - 0.2, top + 0.3, dz - 0.3); this.group.add(fl);
    this.practicals.push({ p: new THREE.Vector3(cx - 0.2, top + 0.35, dz - 0.3), color: "#ffb060", i: 2.5, dist: 5 });
    B.add("table", box(1.1, 0.05, 0.55), T(cx + W / 2 - 0.6, 0.84, -2.9), "#6a3a20", 0.8); B.add("table", box(1.0, 0.82, 0.5), T(cx + W / 2 - 0.6, 0.41, -2.9), "#5a2e18", 0.8);
    B.build(M, this.group);
  }

  // ------------------------------------------------------------------ desk (inserts)
  private desk(kit: StinkKit, M: Mats) {
    const B = new Buckets(), cx = 800, top = ANCHORS.lawDesk.y, zW = -1.6;
    B.add("table", box(2.6, 0.08, 1.4), T(cx, top - 0.04, -0.4), "#b8794a", 0.9);
    B.add("table", box(2.5, top - 0.08, 1.3), T(cx, (top - 0.08) / 2, -0.4), "#6a3a20", 0.9);
    B.add("leather", box(1.4, 0.004, 0.75), T(cx - 0.25, top + 0.002, -0.4), "#3a7a50", 0.6);
    B.add("floorWood", box(6, 0.1, 6), T(cx, -0.05, 0), "#b88a5a", 1.6);
    // back wall: panelling + patterned paper
    B.add("panel2", box(6, 1.2, 0.1), T(cx, 0.6, zW - 0.05), "#9a5a34", 1); B.add("panel2", box(6, 0.08, 0.14), T(cx, 1.22, zW - 0.04), "#5a3018", 1);
    B.add("plaster", box(6, 2.6, 0.1), T(cx, 1.2 + 1.3, zW - 0.05), "#c89a6a", 2);
    for (let x = cx - 3; x < cx + 3; x += 0.32) B.add("plain", box(0.05, 2.6, 0.01), T(x, 2.5, zW + 0.005), "#b07a52");
    // window light from -x
    B.add("plaster", box(0.1, 3.8, 6), T(cx - 3, 1.9, 0), "#c89a6a", 2);
    this.shaft(new THREE.Vector3(cx - 2.4, 1.9, -0.4), 0.9, 3.0);
    // props: law paper, gavel + block, glass, inkwell + quill, books, candle, pocket watch
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.41), new THREE.MeshStandardMaterial({ map: lawPaper(), roughness: 0.85 })); lp.position.set(cx - 0.05, top + 0.006, -0.35); lp.rotation.set(-Math.PI / 2, 0, 0.08); lp.receiveShadow = true; this.group.add(lp);
    const wood = M.table;
    const block = new THREE.Mesh(cyl(0.09, 0.1, 0.035, 20), wood); block.position.set(cx - 0.5, top + 0.018, -0.3); this.group.add(block);
    const gv = gavel(wood); const gp = new THREE.Group(); gp.position.set(cx - 0.5, top + 0.075, -0.3 + 0.24); gp.add(gv); gv.position.set(0, 0, -0.24); gv.rotation.y = 0; this.group.add(gp);
    const glass = ANCHORS.glass, prof = [[0.0, 0], [0.032, 0], [0.035, 0.005], [0.04, 0.13], [0.037, 0.13], [0.033, 0.008], [0.0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y));
    const gm = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), new THREE.MeshStandardMaterial({ color: "#e8f0ff", transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2, envMapIntensity: 2.5, side: THREE.DoubleSide, depthWrite: false }));
    gm.position.copy(glass); gm.scale.setScalar(1.6); gm.renderOrder = 9; this.group.add(gm);
    const wm = new THREE.Mesh(cyl(0.0355 * 1.6, 0.033 * 1.6, 0.095 * 1.6, 24), this.murkMat); wm.position.set(glass.x, glass.y + 0.013 + 0.076, glass.z); wm.renderOrder = 8; this.group.add(wm);
    const specks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0018, 4, 3), new THREE.MeshBasicMaterial({ color: "#8a7a50" }), 30); const rr = rngOf(9);
    for (let i = 0; i < 30; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * 0.048; specks.setMatrixAt(i, T(glass.x + Math.cos(a) * d, glass.y + 0.025 + rr() * 0.13, glass.z + Math.sin(a) * d)); } this.group.add(specks);
    B.add("dark", cyl(0.04, 0.045, 0.05, 12), T(cx + 0.35, top + 0.025, -0.75), "#1a1a2e"); B.add("plain", cyl(0.002, 0.005, 0.2, 4), T(cx + 0.37, top + 0.1, -0.75, 0, 0, -0.35), "#f4f0e8");
    for (let k = 0; k < 5; k++) B.add("book", box(0.34, 0.06, 0.25), T(cx + 0.9, top + 0.03 + k * 0.06, -0.8, 0, k * 0.15 - 0.3), ["#6a2a2a", "#2a4a6a", "#5a4a2a", "#2a5a3a", "#4a2a4a"][k], 0.2);
    this.group.add(cloneGlb(kit, "brass_candleholders", cx - 1.0, top, -0.9, 0, 0.7), cloneGlb(kit, "jug_01", cx + 1.0, top, -0.3, 0.5, 0.8));
    // calendar: backing board + a pad of month pages (June 1858 ... ), each a separate mesh so pages can fly
    const cal = ANCHORS.calendar;
    B.add("timber", box(0.42, 0.62, 0.02), T(cal.x, cal.y, zW + 0.01), "#5a3a22", 0.5);
    B.add("gold", cyl(0.008, 0.008, 0.04, 6), T(cal.x, cal.y + 0.33, zW + 0.02, Math.PI / 2), "#ffffff");
    // tear-off day pad: 15 July 1858 -> 2 August 1858 (the bill went through in about eighteen days); the last page stays
    const months: [number, number, number][] = Array.from({ length: 19 }, (_, i) => { const d = 15 + i; return d <= 31 ? [6, d, 0] : [7, d - 31, i === 18 ? 1 : 0]; });
    const pages = months.map(([m, y, c], i) => { const g = new THREE.PlaneGeometry(0.34, 0.425); g.translate(0, -0.2125, 0);
      const p = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: dayPage(m, y, 1858, c === 1), roughness: 0.85, side: THREE.DoubleSide })); p.position.set(cal.x, cal.y + 0.2, zW + 0.03 + (months.length - i) * 0.0015); this.group.add(p); return p; });
    const calendar = { pages, page: 0, setPage: (pg: number) => {
      calendar.page = pg = Math.min(pg, months.length - 1);
      pages.forEach((p, i) => {
        const t = Math.max(0, Math.min(1, (pg - i) / 1.4)), base = new THREE.Vector3(cal.x, cal.y + 0.2, zW + 0.03 + (months.length - i) * 0.0015);
        p.visible = t < 1 && i < pg + 3;
        if (t <= 0) { p.position.copy(base); p.rotation.set(0, 0, 0); return; }
        const e = t * t; // tear off the top, flip up and fly to the camera-left, tumbling
        p.position.set(base.x - e * 1.6 + Math.sin(t * 6 + i) * 0.1 * t, base.y + Math.sin(t * Math.PI) * 0.35 - e * 0.2, base.z + t * 0.9);
        p.rotation.set(-t * 2.2, t * (1.5 + (i % 3) * 0.4), Math.sin(t * 5 + i) * 0.6 * t);
      });
    } };
    calendar.setPage(0);
    B.build(M, this.group);
    return { calendar, gavel: gp };
  }

  update(t: number, s: { gavel: number; murk: number; calendar: number; door: number; steam: number }, cam: THREE.Camera, shaftK: number) {
    this.bleach.uniforms.uT.value = t;
    this.steam.update(t, s.steam, cam, 0.25, 1.6);
    // drips: 2 per source, falling with a period of ~0.9 s
    const m = new THREE.Matrix4();
    this.dripSrc.forEach((p, i) => { for (let k = 0; k < 2; k++) { const ph = ((t * 1.1 + i * 0.37 + k * 0.5) % 1), fall = p.y < 1 ? p.y - 0.02 : p.y - 0.78; const y = p.y - ph * ph * fall; m.makeTranslation(p.x, y, p.z); this.drips.setMatrixAt(i * 2 + k, m); } });
    this.drips.instanceMatrix.needsUpdate = true;
    for (const D of this.dust) { D.base.forEach((b, i) => { m.makeTranslation(b.x + Math.sin(t * 0.3 + i) * 0.12, b.y + Math.sin(t * 0.21 + i * 1.7) * 0.15, b.z + Math.cos(t * 0.25 + i * 0.9) * 0.12); m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(cam.quaternion)); D.mesh.setMatrixAt(i, m); }); D.mesh.instanceMatrix.needsUpdate = true; D.mesh.visible = shaftK > 0; }
    this.shaftMat.opacity = shaftK; for (const sh of this.shafts) sh.visible = shaftK > 0;
    this.doors.forEach((d, i) => { d.rotation.y = (i ? -1 : 1) * -s.door * 1.4; });
    // gavel: 0 rest, 0..0.6 raise, 0.6..0.75 strike, settles
    const g = s.gavel, lift = g < 0.6 ? Math.sin((g / 0.6) * Math.PI / 2) * 0.9 : g < 0.75 ? 0.9 * (1 - (g - 0.6) / 0.15) : 0.08 * Math.sin((g - 0.75) * 30) * (1 - (g - 0.75) / 0.25);
    this.gavelHead.rotation.x = lift;
    this.murkMat.color.set("#e8ecd8").lerp(new THREE.Color("#a89a58"), s.murk); this.murkMat.opacity = 0.25 + 0.55 * s.murk;
    this.calendar.setPage(s.calendar);
  }
}
