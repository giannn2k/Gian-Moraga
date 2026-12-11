// MOLASSES WORLD: the molasses material. Glossy dark amber with darker depth, amber light in thin parts (lip, toe,
// streams: vertex attribute aThin), ropey streaks (world-space noise along the flow), bubbles; `cool` 0..1 fades the
// gloss to a matte, stiff, slightly lighter skin with wrinkles.
import * as THREE from "three";

export function molassesMaterial() {
  const u = { uCool: { value: 0 }, uT: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ color: "#2a0c02", roughness: 0.12, metalness: 0, clearcoat: 0.0, envMapIntensity: 0.16, specularIntensity: 1.0, specularColor: new THREE.Color("#ffc890"), vertexColors: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aThin; attribute vec2 aFlow; varying float vThin; varying vec3 vMW; varying vec2 vFlow;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvThin = aThin; vFlow = aFlow; vMW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      uniform float uCool, uT; varying float vThin; varying vec3 vMW; varying vec2 vFlow;
      float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float mn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mh(i),mh(i+vec2(1,0)),f.x), mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        // flow coords: x across the flow, y along it (metres)
        vec2 fp = vFlow;
        float rope = mn(vec2(fp.x * 1.6, fp.y * 0.22 - uT * 0.6 * (1.0 - uCool))) * 0.6 + mn(vec2(fp.x * 4.0, fp.y * 0.5)) * 0.4;
        float bub = smoothstep(0.93, 0.97, mn(vMW.xz * 3.1 + vec2(uT * 0.4, 0.0)) ) * (1.0 - uCool * 0.7);
        vec3 deep = vec3(0.03, 0.0075, 0.0012), mid = vec3(0.08, 0.022, 0.0038), amber = vec3(0.62, 0.21, 0.02);
        vec3 col = mix(deep, mid, rope);
        col = mix(col, amber, clamp(vThin, 0.0, 1.0) * (0.6 + 0.4 * rope));
        float wr = mn(vMW.xz * 1.7) * 0.6 + mn(vMW.xz * 5.3) * 0.4;
        float wr2 = mn(vMW.xz * 13.0) * 0.5 + mn(vMW.xz * 29.0) * 0.5;
        col = mix(col, vec3(0.05, 0.021, 0.0075) * (0.55 + 0.7 * wr + 0.35 * wr2), uCool * 0.92);
        col += vec3(0.2, 0.07, 0.012) * bub * 0.6;
        diffuseColor.rgb = col;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.14 + 0.12 * rope, 0.5 + 0.25 * mn(vMW.xz * 0.9), uCool);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float e = 0.15; vec2 q = vFlow;
          float a = mn(vec2(q.x * 1.6, q.y * 0.22 - uT * 0.6 * (1.0 - uCool))), b = mn(vec2((q.x + e) * 1.6, q.y * 0.22 - uT * 0.6 * (1.0 - uCool))), c = mn(vec2(q.x * 1.6, (q.y + e) * 0.22 - uT * 0.6 * (1.0 - uCool)));
          float w = mn(vMW.xz * 2.3) - 0.5;
          float w2 = mn(vMW.xz * 6.1 + 3.0) - 0.5 + (mn(vMW.xz * 17.0) - 0.5) * 0.8;
          vec3 pert = vec3((b - a), (c - a), 0.0) * (1.6 + 1.5 * uCool) + vec3(w + w2 * 0.7, -w + w2, 0.0) * 1.1 * uCool;
          normal = normalize(normal + (viewMatrix * vec4(pert.x, 0.0, pert.y, 0.0)).xyz * 0.9); }`)
      ;

  };
  m.customProgramCacheKey = () => "molasses_v2";
  return { mat: m, u };
}
