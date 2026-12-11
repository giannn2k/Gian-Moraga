// STINK WORLD: painted sky dome. Cobalt (#3970cc) -> lavender (#98addc) gradient, soft painted cumulus with lilac
// bellies, sun glow. No ink layers needed (the world has no outline pass).
import * as THREE from "three";
import { Preset, keyDir } from "./presets";

export function skyDome() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCover: { value: 0.45 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDisc: { value: 1 },
    },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uHor, uGlow, uLit, uShade, uSun; uniform float uCover, uDisc;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float y = clamp(d.y, 0., 1.);
        vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.3, y)); c = mix(c, uTop, smoothstep(0.25, 0.85, y));
        float sd = max(dot(d, normalize(uSun)), 0.);
        c += uGlow * (pow(sd, 6.) * 0.3 + pow(sd, 48.) * 0.45) * uDisc;
        c += uGlow * smoothstep(0.9992, 0.9996, sd) * 5. * uDisc;
        vec2 uv = d.xz / max(d.y + 0.12, 0.05) * 1.1;
        float cl = fbm(uv * 0.7 + 3.1) * 0.8 + fbm(uv * 2.1 + 9.0) * 0.2;
        float th = 0.66 - uCover * 0.26;
        float a = smoothstep(th, th + 0.16, cl) * smoothstep(0.01, 0.12, y);
        float sh = fbm(uv * 0.7 + 3.1 + normalize(uSun.xz + 1e-4) * 0.08);
        float lit = clamp((cl - sh) * 7. + 0.6, 0., 1.);
        vec3 cc = mix(uShade, uLit * 1.15, lit);
        cc = mix(cc, uHor * 1.04, smoothstep(0.3, 0.02, y) * 0.55);
        c = mix(c, cc, a * 0.92);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), m); s.renderOrder = -1; s.frustumCulled = false;
  return { mesh: s, mat: m, apply(p: Preset) {
    const u = m.uniforms; u.uTop.value.set(p.skyTop); u.uMid.value.set(p.skyMid); u.uHor.value.set(p.skyHor); u.uGlow.value.set(p.sunGlow);
    u.uLit.value.set(p.cloudLit); u.uShade.value.set(p.cloudShade); u.uCover.value = p.cloudCover; u.uDisc.value = p.sunDisc;
    u.uSun.value.copy(keyDir(p));
  } };
}
