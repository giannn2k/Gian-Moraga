// MOLASSES WORLD: painted sky dome (saturated gradient, fbm cumulus with shaded bellies, sun glow, stars at dusk) and the
// stylised harbour sea (normal-map ripples, fresnel to the sky, sun glints, turning brown with state.brownHarbor).
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { Preset, keyDir } from "./presets";

export function skyDome() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCover: { value: 0.45 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uDisc: { value: 1 }, uStars: { value: 0 },
    },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uHor, uGlow, uLit, uShade, uSun; uniform float uCover, uDisc, uStars;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float y = clamp(d.y, 0., 1.);
        vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.25, y)); c = mix(c, uTop, smoothstep(0.22, 0.8, y));
        float sd = max(dot(d, normalize(uSun)), 0.);
        c += uGlow * (pow(sd, 8.) * 0.35 + pow(sd, 64.) * 0.5) * uDisc;
        c += uGlow * smoothstep(0.9993, 0.9996, sd) * 6. * uDisc;
        vec2 uv = d.xz / max(d.y + 0.1, 0.04) * 1.2;
        float cl = fbm(uv * 0.85 + 7.3);
        float th = 0.7 - uCover * 0.3;
        float a = smoothstep(th, th + 0.12, cl) * smoothstep(0.015, 0.1, y);
        float sh = fbm(uv * 0.85 + 7.3 + normalize(uSun.xz + 1e-4) * 0.06);
        float lit = clamp((cl - sh) * 9. + 0.55, 0., 1.);
        vec3 cc = mix(uShade, uLit * 1.3, lit);
        cc = mix(cc, uHor * 1.05, smoothstep(0.25, 0.02, y) * 0.5);
        c = mix(c, cc, a);
        // stars
        vec2 sp = d.xz / max(d.y, 0.05) * 60.; float st = step(0.9965, h(floor(sp))) * smoothstep(0.15, 0.5, y) * (1. - a);
        c += vec3(1.2) * st * uStars;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), m); s.renderOrder = -1; s.frustumCulled = false; s.layers.set(NOINK);
  return { mesh: s, apply(p: Preset) {
    const u = m.uniforms; u.uTop.value.set(p.skyTop); u.uMid.value.set(p.skyMid); u.uHor.value.set(p.skyHor); u.uGlow.value.set(p.sunGlow);
    u.uLit.value.set(p.cloudLit); u.uShade.value.set(p.cloudShade); u.uCover.value = p.cloudCover; u.uDisc.value = p.sunDisc; u.uStars.value = p.stars;
    u.uSun.value.copy(keyDir(p));
  } };
}

/** procedural tileable water normal map */
export function waterNormals() {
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

/** stylised sea at y = level; brown plume spreads out from the quay (shoreZ) with uBrown */
export function harbourSea(level: number, shoreZ: number) {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uN: { value: waterNormals() }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uDeep: { value: new THREE.Color() }, uShal: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uBrown: { value: 0 }, uShore: { value: shoreZ } },
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uN; uniform float uT, uBrown, uShore; uniform vec3 uSun, uDeep, uShal, uSky; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      vec3 nm(vec2 p){ return texture2D(uN, p).xyz * 2. - 1.; }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 p = vW.xz;
        vec3 n = nm(p * 0.045 + vec2(uT * 0.011, uT * 0.006)) + nm(p * 0.11 + vec2(-uT * 0.017, uT * 0.013)) * 0.7 + nm(p * 0.31 + vec2(uT * 0.03, -uT * 0.02)) * 0.4;
        float br = clamp(uBrown * 1.8, 0., 1.) * smoothstep(-40. - 360. * uBrown, -12. - 300. * uBrown, vW.z - uShore + (vn(p * 0.03) - 0.5) * 60. * uBrown);
        n = normalize(vec3(n.x, 1.1 + br * 1.4, n.y));
        vec3 v = normalize(cameraPosition - vW);
        float fr = 0.04 + 0.96 * pow(1. - max(dot(n, v), 0.), 5.);
        float dist = length(cameraPosition - vW);
        vec3 body = mix(uShal, uDeep, smoothstep(5., 70., dist));
        float sw = vn(p * 0.08 + vec2(uT * 0.02, 0.)) * 0.6 + vn(p * 0.25) * 0.4;
        vec3 brown = mix(vec3(0.13, 0.055, 0.016), vec3(0.34, 0.16, 0.05), sw);
        body = mix(body, brown, br);
        vec3 r = reflect(-v, n);
        float g = pow(max(dot(r, normalize(uSun)), 0.), 220.);
        float rip = smoothstep(-0.25, 0.35, n.x + n.z);
        vec3 c = mix(body * (0.75 + 0.5 * rip), uSky, clamp(fr * 1.6, 0., 0.8) * (1. - 0.75 * br)) + vec3(1., .95, .85) * g * 6.;
        gl_FragColor = vec4(c, 1.);
        #include <fog_fragment>
      }`,
  });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), m); w.rotation.x = -Math.PI / 2; w.position.y = level; w.receiveShadow = false;
  return { mesh: w, mat: m, apply(p: Preset) { const u = m.uniforms; u.uDeep.value.set(p.seaDeep); u.uShal.value.set(p.seaNear); u.uSky.value.set(p.seaSky); u.uSun.value.copy(keyDir(p)); } };
}
