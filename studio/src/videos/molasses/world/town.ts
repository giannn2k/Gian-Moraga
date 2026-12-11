// MOLASSES WORLD: the North End waterfront. Red-brick rowhouses (3-5 storeys, varied window rhythms, stone lintels and
// sills, shutters, bracketed cornices, shopfronts with sign shapes and striped awnings, chimneys, snow on roofs, sills
// and cornices), a clapboard house (the one the wave knocks off its foundation), harbour-side warehouses, filler blocks
// for the aerial. All static geometry is merged per material; window glass is one shader mesh (sky reflection by day,
// warm lit rooms that bloom at dusk).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MolKit, painted, pbr } from "./assets";
import { stripes } from "./tex";
import { snowMat, groundMat } from "./mats";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { NOINK } from "../../lighthouse/ink";

type Kind = "brick" | "brick2" | "brown" | "wood" | "ware";
type Roof = "flat" | "mansard" | "gable";
export type Bld = { x: number; z: number; yaw: number; w: number; d: number; floors: number; kind: Kind; store: boolean; roof: Roof; seed: number; sideL?: boolean; sideR?: boolean; lod?: number };

const BRICK = ["#ffffff", "#f4d6c8", "#e8c0b0", "#ffe2d2", "#d8a898"];
const BROWN = ["#9a6a52", "#8a5c48", "#a87a5e"];
const WOOD = ["#7f9aa8", "#c9a75a", "#9aa58a", "#b8705a"];
const TRIM = ["#efe6d2", "#f6f1e6", "#e3d6bc"];
const STONE = "#d9cfbf";
const CORNICE = ["#2f4a3a", "#3a2e2a", "#263a52", "#5a2a22", "#e9e0cc", "#2a2a2a"];
const SHUT = ["#2c5a34", "#1f3a26", "#262626", "#3a4f6a", "#6a2a22"];
const SIGN = ["#1f4a2e", "#7a1e1e", "#1d2f5a", "#1a1a1a", "#6a3a12", "#2d5d6a"];
const AWN = ["#b8262b", "#1f6a3a", "#24508f", "#c8781e", "#7a1f4a"];
const DOOR = ["#3a2418", "#1f3a2a", "#5a1f1a", "#1f2a44", "#2a2a2a"];

export class Town {
  group = new THREE.Group();
  glassMat: THREE.ShaderMaterial;
  smoke: THREE.Vector3[] = [];
  tiltHouse = new THREE.Group();
  lampSpots: THREE.Vector3[] = [];
  constructor(kit: MolKit) {
    // static buildings are merged per material AND per 24 m cell so frustum culling (main, ink and shadow passes) works
    const cells = new Map<string, Buckets>(), T = new Buckets();
    const glass: GlassQ[] = [];
    const rr = rngOf(1919);
    for (const b of layout()) {
      const tilt = b.kind === "wood" && b.seed === 7, key = `${Math.floor(b.x / 24)}_${Math.floor(b.z / 24)}`;
      if (!tilt && !cells.has(key)) cells.set(key, new Buckets());
      this.building(b, tilt ? T : cells.get(key)!, tilt ? (this.tiltGlass = []) : glass, rr);
    }
    const mats = townMats(kit);
    for (const B of cells.values()) B.build(mats, this.group);
    // the tilt house lives in its own group, pivot at the front (+z world) bottom edge so it tips toward +z
    T.build(mats, this.tiltHouse);
    this.glassMat = glassMaterial();
    const gm = glassMesh(glass, this.glassMat); this.group.add(gm);
    if (this.tiltGlass.length) this.tiltHouse.add(glassMesh(this.tiltGlass, this.glassMat));
    this.group.add(this.tiltHouse);
    this.group.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name !== "glass") { o.castShadow = true; o.receiveShadow = true; } });
  }
  tiltGlass: GlassQ[] = [];
  /** houseTilt 0..1: the clapboard house tips ~14 deg into Foster St and slides 1.1 m off its plinth */
  setTilt(k: number) {
    const p = new THREE.Vector3(-7.6, 0, 13); // pivot: bottom of its Foster St (+x) wall; it tips into the street
    const m = new THREE.Matrix4().makeTranslation(p.x + 1.1 * k, p.y - 0.3 * k, p.z + 0.6 * k)
      .multiply(new THREE.Matrix4().makeRotationZ(-0.24 * k)).multiply(new THREE.Matrix4().makeRotationY(0.05 * k)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.tiltHouse.matrixAutoUpdate = false; this.tiltHouse.matrix.copy(m); this.tiltHouse.matrixWorldNeedsUpdate = true;
  }
  setLight(night: number, practical: number) { this.glassMat.uniforms.uNight.value = night; this.glassMat.uniforms.uPrac.value = practical; }

  private building(b: Bld, P: Buckets, glass: GlassQ[], rr: () => number) {
    const r = rngOf(b.seed * 7919 + 13), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
    const HM = new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.yaw, 0)), new THREE.Vector3(1, 1, 1));
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => HM.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const put = (key: string, g: THREE.BufferGeometry, m: THREE.Matrix4, col: THREE.ColorRepresentation, uv = 1) => P.add(key, g, m, col, uv);
    const lod = b.lod ?? 0;
    const { w, d } = b, wood = b.kind === "wood", ware = b.kind === "ware";
    const g0 = b.store ? 4.0 : ware ? 4.6 : 3.4, fh = ware ? 3.6 : 3.15;
    const top = g0 + (b.floors - 1) * fh, para = b.roof === "flat" ? 1.0 : 0.3, H = top + para;
    const wallKey = wood ? "wood" : b.kind === "brown" ? "brown" : b.kind === "brick2" ? "brick2" : "brick";
    const wallCol = wood ? pick(WOOD) : b.kind === "brown" ? pick(BROWN) : ware ? pick(["#e8c0a8", "#d8b0a0", "#ffffff"]) : pick(BRICK);
    const uvW = wood ? 2.0 : wallKey === "brown" ? 2.5 : 2.2;
    const trim = pick(TRIM), corn = pick(CORNICE), shut = pick(SHUT), hasShut = !ware && r() < (wood ? 0.8 : 0.45);
    // body + granite plinth
    put(wallKey, box(w, H, d), at(0, H / 2, -d / 2), wallCol, uvW);
    put("stone", box(w + 0.1, 0.7, d + 0.1), at(0, 0.35, -d / 2), "#b9b2a8", 2);
    // floors / belt course
    if (!wood && lod < 2) put("stone", box(w + 0.08, 0.22, 0.12), at(0, g0 - 0.1, 0.05), STONE, 2);
    // ---- windows
    const nWin = Math.max(2, Math.floor((w - 0.8) / (ware ? 2.6 : wood ? 2.3 : 1.95 + r() * 0.5)));
    const ww = ware ? 1.3 : 0.95 + r() * 0.15, wh = ware ? 1.9 : 1.6 + r() * 0.25;
    const pair = !ware && !wood && r() < 0.3; // paired windows rhythm
    const win = (lx: number, ly: number, face: number, sideX = 0) => {
      // face: 0 front (+z), 1 left side (-x), 2 right side (+x)
      const ry = face === 0 ? 0 : face === 1 ? -Math.PI / 2 : Math.PI / 2;
      const ox = face === 0 ? lx : face === 1 ? -w / 2 : w / 2, oz = face === 0 ? 0 : sideX;
      const W0 = at(ox, ly, oz, 0, ry, 0);
      const F = (dx: number, dy: number, bw: number, bh: number, bd: number, key: string, col: THREE.ColorRepresentation, dz = 0) => put(key, box(bw, bh, bd), W0.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, bd / 2 + dz)), col, 2);
      if (!wood) F(0, wh / 2 + 0.16, ww + 0.36, 0.3, 0.13, "stone", STONE);     // lintel
      F(0, -wh / 2 - 0.06, ww + 0.3, 0.1, 0.2, "stone", wood ? trim : STONE);  // sill
      F(0, -wh / 2 + 0.01, ww + 0.22, 0.06, 0.17, "snow", "#ffffff", 0.02);    // snow on the sill
      if (!wood) F(0, wh / 2 + 0.33, ww + 0.3, 0.05, 0.13, "snow", "#ffffff", 0.0);
      if (lod < 2) {
        F(0, wh / 2 - 0.03, ww + 0.04, 0.07, 0.07, "trim", trim); F(-ww / 2, 0, 0.07, wh, 0.07, "trim", trim); F(ww / 2, 0, 0.07, wh, 0.07, "trim", trim);
        F(0, -0.02, ww, 0.06, 0.06, "trim", trim); // meeting rail
        F(0, 0, 0.04, wh, 0.045, "trim", trim);
      }
      if (hasShut && lod < 1) for (const s of [-1, 1]) {
        const sw = ww * 0.52; F(s * (ww / 2 + sw / 2 + 0.05), 0, sw, wh + 0.05, 0.05, "shutter", shut);
        for (let k = -2; k <= 2; k++) F(s * (ww / 2 + sw / 2 + 0.05), k * wh * 0.19, sw * 0.86, 0.03, 0.07, "shutter", shut);
      }
      const on = rr() < 0.5 ? 1 : 0, k = 0.6 + rr() * 0.9;
      glass.push({ m: W0.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012)), w: ww, h: wh, warm: new THREE.Color(2.4 * k, (1.1 + rr() * 0.5) * k, (0.3 + rr() * 0.25) * k), on, cur: rr() });
    };
    const xs: number[] = [];
    for (let i = 0; i < nWin; i++) {
      const u = (i + 0.5) / nWin; let x = -w / 2 + 0.5 + u * (w - 1.0);
      if (pair) x += (i % 2 ? -0.35 : 0.35);
      xs.push(x);
    }
    for (let fl = 1; fl < b.floors; fl++) for (const x of xs) win(x, g0 + (fl - 1) * fh + fh * 0.5 + 0.1, 0);
    // side walls (exposed gable ends)
    const sideWins = Math.max(1, Math.floor((d - 2) / 2.6));
    for (const [flag, face] of [[b.sideL, 1], [b.sideR, 2]] as const) if (flag) for (let fl = 0; fl < b.floors; fl++) for (let i = 0; i < sideWins; i++)
      win(0, (fl === 0 ? 1.9 : g0 + (fl - 1) * fh + fh * 0.5 + 0.1), face, -1.4 - i * ((d - 2.8) / Math.max(1, sideWins - 1 || 1)));
    // ---- ground floor
    if (b.store && lod < 2) {
      const sc = pick(SIGN), ac = pick(AWN);
      put("trim", box(w - 0.3, 0.12, 0.35), at(0, 3.1, 0.17), trim, 2);
      put("sign", box(w - 0.6, 0.75, 0.12), at(0, 3.55, 0.08), sc, 2);           // sign band (shapes only)
      put("sign", box(w - 1.2, 0.45, 0.04), at(0, 3.55, 0.15), new THREE.Color(sc).multiplyScalar(0.6), 2);
      const nb = 2 + Math.floor(r() * 4);
      for (let i = 0; i < nb; i++) put("gold", box(0.25 + r() * 0.5, 0.18 + r() * 0.12, 0.03), at(-((nb - 1) / 2) * 0.75 + i * 0.75, 3.55, 0.18), "#e8c46a", 2);
      put("snow", box(w - 0.5, 0.08, 0.4), at(0, 3.97, 0.2), "#ffffff", 2);
      // pilasters + two display windows + recessed door
      for (const s of [-1, 0.0, 1]) put("trim", box(0.28, 3.0, 0.2), at(s * (w / 2 - 0.3), 1.5, 0.1), pick([trim, sc]), 2);
      const dx = (r() - 0.5) * (w - 3);
      put("door", box(1.15, 2.5, 0.1), at(dx, 1.25 + 0.1, -0.2), pick(DOOR), 1.2);
      for (const s of [-1, 1]) {
        const cx = (dx + s * (w / 2)) / 2 + s * 0.15, pw = Math.abs(w / 2 - dx * s) - 1.2;
        if (pw < 0.8) continue;
        put("trim", box(pw, 0.6, 0.25), at(cx, 0.6, 0.12), sc, 2);           // stall riser
        glass.push({ m: at(cx, 1.95, 0.03), w: pw - 0.1, h: 2.0, warm: new THREE.Color(2.6, 1.6, 0.6), on: 1, cur: 0.9 });
        put("trim", box(0.06, 2.0, 0.08), at(cx, 1.95, 0.06), trim, 2);
      }
      if (r() < 0.75) { // striped awning
        const aw = w - 0.8, depth = 1.7, ang = 0.42;
        P.add("awning", new THREE.PlaneGeometry(aw, depth).rotateX(-Math.PI / 2 + ang), at(0, 3.0 - Math.sin(ang) * depth / 2, depth / 2 * Math.cos(ang) + 0.05), ac);
        P.add("awning", new THREE.PlaneGeometry(aw, 0.3), at(0, 3.0 - Math.sin(ang) * depth - 0.15, depth * Math.cos(ang) + 0.06), ac);
        put("snow", box(aw - 0.2, 0.08, depth * 0.8).rotateX(ang), at(0, 3.05 - Math.sin(ang) * depth / 2, depth / 2 * Math.cos(ang) - 0.02), "#ffffff", 2);
        for (const s of [-1, 1]) put("iron", box(0.04, 0.04, depth), at(s * aw / 2, 3.0 - Math.sin(ang) * depth / 2, depth / 2 * Math.cos(ang)).multiply(new THREE.Matrix4().makeRotationX(ang)), "#222222", 2);
      }
    } else if (lod < 2) {
      // residential ground floor: stoop + panelled door with transom + windows
      const dx = xs[Math.floor(r() * xs.length)];
      put("door", box(1.05, 2.4, 0.12), at(dx, 1.95, 0.0), pick(DOOR), 1.2);
      put("trim", box(1.4, 0.2, 0.22), at(dx, 3.25, 0.08), trim, 2);
      glass.push({ m: at(dx, 3.0, 0.07), w: 0.95, h: 0.35, warm: new THREE.Color(2.4, 1.4, 0.5), on: 1, cur: 1 });
      for (let s = 0; s < 3; s++) put("stone", box(1.6, 0.25, 0.4), at(dx, 0.62 - s * 0.25, 0.2 + s * 0.35), STONE, 2);
      for (const s of [-1, 1]) put("iron", box(0.04, 0.9, 1.1), at(dx + s * 0.8, 1.0, 0.5, -0.55, 0, 0), "#1a1a1a", 2);
      for (const x of xs) if (Math.abs(x - dx) > 0.8) win(x, 1.95, 0);
    }
    // ---- cornice / roof
    if (b.roof === "flat") {
      if (lod < 2) {
        put("cornice", box(w + 0.1, 0.55, 0.14), at(0, top + 0.25, 0.07), corn, 2);             // frieze
        put("cornice", box(w + 0.5, 0.3, 0.65), at(0, top + 0.67, 0.3), corn, 2);             // cornice
        put("snow", box(w + 0.4, 0.1, 0.58), at(0, top + 0.86, 0.3), "#ffffff", 2);
        const nbk = Math.floor(w / 0.85);
        for (let i = 0; i <= nbk; i++) put("cornice", box(0.14, 0.32, 0.42), at(-w / 2 + 0.1 + i * ((w - 0.2) / nbk), top + 0.36, 0.21), corn, 2);
      } else put("stone", box(w + 0.2, 0.3, 0.3), at(0, top + 0.7, 0.1), corn, 2);
      put("roof", box(w - 0.3, 0.32, d - 0.4), at(0, H - 0.75, -d / 2), "#ffffff", 3);       // tar roof with drifted snow
      put("stone", box(w + 0.06, 0.16, d + 0.06), at(0, H + 0.03, -d / 2), "#8a8580", 2);  // coping
      put("snow", box(w + 0.02, 0.08, d), at(0, H + 0.15, -d / 2), "#ffffff", 3);
    } else if (b.roof === "mansard") {
      put("cornice", box(w + 0.4, 0.3, 0.55), at(0, top + 0.15, 0.22), corn, 2);
      const mh = 2.6, ang = 0.32;
      put("slate", box(w, mh / Math.cos(ang), 0.2), at(0, H + mh / 2, -mh * Math.tan(ang) / 2, -ang), "#7f8a9a", 1.5);
      put("snow", box(w - 0.2, 0.45, d - 1.6), at(0, H + mh - 0.2, -d / 2 - 0.3), "#ffffff", 3);
      put("slate", box(w, mh, d - 1.6), at(0, H + mh / 2 - 0.05, -d / 2 - 0.4), "#6f7a8a", 1.5);
      for (const x of xs.filter((_, i) => i % 2 === 0)) { // dormers
        put("trim", box(1.2, 1.5, 0.9), at(x, H + 1.0, 0.1 - mh * Math.tan(ang) * 0.45), trim, 2);
        put("snow", box(1.4, 0.18, 1.1), at(x, H + 1.85, 0.1 - mh * Math.tan(ang) * 0.45), "#ffffff", 2);
        glass.push({ m: at(x, H + 0.95, 0.56 - mh * Math.tan(ang) * 0.45), w: 0.75, h: 1.0, warm: new THREE.Color(2.4, 1.3, 0.4), on: rr() < 0.5 ? 1 : 0, cur: rr() });
      }
    } else { // gable along x (eaves to front/back), snow on both slopes
      const pitch = 0.62, rh = (d / 2) * Math.tan(pitch), ov = 0.4, sl = d / 2 / Math.cos(pitch) + ov;
      const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
      for (const sx of [-1, 1]) put(wallKey, new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }), at(sx * (w / 2 - 0.1) - 0.1, H, -d / 2, 0, Math.PI / 2, 0), wallCol, uvW);
      for (const sz of [-1, 1]) {
        const cy = H + rh / 2 - ov / 2 * Math.sin(pitch), cz = -d / 2 + sz * (d / 4 + ov / 2 * Math.cos(pitch));
        put("slate", box(w + 0.6, 0.16, sl), at(0, cy, cz, sz * pitch), "#5d6270", 1.5);
        put("snow", box(w + 0.5, 0.22, sl - 0.1), at(0, cy + 0.17 * Math.cos(pitch), cz + sz * 0.17 * Math.sin(pitch) * -1 * -1, sz * pitch), "#ffffff", 3);
        put("trim", box(w + 0.66, 0.24, 0.08), at(0, H - ov * Math.sin(pitch), -d / 2 + sz * (d / 2 + ov * Math.cos(pitch))), trim, 2);
      }
    }
    // chimneys
    if (lod < 2 || r() < 0.5) {
      const nch = 1 + Math.floor(r() * 2);
      for (let c = 0; c < nch; c++) {
        const cx = (c === 0 ? -1 : 1) * (w / 2 - 0.5), cz = -d * (0.3 + r() * 0.4), ch = 1.4 + r() * 1.4 + (b.roof === "gable" ? (d / 2) * Math.tan(0.62) * 0.6 : 0), cw = 0.7 + r() * 0.8;
        put("brick", box(cw, ch, 0.7), at(cx, H + ch / 2 - 0.3, cz), "#e8b8a8", 2.2);
        put("stone", box(cw + 0.15, 0.14, 0.85), at(cx, H + ch - 0.25, cz), "#8a8580", 2);
        put("snow", box(cw + 0.1, 0.1, 0.8), at(cx, H + ch - 0.13, cz), "#ffffff", 2);
        for (let p = 0; p < Math.round(cw / 0.35); p++) put("pot", new THREE.CylinderGeometry(0.1, 0.13, 0.4, 7), at(cx - cw / 2 + 0.2 + p * 0.35, H + ch, cz), "#a8583a", 2);
        if (r() < 0.5) this.smoke.push(new THREE.Vector3(cx, H + ch + 0.3, cz).applyMatrix4(HM));
      }
    }
    // warehouse extras: big loading doors stacked + hoist beam + painted band
    if (ware && lod < 2) {
      for (let fl = 0; fl < b.floors; fl++) put("door", box(1.8, fl === 0 ? 3.4 : 2.4, 0.12), at(0, fl === 0 ? 1.8 : g0 + (fl - 1) * fh + 1.5, 0.04), "#2c4a30", 1.2);
      put("iron", box(0.25, 0.25, 1.6), at(0, top - 0.1, 0.8), "#2a2a2a", 2);
      put("sign", box(w * 0.7, 0.9, 0.03), at(0, top - 1.0, 0.03), "#e8dcc0", 2);
      put("sign", box(w * 0.6, 0.5, 0.04), at(0, top - 1.0, 0.04), pick(SIGN), 2);
    }
  }
}

type GlassQ = { m: THREE.Matrix4; w: number; h: number; warm: THREE.Color; on: number; cur: number };
function glassMesh(qs: GlassQ[], mat: THREE.Material) {
  const gl: THREE.BufferGeometry[] = [];
  for (const q of qs) {
    const p = new THREE.PlaneGeometry(q.w, q.h); p.applyMatrix4(q.m);
    const n = p.attributes.position.count, wa = new Float32Array(n * 3), on = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { wa[i * 3] = q.warm.r; wa[i * 3 + 1] = q.warm.g; wa[i * 3 + 2] = q.warm.b; on[i * 2] = q.on; on[i * 2 + 1] = q.cur; }
    p.setAttribute("aWarm", new THREE.BufferAttribute(wa, 3)); p.setAttribute("aOn", new THREE.BufferAttribute(on, 2)); gl.push(p);
  }
  const m = new THREE.Mesh(mergeGeometries(gl, false)!, mat); m.name = "glass"; m.receiveShadow = false; m.castShadow = false; return m;
}

function glassMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uNight: { value: 0 }, uPrac: { value: 0.3 }, uSky: { value: new THREE.Color("#8fc0f2") } },
    vertexShader: `attribute vec3 aWarm; attribute vec2 aOn; varying vec3 vWarm; varying vec2 vOn; varying vec2 vUv; varying vec3 vWp; varying vec3 vN;
      #include <fog_pars_vertex>
      void main(){ vWarm = aWarm; vOn = aOn; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uNight, uPrac; uniform vec3 uSky; varying vec3 vWarm; varying vec2 vOn; varying vec2 vUv; varying vec3 vWp; varying vec3 vN;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        vec2 u = vUv;
        vec3 v = normalize(cameraPosition - vWp);
        float fr = pow(1.0 - max(dot(v, vN), 0.0), 3.0);
        float streak = smoothstep(0.12, 0.0, abs(u.x + u.y * 0.7 - 0.8)) * 0.8 + smoothstep(0.05, 0.0, abs(u.x + u.y * 0.7 - 0.5)) * 0.5;
        vec3 day = mix(vec3(0.015, 0.03, 0.07), uSky * 0.6, u.y * 0.5 + fr * 0.6) + uSky * streak * 0.45;
        // curtains (cream / red) at the sides, a warm room behind
        float side = smoothstep(0.28, 0.38, abs(u.x - 0.5));
        vec3 curt = mix(vec3(0.75, 0.68, 0.55), vec3(0.55, 0.12, 0.1), step(0.6, vOn.y));
        vec3 room = vWarm * (0.55 + 0.5 * (1.0 - u.y));
        float lit = vOn.x * mix(uPrac, 1.0, uNight);
        vec3 c = mix(day, room, lit * (1.0 - side) * mix(0.5, 1.0, uNight));
        c = mix(c, curt * mix(0.35 + 0.5 * lit, 0.15 + 0.9 * lit, uNight), side * step(0.3, vOn.y));
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
}

function townMats(kit: MolKit): Record<string, THREE.Material> {
  const st = stripes();
  const awning = new THREE.MeshStandardMaterial({ map: st, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  awning.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
    vec4 tc = texture2D(map, vMapUv); diffuseColor.rgb = mix(vColor.rgb, vec3(0.95, 0.92, 0.85), step(0.5, tc.r));`).replace("#include <color_fragment>", ""); };
  awning.customProgramCacheKey = () => "awning";
  return {
    brick: pbr(kit, "red_bricks_04", { vertexColors: true, nscale: 1.4, color: "#ffffff" }),
    brick2: pbr(kit, "castle_brick_02_red", { vertexColors: true, nscale: 1.3 }),
    brown: painted(kit, "rock_wall_08", { gain: 1.4, base: 0.35, nscale: 0.8 }),
    wood: painted(kit, "weathered_planks", { gain: 2.2, base: 0.2, nscale: 1.4 }),
    stone: painted(kit, "painted_plaster_wall", { gain: 0.9, base: 0.45, nscale: 0.6 }),
    trim: painted(kit, "wood_planks_dirt", { gain: 0.9, base: 0.6, nscale: 0.5, rough: 0.55 }),
    cornice: painted(kit, "rusty_painted_metal", { gain: 0.9, base: 0.55, nscale: 0.6, rough: 0.5 }),
    shutter: painted(kit, "weathered_planks", { gain: 1.8, base: 0.35, nscale: 1.0, rough: 0.6 }),
    door: painted(kit, "dark_wooden_planks", { gain: 2.4, base: 0.4, nscale: 1.0, rough: 0.45 }),
    sign: painted(kit, "wood_planks_dirt", { gain: 0.8, base: 0.7, nscale: 0.4, rough: 0.45 }),
    gold: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.8, roughness: 0.3 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.5 }),
    pot: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    slate: painted(kit, "roof_slates_02", { gain: 1.5, base: 0.25, nscale: 1.2, rough: 0.7 }),
    snow: snowMat(kit),
    roof: groundMat(kit, "painted_plaster_wall", { tint: "#4a4644", snowBias: 0.3, rough: 0.9 }).mat,
    awning,
  };
}
/** deterministic layout (see layout.ts for the street map) */
export function layout(): Bld[] {
  const r = rngOf(1919), out: Bld[] = [];
  let seed = 100;
  const kindOf = (): Kind => { const t = r(); return t < 0.42 ? "brick" : t < 0.72 ? "brick2" : t < 0.86 ? "brown" : "wood"; };
  const roofOf = (k: Kind): Roof => (k === "wood" ? "gable" : r() < 0.22 ? "mansard" : "flat");
  // Commercial St north side, facing -z (front at z = 6.3); the first one west of Foster St is the clapboard tilt house
  for (const dir of [-1, 1]) {
    let x = dir * 7.4;
    if (dir > 0) x = 27.5; // the open square east of Foster St (x 7.4..27) keeps the tank-side cameras clear
    if (dir < 0) { out.push({ x: -12.5, z: 6.6, yaw: Math.PI, w: 9.8, d: 13, floors: 3, kind: "wood", store: true, roof: "gable", seed: 7, sideL: true, sideR: true }); x = -17.8; }
    while (Math.abs(x) < 118) {
      const w = 6.5 + r() * 5, k = kindOf(), cx = x + dir * w / 2;
      const kk = k === "wood" ? "brick" : k;
      out.push({ x: cx, z: 6.3, yaw: Math.PI, w, d: 13, floors: 3 + Math.floor(r() * 3), kind: kk, store: r() < 0.7, roof: roofOf(kk), seed: seed++,
        sideL: false, sideR: dir > 0 && Math.abs(x - 27.5) < 0.1 });
      x += dir * (w + (r() < 0.15 ? 1.2 : 0.02));
    }
  }
  // Foster St rows: west row faces +x (front at x = -7.3), east row faces -x (front at x = 7.3)
  for (const side of [-1, 1]) {
    let z = side < 0 ? 21.6 : 19.8;
    while (z < 98) {
      const w = 7 + r() * 4.5, k = kindOf(), kk = k === "wood" && r() < 0.6 ? "brick" : k;
      out.push({ x: side * 7.3, z: z + w / 2, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, w, d: 12, floors: 3 + Math.floor(r() * 3), kind: kk, store: r() < 0.45, roof: roofOf(kk), seed: seed++, sideL: side > 0 && z < 20 });
      z += w + 0.02;
    }
  }
  // harbour side warehouses facing +z (front at z = -8.6): west of the tank lot and east of the wharf lane
  for (const [x0, x1] of [[-21.5, -118], [34, 118]]) {
    const dir = Math.sign(x1 - x0); let x = x0;
    while (Math.abs(x) < Math.abs(x1)) { const w = 11 + r() * 8; out.push({ x: x + dir * w / 2, z: -8.6, yaw: 0, w, d: 24 + r() * 6, floors: 3 + Math.floor(r() * 2), kind: "ware", store: false, roof: "flat", seed: seed++, sideL: dir > 0 && x === x0, sideR: dir < 0 && x === x0 }); x += dir * (w + 0.4); }
  }
  // filler blocks behind (for the aerial): rows at z 34..110, back from the Foster rows, low detail
  for (const zr of [34, 58, 82]) for (const side of [-1, 1]) {
    let x = side * 22;
    while (Math.abs(x) < 118) {
      const w = 8 + r() * 6, k = kindOf(), kk = k === "wood" ? "brick" : k;
      out.push({ x: x + side * w / 2, z: zr, yaw: Math.PI, w, d: 11, floors: 3 + Math.floor(r() * 3), kind: kk, store: false, roof: roofOf(kk), seed: seed++, lod: 2 });
      x += side * (w + 0.02);
    }
  }
  return out;
}
export { NOINK };
