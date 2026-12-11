// STINK WORLD add-on for "The Last Nugget" (modern, original):
//  - Roof (x 1200): a flat city rooftop at sunset. Concrete deck, brick parapet, stair hut with a door, AC units, a
//    water tower, vents, an antenna; a little crate table with ONE chicken nugget on a white plate between the fighters.
//    A ring of city blocks (lit windows) falls away below, fading into the sunset haze.
//    state.nugget 0..1 (1 = on the plate), state.crack 0..1 (ground cracks growing from the crack centre),
//    state.auras [{x, z, k, col}] (anime aura flames around a fighter), state.crackX/crackZ.
//  - School (x 1300): a bright school cafeteria corner for the flashback (lockers, lunch table, windows).
import * as THREE from "three";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { Mats } from "./mats";
import { T, box, cyl } from "./geo";
import { canvas, toTex } from "./tex";
import type { Practical } from "./interiors";
import { FightFX, FightState } from "./fightfx";

export type Aura = { x: number; z: number; k: number; col: string; h?: number };

function windowsTex() {
  const S = 256, [c, g] = canvas(S, S), [ce, ge] = canvas(S, S), r = rngOf(77);
  g.fillStyle = "#b0a6a0"; g.fillRect(0, 0, S, S); ge.fillStyle = "#000"; ge.fillRect(0, 0, S, S);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = 10 + i * 64, y = 12 + j * 64, lit = r() < 0.34;
    g.fillStyle = lit ? "#ffe2a8" : "#3a3c58"; g.fillRect(x, y, 44, 38);
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x, y, 44, 6);
    if (lit) { ge.fillStyle = r() < 0.5 ? "#ffd38a" : "#ffb870"; ge.fillRect(x, y, 44, 38); }
  }
  const m = toTex(c), e = toTex(ce); return { m, e };
}
function crackTex() {
  // r = normalised distance from the centre along each crack (reveal order), a = crack mask
  const S = 512, [c, g] = canvas(S, S), r = rngOf(4242), m = S / 2;
  g.clearRect(0, 0, S, S); g.lineCap = "round"; g.lineJoin = "round";
  const crack = (x: number, y: number, a: number, len: number, w: number, d0: number, depth: number) => {
    let px = x, py = y, d = d0;
    const n = 10;
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.9; const st = len / n, nx = px + Math.cos(a) * st, ny = py + Math.sin(a) * st;
      d += st / (S * 0.5);
      g.strokeStyle = `rgba(${Math.min(255, Math.round(d * 255))},0,0,1)`; g.lineWidth = Math.max(1.2, w * (1 - i / n * 0.7));
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      if (depth < 2 && r() < 0.28) crack(nx, ny, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * 0.45, w * 0.6, d, depth + 1);
      px = nx; py = ny;
    }
  };
  for (let k = 0; k < 9; k++) crack(m, m, (k / 9) * Math.PI * 2 + r() * 0.4, S * (0.3 + r() * 0.16), 9, 0, 0);
  g.fillStyle = "rgba(0,0,0,1)"; g.beginPath(); g.arc(m, m, 18, 0, 7); g.fill();
  return toTex(c, false, false);
}
function auraMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uK: { value: 1 }, uCol: { value: new THREE.Color() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT, uK; uniform vec3 uCol; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = vUv; float x = (p.x - 0.5) * 2.0, y = p.y;
        float body = 1.0 - smoothstep(0.35, 0.95, length(vec2(x * 1.05, (y - 0.42) * 1.25)));
        float t1 = n(vec2(x * 4.0, y * 3.0 - uT * 3.2)), t2 = n(vec2(x * 9.0 + 3.0, y * 6.0 - uT * 5.5));
        float fl = smoothstep(0.25, 0.9, t1 * 0.65 + t2 * 0.45 + (1.0 - y) * 0.55 - abs(x) * 0.55);
        float edge = smoothstep(0.0, 0.25, 1.0 - abs(x)) * smoothstep(1.0, 0.7, y);
        float a = clamp(fl * edge + body * 0.18, 0.0, 1.0) * uK * smoothstep(0.0, 0.15, y) * smoothstep(0.0, 0.35, 1.0 - abs(x));
        float core = smoothstep(0.55, 1.0, fl) * edge;
        vec3 c = mix(uCol, vec3(1.4), core * 0.6);
        gl_FragColor = vec4(c * a * 0.85, 1.0);
      }`,
  });
}

export class Roof {
  group = new THREE.Group(); roofG = new THREE.Group(); schoolG = new THREE.Group(); practicals: Practical[] = [];
  nugget: THREE.Mesh; crack: THREE.Mesh; auras: THREE.Mesh[] = []; tableG = new THREE.Group(); fight = new FightFX();
  static X = 1200; static SX = 1300;
  private crackMat: THREE.ShaderMaterial;
  constructor(M: Mats) {
    const X = Roof.X, B = new Buckets(), r = rngOf(3047);
    this.group.add(this.roofG, this.schoolG);
    // ---- deck + parapet (roof is 26 x 22 m, centred on X, z -6)
    const W = 28, D = 30, zc = -4;
    B.add("pavers", box(W, 0.4, D), T(X, -0.2, zc), "#c9b8a8", 1.6);
    for (const s of [-1, 1]) {
      B.add("brick3", box(0.4, 0.9, D), T(X + s * W / 2, 0.45, zc), "#b8765e", 1.2);
      B.add("stone", box(0.55, 0.12, D + 0.2), T(X + s * W / 2, 0.95, zc), "#d8c8b4", 2);
    }
    B.add("brick3", box(W, 0.9, 0.4), T(X, 0.45, zc - D / 2), "#b8765e", 1.2);
    B.add("stone", box(W + 0.2, 0.12, 0.55), T(X, 0.95, zc - D / 2), "#d8c8b4", 2);
    B.add("brick3", box(W, 0.9, 0.4), T(X, 0.45, zc + D / 2), "#b8765e", 1.2);
    // tar seams on the deck
    // the building falls away below the deck (facade, so wide shots see an edge)
    B.add("brick3", box(W, 60, D), T(X, -30.4, zc), "#a86a56", 0.3);
    // stair hut with a door (right, behind)
    const hx = X + 6.5, hz = -9;
    B.add("brick", box(3.4, 3.0, 3.2), T(hx, 1.5, hz), "#c47a62", 1.3);
    B.add("stone", box(3.7, 0.2, 3.5), T(hx, 3.1, hz), "#8a8290", 2);
    B.add("plainS", box(1.0, 2.1, 0.08), T(hx - 0.6, 1.05, hz + 1.62), "#4a6a8a");
    B.add("iron", box(0.08, 0.08, 0.08), T(hx - 0.25, 1.05, hz + 1.68), "#e0c070");
    B.add("plainS", box(1.2, 0.08, 0.3), T(hx - 0.6, 2.25, hz + 1.75), "#6a6a76");
    // AC units
    for (const [ax, az, s] of [[X - 6.5, -4.5, 1], [X - 8.2, -8.5, 1.2], [X + 9.5, -3.5, 0.9]] as [number, number, number][]) {
      B.add("plainS", box(1.5 * s, 1.1 * s, 1.1 * s), T(ax, 0.55 * s, az), "#c4c8cc");
      B.add("dark", cyl(0.42 * s, 0.42 * s, 0.04, 18), T(ax, 1.12 * s, az), "#2e2a34");
      for (let k = 0; k < 5; k++) B.add("plainS", box(1.3 * s, 0.03, 0.02), T(ax, 0.2 * s + k * 0.16 * s, az + 0.56 * s), "#8a8e96");
    }
    // vent pipes
    for (const [vx, vz] of [[X - 3.2, -11], [X + 2.8, -12.5], [X + 10.5, -12]] as [number, number][]) {
      B.add("iron", cyl(0.14, 0.14, 1.2, 10), T(vx, 0.6, vz), "#9aa0aa"); B.add("iron", cyl(0.26, 0.2, 0.18, 10), T(vx, 1.25, vz), "#7a808a");
    }
    // water tower (left, behind)
    const wx = X - 4.5, wz = -14;
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]) B.add("iron", box(0.16, 4.2, 0.16), T(wx + lx * 1.1, 2.1, wz + lz * 1.1), "#4a3e3a");
    B.add("timber", cyl(1.6, 1.6, 2.8, 20), T(wx, 5.6, wz), "#b07a52", 1);
    for (const y of [4.6, 5.6, 6.6]) B.add("iron", cyl(1.63, 1.63, 0.07, 20, true), T(wx, y, wz), "#3a3036");
    B.add("roof", new THREE.ConeGeometry(1.8, 1.0, 20), T(wx, 7.5, wz), "#6a5a6a", 1);
    // antenna
    B.add("iron", cyl(0.04, 0.05, 5, 6), T(X + 11, 2.5, -15), "#3a3640");
    B.add("iron", box(1.4, 0.04, 0.04), T(X + 11, 4.4, -15), "#3a3640");
    // the table: a crate with a cloth, ONE plate (own group so the fight short can hide it)
    const TB = new Buckets();
    TB.add("table", box(0.75, 0.72, 0.6), T(X, 0.36, -2), "#c8955a", 1);
    TB.add("table", box(0.8, 0.05, 0.65), T(X, 0.74, -2), "#b88550", 1);
    TB.add("cloth", box(0.82, 0.012, 0.3), T(X, 0.772, -2), "#d83a3a");
    TB.add("plainS", cyl(0.17, 0.12, 0.025, 28), T(X, 0.79, -2), "#f6f2ec");
    TB.add("plainS", cyl(0.12, 0.12, 0.012, 28), T(X, 0.803, -2), "#ffffff");
    // ---- the city below: blocks in a ring, tops from -40 to +18 m, lit windows
    const city = new Buckets();
    for (let i = 0; i < 170; i++) {
      const a = r() * Math.PI * 2, d = 36 + Math.pow(r(), 0.7) * 330;
      const bx = X + Math.cos(a) * d, bz = zc + Math.sin(a) * d;
      const w = 8 + r() * 18, dd = 8 + r() * 18, top = -38 + r() * 46 + (r() < 0.12 ? 30 : 0), h = top + 140;
      const tint = ["#c9b4a8", "#b4a4b8", "#d8c4a8", "#a8a8bc", "#c8a898"][i % 5];
      city.add("city", box(w, h, dd), T(bx, top - h / 2, bz, 0, r() * 0.3, 0), tint, 6);
      city.add("plain", box(w + 0.4, 0.5, dd + 0.4), T(bx, top + 0.25, bz, 0, 0, 0), "#5a4a5a");
      if (r() < 0.3) city.add("plain", box(2.5, 1.6, 2.5), T(bx + (r() - 0.5) * w * 0.5, top + 1.3, bz), "#6a5a6a");
    }
    city.add("dark", box(2000, 1, 2000), T(X, -100, zc), "#3a2a3a");
    const wt = windowsTex();
    const cityMat = new THREE.MeshStandardMaterial({ map: wt.m, emissiveMap: wt.e, emissive: new THREE.Color("#ffc880"), emissiveIntensity: 1.4, vertexColors: true, roughness: 0.8 });
    city.build({ ...(M as unknown as Record<string, THREE.Material>), city: cityMat }, this.roofG, false);
    B.build(M as unknown as Record<string, THREE.Material>, this.roofG);
    TB.build(M as unknown as Record<string, THREE.Material>, this.tableG); this.roofG.add(this.tableG, this.fight.group);
    // ---- the nugget (a lumpy golden blob)
    const ng = new THREE.IcosahedronGeometry(0.06, 3), pa = ng.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pa, i), k = 1 + 0.12 * Math.sin(v.x * 140) * Math.sin(v.z * 120 + 1) + 0.08 * Math.sin(v.y * 200 + v.x * 90); v.multiplyScalar(k); v.y *= 0.55; v.x *= 1.25; pa.setXYZ(i, v.x, v.y, v.z); }
    ng.computeVertexNormals();
    this.nugget = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ color: "#e0962e", roughness: 0.55, emissive: new THREE.Color("#5a2a00"), emissiveIntensity: 0.25 }));
    this.nugget.position.set(X, 0.84, -2); this.nugget.castShadow = true; this.tableG.add(this.nugget);
    // ---- ground cracks
    this.crackMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uMap: { value: crackTex() }, uK: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uK; varying vec2 vUv;
        void main(){ vec4 t = texture2D(uMap, vUv); float a = t.a * step(t.r, uK * 1.05); if (a < 0.05) discard;
          float glow = smoothstep(0.25, 0.0, uK - t.r); gl_FragColor = vec4(mix(vec3(0.09, 0.05, 0.07), vec3(1.2, 0.5, 0.15), glow * 0.0 + 0.0), a); }` });
    this.crack = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), this.crackMat); this.crack.rotation.x = -Math.PI / 2; this.crack.position.set(X - 1.6, 0.012, -2); this.roofG.add(this.crack);
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.9), auraMaterial()); m.renderOrder = 5; m.visible = false; this.group.add(m); this.auras.push(m); }
    this.buildSchool(M);
  }
  private buildSchool(M: Mats) {
    const X = Roof.SX, B = new Buckets(), W = 10, D = 9, Hh = 3.4;
    B.add("granite", box(W, 0.2, D), T(X, -0.1, -D / 2 + 2), "#e8e4dc", 1.0);
    for (let i = -4; i <= 4; i++) B.add("plain", box(0.03, 0.005, D), T(X + i * 1.0, 0.003, -D / 2 + 2), "#b8b0c0");
    B.add("plaster", box(W, Hh, 0.3), T(X, Hh / 2, -D + 2), "#cfe6d8", 1);              // back wall (mint)
    B.add("plaster", box(0.3, Hh, D), T(X - W / 2, Hh / 2, -D / 2 + 2), "#cfe6d8", 1);  // left wall
    B.add("plaster", box(W, 0.2, D), T(X, Hh + 0.1, -D / 2 + 2), "#f4f2ee", 1);        // ceiling
    B.add("plain", box(W, 0.9, 0.05), T(X, 0.45, -D + 2.17), "#5a8a7a");                // dado
    // lockers along the back wall
    for (let i = 0; i < 7; i++) {
      const lx = X - 4.2 + i * 0.62;
      B.add("plainS", box(0.58, 1.9, 0.45), T(lx, 0.95, -D + 2.4), i % 2 ? "#3f6fb8" : "#4a7cc4");
      for (let k = 0; k < 4; k++) B.add("dark", box(0.34, 0.02, 0.01), T(lx, 1.55 + k * 0.06, -D + 2.63), "#203050");
      B.add("iron", box(0.04, 0.12, 0.02), T(lx + 0.2, 1.05, -D + 2.64), "#d0d4da");
    }
    // windows (right of the lockers): bright panes
    for (let i = 0; i < 2; i++) { const wx = X + 1.2 + i * 1.8; B.add("plain", box(1.5, 1.5, 0.12), T(wx, 1.9, -D + 2.2), "#f4f2ee"); }
    // lunch table + benches
    B.add("plainS", box(2.6, 0.06, 0.9), T(X + 0.3, 0.76, -3.2), "#e2894a");
    for (const s of [-1, 1]) { B.add("iron", box(0.06, 0.74, 0.7), T(X + 0.3 + s * 1.1, 0.37, -3.2), "#6a6a76"); B.add("plainS", box(2.6, 0.06, 0.32), T(X + 0.3, 0.46, -3.2 + s * 0.75), "#d27a3e"); }
    // a tray on the table
    B.add("plainS", box(0.45, 0.02, 0.32), T(X + 1.0, 0.8, -3.2), "#7ab0d8");
    // poster
    B.add("plain", box(0.9, 1.2, 0.02), T(X + 3.8, 1.9, -D + 2.17), "#f2c84a");
    B.build(M as unknown as Record<string, THREE.Material>, this.schoolG);
    for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), M.winGlow); p.position.set(X + 1.2 + i * 1.8, 1.9, -D + 2.27); this.schoolG.add(p); }
    this.practicals.push({ p: new THREE.Vector3(X, 3.0, -2.5), color: "#fff4e0", i: 10, dist: 12 }, { p: new THREE.Vector3(X + 2, 2.2, -5.5), color: "#fff0d0", i: 8, dist: 10 });
  }
  update(t: number, cam: THREE.PerspectiveCamera, s: { nugget?: number; crack?: number; crackX?: number; crackZ?: number; auras?: Aura[]; table?: number } & FightState, school: boolean, f = 0) {
    this.tableG.visible = (s.table ?? 1) > 0.5; if (!school) this.fight.update(f, cam, s);
    this.roofG.visible = !school; this.schoolG.visible = school;
    const n = s.nugget ?? 1; this.nugget.visible = n > 0.5 && !school; this.nugget.rotation.y = 0.4;
    this.crackMat.uniforms.uK.value = s.crack ?? 0; this.crack.visible = (s.crack ?? 0) > 0.001 && !school;
    if (s.crackX !== undefined) this.crack.position.set(s.crackX, 0.012, s.crackZ ?? -2);
    const list = s.auras ?? [];
    this.auras.forEach((m, i) => {
      const a = list[i]; m.visible = !!a && a.k > 0.01;
      if (!a || !m.visible) return;
      const mat = m.material as THREE.ShaderMaterial; mat.uniforms.uT.value = t + i * 3.1; mat.uniforms.uK.value = a.k; mat.uniforms.uCol.value.set(a.col);
      const hgt = a.h ?? 2.9;
      m.scale.set(hgt / 2.9, hgt / 2.9, 1);
      const dx = a.x - cam.position.x, dz = a.z - cam.position.z, dl = Math.hypot(dx, dz) || 1;
      m.position.set(a.x + dx / dl * 0.12, hgt * 0.5 - 0.15, a.z + dz / dl * 0.12);
      m.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z), 0);
    });
  }
}
