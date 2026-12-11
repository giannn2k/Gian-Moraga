// WORLD: stylised sea. A camera-centred radial grid displaced by 6 Gerstner waves (the same maths runs on the CPU in
// `heightAt` so boats ride the swells), damped inside the harbour. Painted look: deep body -> sky-tinted fresnel,
// dark troughs, light crests, whitecaps + foam streaks (noise broken), shore foam from a baked land-distance map,
// moon/sun glitter. Lives on NOINK (the ink pass would see it undisplaced).
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { Preset } from "./presets";
import { cloudTexture } from "./sky";
import { H } from "./terrain";
import { smooth } from "./util";

// direction angle (rad, 0 = toward +z i.e. onshore), wavelength m, amplitude share, phase
const WAVES: [number, number, number, number][] = [
  [0.25, 48, 0.36, 0.0], [-0.35, 31, 0.24, 1.7], [0.7, 22, 0.15, 3.1], [-0.9, 14, 0.1, 0.6], [0.1, 9, 0.07, 2.2], [1.3, 6.5, 0.05, 4.0],
];
const STORM_AMP = 1.7; // m, sum of amplitudes at swell = 1
export const harbourDamp = (x: number, z: number) => 0.22 + 0.78 * smooth(18, 75, Math.hypot(x + 6, (z + 4) * 1.15));

export function seaHeightAt(x: number, z: number, t: number, swell: number, chop: number) {
  const amp = STORM_AMP * swell * harbourDamp(x, z);
  let y = 0, nx = 0, nz = 0;
  for (const [a, L, s, ph] of WAVES) {
    const dx = Math.sin(a), dz = Math.cos(a), k = (2 * Math.PI) / L, w = Math.sqrt(9.8 * k), A = amp * s;
    const p = k * (dx * x + dz * z) - w * t * 0.8 + ph;
    y += A * Math.sin(p); nx -= dx * k * A * Math.cos(p); nz -= dz * k * A * Math.cos(p);
    void chop;
  }
  return { y, nx, nz };
}

function waterNormals() {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!;
  const img = g.createImageData(N, N), h = new Float32Array(N * N);
  const waves = Array.from({ length: 24 }, (_, i) => ({ kx: Math.round(Math.cos(i * 2.4) * (2 + (i % 7) * 2)), ky: Math.round(Math.sin(i * 2.4) * (2 + (i % 5) * 2)), a: 1 / (1 + (i % 7)), p: i * 1.7 }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / N) * Math.PI * 2 + w.p); h[y * N + x] = v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const n = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize(), i = (y * N + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** distance to land (m, 0..24) baked over x,z in [-240, 240] */
function shoreMap(extra: { x: number; z: number; r: number }[]) {
  const N = 384, S = 480 / N, X0 = -240, d = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + (i + 0.5) * S, z = X0 + (j + 0.5) * S;
    let land = H(x, z) > -0.4;
    if (!land) for (const e of extra) if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r) { land = true; break; }
    d[j * N + i] = land ? 0 : 1e9;
  }
  const a = 1, b = Math.SQRT2;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i; let v = d[k];
      if (i > 0) v = Math.min(v, d[k - 1] + a); if (j > 0) v = Math.min(v, d[k - N] + a);
      if (i > 0 && j > 0) v = Math.min(v, d[k - N - 1] + b); if (i < N - 1 && j > 0) v = Math.min(v, d[k - N + 1] + b); d[k] = v;
    }
    for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) {
      const k = j * N + i; let v = d[k];
      if (i < N - 1) v = Math.min(v, d[k + 1] + a); if (j < N - 1) v = Math.min(v, d[k + N] + a);
      if (i < N - 1 && j < N - 1) v = Math.min(v, d[k + N + 1] + b); if (i > 0 && j < N - 1) v = Math.min(v, d[k + N - 1] + b); d[k] = v;
    }
  }
  const px = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) { const m = Math.min(24, d[k] * S); px[k * 4] = (m / 24) * 255; px[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(px, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export class Sea {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(root: THREE.Object3D, extraLand: { x: number; z: number; r: number }[]) {
    // radial grid: dense at the camera, coarse at the horizon
    const R = 170, A = 200, pos: number[] = [], idx: number[] = [];
    pos.push(0, 0, 0);
    for (let i = 1; i <= R; i++) { const r = 1.6 * (Math.exp(i * 0.043) - 1); for (let j = 0; j < A; j++) { const a = (j / A) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < A; j++) idx.push(0, 1 + ((j + 1) % A), 1 + j);
    for (let i = 1; i < R; i++) for (let j = 0; j < A; j++) {
      const a = 1 + (i - 1) * A + j, b = 1 + (i - 1) * A + ((j + 1) % A), c = 1 + i * A + j, d = 1 + i * A + ((j + 1) % A);
      idx.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const wv = WAVES.map(([a, L, s, ph]) => new THREE.Vector4(Math.sin(a), Math.cos(a), L, s + ph * 0)); const wp = WAVES.map((w) => w[3]);
    this.mat = new THREE.ShaderMaterial({
      fog: true,
      uniforms: {
        ...THREE.UniformsLib.fog, uW: { value: wv }, uP: { value: wp }, uAmp: { value: 0.3 }, uChop: { value: 0.6 }, uT: { value: 0 },
        tN: { value: waterNormals() }, tF: { value: cloudTexture() }, tShore: { value: shoreMap(extraLand) },
        uDeep: { value: new THREE.Color() }, uNear: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
        uKey: { value: new THREE.Vector3(0, 1, 0) }, uKeyCol: { value: new THREE.Color() }, uGlit: { value: 1 }, uFlash: { value: 0 }, uFoamK: { value: 1 },
      },
      vertexShader: `uniform vec4 uW[6]; uniform float uP[6]; uniform float uAmp, uChop, uT;
        varying vec3 vW; varying vec3 vN; varying float vCrest; varying float vH;
        #include <fog_pars_vertex>
        float damp(vec2 p){ return 0.22 + 0.78 * smoothstep(18.0, 75.0, length(vec2(p.x + 6.0, (p.y + 4.0) * 1.15))); }
        void main(){
          vec4 w0 = modelMatrix * vec4(position, 1.0); vec2 xz = w0.xz;
          float amp = uAmp * damp(xz); vec3 P = vec3(xz.x, 0.0, xz.y); vec3 N = vec3(0.0, 1.0, 0.0); float crest = 0.0;
          for (int i = 0; i < 6; i++) {
            vec2 D = uW[i].xy; float k = 6.2831853 / uW[i].z; float w = sqrt(9.8 * k); float A = amp * uW[i].w;
            float p = k * dot(D, xz) - w * uT * 0.8 + uP[i];
            float Q = uChop / (k * A * 6.0 + 1e-3) * smoothstep(0.0, 0.6, uAmp);
            float c = cos(p), s = sin(p);
            P.x += Q * A * D.x * c; P.z += Q * A * D.y * c; P.y += A * s;
            N.x -= D.x * k * A * c; N.z -= D.y * k * A * c; N.y -= Q * k * A * s;
            crest += k * A * s;
          }
          vW = P; vN = normalize(N); vCrest = crest; vH = P.y / max(amp, 0.05);
          vec4 mvPosition = viewMatrix * vec4(P, 1.0); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D tN, tF, tShore; uniform float uT, uGlit, uFlash, uFoamK, uAmp; uniform vec3 uDeep, uNear, uSky, uFoam, uKey, uKeyCol;
        varying vec3 vW; varying vec3 vN; varying float vCrest; varying float vH;
        #include <common>
        #include <fog_pars_fragment>
        vec3 nm(vec2 p){ return texture2D(tN, p).xyz * 2.0 - 1.0; }
        void main(){
          vec2 p = vW.xz; float dist = length(cameraPosition - vW);
          vec3 r1 = nm(p * 0.045 + vec2(uT * 0.011, uT * 0.006)) + nm(p * 0.13 + vec2(-uT * 0.017, uT * 0.013)) * 0.6 + nm(p * 0.37 + vec2(uT * 0.03, -uT * 0.02)) * 0.35;
          float fade = 1.0 - smoothstep(30.0, 260.0, dist);
          vec3 n = normalize(vN + vec3(r1.x, 0.0, r1.y) * (0.04 + 0.16 * fade));
          vec3 v = normalize(cameraPosition - vW);
          float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          vec3 body = mix(uNear, uDeep, smoothstep(4.0, 90.0, dist));
          body *= mix(0.45, 1.4, smoothstep(-0.9, 0.9, vH));
          float rip = smoothstep(-0.25, 0.35, r1.x + r1.y);
          vec3 c = mix(body * (0.88 + 0.24 * rip * fade + 0.12 * (1.0 - fade)), uSky, clamp(fr * 1.1, 0.0, 0.7));
          // crest light (sss-like) toward the key
          c += uNear * 0.6 * smoothstep(0.3, 1.0, vH) * max(dot(normalize(vec3(uKey.x, 0.0, uKey.z)), -v), 0.0);
          // glitter
          vec3 ng = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.55) + vec3(r1.x, 0.0, r1.y) * 0.12);
          vec3 rr = reflect(-v, ng); float kk = max(dot(rr, normalize(uKey)), 0.0);
          float spark = smoothstep(0.45, 0.8, texture2D(tN, p * 0.9 + vec2(uT * 0.05, 0.0)).x);
          c += uKeyCol * (pow(kk, 300.0) * 2.5 * spark + pow(kk, 40.0) * 0.05) * uGlit;
          // foam: whitecaps on crests + streaks + shore
          float fn = texture2D(tF, p * 0.035 + vec2(uT * 0.004, 0.0)).r, fn2 = texture2D(tF, p * vec2(0.11, 0.03) + vec2(0.3, uT * 0.01)).g;
          float fh = texture2D(tF, p * 0.21 + vec2(0.0, uT * 0.02)).g;
          float cap = smoothstep(0.3, 0.36, vCrest + (fn - 0.5) * 0.12) * smoothstep(0.42, 0.62, fh) * smoothstep(0.15, 0.6, uAmp);
          float streak = smoothstep(0.74, 0.8, fn2 + fn * 0.2) * smoothstep(0.2, 0.9, uAmp) * 0.3 * smoothstep(0.1, 0.25, vCrest);
          vec2 su = (p + 240.0) / 480.0; float sd = texture2D(tShore, su).r * 24.0;
          float hd0 = smoothstep(25.0, 70.0, length(vec2(p.x + 6.0, (p.y + 4.0) * 1.15)));
          float shore = (1.0 - smoothstep(0.0, 0.5 + 1.2 * uAmp * hd0, sd)) * smoothstep(0.35, 0.6, fn + 0.25 * sin(sd * 2.5 - uT * 2.0));
          shore += (1.0 - smoothstep(0.0, 0.4, sd)) * 0.5; shore *= mix(0.45, 1.0, hd0);
          float hd = smoothstep(25.0, 70.0, length(vec2(p.x + 6.0, (p.y + 4.0) * 1.15)));
          float foam = clamp(max((cap + streak) * hd, shore * 0.75) * uFoamK, 0.0, 1.0);
          c = mix(c, uFoam * (0.75 + 0.35 * fn), foam * (1.0 - smoothstep(150.0, 500.0, dist) * 0.7));
          c += vec3(0.5, 0.58, 0.9) * uFlash * (0.25 + fr);
          gl_FragColor = vec4(c, 1.0);
          #include <fog_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.layers.set(NOINK); this.mesh.name = "sea";
    root.add(this.mesh);
  }
  set(p: Preset, key: THREE.Vector3, keyCol: THREE.Color, glit: number) {
    const u = this.mat.uniforms;
    u.uDeep.value.set(p.seaDeep); u.uNear.value.set(p.seaNear); u.uSky.value.set(p.seaSky); u.uFoam.value.set(p.seaFoam);
    u.uAmp.value = STORM_AMP * p.swell; u.uChop.value = p.chop; u.uKey.value.copy(key); u.uKeyCol.value.copy(keyCol); u.uGlit.value = glit;
  }
  update(f: number, cam: THREE.Camera, flash: number) {
    this.mesh.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z));
    this.mat.uniforms.uT.value = f / 30; this.mat.uniforms.uFlash.value = flash;
  }
}
