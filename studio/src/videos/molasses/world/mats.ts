// MOLASSES WORLD: shared materials: snow (blue-white, sparkle-free), and the ground shader (texture set + world-space
// snow patches + melt wetness and puddles).
import * as THREE from "three";
import { MolKit, TexName } from "./assets";

export function snowMat(kit: MolKit) {
  const t = kit.tex.snow_02;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, color: "#ffffff", vertexColors: true, roughness: 0.62 });
  m.normalScale.set(0.6, 0.6);
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
    vec4 tc = texture2D(map, vMapUv); diffuseColor.rgb *= mix(vec3(0.64,0.69,0.77), vec3(0.76,0.79,0.84), tc.r);`); };
  m.customProgramCacheKey = () => "molsnow";
  return m;
}


/** ground material: texture set + world-space snow patches (uSnow), melt wetness/puddles (uWet) */
export function groundMat(kit: MolKit, name: TexName, o: { snowBias?: number; tint?: string; rough?: number } = {}) {
  const t = kit.tex[name], sn = kit.tex.snow_02;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughnessMap: t.arm, roughness: o.rough ?? 1, color: o.tint ?? "#ffffff" });
  const u = { uSnow: { value: 1 }, uWet: { value: 0 }, uSnowMap: { value: sn.map }, uBias: { value: o.snowBias ?? 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGW;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vGW; uniform float uSnow, uWet, uBias; uniform sampler2D uSnowMap;
      float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x), mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x), f.y); }
      float gf(vec2 p){ return gn(p)*0.55 + gn(p*2.1+3.1)*0.28 + gn(p*4.7+7.7)*0.17; }`)
      .replace("#include <map_fragment>", `
        vec4 tc = texture2D(map, vMapUv);
        float nz = gf(vGW.xz * 0.16) + 0.22 * gn(vGW.xz * 1.7) + uBias;
        float snowM = smoothstep(0.86 - 0.42 * uSnow, 0.92 - 0.42 * uSnow, nz) * step(0.01, uSnow);
        float pud = smoothstep(0.42, 0.36, gf(vGW.xz * 0.11 + 9.0)) * uWet * (1.0 - snowM);
        vec3 sc = texture2D(uSnowMap, vGW.xz * 0.35).rgb;
        vec3 base = tc.rgb * mix(1.0, 0.62, uWet * 0.7) * mix(1.0, 0.55, pud);
        diffuseColor.rgb *= mix(base, vec3(0.68, 0.72, 0.8) * (0.88 + 0.14 * sc.r), snowM);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * (1.0 - 0.45 * uWet), 0.62, snowM); roughnessFactor = mix(roughnessFactor, 0.06, pud);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = normalize(mix(normal, normalize(vNormal), clamp(snowM * 0.8 + pud, 0.0, 1.0)));`);
  };
  m.customProgramCacheKey = () => `molground_${name}`;
  return { mat: m, u };
}

