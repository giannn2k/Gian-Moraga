// MOLASSES WORLD: procedural props. Horse wagons (no horses): plank bed, side boards, spoked wheels, shafts, a load of
// barrels or crates. The fireboat (black hull, red strake, white house, funnel, monitor) and its water-cannon spray
// (billboard puffs on NOINK + a solid core stream), a moored schooner with masts and rigging.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MolKit } from "./assets";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { NOINK } from "../../lighthouse/ink";
import { canvas, toTex } from "./tex";

const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

export function makeWagon(kit: MolKit, seed: number, load: "barrels" | "crates" | "empty") {
  const r = rngOf(seed), g = new THREE.Group(), B = new Buckets();
  const body = ["#2f6a44", "#8a2a22", "#2a4a7a", "#6a4a2a"][seed % 4], wheel = ["#d8a632", "#b8322a", "#d8a632", "#2a2a2a"][seed % 4];
  const L = 3.4, W = 1.6, Y = 1.05;
  B.add("wood", box(L, 0.1, W), T(0, Y, 0), body, 1.2);
  for (const s of [-1, 1]) { B.add("wood", box(L, 0.42, 0.07), T(0, Y + 0.25, s * W / 2), body, 1.2); for (let i = 0; i < 6; i++) B.add("iron", box(0.05, 0.46, 0.09), T(-L / 2 + 0.2 + i * (L - 0.4) / 5, Y + 0.25, s * (W / 2 + 0.01)), "#222222", 2); }
  B.add("wood", box(0.07, 0.42, W), T(-L / 2, Y + 0.25, 0), body, 1.2); B.add("wood", box(0.07, 0.6, W), T(L / 2, Y + 0.34, 0), body, 1.2);
  B.add("wood", box(0.5, 0.08, W - 0.2), T(L / 2 - 0.35, Y + 0.75, 0), "#5a3a22", 1.2);              // seat
  B.add("wood", box(L * 0.9, 0.12, 0.12), T(0, Y - 0.15, 0), "#3a2a1a", 1.2);                    // reach
  for (const s of [-1, 1]) B.add("wood", box(2.6, 0.07, 0.07), T(L / 2 + 1.25, Y - 0.25, s * 0.5, 0, 0, 0.12), "#6a4a2a", 1.2); // shafts
  const wheelG = (rad: number) => {
    const parts: THREE.BufferGeometry[] = [new THREE.TorusGeometry(rad, 0.045, 6, 28), new THREE.CylinderGeometry(0.09, 0.09, 0.18, 10).rotateX(Math.PI / 2)];
    for (let k = 0; k < 12; k++) parts.push(new THREE.BoxGeometry(0.035, rad * 2, 0.03).rotateZ((k / 12) * Math.PI));
    return mergeGeometries(parts.map((p) => { const q = p.index ? p.toNonIndexed() : p; for (const a of Object.keys(q.attributes)) if (a !== "position" && a !== "normal") q.deleteAttribute(a); return q; }), false)!;
  };
  for (const [x, rad] of [[-L / 2 + 0.55, 0.62], [L / 2 - 0.55, 0.48]] as const) for (const s of [-1, 1]) B.add("wheel", wheelG(rad), T(x, rad, s * (W / 2 + 0.12)), wheel);
  for (const [x, rad] of [[-L / 2 + 0.55, 0.62], [L / 2 - 0.55, 0.48]] as const) B.add("iron", box(0.08, 0.08, W + 0.4), T(x, rad, 0), "#222222", 2);
  B.build({ wood: new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, vertexColors: true, roughness: 0.75 }), iron: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.5 }),
    wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }) }, g);
  if (load !== "empty") for (let i = 0; i < 4; i++) {
    const o = (load === "barrels" ? kit.glb.barrel_03 : kit.glb.wooden_crate_01).clone(true);
    o.position.set(-L / 2 + 0.55 + (i % 2) * 0.8 + r() * 0.05, Y + 0.05, (Math.floor(i / 2) - 0.5) * 0.72); o.rotation.y = r() * 3; if (load === "barrels") o.scale.setScalar(0.8); g.add(o);
  }
  const snow = new THREE.Mesh(box(L * 0.4, 0.06, 0.4), new THREE.MeshStandardMaterial({ color: "#f4f8ff", roughness: 0.6 })); snow.position.set(L / 2 - 0.35, Y + 0.82, 0); g.add(snow);
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

function puffTex() {
  const N = 128, [c, g] = canvas(N, N), r = rngOf(41);
  for (let i = 0; i < 16; i++) { const x = 30 + r() * 68, y = 30 + r() * 68, rad = 16 + r() * 28, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
  return toTex(c, true, false);
}

export class Fireboat {
  group = new THREE.Group();
  nozzle = new THREE.Vector3();
  private puffs: THREE.InstancedMesh; private core: THREE.Mesh; private coreMat: THREE.MeshBasicMaterial;
  private target: THREE.Vector3;
  constructor(kit: MolKit, at: THREE.Vector3, yaw: number, target: THREE.Vector3) {
    this.target = target;
    const B = new Buckets(), L = 22, W = 5.6;
    // hull: plan shape extruded down, pointed bow at +x
    const sh = new THREE.Shape(); sh.moveTo(-L / 2, -W / 2); sh.lineTo(L / 2 - 5, -W / 2); sh.quadraticCurveTo(L / 2 - 1, -W / 2 + 0.6, L / 2, 0); sh.quadraticCurveTo(L / 2 - 1, W / 2 - 0.6, L / 2 - 5, W / 2); sh.lineTo(-L / 2, W / 2); sh.lineTo(-L / 2, -W / 2);
    const hull = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 10 }).rotateX(Math.PI / 2);
    B.add("hull", hull, T(0, 1.6, 0), "#1c1c22");
    const strake = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).scale(1.012, 1, 1.03);
    B.add("hull", strake, T(0, 1.75, 0), "#b3261f");
    B.add("deck", box(L - 3, 0.1, W - 0.5), T(-1, 1.62, 0), "#b89a72", 1.5);
    B.add("house", box(8, 2.3, 3.6), T(-2.5, 2.8, 0), "#f2efe6", 2); B.add("house", box(4, 1.8, 3.0), T(-1.5, 4.85, 0), "#f2efe6", 2);
    B.add("trim", box(8.3, 0.15, 3.9), T(-2.5, 4.0, 0), "#b3261f", 2); B.add("trim", box(4.3, 0.15, 3.3), T(-1.5, 5.8, 0), "#3a3a3a", 2);
    B.add("trim", new THREE.CylinderGeometry(0.75, 0.75, 3.2, 16), T(-5.0, 5.4, 0), "#c8342a", 2); B.add("trim", new THREE.CylinderGeometry(0.78, 0.78, 0.6, 16), T(-5.0, 7.0, 0), "#1a1a1a", 2);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) B.add("glass", box(0.7, 0.6, 0.05), T(-5.6 + i * 1.3, 3.2, s * 1.82), "#202838", 2);
    // monitor tower + nozzle near the bow
    B.add("trim", box(0.5, 2.6, 0.5), T(4.5, 2.9, 0), "#b3261f", 2); B.add("brass", new THREE.CylinderGeometry(0.12, 0.2, 1.4, 10).rotateZ(-1.0), T(5.0, 4.4, 0), "#d8a840", 2);
    for (const s of [-1, 1]) for (let x = -9; x < 9; x += 1.4) B.add("trim", box(0.05, 0.8, 0.05), T(x, 2.05, s * (W / 2 - 0.15)), "#1a1a1a", 2);
    B.build({ hull: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 }), deck: new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, vertexColors: true, roughness: 0.8 }),
      house: new THREE.MeshStandardMaterial({ map: kit.tex.painted_plaster_wall.map, vertexColors: true, roughness: 0.6 }), trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.5 }), brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.9 }) }, this.group);
    this.group.position.copy(at); this.group.rotation.y = yaw;
    this.group.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.group.updateMatrixWorld(true);
    this.nozzle = new THREE.Vector3(5.55, 4.75, 0).applyMatrix4(this.group.matrixWorld);
    // spray: billboards (NOINK) along the arc + a core tube
    const pm = new THREE.MeshBasicMaterial({ map: puffTex(), transparent: true, depthWrite: false, color: new THREE.Color(1.25, 1.3, 1.35), fog: true });
    this.puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), pm, 220); this.puffs.layers.set(NOINK); this.puffs.frustumCulled = false; this.puffs.renderOrder = 5;
    this.coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.18, 1.25), transparent: true, opacity: 0.85, depthWrite: false });
    this.core = new THREE.Mesh(new THREE.BufferGeometry(), this.coreMat); this.core.layers.set(NOINK); this.core.frustumCulled = false;
    this.spray = new THREE.Group(); this.spray.add(this.puffs, this.core);
  }
  spray: THREE.Group;
  private arc(u: number, k: number) { // ballistic-looking arc from the nozzle to the target (scaled by k)
    const a = this.nozzle, b = a.clone().lerp(this.target, k);
    const p = a.clone().lerp(b, u); p.y += Math.sin(Math.PI * u) * 9 * k - u * u * 2; return p;
  }
  update(t: number, hose: number, cam: THREE.Camera) {
    this.spray.visible = hose > 0.01;
    if (!this.spray.visible) return;
    const pts = Array.from({ length: 24 }, (_, i) => this.arc((i / 23) * 0.92, Math.min(1, hose * 1.2)));
    this.core.geometry.dispose(); this.core.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.14, 6);
    const r = rngOf(9), mm = new THREE.Matrix4(), q = (cam as THREE.PerspectiveCamera).quaternion;
    for (let i = 0; i < this.puffs.count; i++) {
      const ph = (t * 0.55 + r()) % 1, u = ph, p = this.arc(u, Math.min(1, hose * 1.2));
      const spread = 0.2 + u * u * 4; p.add(new THREE.Vector3((r() - 0.5) * spread, (r() - 0.5) * spread * 0.7 - u * u * r() * 2, (r() - 0.5) * spread));
      const s = (0.5 + u * 3.2) * (0.7 + r() * 0.6) * hose;
      mm.compose(p, q, new THREE.Vector3(s, s, s)); this.puffs.setMatrixAt(i, mm);
    }
    this.puffs.instanceMatrix.needsUpdate = true;
  }
}

export function schooner(kit: MolKit, at: THREE.Vector3, yaw: number) {
  const g = new THREE.Group(), B = new Buckets(), L = 26, W = 6.5;
  const sh = new THREE.Shape(); sh.moveTo(-L / 2, -W / 2 + 0.8); sh.quadraticCurveTo(-L / 2, -W / 2, -L / 2 + 2, -W / 2); sh.lineTo(L / 2 - 7, -W / 2); sh.quadraticCurveTo(L / 2 - 1, -W / 2 + 1, L / 2, 0);
  sh.quadraticCurveTo(L / 2 - 1, W / 2 - 1, L / 2 - 7, W / 2); sh.lineTo(-L / 2 + 2, W / 2); sh.quadraticCurveTo(-L / 2, W / 2, -L / 2, W / 2 - 0.8);
  B.add("hull", new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2), T(0, 2.2, 0), "#2b3a52");
  B.add("hull", new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).scale(1.01, 1, 1.02), T(0, 2.3, 0), "#e8e0cc");
  B.add("deck", box(L - 6, 0.1, W - 1), T(-1, 2.22, 0), "#c8a878", 1.5);
  const rig: THREE.Vector3[][] = [];
  for (const mx of [-4, 5]) {
    B.add("mast", new THREE.CylinderGeometry(0.14, 0.2, 22, 8), T(mx, 13, 0), "#8a6a48", 2);
    B.add("mast", new THREE.CylinderGeometry(0.1, 0.1, 9, 6).rotateZ(Math.PI / 2 - 0.08), T(mx - 4.5, 4.5, 0), "#8a6a48", 2);
    B.add("snow", box(0.6, 0.06, 0.4), T(mx, 3.6, 0), "#ffffff", 2);
    for (const s of [-1, 1]) rig.push([new THREE.Vector3(mx, 23.5, 0), new THREE.Vector3(mx - 1.5, 2.3, s * W / 2)]);
  }
  rig.push([new THREE.Vector3(-4, 23.5, 0), new THREE.Vector3(5, 23.5, 0)], [new THREE.Vector3(5, 23.5, 0), new THREE.Vector3(L / 2 + 5, 3.5, 0)], [new THREE.Vector3(-4, 23.5, 0), new THREE.Vector3(-L / 2, 3, 0)]);
  B.add("mast", new THREE.CylinderGeometry(0.1, 0.14, 7, 6).rotateZ(-1.35), T(L / 2 + 2.5, 3.0, 0), "#8a6a48", 2);
  for (const [a, b] of rig) { const tg = new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.025, 3); tg.deleteAttribute("uv"); B.add("rope", tg, undefined, "#2a2420"); }
  B.build({ hull: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), deck: new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, vertexColors: true, roughness: 0.8 }),
    mast: new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, vertexColors: true, roughness: 0.7 }), rope: new THREE.MeshBasicMaterial({ vertexColors: true }),
    snow: new THREE.MeshStandardMaterial({ color: "#f4f8ff", roughness: 0.6 }) }, g);
  g.position.copy(at); g.rotation.y = yaw;
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
