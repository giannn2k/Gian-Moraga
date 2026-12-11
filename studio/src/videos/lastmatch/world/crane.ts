// WORLD: the steam crane next to the tower base. Timber sleeper bed, turntable, red-painted cab, vertical boiler with
// brass bands and a smoking stack, A-frame with luffing pendants, a 22 m riveted lattice jib, hoist cable, hook block,
// hook and a slung stone. `cableSnapped` (s since the snap): the upper cable end whips and recoils, the hook and the
// lower cable fall to the ground and the cable collapses.
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { WorldKit } from "./assets";
import { painted, textured } from "./mats";
import { puffTex } from "./tex";
import { CRANE, TOWER } from "./terrain";
import { Practical } from "./town";
import { rngOf, shadowAll } from "./util";

const JIB = 22, LUFF = 1.18; // jib length, angle from horizontal (rad)
const PIVOT = new THREE.Vector3(1.7, 1.25, 0); // jib foot in the rotating frame (+x = forward)
const SEGS = 26;

export class Crane {
  group = new THREE.Group(); upper = new THREE.Group();
  private cable: THREE.InstancedMesh; private hook = new THREE.Group(); private stone: THREE.Mesh;
  private puffs: THREE.Mesh[] = []; private puffMat: THREE.MeshBasicMaterial;
  cabLamp: THREE.MeshBasicMaterial; practicals: Practical[] = [];
  hookWorld = new THREE.Vector3(); baseYaw = { frame: 0, done: 0 };
  constructor(kit: WorldKit) {
    this.group.position.set(CRANE.x, CRANE.y, CRANE.z);
    const iron = new THREE.MeshStandardMaterial({ color: "#23262d", roughness: 0.5, metalness: 0.6 });
    const ironRed = new THREE.MeshStandardMaterial({ color: "#7a2a22", roughness: 0.55, metalness: 0.35 });
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a24a", metalness: 0.9, roughness: 0.3 });
    const wood = painted(kit, "weathered_planks", { gain: 2.2, base: 0.25 });
    const timber = textured(kit, "wood_planks_dirt", { color: "#d8c0a0" });
    const add = (o: THREE.Object3D, p: THREE.Object3D = this.upper) => { p.add(o); return o; };
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, p?: THREE.Object3D) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return add(b, p) as THREE.Mesh; };
    // sleeper bed (static)
    for (let i = 0; i < 7; i++) box(5.6, 0.22, 0.42, timber, 0, 0.11, -2.4 + i * 0.8, this.group);
    for (const z of [-1.2, 1.2]) box(0.14, 0.14, 6, iron, 0, 0.29, z, this.group).rotation.y = Math.PI / 2;
    const tt = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.35, 32), iron); tt.position.y = 0.45; this.group.add(tt);
    this.upper.position.y = 0.62; this.group.add(this.upper);
    // deck + cab + boiler + counterweight
    box(4.6, 0.22, 3.0, iron, 0.2, 0.11, 0);
    const cab = box(2.6, 2.3, 2.7, wood, -0.7, 1.37, 0); tintG(cab.geometry, "#b03a2e");
    const cabRoof = box(3.0, 0.14, 3.1, iron, -0.7, 2.6, 0); cabRoof.rotation.z = 0.06;
    for (const z of [-1.36, 1.36]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.04, 0.06) })); w.position.set(-0.2, 1.7, z * 1.002); w.rotation.y = z > 0 ? 0 : Math.PI; add(w); box(0.82, 0.08, 0.06, wood, -0.2, 2.03, z).geometry = tintG(new THREE.BoxGeometry(0.82, 0.08, 0.06), "#efe6d0"); }
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 2.3, 24), iron); boiler.position.set(-1.65, 1.37, 0); add(boiler);
    for (const y of [0.5, 1.2, 1.9]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.04, 6, 24), brass); b.rotation.x = Math.PI / 2; b.position.set(-1.65, y + 0.2, 0); add(b); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), iron); dome.position.set(-1.65, 2.52, 0); add(dome);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 2.6, 12), iron); stack.position.set(-1.65, 3.9, 0); add(stack);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.3, 12), iron); lip.position.set(-1.65, 5.25, 0); add(lip);
    const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), brass); whistle.position.set(-1.2, 2.95, 0.3); add(whistle);
    box(0.9, 1.0, 2.6, ironRed, -2.35, 0.72, 0);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.2, 16), iron); drum.rotation.x = Math.PI / 2; drum.position.set(0.8, 0.85, 0); add(drum);
    for (const z of [-0.62, 0.62]) { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 24), ironRed); g.rotation.x = Math.PI / 2; g.position.set(0.8, 0.85, z); add(g); }
    // A-frame
    const aTop = new THREE.Vector3(-0.6, 5.6, 0);
    for (const z of [-1.1, 1.1]) { strut(this.upper, new THREE.Vector3(1.4, 0.3, z), aTop, 0.14, ironRed); strut(this.upper, new THREE.Vector3(-2.3, 0.3, z), aTop, 0.12, ironRed); }
    const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 16), iron); sheave.rotation.x = Math.PI / 2; sheave.position.copy(aTop); add(sheave);
    // jib: 4 chords + diagonals on 4 faces (instanced), tip sheave
    const dir = new THREE.Vector3(Math.cos(LUFF), Math.sin(LUFF), 0), up = new THREE.Vector3(-Math.sin(LUFF), Math.cos(LUFF), 0), side = new THREE.Vector3(0, 0, 1);
    const W = (t: number) => 0.35 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.05)); // half-width profile
    const C = (t: number, a: number, b: number) => PIVOT.clone().add(dir.clone().multiplyScalar(t * JIB)).add(up.clone().multiplyScalar(a * W(t) * 0.8)).add(side.clone().multiplyScalar(b * W(t)));
    const mats: THREE.Matrix4[] = [];
    const bar = (a: THREE.Vector3, b: THREE.Vector3, t: number) => { const d = b.clone().sub(a), L = d.length(); mats.push(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(t, L, t))); };
    const N = 18, corners: [number, number][] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (const [a, b] of corners) bar(C(0, a, b), C(1, a, b), 0.16);
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      for (let f = 0; f < 4; f++) { const [a0, b0] = corners[f], [a1, b1] = corners[(f + 1) % 4]; if (i % 2) bar(C(t0, a0, b0), C(t1, a1, b1), 0.07); else bar(C(t0, a1, b1), C(t1, a0, b0), 0.07); }
      for (let f = 0; f < 4; f++) { const [a0, b0] = corners[f], [a1, b1] = corners[(f + 1) % 4]; bar(C(t0, a0, b0), C(t0, a1, b1), 0.06); }
    }
    const lat = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ironRed, mats.length); mats.forEach((m, i) => lat.setMatrixAt(i, m)); add(lat);
    const tip = PIVOT.clone().add(dir.clone().multiplyScalar(JIB));
    const ts = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 16), iron); ts.rotation.x = Math.PI / 2; ts.position.copy(tip); add(ts);
    // luffing pendants A-top -> jib tip
    for (const z of [-0.35, 0.35]) strut(this.upper, aTop.clone().setZ(z), tip.clone().setZ(z * 0.5), 0.035, iron);
    strut(this.upper, new THREE.Vector3(0.8, 0.85, 0), aTop, 0.03, iron);
    this.tipLocal = tip.clone().add(new THREE.Vector3(0, -0.4, 0));
    // hoist cable (instanced segments, posed per frame), hook block, hook, slung stone
    this.cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), iron, SEGS); this.cable.frustumCulled = false; this.group.add(this.cable);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.7, 0.3), ironRed); blk.position.y = -0.35; this.hook.add(blk);
    for (const z of [-0.16, 0.16]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), iron); s.rotation.x = Math.PI / 2; s.position.set(0, -0.2, z); this.hook.add(s); }
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), iron); shank.position.y = -0.95; this.hook.add(shank);
    const hk = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 20, Math.PI * 1.5), iron); hk.position.y = -1.42; hk.rotation.z = Math.PI * 0.75; this.hook.add(hk);
    this.stone = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.8), textured(kit, "rock_wall_08", { color: "#e6dccb" })); this.stone.position.y = -2.7;
    for (const s of [-1, 1]) strut(this.hook, new THREE.Vector3(0, -1.55, 0), new THREE.Vector3(s * 0.55, -2.35, 0), 0.03, iron);
    this.hook.add(this.stone); this.group.add(this.hook);
    // cab lamp + steam puffs
    this.cabLamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.5) });
    const cl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), this.cabLamp); cl.position.set(0.65, 2.2, 1.4); add(cl);
    this.puffMat = new THREE.MeshBasicMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: 0.8, color: "#e8e8ee", fog: true });
    for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.puffMat); p.layers.set(NOINK); p.frustumCulled = false; this.puffs.push(p); this.group.add(p); }
    // default jib yaw: frame -> over the tower; done -> parked toward the sea, clear of the gallery
    const toT = Math.atan2(-(TOWER.z - CRANE.z), TOWER.x - CRANE.x);
    const reach = PIVOT.x + Math.cos(LUFF) * JIB; void reach;
    this.baseYaw = { frame: toT, done: toT + 2.5 };
    shadowAll(this.group);
    this.cable.castShadow = true;
  }
  private tipLocal = new THREE.Vector3();
  update(f: number, stage: "none" | "frame" | "done", swing: number, snapped: number, night: number, cam: THREE.Camera) {
    this.group.visible = stage !== "none";
    if (!this.group.visible) return;
    const yaw = (stage === "frame" ? this.baseYaw.frame : this.baseYaw.done) + swing;
    this.upper.rotation.y = yaw;
    this.group.updateMatrixWorld(true);
    const tip = this.tipLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(0, 0.62, 0)); // group-local
    const t = f / 30, L0 = stage === "frame" ? 6.2 : 12.5;
    const sway = 0.05 * Math.sin(t * 2.0 * Math.PI / 1.33);
    const hang = new THREE.Vector3(Math.sin(sway) * L0, -Math.cos(sway) * L0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const pts: THREE.Vector3[] = [];
    this.stone.visible = stage === "frame";
    if (snapped <= 0) {
      const h = tip.clone().add(hang);
      for (let i = 0; i <= SEGS; i++) pts.push(tip.clone().lerp(h, i / SEGS));
      this.hook.position.copy(h); this.hook.rotation.set(0, yaw, sway * 0.5);
    } else {
      // upper piece (8 segs) whips from the tip, damped; lower piece falls with the hook
      const s = snapped, nU = 9, Lu = 4.2, perp = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw), fw = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      let p = tip.clone(); pts.push(p.clone());
      for (let i = 1; i < nU; i++) {
        const tt = Math.max(0, s - i * 0.035), amp = 2.6 * Math.exp(-tt * 1.4) + 0.08, th = amp * Math.sin(tt * 11 + i * 0.5) * (i / nU + 0.3);
        const ph = amp * 0.6 * Math.cos(tt * 7 + i * 0.3);
        const d = new THREE.Vector3(0, -1, 0).applyAxisAngle(perp, th).applyAxisAngle(fw, ph).normalize();
        p = p.clone().add(d.multiplyScalar(Lu / nU)); pts.push(p.clone());
      }
      // falling hook
      const h0 = tip.clone().add(hang), ground = 0.35 + groundOffset(h0), fall = 0.5 * 9.8 * s * s, y = Math.max(ground, h0.y - fall);
      const landed = h0.y - fall <= ground, tl = landed ? s - Math.sqrt((2 * (h0.y - ground)) / 9.8) : 0;
      const hp = new THREE.Vector3(h0.x + (landed ? 0.6 * Math.min(1, tl * 3) : 0), y, h0.z);
      this.hook.position.copy(hp); this.hook.rotation.set(0, yaw, landed ? Math.min(1.45, tl * 6) : Math.sin(s * 14) * 0.25);
      const top = new THREE.Vector3(hp.x, hp.y + (L0 - Lu) * (landed ? 0 : 1), hp.z);
      const nL = SEGS - nU; const r = rngOf(5);
      for (let i = 0; i <= nL; i++) {
        const u = i / nL, a = top.clone().lerp(hp, u);
        if (!landed) a.add(perp.clone().multiplyScalar(Math.sin(u * 9 + s * 20) * 0.35 * (1 - u)));
        else { const ang = u * 9 + r(), rad = 0.5 + 0.2 * Math.sin(u * 5); a.set(hp.x + Math.cos(ang) * rad * (1 - u) + 0.4, ground - 0.3, hp.z + Math.sin(ang) * rad * (1 - u)); }
        pts.push(a);
      }
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    let k = 0;
    for (let i = 0; i < pts.length - 1 && k < SEGS; i++) {
      if (snapped > 0 && i === 8) continue; // the break
      const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), L = d.length(); if (L < 1e-4) continue;
      q.setFromUnitVectors(Y, d.normalize()); m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, L, 1)); this.cable.setMatrixAt(k++, m);
    }
    this.cable.count = k; this.cable.instanceMatrix.needsUpdate = true;
    this.hookWorld.copy(this.hook.position).applyMatrix4(this.group.matrixWorld);
    this.cabLamp.color.setRGB(0.4 + 5 * night, 0.32 + 3 * night, 0.2 + 1.2 * night);
    // steam puffs from the stack (deterministic stream), camera-facing
    const stackTop = new THREE.Vector3(-1.65, 5.6, 0).applyAxisAngle(Y, yaw).add(new THREE.Vector3(0, 0.62, 0));
    const camLocal = cam.position.clone().sub(this.group.position);
    this.puffs.forEach((p, i) => {
      const u = ((t * 0.35 + i / this.puffs.length) % 1);
      p.position.copy(stackTop).add(new THREE.Vector3(1.8 * u + 0.6 * Math.sin(i * 2.1), 4.2 * u + 0.2, 0.9 * u * Math.sin(i)));
      p.scale.setScalar(0.6 + 2.6 * u); p.lookAt(camLocal);
    });
    this.puffMat.opacity = 0.55 * (stage === "frame" ? 1 : 0.6);
    this.puffMat.color.setRGB(0.9 - 0.6 * night, 0.9 - 0.58 * night, 0.93 - 0.5 * night);
  }
}
const groundOffset = (_p: THREE.Vector3) => 0;
function strut(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, t: number, m: THREE.Material) {
  const d = b.clone().sub(a), L = d.length();
  const s = new THREE.Mesh(new THREE.BoxGeometry(t, L, t), m); s.position.copy(a).add(b).multiplyScalar(0.5);
  s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); parent.add(s); return s;
}
function tintG(g: THREE.BufferGeometry, c: string) {
  const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g;
}
