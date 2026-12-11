// STINK WORLD: Bazalgette's intercepting sewer under construction (x 1000, runs toward -z). Egg-shaped brick profile
// (3 m half-width at the crown, 5.1 m above the walking level). Sections:
//   z +2..-8   open cut: only the invert + lower walls are bricked; above, the excavation with timber poling boards and
//              struts, open to the sky (daylight + a windlass over the shaft, ladders);
//   z -8..-24  vault turned over timber centring ribs + lagging, scaffolding, mud floor with planks;
//   z -24..-62 finished: clean brick, a stone ledge either side of the flowing channel, lamps on brackets.
// Oil lamps everywhere (bloom + pooled point lights), wheelbarrows, brick stacks, cement bags, tools, rats.
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { StinkKit, cloneGlb } from "./assets";
import { Mats } from "./mats";
import { T, box, cyl, extrudeProfileZ } from "./geo";
import { wheelbarrow, brickStack } from "./props";
import { Practical } from "./interiors";
import { ANCHORS } from "./layout";

const WH = 3.0, HH = 3.2, CY = 1.9;
/** egg profile: t from a0..a1 (t = -PI/2 is the invert, PI/2 the crown) */
export const egg = (a0: number, a1: number, n: number, sc = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * (i / n); return new THREE.Vector2(WH * sc * Math.cos(t) * (0.78 + 0.22 * Math.sin(t)), CY + HH * sc * Math.sin(t)); });
export const eggHalfWidth = (y: number) => { const s = Math.max(-1, Math.min(1, (y - CY) / HH)), c = Math.sqrt(1 - s * s); return WH * c * (0.78 + 0.22 * s); };

export class Tunnel {
  group = new THREE.Group();
  practicals: Practical[] = [];
  water: THREE.ShaderMaterial;
  constructor(kit: StinkKit, M: Mats) {
    const B = new Buckets(), cx = ANCHORS.tunnelMouth.x, r = rngOf(77), full = egg(-Math.PI / 2 * 3, Math.PI / 2, 40);
    const shift = (pts: THREE.Vector2[]) => pts.map((p) => new THREE.Vector2(p.x + cx, p.y));
    // ---- brickwork
    B.add("sewerBrick", extrudeProfileZ(shift(full), -62, -8, 18, 0.8), undefined, "#d89480");
    const lowerArc = egg(-Math.PI / 2 - 1.75, -Math.PI / 2 + 1.75, 24);
    B.add("sewerBrick", extrudeProfileZ(shift(lowerArc), -8, 2, 4, 0.8), undefined, "#d89480");
    // ragged top course of the part-built walls
    for (const s of [-1, 1]) for (let z = 1.8; z > -8; z -= 0.45) { const y = lowerArc[s < 0 ? lowerArc.length - 1 : 0].y, x = lowerArc[s < 0 ? lowerArc.length - 1 : 0].x;
      if (r() < 0.7) B.add("brick", box(0.22, 0.08, 0.42), T(cx + x * 1.0 + s * 0.0, y + 0.04 + (r() < 0.3 ? 0.08 : 0), z, 0, r() * 0.1), "#d07858", 0.25); }
    // floor levels: mud + planks in the works, stone ledges + channel in the finished part
    const fw = eggHalfWidth(0);
    B.add("mud", box(2 * fw + 0.4, 0.3, 26), T(cx, -0.15, -11), "#9a7050", 2);
    for (let z = 1; z > -23; z -= 2.5) B.add("planks", box(0.9, 0.06, 2.4), T(cx + (r() - 0.5) * 0.3, 0.03, z, 0, (r() - 0.5) * 0.08), "#c8a070", 1);
    for (const s of [-1, 1]) B.add("stone2", box(fw - 0.4, 0.3, 38), T(cx + s * (0.4 + (fw - 0.4) / 2), -0.15, -43), "#d8c0a8", 1.5);
    this.water = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } },
      vertexShader: `varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position,1.)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uT; varying vec2 vP; float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
        void main(){ float n = vn(vec2(vP.x * 6., vP.y * 1.5 + uT * 2.)) ; vec3 c = mix(vec3(0.12, 0.16, 0.17), vec3(0.3, 0.34, 0.3), n); c += vec3(0.4, 0.35, 0.25) * smoothstep(0.82, 0.95, n); gl_FragColor = vec4(c, 1.); }` });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 38), this.water); wm.rotation.x = -Math.PI / 2; wm.position.set(cx, -0.35, -43); this.group.add(wm);
    // ---- timber centring ribs + lagging under the new vault, scaffolding
    const rib = egg(-Math.PI / 2 + 1.75, Math.PI / 2 + (Math.PI - 1.75 - 0.0), 20, 0.94);
    for (let z = -9; z > -23.5; z -= 1.4) {
      B.add("planks", extrudeProfileZ(shift(rib), z - 0.12, z + 0.12, 1, 0.5), undefined, "#c89060");
      const sp = rib[0], ep = rib[rib.length - 1];
      for (const p of [sp, ep]) B.add("timber", box(0.2, p.y + 0.0, 0.2), T(cx + p.x * 0.98, p.y / 2, z), "#8a6440", 1);
      B.add("timber", box(Math.abs(ep.x - sp.x), 0.2, 0.2), T(cx, sp.y, z), "#9a7048", 1);
    }
    B.add("planks", extrudeProfileZ(shift(egg(-Math.PI / 2 + 1.8, Math.PI / 2 + (Math.PI - 1.8), 20, 0.935)), -23.5, -8.8, 1, 1.0), undefined, "#b08058");
    for (let z = -11; z > -22; z -= 3.3) for (const s of [-1, 1]) { // scaffold bays
      const x = cx + s * (fw - 0.5);
      B.add("timber", box(0.12, 2.6, 0.12), T(x, 1.3, z), "#8a6440", 1); B.add("timber", box(0.12, 2.6, 0.12), T(x, 1.3, z - 1.6), "#8a6440", 1);
      B.add("planks", box(0.7, 0.06, 1.9), T(x - s * 0.05, 1.6, z - 0.8), "#c8a070", 1);
      B.add("timber", box(0.06, 0.06, 2.2), T(x, 2.0, z - 0.8, 0.9), "#8a6440", 1);
      if (r() < 0.6) brickStack(B, x, 1.63, z - 0.8, 0, 3, Math.floor(z * 10));
    }
    // ---- the open cut: soil walls with poling boards and struts, shaft windlass, ladders, end face
    const lw = lowerArc[0], ys = lw.y;
    for (const s of [-1, 1]) {
      const x = cx + s * (Math.abs(lw.x) + 0.3);
      B.add("mud", box(1.2, 7.4 - ys, 12), T(x + s * 0.6, ys + (7.4 - ys) / 2, -3), "#9a7458", 2);
      for (let z = 2.2; z > -8; z -= 0.42) B.add("planks", box(0.06, 7.4 - ys, 0.38), T(x, ys + (7.4 - ys) / 2, z), r() < 0.2 ? "#a88058" : "#c89a68", 1);
      for (const y of [ys + 1.2, ys + 3.4]) B.add("timber", box(0.2, 0.25, 10.5), T(x - s * 0.15, y, -3), "#7a5638", 1);
    }
    for (const z of [0, -3.5, -7]) for (const y of [ys + 1.2, ys + 3.4]) B.add("timber", cyl(0.12, 0.12, 2 * Math.abs(lw.x) + 0.3, 8), T(cx, y, z, 0, 0, Math.PI / 2), "#9a7048", 1);
    B.add("mud", box(2 * Math.abs(lw.x) + 3, 7.4, 1), T(cx, 3.2, 2.6), "#9a7458", 2);
    for (let x = -lw.x * -1 - 0.2; x < Math.abs(lw.x); x += 0.42) B.add("planks", box(0.38, 7.4 - ys, 0.06), T(cx + x, ys + (7.4 - ys) / 2, 2.05), "#c89a68", 1);
    B.add("mud", box(60, 1, 60), T(cx, 7.0, 33), "#8aa060", 3);
    B.add("brick", box(8, 8, 0.5), T(cx, 2, -62.3), "#b87060", 0.8);
    for (const s of [-1, 1]) B.add("mud", box(20, 1, 12), T(cx + s * (Math.abs(lw.x) + 10.9), 7.0, -3), "#8aa060", 3);
    B.add("mud", box(60, 1, 60), T(cx, 7.0, -8 - 30), "#8aa060", 3);
    // windlass over the shaft
    for (const s of [-1, 1]) { B.add("timber", box(0.18, 3.2, 0.18), T(cx + s * 2.6, 9.0, -3.5, 0.25), "#7a5638", 1); B.add("timber", box(0.18, 3.2, 0.18), T(cx + s * 2.6, 9.0, -2.0, -0.25), "#7a5638", 1); }
    B.add("timber", cyl(0.22, 0.22, 5.4, 10), T(cx, 10.4, -2.75, 0, 0, Math.PI / 2), "#9a7048", 1);
    B.add("iron", cyl(0.015, 0.015, 7.6, 4), T(cx + 0.4, 6.6, -2.75), "#c8b088");
    this.group.add(cloneGlb(kit, "wooden_bucket_02", cx + 0.4, 2.6, -2.75, 0, 1.3));
    this.group.add(cloneGlb(kit, "wooden_ladder", cx - Math.abs(lw.x) + 0.25, ys, 0.8, Math.PI / 2, 1.4));
    // ---- props on the floor
    wheelbarrow(B, cx - 0.6, 0.06, -4.5, 0.3, "#7a5a40"); wheelbarrow(B, cx + 0.8, 0.0, -14, -2.6, "#c86a4a"); wheelbarrow(B, cx - 0.5, 0.0, -20, 2.9);
    brickStack(B, cx + 1.0, 0.0, -2.0, 0.1, 6, 3); brickStack(B, cx - 1.1, 0.0, -9.5, -0.2, 5, 4); brickStack(B, cx + 1.05, 0.0, -18, 0.3, 4, 5);
    for (const [x, z, y] of [[0.9, -6, 0.1], [1.1, -6.6, 0.3], [-1.0, -15, 0.2]]) this.group.add(cloneGlb(kit, "cement_bag", cx + x, 0, z, y * 6, 1));
    this.group.add(cloneGlb(kit, "rusted_spade_01", cx + 1.3, 0.55, -3.0, 0.5, 1).rotateZ(-0.3), cloneGlb(kit, "sledgehammer_01", cx - 1.2, 0.5, -12.5, 1.0, 1).rotateZ(0.35),
      cloneGlb(kit, "wooden_bucket_01", cx + 0.6, 0, -11.5, 0, 1), cloneGlb(kit, "wooden_barrels_01", cx - 1.0, 0, -1.0, 0.4, 0.8),
      cloneGlb(kit, "street_rat", cx + 0.9, 0.02, -30, 2.3, 1.6), cloneGlb(kit, "street_rat", cx + 1.1, 0.02, -30.4, 1.6, 1.6), cloneGlb(kit, "street_rat", cx - 0.3, 0.03, -7.2, -0.6, 1.6));
    // ---- lamps: lanterns on wall brackets every 5 m, alternate sides
    let k = 0;
    for (let z = -1; z > -60; z -= 4.6, k++) {
      const s = k % 2 ? 1 : -1, y = 2.0, x = cx + s * (eggHalfWidth(y) - 0.35);
      B.add("iron", box(0.4, 0.04, 0.04), T(x + s * 0.18, y + 0.42, z), "#2a2a30");
      this.group.add(cloneGlb(kit, "Lantern_01", x, y, z, 0, 1.7));
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.5, 1), M.flame); f.position.set(x, y + 0.22, z); this.group.add(f);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.8, 0.3), transparent: true, opacity: 0.35, depthWrite: false })); halo.position.copy(f.position); this.group.add(halo);
      this.practicals.push({ p: new THREE.Vector3(x - s * 0.3, y + 0.3, z), color: "#ffa850", i: 7, dist: 11 });
    }
    for (const [x, z] of [[0.95, -6.3], [-1.1, -15.5]]) { this.group.add(cloneGlb(kit, "vintage_oil_lamp", cx + x, 0.72, z, 0, 1)); const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.flame); f.position.set(cx + x, 0.92, z); this.group.add(f); }
    B.build(M, this.group);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material instanceof THREE.MeshBasicMaterial)) { m.castShadow = true; m.receiveShadow = true; } });
  }
  update(t: number) { this.water.uniforms.uT.value = t; }
}
