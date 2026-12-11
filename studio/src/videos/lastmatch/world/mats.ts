// WORLD: shared material factories.
import * as THREE from "three";
import { TexName, WorldKit } from "./assets";

/** "painted" PBR: the texture's luminance modulates a vertex colour (keeps grain / mortar strokes, any paint colour) */
export function painted(kit: WorldKit, name: TexName, o: { gain?: number; base?: number; nscale?: number; rough?: number } = {}) {
  const t = kit.tex[name], { gain = 2.4, base = 0.3, nscale = 1, rough = 0.85 } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughness: rough, metalness: 0, vertexColors: true });
  m.normalScale.set(nscale, nscale);
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
      vec4 tcol = texture2D(map, vMapUv); float tl = dot(tcol.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb *= clamp(${base.toFixed(3)} + tl * ${gain.toFixed(3)}, 0.0, 1.5);`);
  };
  m.customProgramCacheKey = () => `painted_${base}_${gain}`;
  return m;
}
/** plain PBR texture set, vertex colours multiply */
export function textured(kit: WorldKit, name: TexName, o: { nscale?: number; rough?: number; color?: THREE.ColorRepresentation; vc?: boolean } = {}) {
  const t = kit.tex[name], { nscale = 1, rough = 1, color = "#ffffff", vc = false } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughnessMap: t.arm, roughness: rough, metalness: 0, vertexColors: vc, color });
  m.normalScale.set(nscale, nscale);
  return m;
}
export const flat = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
export const vflat = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, ...o });
/** an emissive bulb that blooms (HDR colour, unlit) */
export const bulb = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: true });
