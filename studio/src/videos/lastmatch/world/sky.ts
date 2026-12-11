// WORLD: painted sky dome (gradient, 3-tone clouds lit from the key, moon/sun disc + halo, stars, lightning flash)
// and the lightning bolt ribbon. The cloud fbm is baked once into a tileable texture (cheap on SwiftShader).
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { Preset } from "./presets";
import { rngOf } from "./util";

let cloudTex: THREE.DataTexture | null = null;
export function cloudTexture() {
  if (cloudTex) return cloudTex;
  const N = 512, P = 16, data = new Uint8Array(N * N * 4);
  const h = (x: number, y: number, s: number) => { const v = Math.sin(((x % s + s) % s) * 127.1 + ((y % s + s) % s) * 311.7 + s * 17.3) * 43758.5453; return v - Math.floor(v); };
  const vn = (x: number, y: number, s: number) => {
    const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = h(ix, iy, s), b = h(ix + 1, iy, s), c = h(ix, iy + 1, s), d = h(ix + 1, iy + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, a = 0.5, f = P / N, n = 0, s2 = 0;
    for (let o = 0; o < 6; o++) { const per = P << o; s += a * vn(x * f, y * f, per); if (o < 3) s2 += a * vn(x * f + 5.3, y * f + 1.7, per); n += a; a *= 0.5; f *= 2; }
    const i = (y * N + x) * 4; data[i] = (s / n) * 255; data[i + 1] = (s2 / 0.875) * 255; data[i + 2] = 0; data[i + 3] = 255;
  }
  cloudTex = new THREE.DataTexture(data, N, N); cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.magFilter = THREE.LinearFilter; cloudTex.minFilter = THREE.LinearMipmapLinearFilter; cloudTex.generateMipmaps = true; cloudTex.needsUpdate = true;
  return cloudTex;
}

const C = (h: string) => new THREE.Color(h);
export class Sky {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; bolt: THREE.Mesh; boltMat: THREE.MeshBasicMaterial;
  private boltSeed = -1;
  constructor(root: THREE.Object3D) {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        tC: { value: cloudTexture() }, uTop: { value: C("#000") }, uMid: { value: C("#000") }, uHor: { value: C("#000") }, uGlow: { value: C("#000") },
        uLit: { value: C("#fff") }, uBody: { value: C("#fff") }, uDark: { value: C("#fff") }, uCover: { value: 0.5 }, uSoft: { value: 0.15 },
        uStars: { value: 0 }, uMoon: { value: 0 }, uSun: { value: 0 }, uKey: { value: new THREE.Vector3(0, 1, 0) }, uFlash: { value: 0 }, uT: { value: 0 },
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`,
      fragmentShader: `uniform sampler2D tC; uniform vec3 uTop, uMid, uHor, uGlow, uLit, uBody, uDark, uKey; uniform float uCover, uSoft, uStars, uMoon, uSun, uFlash, uT;
        varying vec3 vD;
        float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          float yy = max(y, 0.0);
          vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.25, yy)); c = mix(c, uTop, smoothstep(0.18, 0.8, yy));
          vec3 k = normalize(uKey); float cd = dot(d, k); float ang = acos(clamp(cd, -1.0, 1.0));
          // glow around the key (sun haze / moon halo)
          c += uGlow * (uMoon * 0.9 * exp(-ang / 0.09) + uSun * (0.55 * exp(-ang / 0.25) + 0.25 * exp(-ang / 0.9)) * smoothstep(-0.2, 0.3, 1.0 - yy));
          // stars
          if (uStars > 0.0) { vec2 sp = d.xz / (y + 0.35) * 260.0; vec2 cell = floor(sp); float hs = hsh(cell); vec2 o = vec2(hsh(cell + 3.1), hsh(cell + 7.7)) - 0.5;
            float st = smoothstep(0.42, 0.0, length(fract(sp) - 0.5 - o * 0.6)) * step(0.988, hs) * smoothstep(0.06, 0.3, y); c += vec3(0.85, 0.9, 1.0) * st * uStars * (0.5 + 1.2 * hsh(cell + 1.3)) * (1.0 - smoothstep(0.3, 0.55, texture2D(tC, d.xz / (y + 0.09) * 0.23).r)); }
          // clouds (projected deck) lit from the key
          vec2 uv = d.xz / (y + 0.09) * 0.42 + vec2(uT * 0.0015, 0.0);
          vec2 kd = normalize(k.xz + 1e-4) * 0.035;
          float n = texture2D(tC, uv * 0.55).r * 0.7 + texture2D(tC, uv * 1.7 + 0.37).g * 0.3;
          float n2 = texture2D(tC, (uv + kd) * 0.55).r * 0.7 + texture2D(tC, (uv + kd) * 1.7 + 0.37).g * 0.3;
          float hz = smoothstep(0.0, 0.14, y);
          float den = smoothstep(uCover - uSoft, uCover + uSoft, n + 0.12 * (1.0 - hz)) * smoothstep(-0.02, 0.05, y);
          float lit = clamp((n2 - n) * 9.0 + 0.45, 0.0, 1.0);
          float core = smoothstep(uCover, uCover + 0.25, n);
          vec3 cc = mix(uBody, uDark, core * 0.8);
          cc = mix(cc, uLit, lit * (0.55 + 0.45 * smoothstep(0.9, 0.2, ang)));
          cc += uGlow * uMoon * 1.4 * exp(-ang / 0.22) * (1.0 - core * 0.6);
          cc = mix(cc, uHor * 1.05, (1.0 - hz) * 0.55);
          c = mix(c, cc, den);
          // discs (in front of the cloud gaps only)
          float disc = smoothstep(0.0265, 0.0245, ang);
          c = mix(c, vec3(2.2, 2.3, 2.5), disc * uMoon * (1.0 - den * 0.85));
          c = mix(c, vec3(4.0, 3.0, 2.0), smoothstep(0.03, 0.026, ang) * uSun * (1.0 - den * 0.6));
          c += vec3(0.55, 0.62, 1.0) * uFlash * (0.4 + 1.6 * den);
          if (y < 0.0) c = mix(uHor, uHor * 0.8, smoothstep(0.0, -0.2, y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), this.mat);
    this.mesh.renderOrder = -10; this.mesh.frustumCulled = false; this.mesh.layers.set(NOINK); root.add(this.mesh);
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6.5, 9), fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), this.boltMat); this.bolt.frustumCulled = false; this.bolt.layers.set(NOINK); this.bolt.visible = false; root.add(this.bolt);
  }
  set(p: Preset, key: THREE.Vector3) {
    const u = this.mat.uniforms;
    u.uTop.value.set(p.skyTop); u.uMid.value.set(p.skyMid); u.uHor.value.set(p.skyHor); u.uGlow.value.set(p.skyGlow);
    u.uLit.value.set(p.cloudLit); u.uBody.value.set(p.cloudBody); u.uDark.value.set(p.cloudDark);
    u.uCover.value = p.cloudCover; u.uSoft.value = p.cloudSoft; u.uStars.value = p.stars; u.uMoon.value = p.moon; u.uSun.value = p.sunDisc;
    u.uKey.value.copy(key);
  }
  update(f: number, cam: THREE.Camera, flash: number) {
    this.mesh.position.copy(cam.position);
    this.mat.uniforms.uT.value = f / 30; this.mat.uniforms.uFlash.value = flash;
    // bolt: a new jagged shape per flash, ~450 m out, a little right of the view direction
    this.bolt.visible = flash > 0.25;
    if (!this.bolt.visible) return;
    const seed = Math.floor(f / 24);
    const fw = new THREE.Vector3(); cam.getWorldDirection(fw); fw.y = 0; fw.normalize();
    const yaw = Math.atan2(fw.x, fw.z) + (seed % 2 ? 0.32 : -0.28);
    const cx = cam.position.x + Math.sin(yaw) * 450, cz = cam.position.z + Math.cos(yaw) * 450;
    if (seed !== this.boltSeed) { this.boltSeed = seed; this.bolt.geometry.dispose(); this.bolt.geometry = boltGeom(seed); }
    this.bolt.position.set(cx, 0, cz); this.bolt.rotation.set(0, yaw + Math.PI, 0);
    this.boltMat.opacity = Math.min(1, flash * 1.3);
  }
}
function boltGeom(seed: number) {
  const r = rngOf(seed * 7 + 3), pos: number[] = [];
  const branch = (x: number, y: number, len: number, w: number, depth: number) => {
    let px = x, py = y;
    for (let i = 0; i < len; i++) {
      const nx = px + (r() - 0.5) * 28, ny = py - 9 - r() * 12;
      const dx = nx - px, dy = ny - py, l = Math.hypot(dx, dy), ox = (-dy / l) * w, oy = (dx / l) * w;
      pos.push(px - ox, py - oy, 0, px + ox, py + oy, 0, nx + ox, ny + oy, 0, px - ox, py - oy, 0, nx + ox, ny + oy, 0, nx - ox, ny - oy, 0);
      if (depth < 2 && r() < 0.16) branch(nx, ny, 4 + Math.floor(r() * 5), w * 0.55, depth + 1);
      px = nx; py = ny; if (py < 4) break;
    }
  };
  branch((r() - 0.5) * 60, 230, 26, 1.6, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return g;
}
