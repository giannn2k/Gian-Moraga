// STINK WORLD add-on for the rooftop fight short (original egg cast; night roof at x 1200):
//  whips   — black tendrils (3D tubes) grown from a to b, k = 0..1 extension
//  slashes — glowing sword arcs (water blue / flame orange), k = 0..1 sweep, fades after 1
//  bolts   — crackling green lightning around a fighter (re-rolled every 2 frames)
//  smoke   — a billowing smoke cloud, k = density
//  shock   — an expanding ground shock ring, k = 0..1
//  rubble  — a floating concrete slab (held by the whips); wreck — debris over the deck; box — wooden box (door 0..1);
//  hole    — a smashed hole in the stair-hut wall.
import * as THREE from "three";
import { rngOf } from "../../lastmatch/world/util";

type V3 = [number, number, number];
export type Whip = { a: V3; b: V3; k: number; w?: number; seed?: number };
export type Slash = { p: V3; r: number; a0: number; a1: number; k: number; col: "water" | "flame"; yaw?: number; tilt?: number };
export type FightState = {
  whips?: Whip[]; slashes?: Slash[]; bolts?: { x: number; z: number; k: number; y?: number }[];
  smoke?: { x: number; z: number; k: number }; shock?: { x: number; y?: number; z: number; k: number; col?: string };
  rubble?: { x: number; y: number; z: number; drop?: number }; wreck?: boolean; box?: number; hole?: number;
};

const add = THREE.AdditiveBlending;
function arcMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add, side: THREE.DoubleSide, fog: false, toneMapped: false,
    uniforms: { uK: { value: 0 }, uA: { value: 1 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uT: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // RingGeometry uv: we pass (along, across) through a custom attribute below
    fragmentShader: `uniform float uK, uA, uT; uniform vec3 uC0, uC1; varying vec2 vUv;
      float h(float x){ return fract(sin(x * 91.7) * 43758.5); }
      void main(){
        float s = vUv.x, w = vUv.y;               // s 0 tail .. 1 head, w 0 inner .. 1 outer
        if (s > uK) discard;
        float tail = smoothstep(uK - 0.75, uK, s);
        float across = smoothstep(0.0, 0.35, w) * smoothstep(1.0, 0.55, w);
        float streak = 0.75 + 0.25 * sin(w * 40.0 + s * 9.0 - uT * 20.0);
        float a = tail * across * streak * uA;
        vec3 c = mix(uC0, uC1, smoothstep(0.45, 0.75, w) * tail);
        gl_FragColor = vec4(c * a * 1.6, 1.0);
      }`,
  });
}
/** ring segment with uv = (along 0..1, across 0..1) */
function arcGeo(r0: number, r1: number, a0: number, a1: number, n = 64) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + (a1 - a0) * t, wid = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1));
    const rin = r1 - (r1 - r0) * wid;
    pos.push(Math.cos(a) * rin, Math.sin(a) * rin, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0); uv.push(t, 0, t, 1);
    if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function smokeMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uK: { value: 0 }, uT: { value: 0 }, uS: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uK, uT, uS; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = vUv - 0.5; float d = length(p) * 2.0;
        float m = n(p * 3.0 + vec2(uS, uT * 0.4)) * 0.6 + n(p * 7.0 + vec2(uT * 0.7, uS)) * 0.4;
        float a = smoothstep(1.0, 0.25, d + (m - 0.5) * 0.7) * uK;
        vec3 c = mix(vec3(0.33, 0.31, 0.40), vec3(0.62, 0.60, 0.70), m);
        gl_FragColor = vec4(c, a * 0.92);
      }`,
  });
}

export class FightFX {
  group = new THREE.Group();
  private whips: THREE.Mesh[] = []; private whipMat: THREE.MeshStandardMaterial; private whipMat2: THREE.MeshStandardMaterial;
  private arcs: { g: THREE.Group; m: THREE.Mesh; key: string }[] = [];
  private bolts: THREE.Mesh[] = []; private boltMat: THREE.MeshBasicMaterial;
  private puffs: THREE.Mesh[] = [];
  private shock: THREE.Mesh; private rubble: THREE.Group; private wreck: THREE.Group; private box: THREE.Group; private door: THREE.Group; private hole: THREE.Group;
  static X = 1200;
  constructor() {
    const X = FightFX.X, r = rngOf(8181);
    this.whipMat = new THREE.MeshStandardMaterial({ color: "#121016", roughness: 0.35, metalness: 0.1, emissive: new THREE.Color("#0b2a16"), emissiveIntensity: 0.35 });
    this.whipMat2 = new THREE.MeshStandardMaterial({ color: "#0c0a10", roughness: 0.5, emissive: new THREE.Color("#1a6a3a"), emissiveIntensity: 0.3 });
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), i % 2 ? this.whipMat2 : this.whipMat); m.castShadow = true; m.visible = false; m.frustumCulled = false; this.group.add(m); this.whips.push(m); }
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.6, 0.9), transparent: true, blending: add, depthWrite: false, toneMapped: false, fog: false });
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.boltMat); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; this.group.add(m); this.bolts.push(m); }
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), smokeMat()); m.visible = false; m.renderOrder = 6; this.group.add(m); this.puffs.push(m); }
    this.shock = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.2), transparent: true, blending: add, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }));
    this.shock.rotation.x = -Math.PI / 2; this.shock.visible = false; this.group.add(this.shock);
    // floating rubble: a broken slab + chunks
    const conc = new THREE.MeshStandardMaterial({ color: "#9a929a", roughness: 0.95, flatShading: true });
    const concD = new THREE.MeshStandardMaterial({ color: "#6a6270", roughness: 0.95, flatShading: true });
    const chunk = (s: number, seed: number) => { const g = new THREE.DodecahedronGeometry(s, 0), p = g.attributes.position as THREE.BufferAttribute, rr = rngOf(seed); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.8 + rr() * 0.5), p.getY(i) * (0.6 + rr() * 0.4), p.getZ(i) * (0.8 + rr() * 0.5)); g.computeVertexNormals(); return g; };
    this.rubble = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.0), conc); slab.rotation.set(0.12, 0.3, -0.08); slab.castShadow = true; this.rubble.add(slab);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(chunk(0.22 + r() * 0.12, 30 + i), i % 2 ? concD : conc); c.position.set((r() - 0.5) * 1.2, 0.18 + r() * 0.15, (r() - 0.5) * 0.7); c.castShadow = true; this.rubble.add(c); }
    for (let i = 0; i < 3; i++) { const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 5), new THREE.MeshStandardMaterial({ color: "#6a3a2a" })); rb.position.set(-0.3 + i * 0.3, -0.05, 0); rb.rotation.set(0.3 * i, 0, Math.PI / 2 + 0.2 * i); this.rubble.add(rb); }
    this.rubble.visible = false; this.group.add(this.rubble);
    // wreck: debris scattered over the deck (kept off the fight line z -1.5..0.5 near x 1198..1202)
    this.wreck = new THREE.Group();
    for (let i = 0; i < 46; i++) {
      let x = X + (r() - 0.5) * 22, z = -4 + (r() - 0.5) * 24;
      if (Math.abs(x - X) < 3.2 && z > -3.2 && z < 2.5) x += (x < X ? -1 : 1) * 3.4;
      const c = new THREE.Mesh(chunk(0.12 + r() * 0.35, 100 + i), r() < 0.5 ? conc : concD); c.position.set(x, 0.05, z); c.rotation.set(r() * 3, r() * 3, r() * 3); c.castShadow = c.receiveShadow = true; this.wreck.add(c);
    }
    // a toppled AC-sized block and a bent pipe
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.0), concD); blk.position.set(X - 4.5, 0.35, -1.5); blk.rotation.set(0.2, 0.6, 0.35); blk.castShadow = true; this.wreck.add(blk);
    this.wreck.visible = false; this.group.add(this.wreck);
    // the wooden box (door on the front, swings open on a left hinge)
    this.box = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: "#a8744a", roughness: 0.8 }), woodD = new THREE.MeshStandardMaterial({ color: "#6a4428", roughness: 0.85 });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.44), wood); shell.position.y = 0.39; shell.castShadow = true; this.box.add(shell);
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.68), new THREE.MeshBasicMaterial({ color: "#0a060a" })); inside.position.set(0, 0.4, 0.2205); this.box.add(inside);
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 1.4), toneMapped: false })); e.position.set(sd * 0.06, 0.52, 0.215); this.box.add(e); }
    for (const y of [0.04, 0.74]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.48), woodD); b.position.y = y; this.box.add(b); }
    this.door = new THREE.Group(); this.door.position.set(-0.24, 0.4, 0.225);
    const dp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.025), wood); dp.position.x = 0.24; dp.castShadow = true; this.door.add(dp);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.03), woodD); strap.position.set(0.24, 0.18, 0.005); this.door.add(strap);
    const strap2 = strap.clone(); strap2.position.y = -0.18; this.door.add(strap2);
    this.box.add(this.door);
    // shoulder straps
    for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: "#d8c8a0" })); st.position.set(sd * 0.14, 0.62, -0.23); st.rotation.set(0, Math.PI / 2, 0); this.box.add(st); }
    this.box.visible = false; this.group.add(this.box);
    // smashed hole in the stair hut's front wall (hut at X+6.5, z -9, front face z -7.4)
    this.hole = new THREE.Group();
    const hs = new THREE.Shape(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2, rr = (0.62 + (i % 2 ? 0.2 : 0) + r() * 0.12); const px = Math.cos(a) * rr * 0.85, py = Math.sin(a) * rr; if (i) hs.lineTo(px, py); else hs.moveTo(px, py); }
    const hm = new THREE.Mesh(new THREE.ShapeGeometry(hs), new THREE.MeshBasicMaterial({ color: "#120a10" })); this.hole.add(hm);
    for (let i = 0; i < 10; i++) { const c = new THREE.Mesh(chunk(0.06 + r() * 0.1, 300 + i), wood.clone()); (c.material as THREE.MeshStandardMaterial).color.set("#b86a52"); const a = r() * Math.PI * 2; c.position.set(Math.cos(a) * 0.85, Math.sin(a) * 0.9, 0.05); this.hole.add(c); }
    this.hole.position.set(X + 7.4, 1.25, -7.37); this.hole.visible = false; this.group.add(this.hole);
  }

  private arc(i: number, s: Slash, t: number) {
    const key = `${s.r}|${s.a0}|${s.a1}`;
    let A = this.arcs[i];
    if (!A) { const g = new THREE.Group(), m = new THREE.Mesh(arcGeo(0.7 * s.r, s.r, s.a0, s.a1), arcMat()); m.renderOrder = 8; g.add(m); this.group.add(g); A = this.arcs[i] = { g, m, key }; }
    if (A.key !== key) { A.m.geometry.dispose(); A.m.geometry = arcGeo(0.7 * s.r, s.r, s.a0, s.a1); A.key = key; }
    A.g.visible = true; A.g.position.set(...s.p); A.g.rotation.set(0, s.yaw ?? 0, 0); A.m.rotation.set(0, 0, s.tilt ?? 0);
    const u = A.m.material as THREE.ShaderMaterial;
    u.uniforms.uK.value = Math.min(1.05, s.k); u.uniforms.uA.value = s.k > 1 ? Math.max(0, 1 - (s.k - 1) * 1.6) : 1; u.uniforms.uT.value = t;
    if (s.col === "water") { u.uniforms.uC0.value.setRGB(0.15, 0.55, 1.6); u.uniforms.uC1.value.setRGB(1.6, 1.9, 2.2); }
    else { u.uniforms.uC0.value.setRGB(1.8, 0.35, 0.05); u.uniforms.uC1.value.setRGB(2.2, 1.6, 0.4); }
  }

  update(f: number, cam: THREE.PerspectiveCamera, s: FightState) {
    const t = f / 30;
    // whips: two strands per whip, a sinuous curve grown to k
    this.whips.forEach((m) => (m.visible = false));
    (s.whips ?? []).slice(0, 4).forEach((w, i) => {
      if (w.k <= 0.01) return;
      for (let j = 0; j < 2; j++) {
        const m = this.whips[i * 2 + j], a = new THREE.Vector3(...w.a), b = new THREE.Vector3(...w.b), d = b.clone().sub(a), L = d.length();
        const side = new THREE.Vector3(-d.z, 0, d.x).normalize(); if (side.lengthSq() < 0.1) side.set(1, 0, 0);
        const up = new THREE.Vector3().crossVectors(d, side).normalize();
        const pts: THREE.Vector3[] = [], n = 14, sd = (w.seed ?? i) * 1.7 + j * 2.3;
        for (let q = 0; q <= n; q++) {
          const u = (q / n) * w.k, env = Math.sin(Math.PI * Math.min(1, u / Math.max(0.2, w.k))) * 0.9 + 0.1;
          const wig = 0.16 * L * 0.18 * env, ph = u * 9 + t * 5 + sd;
          pts.push(a.clone().addScaledVector(d, u).addScaledVector(side, Math.sin(ph) * wig).addScaledVector(up, Math.cos(ph * 0.8 + 1) * wig * 0.7 + Math.sin(Math.PI * u) * 0.12 * L * (j ? -0.3 : 1)));
        }
        m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, (w.w ?? 0.045) * (j ? 0.6 : 1), 7, false); m.visible = true;
      }
    });
    // slashes
    this.arcs.forEach((A) => (A.g.visible = false));
    (s.slashes ?? []).forEach((sl, i) => { if (sl.k > 0.001 && sl.k < 1.65) this.arc(i, sl, t); });
    // lightning: jagged polylines around the point, re-rolled every 2 frames
    this.bolts.forEach((m) => (m.visible = false));
    (s.bolts ?? []).slice(0, 2).forEach((b, i) => {
      if (b.k <= 0.01) return;
      const rr = rngOf(Math.floor(f / 2) * 13 + i * 7 + 5), path = new THREE.CurvePath<THREE.Vector3>(), n = Math.round(3 + 5 * b.k);
      for (let q = 0; q < n; q++) {
        const a = rr() * Math.PI * 2, R = 0.35 + rr() * 0.4, y0 = (b.y ?? 0) + 0.15 + rr() * 1.9;
        let p = new THREE.Vector3(b.x + Math.cos(a) * R, y0, b.z + Math.sin(a) * R * 0.6);
        for (let k = 0; k < 6; k++) { const nx = p.clone().add(new THREE.Vector3((rr() - 0.5) * 0.2, (rr() - 0.3) * 0.2, (rr() - 0.5) * 0.12)); path.add(new THREE.LineCurve3(p, nx)); p = nx; }
      }
      const m = this.bolts[i]; m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(path, n * 6 * 2, 0.012, 3, false); m.visible = true;
    });
    this.boltMat.opacity = 1;
    // smoke
    const sm = s.smoke; const rs = rngOf(4747);
    this.puffs.forEach((m, i) => {
      const x0 = (rs() - 0.5) * 3.4, y0 = 0.4 + rs() * 1.8, z0 = (rs() - 0.5) * 2.4, sz = 1.3 + rs() * 1.3, ph = rs() * 6;
      if (!sm || sm.k < 0.01) { m.visible = false; return; }
      m.visible = true; m.position.set(sm.x + x0 + 0.15 * Math.sin(t * 0.7 + ph), y0 + 0.08 * Math.sin(t + ph), sm.z + z0); m.scale.setScalar(sz * (0.8 + 0.25 * sm.k)); m.quaternion.copy(cam.quaternion);
      const u = (m.material as THREE.ShaderMaterial).uniforms; u.uK.value = sm.k; u.uT.value = t; u.uS.value = ph * 3;
    });
    // shock ring
    if (s.shock && s.shock.k > 0 && s.shock.k < 1) {
      const k = s.shock.k; this.shock.visible = true; this.shock.position.set(s.shock.x, (s.shock.y ?? 0) + 0.05, s.shock.z); this.shock.scale.setScalar(0.3 + k * 7);
      const mm = this.shock.material as THREE.MeshBasicMaterial; mm.opacity = (1 - k) ** 1.5; mm.color.set(s.shock.col ?? "#ffffff").multiplyScalar(1.8);
    } else this.shock.visible = false;
    // rubble / wreck / box / hole
    this.rubble.visible = !!s.rubble; if (s.rubble) { this.rubble.position.set(s.rubble.x, s.rubble.y, s.rubble.z); this.rubble.rotation.set(0.05 * Math.sin(t * 2), 0.2, 0.04 * Math.sin(t * 2.6)); }
    this.wreck.visible = !!s.wreck;
    this.box.visible = s.box !== undefined; if (s.box !== undefined) { this.box.position.set(FightFX.X + 4.0, 0, -5.4); this.box.rotation.y = -0.5; this.door.rotation.y = -1.6 * s.box + (s.box > 0 && s.box < 0.25 ? 0.05 * Math.sin(f * 2.5) : 0); }
    this.hole.visible = (s.hole ?? 0) > 0.5;
  }
}
