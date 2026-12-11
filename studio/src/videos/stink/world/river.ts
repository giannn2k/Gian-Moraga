// STINK WORLD: the Thames. Water shader (1858: brown-green sewage with slow scum swirls, popping bubbles, sun glints,
// a dark plume off the outfall; clean: blue-green and clear), drifting junk, a rowing boat, the outfall sludge stream,
// and the stink clouds (soft green / purple puffs drifting low over the water).
import * as THREE from "three";
import { waterNormals } from "../../molasses/world/skysea";
import { StinkKit, cloneGlb } from "./assets";
import { Buckets, rngOf } from "../../lastmatch/world/util";
import { T, box, cyl, sweep, arcSection } from "./geo";
import { puffTex, wispTex } from "./tex";
import { ANCHORS, NWALL_Z, SWALL_Z, OUTFALL, WATER_Y } from "./layout";

export function waterMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uN: { value: waterNormals() }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSky: { value: new THREE.Color("#a8b8e8") },
      uSunCol: { value: new THREE.Color("#ffd9a8") }, uStink: { value: 0.6 }, uClean: { value: 0 }, uOut: { value: new THREE.Vector2(OUTFALL.x, NWALL_Z) }, uSludge: { value: 1 } },
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uN; uniform float uT, uStink, uClean, uSludge; uniform vec3 uSun, uSky, uSunCol; uniform vec2 uOut; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      vec3 nm(vec2 p){ return texture2D(uN, p).xyz * 2. - 1.; }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
      float fb(vec2 p){ return vn(p)*0.5 + vn(p*2.07+3.1)*0.3 + vn(p*4.3+7.7)*0.2; }
      // one layer of bubbles: returns (dome, rim/pop ring, spec)
      vec3 bubbles(vec2 p, float cell, float dens, float t){
        vec2 q = p / cell, id = floor(q), f = fract(q) - 0.5;
        float h1 = hs(id), h2 = hs(id + 17.3), h3 = hs(id + 41.7);
        if (h3 > dens) return vec3(0.);
        vec2 c = (vec2(h1, h2) - 0.5) * 0.5; float ph = fract(t * (0.12 + 0.2 * h2) + h1);
        float d = length(f - c);
        float R = 0.08 + 0.3 * h1;
        if (ph < 0.82) { float r = R * smoothstep(0.0, 0.7, ph); float dome = smoothstep(r, r * 0.8, d); float rim = smoothstep(r * 0.65, r, d) * dome;
          float sp = smoothstep(r * 0.35, 0.0, length(f - c - vec2(-0.3, 0.3) * r)) * step(0.05, r); return vec3(dome, rim, sp); }
        float k = (ph - 0.82) / 0.18; float rr = R * (1.0 + k * 1.8); float ring = smoothstep(0.05 * R, 0.0, abs(d - rr)) * (1.0 - k);
        return vec3(0., ring, 0.);
      }
      void main(){
        vec2 p = vW.xz; float t = uT;
        vec3 v = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        vec3 n = nm(p * 0.05 + vec2(t * 0.012, t * 0.006)) + nm(p * 0.13 + vec2(-t * 0.02, t * 0.014)) * 0.7 + nm(p * 0.37 + vec2(t * 0.03, -t * 0.02)) * 0.45;
        float dirty = 1.0 - uClean;
        // ---- scum swirls: domain-warped noise advected with the ebb (+x)
        vec2 q = p * 0.045 + vec2(-t * 0.018, 0.0);
        vec2 w = vec2(fb(q + vec2(1.7, 9.2) + t * 0.01), fb(q + vec2(8.3, 2.8) - t * 0.012));
        float s = fb(q * 1.6 + w * 2.2);
        float scum = smoothstep(0.6, 0.72, s) * dirty;
        float streak = smoothstep(0.03, 0.0, abs(fb(q * 3.1 + w * 1.5) - 0.5)) * dirty * 0.6;
        float sludge = 0.0;
        { vec2 o = p - uOut; float down = o.y; float spread = 4.0 + max(o.x, 0.0) * 0.35 + max(down, 0.) * 0.6;
          sludge = uSludge * dirty * smoothstep(1.0, 0.0, length(vec2(o.x * 0.5 / (1.0 + max(o.x, 0.) * 0.05), max(down, 0.) ) ) / (spread * 0.9)) * step(-1.0, down);
          sludge *= 0.6 + 0.4 * fb(p * 0.6 + vec2(-t * 0.5, t * 0.2)); }
        n = normalize(vec3(n.x, 1.25 + scum * 2.5 + sludge * 2.0, n.y));
        float fr = 0.03 + 0.97 * pow(1. - max(dot(n, v), 0.), 5.);
        // ---- body colour
        float mot = fb(p * 0.02 + 3.0);
        vec3 dirtyBody = mix(vec3(0.12, 0.125, 0.03), vec3(0.07, 0.095, 0.03), mot);           // olive brown-green (linear)
        dirtyBody = mix(dirtyBody, vec3(0.24, 0.20, 0.07), smoothstep(0.55, 0.8, fb(p * 0.01 + 7.0)) * 0.6);
        vec3 cleanBody = mix(vec3(0.03, 0.30, 0.32), vec3(0.02, 0.16, 0.30), smoothstep(10., 90., dist));
        vec3 body = mix(cleanBody, dirtyBody, dirty);
        vec3 scumCol = mix(vec3(0.30, 0.29, 0.10), vec3(0.44, 0.41, 0.2), vn(p * 0.9));
        body = mix(body, scumCol, scum * 0.85); body = mix(body, vec3(0.5, 0.48, 0.28), streak * 0.5);
        body = mix(body, mix(vec3(0.12, 0.07, 0.025), vec3(0.22, 0.13, 0.05), vn(p * 1.3 + t)), sludge);
        // ---- light: sun diffuse-ish + ripples
        float rip = smoothstep(-0.3, 0.35, n.x + n.z);
        vec3 c = body * (0.85 + 0.35 * rip) * (0.75 + 0.5 * max(uSun.y, 0.)) * mix(vec3(1.0), uSunCol * 1.1, 0.4);
        vec3 r = reflect(-v, n);
        float refl = clamp(fr * 1.5, 0., mix(0.32, 0.75, dirty)) * mix(1.0, 0.45, scum) * mix(1.0, 0.4, dirty) * (1.0 - sludge * 0.8);
        c = mix(c, uSky * (0.85 + 0.25 * r.y), refl);
        float g = pow(max(dot(r, normalize(uSun)), 0.), 180.) * (1.0 - scum * 0.85) * (1.0 - sludge);
        c += uSunCol * g * 5.0;
        // ---- bubbles (only near: they alias far away)
        float near = smoothstep(70., 15., dist) * dirty;
        if (near > 0.0) {
          vec3 b = bubbles(p, 1.1, 0.32 * uStink, t) + bubbles(p + 13.7, 0.6, 0.26 * uStink, t * 1.3) * 0.8;
          b += bubbles(p - uOut, 0.8, clamp(uSludge * 1.2 - length(p - uOut - vec2(0, 5)) * 0.07, 0., 0.9), t * 1.5);
          c = mix(c, scumCol * 1.25, clamp(b.x, 0., 1.) * 0.55 * near);
          c += vec3(0.9, 0.95, 0.8) * (b.y * 0.35 + b.z * 1.4) * near;
        }
        gl_FragColor = vec4(c, 1.);
        #include <fog_fragment>
      }`,
  });
}

/** stink clouds: instanced camera-facing puffs with per-instance colour / alpha (shader so alpha varies per puff) */
function puffMaterial(tex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uMap: { value: tex } },
    vertexShader: `attribute vec4 aCol; varying vec4 vCol; varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){ vCol = aCol; vUv = uv; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uMap; varying vec4 vCol; varying vec2 vUv;
      #include <common>
      #include <fog_pars_fragment>
      void main(){ vec4 t = texture2D(uMap, vUv); vec3 c = vCol.rgb * (0.62 + 0.5 * t.r); gl_FragColor = vec4(c, t.a * vCol.a);
      #include <fog_fragment>
      }`,
  });
}

type Puff = { p: THREE.Vector3; s: number; col: THREE.Color; a: number; ph: number; sp: number; x0: number; x1: number };
export class PuffField {
  mesh: THREE.InstancedMesh; puffs: Puff[]; private aCol: THREE.InstancedBufferAttribute;
  constructor(puffs: Puff[], tex: THREE.Texture) {
    this.puffs = puffs;
    const g = new THREE.PlaneGeometry(1, 1);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(puffs.length * 4), 4); g.setAttribute("aCol", this.aCol);
    this.mesh = new THREE.InstancedMesh(g, puffMaterial(tex), puffs.length); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
    this.mesh.castShadow = false; this.mesh.receiveShadow = false;
  }
  /** t seconds, k global alpha, rise: upward drift speed (steam/smoke) */
  update(t: number, k: number, cam: THREE.Camera, rise = 0, riseH = 6) {
    const q = cam.quaternion, m = new THREE.Matrix4(), rz = new THREE.Quaternion();
    this.puffs.forEach((P, i) => {
      const span = P.x1 - P.x0; let x = P.p.x + t * P.sp; if (span > 0) x = P.x0 + ((((x - P.x0) % span) + span) % span);
      let y = P.p.y + Math.sin(t * 0.4 + P.ph) * 0.35, a = P.a * k, s = P.s * (1 + 0.08 * Math.sin(t * 0.7 + P.ph * 2));
      if (rise > 0) { const life = ((t * rise + P.ph) % 1 + 1) % 1; y = P.p.y + life * riseH; s = P.s * (0.5 + life * 1.4); a *= Math.sin(life * Math.PI); }
      if (span > 0) a *= Math.min(1, (x - P.x0) / 8, (P.x1 - x) / 8);
      const cd = Math.hypot(x - cam.position.x, y - cam.position.y, P.p.z - cam.position.z); a *= Math.min(1, Math.max(0, (cd - s * 0.4) / (s * 0.9)));
      rz.setFromAxisAngle(new THREE.Vector3(0, 0, 1), P.ph + t * 0.05 * (i % 2 ? 1 : -1));
      m.compose(new THREE.Vector3(x, y, P.p.z), q.clone().multiply(rz), new THREE.Vector3(s, s * 0.72, s));
      this.mesh.setMatrixAt(i, m); this.aCol.setXYZW(i, P.col.r, P.col.g, P.col.b, a);
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.aCol.needsUpdate = true;
  }
}

/** a clinker rowing boat (local +x = bow), ~4.4 m, with thwarts and two oars; returns group + oar pivots */
export function rowingBoat(kit: StinkKit) {
  const g = new THREE.Group(), L = 4.4, B = 1.45, D = 0.62;
  const halfW = (u: number) => u < 0.55 ? B / 2 * (0.62 + 0.38 * Math.sin((u / 0.55) * Math.PI / 2)) : B / 2 * Math.sqrt(Math.max(0, 1 - ((u - 0.55) / 0.45) ** 2));
  const sheer = (u: number) => 0.06 * (2 * u - 1) ** 2 * 3 + (u > 0.8 ? (u - 0.8) * 0.5 : 0);
  const hull = new THREE.CatmullRomCurve3([new THREE.Vector3(-L / 2, 0, 0), new THREE.Vector3(L / 2, 0, 0)]);
  const sec = (u: number) => { const w = Math.max(0.02, halfW(u)), d = D * (0.8 + 0.2 * Math.sin(u * Math.PI)); const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * Math.PI; pts.push(new THREE.Vector2(Math.sin(a) * w, sheer(u) - d * Math.pow(Math.cos(a), 0.7))); } return pts; };
  const hg = sweep(hull, 28, sec, 0.35);
  const wood = new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, normalMap: kit.tex.weathered_planks.nor, color: "#4f8a72", roughness: 0.7, side: THREE.DoubleSide });
  const hm = new THREE.Mesh(hg, wood); g.add(hm);
  const Bk = new Buckets();
  for (const [u, w] of [[0.3, 0.9], [0.55, 1.0], [0.08, 0.8]]) Bk.add("wood", box(0.24, 0.05, B * w * 0.92), T(-L / 2 + u * L, sheer(u) - 0.2, 0), "#c09060", 0.6);
  Bk.add("wood", box(L * 0.98, 0.06, 0.05), T(0, 0.1, B / 2 - 0.02), "#e8dcc0", 1); Bk.add("wood", box(L * 0.98, 0.06, 0.05), T(0, 0.1, -B / 2 + 0.02), "#e8dcc0", 1);
  Bk.add("wood", box(0.06, 0.5, B * 0.8), T(-L / 2 + 0.02, -0.1, 0), "#4f8a72", 1);
  Bk.build({ wood: new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, vertexColors: true, roughness: 0.75 }) }, g);
  const oars: THREE.Group[] = [];
  const oarMat = new THREE.MeshStandardMaterial({ color: "#d8b888", roughness: 0.6 });
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(-L / 2 + 0.3 * L + 0.3, 0.12, s * B / 2);
    const shaft = new THREE.Mesh(cyl(0.035, 0.035, 3.0, 6), oarMat); shaft.rotation.x = Math.PI / 2; shaft.position.z = s * 0.9; piv.add(shaft);
    const blade = new THREE.Mesh(box(0.16, 0.02, 0.6), oarMat); blade.position.z = s * 2.35; piv.add(blade);
    g.add(piv); oars.push(piv);
  }
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return { group: g, oars };
}

export class River {
  group = new THREE.Group();
  water: THREE.Mesh; wmat: THREE.ShaderMaterial;
  clouds: PuffField; splash: PuffField;
  boat: { group: THREE.Group; oars: THREE.Group[] };
  junk: { o: THREE.Object3D; x: number; z: number; sp: number; ph: number; y: number }[] = [];
  dirtyOnly = new THREE.Group(); cleanOnly = new THREE.Group();
  private sludgeMat: THREE.ShaderMaterial; private sludge: THREE.Mesh;
  constructor(kit: StinkKit) {
    this.wmat = waterMaterial();
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 260, 1, 1), this.wmat); this.water.rotation.x = -Math.PI / 2; this.water.position.set(0, WATER_Y, (NWALL_Z + SWALL_Z) / 2);
    this.water.receiveShadow = false; this.group.add(this.water, this.dirtyOnly, this.cleanOnly);
    // ---- junk drifting on the ebb (dirty only)
    const r = rngOf(1858), kinds = ["barrel_03", "wooden_crate_02", "plank", "plank", "cabbage", "cabbage", "can_rusted", "wooden_bucket_01", "wicker_basket_01", "plank"] as const;
    const plankMat = new THREE.MeshStandardMaterial({ map: kit.tex.weathered_planks.map, color: "#b89a78", roughness: 0.8 });
    const cabMat = new THREE.MeshStandardMaterial({ color: "#7a9a40", roughness: 0.8 });
    for (let i = 0; i < 46; i++) {
      const k = kinds[i % kinds.length]; let o: THREE.Object3D;
      if (k === "plank") { o = new THREE.Mesh(box(1.6 + r() * 1.6, 0.06, 0.22), plankMat); }
      else if (k === "cabbage") { o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), cabMat); o.scale.set(1, 0.7, 1); }
      else o = cloneGlb(kit, k, 0, 0, 0, 0, k === "can_rusted" ? 2.2 : k === "barrel_03" ? 0.9 : 1);
      o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      const near = i < 20;
      const x = near ? -60 + r() * 80 : -200 + r() * 290, z = near ? -6 + r() * 30 : NWALL_Z + 4 + r() * (SWALL_Z - NWALL_Z - 8);
      const sink = k === "barrel_03" ? -0.45 : k === "wooden_crate_02" ? -0.3 : k === "wooden_bucket_01" ? -0.2 : k === "wicker_basket_01" ? -0.06 : 0.0;
      this.junk.push({ o, x, z, sp: 0.25 + r() * 0.3, ph: r() * 6.28, y: sink }); this.dirtyOnly.add(o);
    }
    // ---- rowing boat
    this.boat = rowingBoat(kit); this.group.add(this.boat.group);
    // ---- stink clouds over the river + round the outfall and up the lane
    const pt = puffTex(3), puffs: Puff[] = [], cols = ["#7cc040", "#98d050", "#9468d0", "#b080e0", "#6ab048", "#b890e8", "#a0d058"];
    for (let i = 0; i < 70; i++) {
      const x = -210 + r() * 330, z = NWALL_Z + 3 + r() * 55 * (r() < 0.6 ? 0.5 : 1);
      puffs.push({ p: new THREE.Vector3(x, 1.5 + r() * 4, z), s: 9 + r() * 12, col: new THREE.Color(cols[i % cols.length]), a: 0.3 + r() * 0.2, ph: r() * 6.28, sp: 0.5 + r() * 0.5, x0: -220, x1: 130 });
    }
    for (let i = 0; i < 22; i++) { // thick round the outfall and up the lane
      const up = i >= 12, z = up ? -40 - r() * 46 : NWALL_Z + 6 + r() * 14, gy = up ? 3.2 + (-38 - z) * 0.15 : 0, side = r() < 0.5 ? -1 : 1;
      puffs.push({ p: new THREE.Vector3(OUTFALL.x + (up ? (r() - 0.5) * 8 : side * (4 + r() * 8)), gy + 0.6 + r() * 3, z), s: 2.5 + r() * 4, col: new THREE.Color(cols[(i * 3) % cols.length]), a: 0.65 + r() * 0.3, ph: r() * 6.28, sp: 0, x0: 0, x1: 0 });
    }
    this.clouds = new PuffField(puffs, pt); this.group.add(this.clouds.mesh);
    // ---- outfall sludge: a falling ribbon-tube from the pipe mouth into the river + foam/splash puffs
    const mouth = ANCHORS.outfall;
    const curve = new THREE.CatmullRomCurve3([mouth.clone().add(new THREE.Vector3(0, -0.45, -0.6)), mouth.clone().add(new THREE.Vector3(0, -0.5, 0.4)), mouth.clone().add(new THREE.Vector3(0, -0.75, 1.0)),
      mouth.clone().add(new THREE.Vector3(0, -1.1, 1.45)), new THREE.Vector3(mouth.x, WATER_Y - 0.1, mouth.z + 1.75)]);
    this.sludgeMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uT; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
        void main(){ float s = vn(vec2(vUv.x * 6., vUv.y * 3. - uT * 4.)) * 0.6 + vn(vec2(vUv.x * 15., vUv.y * 8. - uT * 7.)) * 0.4;
          vec3 c = mix(vec3(0.16, 0.09, 0.03), vec3(0.42, 0.3, 0.12), s);
          vec3 v = normalize(cameraPosition - vW); vec3 h = normalize(v + normalize(uSun));
          c *= 0.6 + 0.6 * max(dot(vN, normalize(uSun)), 0.); c += vec3(1.0, 0.9, 0.7) * pow(max(dot(vN, h), 0.), 40.) * 0.8;
          gl_FragColor = vec4(c, 1.); }`,
    });
    this.sludge = new THREE.Mesh(sweep(curve, 24, (u) => arcSection(0.55 - 0.15 * u, 0, Math.PI * 2, 10).map((p) => new THREE.Vector2(p.x, p.y * (u < 0.3 ? 0.5 : 0.85))), 0.5), this.sludgeMat);
    this.sludge.castShadow = false; this.dirtyOnly.add(this.sludge);
    const sp: Puff[] = []; for (let i = 0; i < 10; i++) sp.push({ p: new THREE.Vector3(mouth.x - 1 + r() * 2, WATER_Y - 0.6, mouth.z + 1.6 + r() * 1.2), s: 0.8 + r() * 0.8, col: new THREE.Color("#c8b890"), a: 0.7, ph: r(), sp: 0, x0: 0, x1: 0 });
    this.splash = new PuffField(sp, wispTex()); this.dirtyOnly.add(this.splash.mesh);
  }
  update(t: number, s: { stink: number; clean: boolean; boat: number; sludge: number }, cam: THREE.Camera, sun: THREE.Vector3, sky: THREE.Color, sunCol: THREE.Color) {
    const u = this.wmat.uniforms; u.uT.value = t; u.uSun.value.copy(sun); u.uSky.value.copy(sky); u.uSunCol.value.copy(sunCol);
    u.uStink.value = s.stink; u.uClean.value = s.clean ? 1 : 0; u.uSludge.value = s.clean ? 0 : s.sludge;
    this.dirtyOnly.visible = !s.clean; this.cleanOnly.visible = s.clean;
    this.sludge.visible = !s.clean && s.sludge > 0.02; this.sludgeMat.uniforms.uT.value = t; this.sludgeMat.uniforms.uSun.value.copy(sun);
    this.splash.mesh.visible = this.sludge.visible; if (this.sludge.visible) this.splash.update(t, s.sludge, cam, 0.7);
    this.clouds.mesh.visible = !s.clean && s.stink > 0.01; if (this.clouds.mesh.visible) this.clouds.update(t, s.stink, cam);
    for (const J of this.junk) {
      if (!this.dirtyOnly.visible) break;
      let x = J.x + t * J.sp; x = -210 + ((((x + 210) % 320) + 320) % 320);
      J.o.position.set(x, WATER_Y + J.y + 0.04 * Math.sin(t * 1.3 + J.ph), J.z + Math.sin(t * 0.1 + J.ph) * 0.6);
      J.o.rotation.set(0.06 * Math.sin(t * 0.9 + J.ph), J.ph + t * 0.03, 0.05 * Math.cos(t * 1.1 + J.ph));
    }
    // boat: moves along +x with state.boat (0..1 = 60 m), bobs, oars sweep
    const b = this.boat, a = ANCHORS.boat;
    b.group.position.set(a.x + s.boat * 60, WATER_Y + 0.1 + 0.04 * Math.sin(t * 1.4), a.z);
    b.group.rotation.set(0.02 * Math.sin(t * 1.1), 0.12, 0.025 * Math.sin(t * 0.8 + 1));
    b.group.visible = !s.clean;
    // oars shipped: laid along the gunwales inside the boat (the boatman is not rowing in any shot)
    b.oars.forEach((o, i) => { const sgn = i ? 1 : -1; o.rotation.set(0, sgn * 1.38, 0); o.position.y = 0.16; });
  }
}
