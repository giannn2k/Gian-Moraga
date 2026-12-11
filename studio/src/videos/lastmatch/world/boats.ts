// WORLD: three fishing luggers (painted plank hulls, masts, furled sails, mast lanterns, nets + crates aboard) that
// sail home from past the point (boats 0 -> 1), and Ada's rowboat (thwarts, rowing oars). All ride the sea swell.
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { WorldKit } from "./assets";
import { painted, textured } from "./mats";
import { seaHeightAt } from "./sea";
import { hullPaint } from "./tex";
import { Practical } from "./town";
import { clamp, shadowAll } from "./util";

type Hull = { L: number; B: number; D: number; sheer: number; transom: number };
/** plank hull: u along the length (0 stern .. 1 bow), v keel -> gunwale. Returns hull mesh geometry and the deck outline */
function hullGeom(h: Hull) {
  const NU = 28, NV = 9, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const w = (u: number) => (h.B / 2) * Math.pow(Math.sin(Math.PI * (h.transom + (1 - h.transom) * u * 0.985)), 0.62);
  const gun = (u: number) => h.D * 0.25 + h.sheer * (u * u * 1.2 + (1 - u) * (1 - u) * 0.5);
  const keel = (u: number) => -h.D * (0.75 - 0.35 * Math.pow(u, 6));
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, v = j / NV, th = (v * Math.PI) / 2, z = (u - 0.5) * h.L;
      const x = side * w(u) * Math.pow(Math.sin(th), 0.7), y = keel(u) + (gun(u) - keel(u)) * (1 - Math.cos(th));
      pos.push(x, y, z); uv.push(u, v);
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = base + i * (NV + 1) + j, b = a + NV + 1;
      if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // deck: strip between the two sides at gunwale - 0.22
  const dp: number[] = [], di: number[] = [];
  for (let i = 0; i <= NU; i++) { const u = i / NU, z = (u - 0.5) * h.L, y = gun(u) - 0.22, ww = w(u) * 0.97; dp.push(-ww, y, z, ww, y, z); }
  for (let i = 0; i < NU; i++) { const a = i * 2; di.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const d = new THREE.BufferGeometry(); d.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3)); d.setIndex(di); d.computeVertexNormals();
  const duv = new Float32Array((NU + 1) * 4); for (let i = 0; i <= NU; i++) { duv[i * 4] = -0.5; duv[i * 4 + 1] = (i / NU) * h.L / 1.2; duv[i * 4 + 2] = 0.5; duv[i * 4 + 3] = (i / NU) * h.L / 1.2; }
  d.setAttribute("uv", new THREE.BufferAttribute(duv, 2));
  // transom
  const tp: number[] = [], ti: number[] = [];
  const z0 = -0.5 * h.L; tp.push(0, (gun(0) + keel(0)) / 2, z0);
  for (let j = 0; j <= NV; j++) { const th = (j / NV) * Math.PI / 2; tp.push(w(0) * Math.pow(Math.sin(th), 0.7), keel(0) + (gun(0) - keel(0)) * (1 - Math.cos(th)), z0); }
  for (let j = 0; j <= NV; j++) { const th = (j / NV) * Math.PI / 2; tp.push(-w(0) * Math.pow(Math.sin(th), 0.7), keel(0) + (gun(0) - keel(0)) * (1 - Math.cos(th)), z0); }
  for (let j = 0; j < NV; j++) { ti.push(0, 1 + j + 1, 1 + j); ti.push(0, NV + 2 + j, NV + 2 + j + 1); }
  ti.push(0, 1 + NV, NV + 2 + NV);
  const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); t.setIndex(ti); t.computeVertexNormals();
  // gunwale rails
  const rails = [1, -1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const u = i / 14; return new THREE.Vector3(s * w(u), gun(u) + 0.03, (u - 0.5) * h.L); })), 48, 0.055, 5));
  return { hull: g, deck: d, transom: t, rails, gun, w };
}

type BoatRig = { g: THREE.Group; bob: THREE.Group; lan?: THREE.Mesh; oars?: THREE.Group[]; len: number };
const SCHEMES: [string, string, string, string][] = [["#efe7d4", "#2a6f97", "#6a2a22", "#f2c14e"], ["#2b2b30", "#c8433a", "#3a2f2a", "#f4f0e6"], ["#f4efe2", "#3f7d4f", "#5a2a22", "#e9b44c"]];
const SAILS = ["#b4552e", "#c9a46a", "#8a3a2a"];

export class Boats {
  group = new THREE.Group(); fishing: BoatRig[] = []; row: BoatRig; practicals: Practical[] = [];
  lanternMat: THREE.MeshBasicMaterial;
  constructor(kit: WorldKit) {
    const iron = new THREE.MeshStandardMaterial({ color: "#1d1f25", roughness: 0.5, metalness: 0.5 });
    const deckM = textured(kit, "weathered_planks", { color: "#d8c0a0" });
    const spar = textured(kit, "wood_planks_dirt", { color: "#e0c8a0" });
    this.lanternMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.6) });
    for (let k = 0; k < 3; k++) {
      const [top, side, bot, stripe] = SCHEMES[k];
      const H = hullGeom({ L: 8.2, B: 2.7, D: 1.25, sheer: 0.35, transom: 0.12 });
      const hullM = new THREE.MeshStandardMaterial({ map: hullPaint(top, side, bot, stripe, 300 + k), roughness: 0.6, side: THREE.DoubleSide });
      const bob = new THREE.Group(), g = new THREE.Group(); g.add(bob);
      bob.add(new THREE.Mesh(H.hull, hullM), new THREE.Mesh(H.deck, deckM), new THREE.Mesh(H.transom, hullM));
      for (const r of H.rails) bob.add(new THREE.Mesh(r, painted(kit, "weathered_planks", { gain: 1.5, base: 0.4 })).translateY(0));
      for (const m of bob.children.slice(-2)) tintG((m as THREE.Mesh).geometry, top);
      // mast, boom with furled sail, mizzen
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7.2, 8), spar); mast.position.set(0, H.gun(0.68) + 3.4, (0.68 - 0.5) * 8.2); bob.add(mast);
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6), spar); boom.rotation.x = Math.PI / 2 - 0.05; boom.position.set(0, H.gun(0.68) + 1.6, (0.68 - 0.5) * 8.2 - 1.9); bob.add(boom);
      const sail = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 3.9, 10), new THREE.MeshStandardMaterial({ color: SAILS[k], roughness: 0.9 })); sail.rotation.x = Math.PI / 2 - 0.05; sail.position.set(0, H.gun(0.68) + 1.88, (0.68 - 0.5) * 8.2 - 1.9); bob.add(sail);
      const miz = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.4, 6), spar); miz.position.set(0, H.gun(0.08) + 1.5, (0.08 - 0.5) * 8.2 + 0.2); bob.add(miz);
      for (const s of [-1, 1]) stay(bob, new THREE.Vector3(0, H.gun(0.68) + 6.8, (0.68 - 0.5) * 8.2), new THREE.Vector3(s * H.w(0.6) * 0.95, H.gun(0.6), (0.6 - 0.5) * 8.2), iron);
      stay(bob, new THREE.Vector3(0, H.gun(0.68) + 6.8, (0.68 - 0.5) * 8.2), new THREE.Vector3(0, H.gun(1) + 0.1, 4.05), iron);
      // lantern on the mast
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), this.lanternMat); lan.position.set(0.16, H.gun(0.68) + 2.9, (0.68 - 0.5) * 8.2); lan.layers.set(NOINK); bob.add(lan);
      const lc = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 6), iron); lc.position.set(0.16, H.gun(0.68) + 3.1, (0.68 - 0.5) * 8.2); bob.add(lc);
      // cargo: net heap, crate, fish basket
      const heap = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#7a5f40", roughness: 1 })); heap.scale.set(1.2, 0.5, 1.4); heap.position.set(0.2, H.gun(0.35) - 0.22, (0.35 - 0.5) * 8.2); bob.add(heap);
      const crate = kit.glb.wooden_crate_01.clone(true); crate.position.set(-0.5, H.gun(0.5) - 0.22, 0.1); crate.rotation.y = 0.3 + k; bob.add(crate);
      shadowAll(g); this.group.add(g);
      this.fishing.push({ g, bob, len: 8.2, lan });
    }
    // Ada's rowboat
    {
      const H = hullGeom({ L: 4.3, B: 1.45, D: 0.55, sheer: 0.18, transom: 0.16 });
      const hullM = new THREE.MeshStandardMaterial({ map: hullPaint("#e8dcc0", "#3d6d8a", "#5a3a2a", "#e8dcc0", 77), roughness: 0.65, side: THREE.DoubleSide });
      const bob = new THREE.Group(), g = new THREE.Group(); g.add(bob);
      bob.add(new THREE.Mesh(H.hull, hullM), new THREE.Mesh(H.transom, hullM));
      const floorB = new THREE.Mesh(H.deck, deckM); floorB.position.y = -0.18; bob.add(floorB);
      for (const r of H.rails) { const m = new THREE.Mesh(r, painted(kit, "weathered_planks", { gain: 1.5, base: 0.4 })); tintG(m.geometry, "#e8dcc0"); bob.add(m); }
      for (const [u, wd] of [[0.5, 1.0], [0.2, 0.95], [0.82, 0.7]] as const) { const t = new THREE.Mesh(new THREE.BoxGeometry(H.w(u) * 2 * wd, 0.06, 0.28), deckM); t.position.set(0, H.gun(u) - 0.16, (u - 0.5) * 4.3); bob.add(t); }
      const oars: THREE.Group[] = [];
      for (const s of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(s * H.w(0.47), H.gun(0.47) + 0.05, (0.47 - 0.5) * 4.3);
        const oar = new THREE.Group(); piv.add(oar);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.0, 6), spar); shaft.rotation.z = Math.PI / 2; shaft.position.x = s * 0.85; oar.add(shaft);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.17), spar); blade.position.x = s * 2.2; oar.add(blade);
        piv.userData.s = s; oars.push(piv); bob.add(piv);
        const lock = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 4, 10), iron); lock.position.copy(piv.position); bob.add(lock);
      }
      shadowAll(g); this.group.add(g);
      this.row = { g, bob, oars, len: 4.3 };
    }
    for (let k = 0; k < 3; k++) this.practicals.push({ p: new THREE.Vector3(), color: new THREE.Color("#ffa040"), i: 7, dist: 14, kind: "boat" });
  }
  /** boat k position at progress u (0 out past the point .. 1 moored) */
  static path(k: number, u: number) {
    const out = [new THREE.Vector3(52, 0, -132), new THREE.Vector3(63, 0, -146), new THREE.Vector3(43, 0, -152)][k];
    const moor = [new THREE.Vector3(4.8, 0, -9.5), new THREE.Vector3(-4.6, 0, -12.5), new THREE.Vector3(11.5, 0, -2.6)][k];
    const c = new THREE.CatmullRomCurve3([out, new THREE.Vector3(30 + k * 6, 0, -86 - k * 4), new THREE.Vector3(12 + k * 3, 0, -38 - k * 2), moor.clone().add(new THREE.Vector3(k === 2 ? 6 : 0, 0, -6 + (k === 2 ? 3 : 0))), moor]);
    const e = clamp(u), t = e * e * (3 - 2 * e);
    const p = c.getPointAt(t), tan = c.getTangentAt(Math.min(0.999, t));
    let yaw = Math.atan2(tan.x, tan.z);
    if (t > 0.98) yaw = [Math.PI, Math.PI, Math.PI / 2 + Math.PI][k];
    if (t < 0.02) yaw = [-2.6, -2.2, -2.9][k];
    return { p, yaw };
  }
  update(f: number, boats: number, row: { x: number; z: number; yaw: number; oar: number } | null, swell: number, chop: number, night: number, lantern: number) {
    const t = f / 30;
    const ride = (rig: BoatRig, x: number, z: number, yaw: number, ph: number) => {
      const a = seaHeightAt(x, z, t, swell, chop), fwd = seaHeightAt(x + Math.sin(yaw) * rig.len * 0.4, z + Math.cos(yaw) * rig.len * 0.4, t, swell, chop);
      const sd = seaHeightAt(x + Math.cos(yaw) * 1.0, z - Math.sin(yaw) * 1.0, t, swell, chop);
      rig.g.position.set(x, a.y + 0.05, z); rig.g.rotation.set(0, yaw, 0);
      rig.bob.rotation.set(-Math.atan2(fwd.y - a.y, rig.len * 0.4) + Math.sin(t * 1.3 + ph) * 0.01, 0, Math.atan2(sd.y - a.y, 1.0) * 0.8 + Math.sin(t * 1.7 + ph) * 0.02);
    };
    this.fishing.forEach((rig, k) => {
      const { p, yaw } = Boats.path(k, boats);
      ride(rig, p.x, p.z, yaw, k * 2.1);
      rig.g.updateMatrixWorld(true);
      rig.lan!.getWorldPosition(this.practicals[k].p); this.practicals[k].p.y += 0.1;
      this.practicals[k].i = 7 * lantern;
    });
    const r = row ?? { x: 2.0, z: -21.5, yaw: 0.25, oar: 0 };
    ride(this.row, r.x, r.z, r.yaw, 0.7);
    const ph = r.oar * Math.PI * 2;
    for (const o of this.row.oars!) {
      const s = o.userData.s as number, moving = row ? 1 : 0;
      o.rotation.set(0, s * (0.15 + 0.45 * Math.sin(ph) * moving) * -1 + (moving ? 0 : s * 0.9), s * (-0.25 + (Math.cos(ph) > 0 ? -0.12 : 0.18) * moving));
    }
    this.lanternMat.color.setRGB(0.6 + 6 * night * lantern, 0.5 + 3.4 * night * lantern, 0.35 + 1.1 * night * lantern);
  }
}
function stay(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, m: THREE.Material) {
  const d = b.clone().sub(a), L = d.length(), s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L, 4), m);
  s.position.copy(a).add(b).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(s);
}
function tintG(g: THREE.BufferGeometry, c: string) {
  const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
}
