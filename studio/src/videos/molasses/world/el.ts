// MOLASSES WORLD: the elevated railway ("the El") over Commercial St. Built-up lattice columns with knee braces on
// granite footings, cross girders, deep riveted plate girders with stiffeners, ties, rails, guard rail; a wooden El car
// (state.train 0..1 along the line, lit windows). The span west of elColumn (x -15..-2) bends with state.bend: it sags,
// is shoved inland and twists, and the column leans (CPU-deformed, so the ink follows).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MolKit } from "./assets";
import { girderRivets } from "./tex";
import { Buckets, rngOf, smooth } from "../../lastmatch/world/util";
import { EL } from "./layout";

const TOP = EL.bottom + EL.girder; // 7.5
export const EL_RAIL_Y = TOP + 0.32;
const BX0 = EL.colX0 - EL.span, BX1 = EL.colX0; // bent span

export class El {
  group = new THREE.Group();
  private bentMeshes: { mesh: THREE.Mesh; src: Float32Array }[] = [];
  private car = new THREE.Group();
  private carGlass: THREE.MeshBasicMaterial;
  constructor(kit: MolKit) {
    const gr = girderRivets();
    const steel = new THREE.MeshStandardMaterial({ map: gr.map, normalMap: gr.nor, vertexColors: true, roughness: 0.55, metalness: 0.35 });
    steel.normalScale.set(1.3, 1.3);
    const rust = kit.tex.rusty_painted_metal.map.clone(); rust.needsUpdate = true;
    const plain = new THREE.MeshStandardMaterial({ map: rust, vertexColors: true, roughness: 0.55, metalness: 0.3 });
    plain.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `vec4 tc = texture2D(map, vMapUv); diffuseColor.rgb *= 0.55 + 0.6 * dot(tc.rgb, vec3(0.33));`); };
    plain.customProgramCacheKey = () => "elplain";
    const wood = new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, vertexColors: true, roughness: 0.85 });
    const snowM = new THREE.MeshStandardMaterial({ color: "#f4f8ff", roughness: 0.6 });
    const mats = { steel, plain, wood, snow: snowM };
    const S = new Buckets(), Bt = new Buckets();
    const COL = "#34463e", COLD = "#2a3832";
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const r = rngOf(88);
    // columns + cross girders
    for (let x = EL.colX0 - EL.span * 10; x <= EL.x1; x += EL.span) {
      if (x < EL.x0) continue;
      const P = Math.abs(x - BX1) < 0.1 ? Bt : S; // the elColumn leans with the bend
      for (const z of EL.colZ) {
        P.add("plain", box(1.1, 0.5, 1.1), T(x, 0.25, z), "#b9b2a8", 2);
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add("plain", box(0.09, EL.bottom - 0.5, 0.09), T(x + dx * 0.27, (EL.bottom + 0.5) / 2, z + dz * 0.27), COL, 2);
        for (let y = 0.8; y < EL.bottom - 0.6; y += 0.62) for (const f of [0, 1]) {
          const a = (Math.floor(y / 0.62) % 2 ? 1 : -1) * 0.78;
          if (f === 0) { P.add("plain", box(0.05, 0.82, 0.03), T(x, y + 0.31, z - 0.27, 0, 0, a), COL, 2); P.add("plain", box(0.05, 0.82, 0.03), T(x, y + 0.31, z + 0.27, 0, 0, -a), COL, 2); }
          else { P.add("plain", box(0.03, 0.82, 0.05), T(x - 0.27, y + 0.31, z, a, 0, 0), COL, 2); P.add("plain", box(0.03, 0.82, 0.05), T(x + 0.27, y + 0.31, z, -a, 0, 0), COL, 2); }
        }
        P.add("plain", box(0.75, 0.3, 0.75), T(x, EL.bottom - 0.3, z), COLD, 2);
        for (const s of [-1, 1]) P.add("plain", box(0.12, 1.9, 0.12), T(x + s * 0.75, EL.bottom - 0.75, z, 0, 0, s * 0.7), COL, 2); // knee braces
      }
      P.add("steel", box(0.55, 1.2, EL.colZ[1] - EL.colZ[0] + 1.4), T(x, EL.bottom + 0.6, (EL.colZ[0] + EL.colZ[1]) / 2), COL, 1.5);
    }
    // spans: plate girders, stiffeners, ties, rails, guard rail; the bent span goes to its own deformable buckets
    for (let x0 = EL.colX0 - EL.span * 10; x0 < EL.x1; x0 += EL.span) {
      if (x0 + EL.span < EL.x0) continue;
      const P = Math.abs(x0 - BX0) < 0.1 ? Bt : S, cx = x0 + EL.span / 2, L = EL.span;
      for (const gz of [-4.7, -1.9, 0.0, 2.7]) {
        const outer = gz === -4.7 || gz === 2.7;
        P.add("steel", box(L, EL.girder, 0.06), T(cx, EL.bottom + EL.girder / 2, gz), outer ? COL : COLD, 1.5);
        for (const y of [EL.bottom + 0.05, TOP - 0.05]) P.add("plain", box(L, 0.1, 0.5), T(cx, y, gz), COLD, 2);
        if (outer) for (let sx = x0 + 0.75; sx < x0 + L; sx += 1.5) for (const s of [-1, 1]) P.add("plain", box(0.12, EL.girder - 0.2, 0.06), T(sx, EL.bottom + EL.girder / 2, gz + s * 0.06), COL, 2);
      }
      // lateral bracing under the deck (X)
      for (let sx = x0 + 1.6; sx < x0 + L - 1; sx += 3.2) { P.add("plain", box(0.08, 0.08, 8.2), T(sx + 0.8, EL.bottom + 0.15, -1, 0, 0.35, 0), COLD, 2); P.add("plain", box(0.08, 0.08, 8.2), T(sx + 0.8, EL.bottom + 0.15, -1, 0, -0.35, 0), COLD, 2); }
      // ties + rails (two tracks)
      for (let tx = x0 + 0.3; tx < x0 + L; tx += 0.62) P.add("wood", box(0.2, 0.18, 7.8), T(tx, TOP + 0.09, -1), r() < 0.5 ? "#6a5240" : "#5a4636", 2);
      for (const tz of [-3.15, 1.15]) for (const s of [-0.72, 0.72]) P.add("plain", box(L, 0.14, 0.08), T(cx, TOP + 0.25, tz + s), "#5a4e48", 2);
      for (const tz of [-3.15, 1.15]) P.add("snow", box(L, 0.05, 1.2), T(cx, TOP + 0.2, tz), "#ffffff", 2);
      // guard rail posts + rails along both edges
      for (const ez of [-5.0, 3.0]) { for (let px = x0; px < x0 + L; px += 1.3) P.add("plain", box(0.06, 1.0, 0.06), T(px, TOP + 0.6, ez), COL, 2);
        for (const y of [TOP + 0.6, TOP + 1.08]) P.add("plain", box(L, 0.06, 0.06), T(cx, y, ez), COL, 2); }
    }
    S.build(mats, this.group);
    const bt = Bt.build(mats, this.group);
    for (const m of Object.values(bt)) { m.geometry.computeBoundingSphere(); this.bentMeshes.push({ mesh: m, src: (m.geometry.attributes.position.array as Float32Array).slice() }); m.frustumCulled = false; }
    // the El car
    const C = new Buckets(), cl = 13.5, cw = 2.7, ch = 2.9;
    C.add("car", box(cl, ch * 0.5, cw), T(0, 0.75 + ch * 0.25, 0), "#2f5a3e", 1.2);           // lower body
    C.add("car", box(cl, ch * 0.18, cw + 0.02), T(0, 0.75 + ch * 0.92, 0), "#2f5a3e", 1.2);    // letter board
    C.add("trim", box(cl + 0.02, 0.12, cw + 0.04), T(0, 0.75 + ch * 0.52, 0), "#e9dcb6", 2);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) C.add("trim", box(0.14, ch * 0.32, 0.05), T(-cl / 2 + 0.8 + i * ((cl - 1.6) / 8), 0.75 + ch * 0.68, s * (cw / 2)), "#e9dcb6", 2);
    C.add("roof", box(cl + 0.3, 0.16, cw + 0.3), T(0, 0.75 + ch + 0.06, 0), "#3a3a3e", 2);
    C.add("roof", box(cl - 1.5, 0.45, 1.4), T(0, 0.75 + ch + 0.36, 0), "#3a3a3e", 2);     // clerestory
    C.add("snow", box(cl - 1.7, 0.08, 1.45), T(0, 0.75 + ch + 0.62, 0), "#ffffff", 2);
    for (const s of [-1, 1]) { C.add("roof", box(2.2, 0.8, 2.2), T(s * (cl / 2 - 2.2), 0.4, 0), "#1e1e22", 2);
      for (const w of [-1, 1]) for (const zz of [-1, 1]) C.add("roof", new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14).rotateX(Math.PI / 2), T(s * (cl / 2 - 2.2) + w * 0.8, 0.42, zz * 0.78), "#141416", 2); }
    const carMats = { car: new THREE.MeshStandardMaterial({ vertexColors: true, map: kit.tex.weathered_planks.map, roughness: 0.4, metalness: 0.1 }), trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
      roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }), snow: snowM };
    C.build(carMats, this.car);
    this.carGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.0, 0.45) });
    const gls: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) gls.push(new THREE.PlaneGeometry((cl - 1.6) / 8 - 0.2, ch * 0.3).rotateY(s > 0 ? 0 : Math.PI).translate(-cl / 2 + 0.8 + (i + 0.5) * ((cl - 1.6) / 8), 0.75 + ch * 0.68, s * (cw / 2 + 0.005)));
    this.car.add(new THREE.Mesh(mergeGeometries(gls, false)!, this.carGlass));
    this.car.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.group.add(this.car);
    this.group.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && m.material !== this.carGlass) { m.castShadow = true; m.receiveShadow = true; } });
  }
  update(train: number, bend: number, practical: number) {
    // train along x on the inland track (stops short of the bent span once it bends)
    let x = -110 + 220 * train;
    if (bend > 0 && x < BX1 + 9 && x > BX0 - 9) x = BX1 + 9;
    this.car.position.set(x, TOP + 0.3, 1.15);
    this.car.visible = train > 0 && train < 1;
    const k = 0.22 + 1.3 * practical; this.carGlass.color.setRGB(1.5 * k, 0.95 * k, 0.45 * k);
    // bend: sag + shove inland (+z) + twist, column top leans
    const b = smooth(0, 1, bend);
    for (const { mesh, src } of this.bentMeshes) {
      const P = mesh.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < P.length; i += 3) {
        const x0 = src[i], y0 = src[i + 1], z0 = src[i + 2];
        let u = (x0 - BX0) / (BX1 - BX0); u = Math.min(1, Math.max(0, u));
        const isCol = Math.abs(x0 - BX1) < 1.2 && y0 < EL.bottom + 0.2 && (Math.abs(z0 - EL.colZ[0]) < 1.5 || Math.abs(z0 - EL.colZ[1]) < 1.5);
        let dy: number, dz: number;
        if (isCol) { const h = Math.max(0, y0) / EL.bottom; dz = b * 0.9 * h * h; dy = -b * 0.15 * h; }
        else { const w = Math.sin(Math.PI * Math.min(1, u * 1.05)), w2 = Math.sin(Math.PI * u) ** 2;
          dy = -b * (1.5 * w + 0.25 * w2 * Math.sin(u * 9)); dz = b * 1.3 * w2;
          const tw = b * 0.22 * w; const yy = y0 - TOP, zz = z0 + 1; dy += yy * (Math.cos(tw) - 1) - zz * Math.sin(tw); dz += yy * Math.sin(tw) + zz * (Math.cos(tw) - 1); }
        P[i] = x0; P[i + 1] = y0 + dy; P[i + 2] = z0 + dz;
      }
      mesh.geometry.attributes.position.needsUpdate = true;
      if (b > 0) mesh.geometry.computeVertexNormals();
    }
  }
}
