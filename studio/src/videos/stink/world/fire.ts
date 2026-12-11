// STINK WORLD add-on for "The Sticks That Burned Parliament" (16 Oct 1834):
//  - FlameField: instanced camera-facing flame tongues (additive, HDR core so bloom picks them up), per-instance phase/scale
//  - PalaceFire: flames along the old palace roofline + in the river-facade windows, a huge smoke column, embers.
//    state.fire 0..1 spreads the fire outward from the Lords end (x ~ +20) and grows it.
//  - Cellar (x 1100): brick-vaulted cellar under the House of Lords with two furnaces, piles of tally sticks, a lamp.
//    state.furnace 0..1 = furnace glow / flames, state.sticks 0..1 = how much of the stick pile is left.
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { Mats } from "./mats";
import { T, box, cyl } from "./geo";
import { PuffField } from "./river";
import { puffTex } from "./tex";
import { PALACE, BANK_Y } from "./layout";
import type { Practical } from "./interiors";

function flameMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: { value: 0 } },
    vertexShader: `attribute vec4 aF; varying vec2 vUv; varying vec4 vF;
      void main(){ vUv = uv; vF = aF; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT; varying vec2 vUv; varying vec4 vF;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float t = uT * (1.6 + vF.y) + vF.x * 17.0;
        vec2 p = vUv; p.x = (p.x - 0.5) * 2.0;
        float wob = (n(vec2(p.y * 3.0 - t * 1.5, vF.x * 9.0)) - 0.5) * 0.55 * p.y;
        float x = p.x + wob;
        float hgt = p.y;                                   // 0 bottom .. 1 top
        float width = (1.0 - hgt) * 0.75 * (0.55 + 0.45 * sin(min(hgt * 3.4, 1.57)));
        float turb = n(vec2(x * 3.0, hgt * 4.0 - t * 2.4)) * 0.5 + n(vec2(x * 7.0, hgt * 9.0 - t * 4.0)) * 0.25;
        float d = abs(x) / max(width, 0.001);
        float shape = smoothstep(1.0, 0.55, d + turb * 0.55 - 0.15) * smoothstep(1.0, 0.75, hgt + turb * 0.25);
        if (shape <= 0.001) discard;
        float core = smoothstep(0.75, 0.1, d + hgt * 0.9);
        vec3 col = mix(vec3(0.95, 0.22, 0.05), vec3(1.0, 0.62, 0.12), smoothstep(0.0, 0.6, shape));
        col = mix(col, vec3(1.5, 1.2, 0.65), core);
        gl_FragColor = vec4(col * shape * vF.w * 1.1, 1.0);
      }`,
  });
}
export type Flame = { p: THREE.Vector3; w: number; h: number; ph: number; sp: number; at: number };
/** additive flame tongues, yaw-billboarded (stay upright) */
export class FlameField {
  mesh: THREE.InstancedMesh; mat: THREE.ShaderMaterial; private aF: THREE.InstancedBufferAttribute;
  constructor(public flames: Flame[]) {
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0);
    this.aF = new THREE.InstancedBufferAttribute(new Float32Array(flames.length * 4), 4); g.setAttribute("aF", this.aF);
    this.mat = flameMaterial();
    this.mesh = new THREE.InstancedMesh(g, this.mat, flames.length); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  /** k: global size/brightness 0..1; spread(fl) 0..1 = per-flame growth */
  update(t: number, cam: THREE.Camera, k: number, spread: (fl: Flame) => number = () => 1) {
    this.mat.uniforms.uT.value = t;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    this.flames.forEach((F, i) => {
      const g = Math.max(0, Math.min(1, spread(F))) * k;
      const yaw = Math.atan2(cam.position.x - F.p.x, cam.position.z - F.p.z); e.set(0, yaw, 0); q.setFromEuler(e);
      const fl = 1 + 0.12 * Math.sin(t * 9 * F.sp + F.ph * 6) + 0.07 * Math.sin(t * 23 + F.ph * 3);
      const s = new THREE.Vector3(F.w * (0.35 + 0.65 * g), F.h * g * fl, 1);
      m.compose(F.p, q, s.x < 1e-3 || s.y < 1e-3 ? new THREE.Vector3(1e-4, 1e-4, 1e-4) : s);
      this.mesh.setMatrixAt(i, m); this.aF.setXYZW(i, F.ph, F.sp, 0, Math.min(1, g * 1.6));
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.aF.needsUpdate = true;
  }
}

/** the burning palace (exterior). Lords end = +x. */
export class PalaceFire {
  group = new THREE.Group(); flames: FlameField; smoke: PuffField; glow: PuffField;
  lights: THREE.Vector3[] = [];
  constructor() {
    const r = rngOf(1834), fl: Flame[] = [], y0 = BANK_Y, H = PALACE.h, zf = PALACE.z;
    for (let x = PALACE.x0 + 3; x < PALACE.x1 - 1; x += 3.2 + r() * 2) {
      // roof flames (two rows deep)
      for (const dz of [-3, -11, -20]) fl.push({ p: new THREE.Vector3(x + r() * 2, y0 + H + 1 + r() * 2, zf + dz - r() * 3), w: 7 + r() * 5, h: 12 + r() * 12, ph: r(), sp: 0.7 + r() * 0.6, at: 0 });
      // window flames on the river facade (first + second floor)
      if (r() < 0.55) fl.push({ p: new THREE.Vector3(x, y0 + 6 + (r() < 0.5 ? 0 : 6), zf + 0.6), w: 2.6, h: 4.5 + r() * 2, ph: r(), sp: 1 + r() * 0.5, at: 0 });
    }
    fl.forEach((F) => { F.at = Math.abs(F.p.x - 20) / 140; });
    this.flames = new FlameField(fl); this.group.add(this.flames.mesh);
    const sm = Array.from({ length: 70 }, (_, i) => ({ p: new THREE.Vector3(PALACE.x0 + 10 + r() * (PALACE.x1 - PALACE.x0 - 20), y0 + H + 6, zf - 10 - r() * 14),
      s: 22 + r() * 16, col: new THREE.Color(i % 3 ? "#3a2e3c" : "#5a4250"), a: 0.85, ph: r(), sp: 0, x0: 0, x1: 0 }));
    this.smoke = new PuffField(sm, puffTex(23)); this.group.add(this.smoke.mesh);
    // glow haze in front of the facade (lit smoke, orange)
    const gl = Array.from({ length: 24 }, () => ({ p: new THREE.Vector3(PALACE.x0 + r() * (PALACE.x1 - PALACE.x0), y0 + H + 4 + r() * 10, zf - 6 - r() * 10),
      s: 26 + r() * 12, col: new THREE.Color("#ff8a3a"), a: 0.5, ph: r(), sp: 0, x0: 0, x1: 0 }));
    this.glow = new PuffField(gl, puffTex(29)); (this.glow.mesh.material as THREE.ShaderMaterial).blending = THREE.AdditiveBlending; this.group.add(this.glow.mesh);
    for (let x = PALACE.x0 + 20; x < PALACE.x1; x += 40) this.lights.push(new THREE.Vector3(x, y0 + H + 4, zf + 8));
  }
  update(t: number, cam: THREE.Camera, fire: number) {
    this.group.visible = fire > 0.001; if (!this.group.visible) return;
    this.flames.update(t, cam, 1, (F) => (fire * 1.25 - F.at) * 3);
    this.smoke.update(t, Math.min(1, fire * 1.4), cam, 0.045, 70);
    this.glow.update(t, Math.min(1, fire * 1.2) * 0.55, cam);
  }
}

/** a bundle of tally sticks (hazel, notched) as one merged geometry set into Buckets */
function stickPile(B: Buckets, x: number, z: number, n: number, seed: number, spread = 1.4, keyPrefix = "tally") {
  const r = rngOf(seed);
  for (let i = 0; i < n; i++) {
    const L = 0.5 + r() * 0.9, a = r() * Math.PI, lay = Math.floor(i / 14);
    const px = x + (r() - 0.5) * spread * (1 - lay * 0.12), pz = z + (r() - 0.5) * spread * 0.8 * (1 - lay * 0.12);
    const col = ["#c89a5a", "#b8864a", "#d8b070", "#a87840"][i % 4];
    B.add(keyPrefix, box(L, 0.05, 0.06), T(px, 0.04 + lay * 0.055, pz, 0, a, (r() - 0.5) * 0.12), col, 0.5);
  }
}

/** brick-vaulted cellar under the House of Lords with two furnaces */
export class Cellar {
  group = new THREE.Group(); practicals: Practical[] = [];
  pileFull = new THREE.Group(); pileHalf = new THREE.Group(); pileLow = new THREE.Group();
  flames: FlameField; glowMat: THREE.MeshBasicMaterial; smoke: PuffField;
  static X = 1100;
  constructor(M: Mats) {
    const X = Cellar.X, B = new Buckets(), W = 9, L = 16, Hs = 2.4, R = W / 2;
    // floor + side walls + barrel vault (half cylinder) + end walls
    B.add("stone", box(W, 0.3, L), T(X, -0.15, -L / 2 + 2), "#cbb8a2", 2);
    for (const s of [-1, 1]) B.add("brick", box(0.4, Hs, L), T(X + s * (R + 0.2), Hs / 2, -L / 2 + 2), "#c98a70", 1.2);
    const vg = new THREE.CylinderGeometry(R + 0.2, R + 0.2, L, 24, 1, true, -Math.PI / 2, Math.PI); vg.rotateX(-Math.PI / 2);
    B.add("sewerBrick", vg, T(X, Hs, -L / 2 + 2), "#d08a72", 1);
    B.add("brick", box(W + 1, Hs + R + 0.6, 0.4), T(X, (Hs + R) / 2, -L + 2 - 0.2), "#b87a62", 1.2);
    B.add("brick", box(W + 1, Hs + R + 0.6, 0.4), T(X, (Hs + R) / 2, 2.2), "#b87a62", 1.2);
    // two furnaces against the back wall
    for (const s of [-1, 1]) {
      const fx = X + s * 2.2, fz = -L + 3.1;
      B.add("brick2", box(2.0, 1.7, 1.8), T(fx, 0.85, fz), "#8a5a4a", 0.8);
      B.add("iron", box(2.1, 0.12, 1.9), T(fx, 1.76, fz), "#3a3036");
      B.add("iron", cyl(0.28, 0.32, Hs + R - 1.6, 10), T(fx, 1.7 + (Hs + R - 1.6) / 2, fz - 0.4), "#3a3036");
      B.add("iron", box(0.95, 0.75, 0.08), T(fx, 0.75, fz + 0.92), "#2a2228");       // mouth frame
      this.practicals.push({ p: new THREE.Vector3(fx, 0.9, fz + 1.6), color: "#ff8a3a", i: 14, dist: 9 });
    }
    // wall lamp
    B.add("iron", box(0.1, 0.4, 0.1), T(X - R + 0.1, 2.0, -3), "#3a3036");
    this.practicals.push({ p: new THREE.Vector3(X - R + 0.6, 2.2, -3), color: "#ffc890", i: 5, dist: 8 });
    B.build(M as unknown as Record<string, THREE.Material>, this.group);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), M.lampGlass); lamp.position.set(X - R + 0.35, 2.2, -3); this.group.add(lamp);
    // glowing furnace mouths
    this.glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.25) });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), this.glowMat); m.position.set(X + s * 2.2, 0.75, -L + 3.1 + 0.97); this.group.add(m); }
    // flames licking out of the mouths + up the flues
    const fl: Flame[] = [];
    for (const s of [-1, 1]) { const fx = X + s * 2.2, fz = -L + 3.1 + 1.0;
      for (let i = 0; i < 4; i++) fl.push({ p: new THREE.Vector3(fx - 0.3 + i * 0.2, 0.45, fz + 0.02 * i), w: 0.42, h: 0.6 + 0.15 * (i % 2), ph: i * 0.27 + s, sp: 1.1, at: 0 }); }
    this.flames = new FlameField(fl); this.group.add(this.flames.mesh);
    const sm = Array.from({ length: 18 }, (_, i) => ({ p: new THREE.Vector3(X + (i % 2 ? 2.2 : -2.2) + (i % 3 - 1) * 0.6, 1.8, -L + 3.6), s: 1.6 + (i % 4) * 0.3, col: new THREE.Color("#5a4a58"), a: 0.55, ph: i / 18, sp: 0, x0: 0, x1: 0 }));
    this.smoke = new PuffField(sm, puffTex(31)); this.group.add(this.smoke.mesh);
    // tally stick piles (three states)
    const piles: [THREE.Group, number][] = [[this.pileFull, 1], [this.pileHalf, 0.5], [this.pileLow, 0.18]];
    for (const [g, k] of piles) { const P = new Buckets();
      stickPile(P, X - 2.6, -6.5, Math.round(150 * k), 11, 2.4); stickPile(P, X + 2.4, -5.6, Math.round(120 * k), 12, 2.0); stickPile(P, X - 0.2, -2.6, Math.round(70 * k), 13, 1.6);
      P.build({ tally: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) }, g); this.group.add(g); }
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== this.flames.mesh && m !== this.smoke.mesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  update(t: number, cam: THREE.Camera, furnace: number, sticks: number) {
    const g = 0.35 + furnace * 0.75 + 0.1 * Math.sin(t * 11) * furnace;
    this.glowMat.color.setRGB(1.6 * g, 0.62 * g, 0.18 * g);
    this.flames.update(t, cam, Math.min(1, furnace * 1.2));
    this.smoke.update(t, furnace, cam, 0.25, 2.2);
    this.pileFull.visible = sticks > 0.66; this.pileHalf.visible = sticks <= 0.66 && sticks > 0.3; this.pileLow.visible = sticks <= 0.3 && sticks > 0.02;
    for (let i = 0; i < 2; i++) this.practicals[i].i = 4 + furnace * 16 + 2 * Math.sin(t * 13 + i);
  }
}
