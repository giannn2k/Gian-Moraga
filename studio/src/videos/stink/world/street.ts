// STINK WORLD: the rooftops / street set on the north bank west of the palace. A cobbled lane runs down the slope to
// the river wall between two rows of stepped brick terrace houses (slate roofs, chimney stacks with pots, sash
// windows, doors, steps); a privy at the top of the lane; a cutaway trench down the lane shows the drain (open half
// pipe with flowing sludge) that runs from the privy to the brick outfall in the river wall.
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { StinkKit, cloneGlb } from "./assets";
import { Mats } from "./mats";
import { T, box, cyl, sweep, arcSection } from "./geo";
import { lampPost } from "./props";
import { northGround, LANE, PIPE_PTS, NWALL_Z, OUTFALL, ANCHORS } from "./layout";

const BRICKS = ["#e09a78", "#d48868", "#e8b090", "#c87a60", "#f0c0a0", "#d89c80"];
const DOORS = ["#2f5a3a", "#7a2a22", "#24406a", "#3a2a22", "#5a4a2a"];

export class Street {
  group = new THREE.Group();
  sludgeMat: THREE.ShaderMaterial;
  privyDoor = new THREE.Group();
  practicals: THREE.Vector3[] = [];
  constructor(kit: StinkKit, M: Mats) {
    const B = new Buckets(), r = rngOf(4242), G = northGround;
    // ---- terrain (sloping ground mesh) with a gap for the trench
    const x0 = -262, x1 = -122, z0 = -130, z1 = NWALL_Z - 3, PX = PIPE_PTS[0].x, TW = 0.8;
    const terrain = (xa: number, xb: number, za: number, zb: number, nx: number, nz: number) => {
      const tg = new THREE.PlaneGeometry(xb - xa, zb - za, nx, nz); tg.rotateX(-Math.PI / 2); tg.translate((xa + xb) / 2, 0, (za + zb) / 2);
      const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setY(i, G(tp.getX(i), tp.getZ(i)) - 0.02);
      tg.computeVertexNormals(); B.add("mud", tg, undefined, "#b49478", 3);
    };
    terrain(x0, PX - TW, z0, z1, 50, 46); terrain(PX + TW, x1, z0, z1, 22, 46); terrain(PX - TW, PX + TW, z0, -86.5, 1, 20);
    // lane cobbles (strips either side of the trench)
    const lx = LANE.x, px = PIPE_PTS[0].x, tw = 0.8; // trench half width
    const laneStrip = (xa: number, xb: number) => {
      const g = new THREE.PlaneGeometry(xb - xa, -LANE.z1 + LANE.z0, 2, 30); g.rotateX(-Math.PI / 2); g.translate((xa + xb) / 2, 0, (LANE.z0 + LANE.z1) / 2);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, G(p.getX(i), p.getZ(i)) + 0.03); g.computeVertexNormals(); B.add("cobble", g, undefined, "#c8b8a8", 2);
    };
    laneStrip(lx - LANE.w / 2, px - tw); laneStrip(px + tw, lx + LANE.w / 2);
    // ---- terrace houses, stepping down the slope (west row faces +x, east row faces -x)
    const house = (side: number, zc: number, w: number, seed: number) => {
      const rr = rngOf(seed), xf = lx + side * (LANE.w / 2 + 1.0), depth = 9, gy = G(xf, zc + w / 2) - 0.3, floors = 2 + (rr() < 0.4 ? 1 : 0), fh = 2.9, H = 0.6 + floors * fh;
      const xc = xf + side * depth / 2, col = BRICKS[Math.floor(rr() * BRICKS.length)], ry = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      B.add("brick", box(depth, H + 0.6, w - 0.05), T(xc, gy + (H + 0.6) / 2 - 0.3, zc), col, 2.2);
      B.add("stone2", box(0.3, 0.25, w), T(xf + side * 0.0, gy + 0.6 + fh - 0.1, zc), "#f0e4cc", 2);
      // roof (ridge along z) + chimney stack with pots on the party wall
      const rf = new THREE.Shape([new THREE.Vector2(-depth / 2 - 0.4, 0), new THREE.Vector2(depth / 2 + 0.4, 0), new THREE.Vector2(0, 3.4)]);
      const rg = new THREE.ExtrudeGeometry(rf, { depth: w + 0.1, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.1) / 2);
      B.add("roof", rg, T(xc, gy + H, zc), ["#6a6a8a", "#5e6280", "#74708a"][Math.floor(rr() * 3)], 2);
      const cz = zc - w / 2, cx = xc + side * (rr() - 0.5) * 2;
      B.add("brick", box(1.0, 2.2, 2.0), T(cx, gy + H + 2.6, cz), col, 1.2);
      B.add("stone2", box(1.2, 0.2, 2.2), T(cx, gy + H + 3.75, cz), "#e8dcc8", 1.2);
      for (let k = 0; k < 4; k++) B.add("plain", cyl(0.12, 0.15, 0.55, 8), T(cx, gy + H + 4.1, cz - 0.75 + k * 0.5), ["#c86a48", "#b85a3a", "#d88058"][k % 3]);
      // front: door + windows
      const at = (u: number, y: number, dz = 0) => T(xf, y, zc + u, 0, ry).multiply(T(0, 0, dz));
      const du = (rr() < 0.5 ? -1 : 1) * w * 0.25;
      B.add("wood", box(1.0, 2.1, 0.12), at(du, gy + 0.3 + 1.05, 0.02), DOORS[Math.floor(rr() * DOORS.length)], 1);
      B.add("stone2", box(1.4, 0.2, 0.25), at(du, gy + 2.5, 0.06), "#f0e4cc", 1.5);
      B.add("stone2", box(1.4, 0.3, 0.7), at(du, gy + 0.15, 0.3), "#d8ccb8", 1.5);
      for (let f = 0; f < floors; f++) for (const u of f === 0 ? [-du] : [-w * 0.25, w * 0.25]) {
        const wy = gy + 0.6 + f * fh + 1.45;
        B.add("glass", box(0.95, 1.45, 0.05), at(u, wy, 0.0), "#9aa8d0");
        B.add("plain", box(1.1, 0.08, 0.1), at(u, wy, 0.06), "#f4f0e6"); B.add("plain", box(0.07, 1.5, 0.1), at(u, wy, 0.06), "#f4f0e6");
        B.add("stone2", box(1.3, 0.12, 0.25), at(u, wy - 0.8, 0.1), "#f0e4cc", 1.5); B.add("stone2", box(1.3, 0.2, 0.15), at(u, wy + 0.85, 0.05), "#f0e4cc", 1.5);
        if (rr() < 0.3) B.add("plain", box(0.95, 0.5, 0.06), at(u, wy + 0.45, 0.04), ["#c84a3a", "#e8d8b8", "#4a6a9a"][Math.floor(rr() * 3)]);
      }
      // back yards with low walls (rear, away from the lane)
      B.add("brick2", box(0.25, 1.6, w), T(xf + side * (depth + 5), G(xf + side * (depth + 5), zc) + 0.5, zc), "#b88070", 1.5);
      B.add("brick2", box(5, 1.6, 0.25), T(xf + side * (depth + 2.5), G(xf + side * (depth + 2.5), zc - w / 2) + 0.5, zc - w / 2), "#b88070", 1.5);
      if (rr() < 0.4) this.group.add(cloneGlb(kit, rr() < 0.5 ? "wooden_barrels_01" : "wooden_bucket_02", xf + side * (depth + 2), G(xf + side * (depth + 2), zc), zc + 1, rr() * 6, 1));
    };
    for (const side of [-1, 1]) { let z = LANE.z0 - 6; let k = 0; while (z > LANE.z1 + 8) { const w = 4.6 + r() * 1.2; house(side, z - w / 2, w, 100 + k * 13 + (side > 0 ? 7 : 0)); z -= w; k++; } }
    // a second row of houses behind each row (aerial richness, simpler)
    for (const side of [-1, 1]) for (let z = -46; z > -118; z -= 6) {
      const x = lx + side * (LANE.w / 2 + 18 + r() * 2), gy = G(x, z) - 0.3, h = 5.6 + r() * 3;
      B.add("brick", box(8, h, 5.8), T(x, gy + h / 2, z), BRICKS[Math.floor(r() * 6)], 2.2);
      const rf = new THREE.Shape([new THREE.Vector2(-4.4, 0), new THREE.Vector2(4.4, 0), new THREE.Vector2(0, 3)]); const rg = new THREE.ExtrudeGeometry(rf, { depth: 5.9, bevelEnabled: false }); rg.translate(0, 0, -2.95);
      B.add("roof", rg, T(x, gy + h, z), "#66688a", 2);
      B.add("brick", box(0.9, 1.8, 1.6), T(x + (r() - 0.5) * 3, gy + h + 2.3, z - 2.9), "#d08a6a", 1);
      for (const u of [-1.5, 1.5]) B.add("glass", box(0.05, 1.3, 0.9), T(x - side * 4.02, gy + 2.2, z + u), "#9aa8d0");
    }
    // ---- privy at the top of the lane
    const pv = ANCHORS.privy, pz = pv.z - 1.5, py = G(pv.x, pz);
    B.add("wood", box(1.4, 2.3, 1.4), T(pv.x, py + 1.15, pz - 0.05), "#9a7a5a", 0.8);
    const prf = new THREE.Shape([new THREE.Vector2(-0.9, 0), new THREE.Vector2(0.9, 0), new THREE.Vector2(0.9, 0.35)]); const prg = new THREE.ExtrudeGeometry(prf, { depth: 1.8, bevelEnabled: false }); prg.translate(0, 0, -0.9);
    B.add("wood", prg, T(pv.x, py + 2.3, pz, 0, Math.PI / 2), "#6a5038", 0.8);
    B.add("plain", box(1.6, 0.25, 1.6), T(pv.x, py + 0.1, pz), "#8a7a6a");
    { const d = new THREE.Mesh(box(1.1, 2.0, 0.06), M.wood); d.position.set(0.55, 1.0, 0); this.privyDoor.add(d);
      const moon = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.13, 12, 1, 0.6, 4.2), new THREE.MeshBasicMaterial({ color: "#20141a" })); moon.position.set(0.55, 1.65, 0.035); this.privyDoor.add(moon);
      this.privyDoor.position.set(pv.x - 0.55, py + 0.1, pz + 0.66); this.group.add(this.privyDoor); }
    this.group.add(cloneGlb(kit, "wooden_bucket_01", pv.x + 1.1, py, pz + 0.8, 0.3, 1));
    // ---- cutaway trench + half pipe + sludge
    const curve = new THREE.CatmullRomCurve3(PIPE_PTS, false, "catmullrom", 0.1);
    const trench = (sgn: number) => { // trench side walls following the ground down to below the pipe
      const pts = Array.from({ length: 41 }, (_, i) => curve.getPoint(i / 40)).filter((p) => p.z < NWALL_Z - 3.1), pos: number[] = [], idx: number[] = [];
      pts.forEach((p, i) => { const x = p.x + sgn * tw, gt = G(x, p.z) + 0.03; pos.push(x, gt, p.z, x, p.y - 0.65, p.z); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const tmat = new THREE.MeshStandardMaterial({ map: kit.tex.brown_mud_02.map, normalMap: kit.tex.brown_mud_02.nor, color: "#d8a880", roughness: 0.9, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const g = trench(s); const uv = new Float32Array(g.attributes.position.count * 2); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = g.attributes.position.getZ(i) / 2; uv[i * 2 + 1] = g.attributes.position.getY(i) / 2; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, tmat); m.receiveShadow = true; this.group.add(m); }
    // soil strata lines on the trench walls
    for (const s of [-1, 1]) for (const dy of [-0.35, -0.75]) { const pts = Array.from({ length: 30 }, (_, i) => { const p = curve.getPoint(i / 29); return new THREE.Vector3(p.x + s * (tw - 0.01), G(p.x, p.z) + dy, p.z); });
      if (pts[pts.length - 1].z > NWALL_Z - 1) pts.pop(); B.add("dark", sweep(new THREE.CatmullRomCurve3(pts), 40, () => [new THREE.Vector2(0, -0.04), new THREE.Vector2(0, 0.04)], 1), undefined, "#6a4a3a"); }
    const R = 0.55;
    B.add("sewerBrick", sweep(curve, 60, () => arcSection(R + 0.14, Math.PI + 0.05, Math.PI * 2 - 0.05, 12), 0.5), undefined, "#c87a5a");
    B.add("sewerBrick", sweep(curve, 60, () => arcSection(R, Math.PI * 2 - 0.05, Math.PI + 0.05, 12), 0.5), undefined, "#a86048");
    for (let i = 1; i < 12; i++) { const u = i / 12, p = curve.getPoint(u), tn = curve.getTangent(u); const g = new THREE.TorusGeometry(R + 0.12, 0.07, 5, 16, Math.PI); g.rotateZ(Math.PI); g.lookAt(tn); B.add("brick", g, T(p.x, p.y, p.z), "#904a38"); }
    this.sludgeMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uT; varying vec2 vUv;
        float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
        void main(){ float s = vn(vec2(vUv.x * 5., vUv.y * 1.2 - uT * 1.6)) * 0.6 + vn(vec2(vUv.x * 14., vUv.y * 4. - uT * 3.)) * 0.4;
          vec3 c = mix(vec3(0.10, 0.06, 0.02), vec3(0.30, 0.22, 0.08), s); c += vec3(0.3, 0.28, 0.15) * smoothstep(0.8, 0.92, s);
          gl_FragColor = vec4(c, 1.); }`,
    });
    const sl = new THREE.Mesh(sweep(curve, 60, () => [new THREE.Vector2(-R * 0.82, -R * 0.45), new THREE.Vector2(0, -R * 0.42), new THREE.Vector2(R * 0.82, -R * 0.45)], 0.5), this.sludgeMat);
    this.group.add(sl);
    // planks across the trench + lamps in the lane
    for (let z = -46; z > -84; z -= 9) B.add("timber", box(2.2, 0.08, 0.9), T(px, G(px, z) + 0.08, z, 0, 0.05), "#a88a68", 1);
    for (const z of [-50, -72]) { lampPost(B, lx - LANE.w / 2 + 0.4, G(lx - 2, z), z, 3.6, "#1e2430"); this.practicals.push(new THREE.Vector3(lx - LANE.w / 2 + 0.4, G(lx - 2, z) + 3.6, z)); }
    void OUTFALL;
    B.build(M, this.group);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  update(t: number, door: number) { this.sludgeMat.uniforms.uT.value = t; this.privyDoor.rotation.y = -door * 1.6; }
}
