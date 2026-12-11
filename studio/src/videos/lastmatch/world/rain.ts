// WORLD: rain streaks around the camera (deterministic from the frame), slanted by the wind. NOINK, no depth write.
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { rngOf } from "./util";

const N = 3200, BOX = 26, TOP = 22;
export class Rain {
  lines: THREE.LineSegments; mat: THREE.LineBasicMaterial; private seed: number[][] = [];
  constructor(root: THREE.Object3D) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const r = rngOf(99); for (let i = 0; i < N; i++) this.seed.push([r(), r(), r(), 0.75 + r() * 0.5]);
    this.mat = new THREE.LineBasicMaterial({ color: "#c4d4f2", transparent: true, opacity: 0.4, fog: false, depthWrite: false });
    this.lines = new THREE.LineSegments(g, this.mat); this.lines.frustumCulled = false; this.lines.layers.set(NOINK); root.add(this.lines);
  }
  update(f: number, cam: THREE.Camera, k: number, flash: number) {
    this.lines.visible = k > 0.01; if (!this.lines.visible) return;
    const p = this.lines.geometry.attributes.position.array as Float32Array, C = cam.position, t = f / 30;
    const wind = new THREE.Vector3(-3.5, -22, 2.0);
    const n = Math.floor(N * Math.min(1, k));
    for (let i = 0; i < N; i++) {
      const [a, b, c, s] = this.seed[i], o = i * 6;
      if (i >= n) { p.fill(0, o, o + 6); continue; }
      const fall = (t * s * 1.0 + c) % 1;
      const x = C.x + (a - 0.5) * BOX + wind.x * fall * 0.15, z = C.z + (b - 0.5) * BOX + wind.z * fall * 0.15, y = C.y + TOP * 0.5 - fall * TOP;
      const L = 0.9 * s;
      p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + (wind.x / 22) * L; p[o + 4] = y - L; p[o + 5] = z + (wind.z / 22) * L;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.mat.opacity = 0.32 + 0.4 * flash;
  }
}
