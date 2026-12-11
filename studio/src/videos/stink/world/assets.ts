// STINK WORLD: asset kit. Poly Haven CC0 GLBs at native metres (public/ph/glb, public/ph/mol/glb, public/ph/stink/glb:
// 512 px textures, heavy ones simplified with gltf-transform), 1k PBR texture sets and two HDRIs for IBL.
// Loaded once, cached at module level. Call preloadStinkWorld() inside delayRender.
import * as THREE from "three";
import { staticFile } from "remotion";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

const PH_GLB = ["wooden_barrels_01", "barrel_03", "wooden_crate_01", "wooden_crate_02", "vintage_oil_lamp", "wooden_bucket_01", "wooden_ladder",
  "painted_wooden_bench", "wooden_stool_01", "wooden_lantern_01"] as const;
const MOL_GLB = ["WoodenChair_01", "book_encyclopedia_set_01", "jug_01", "brass_candleholders", "wooden_bookshelf_worn", "wooden_bucket_02",
  "hanging_picture_frame_01", "vintage_grandfather_clock_01", "painted_wooden_cabinet"] as const;
const ST_GLB = ["ArmChair_01", "GothicCabinet_01", "Lantern_01", "WoodenTable_01", "can_rusted", "cement_bag", "chemistry_set", "large_castle_door",
  "magnifying_glass_01", "mantel_clock_01", "marble_bust_01", "rusted_spade_01", "sledgehammer_01", "street_rat", "wicker_basket_01", "wooden_candlestick"] as const;
export type GlbName = (typeof PH_GLB)[number] | (typeof MOL_GLB)[number] | (typeof ST_GLB)[number];
const PH_TEX = ["painted_plaster_wall", "weathered_planks", "wood_planks_dirt"] as const;
const MOL_TEX = ["cobblestone_floor_04", "red_bricks_04", "red_brick_03", "wood_floor_worn", "dark_wooden_planks", "roof_slates_02", "wood_table_worn", "plaster_brick_pattern"] as const;
const ST_TEX = ["large_sandstone_blocks", "stone_block_wall", "velour_velvet", "fabric_leather_02", "dark_paneled_wood", "wooden_panels", "brown_mud_02",
  "granite_tile", "stone_pavers", "monastery_stone_floor", "plank_flooring", "old_planks_02", "brick_wall_02", "factory_brick", "dark_brick_wall",
  "castle_wall_slates", "brown_planks_05"] as const;
export type TexName = (typeof PH_TEX)[number] | (typeof MOL_TEX)[number] | (typeof ST_TEX)[number];
export type TexSet = { map: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture };
export const HDRIS = { day: "kloofendal_48d_partly_cloudy_puresky", soft: "kloofendal_overcast_puresky" } as const;
export type StinkKit = { glb: Record<GlbName, THREE.Object3D>; tex: Record<TexName, TexSet>; hdr: Record<keyof typeof HDRIS, THREE.DataTexture> };

let cache: Promise<StinkKit> | null = null;
export function preloadStinkWorld(): Promise<StinkKit> {
  if (cache) return cache;
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), rl = new RGBELoader();
  const tex = (dir: string, name: string, srgb: boolean) => tl.loadAsync(staticFile(`${dir}/${name}_1k.jpg`)).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  const set = (dir: string, n: string) => Promise.all([tex(dir, `${n}_diff`, true), tex(dir, `${n}_nor`, false), tex(dir, `${n}_arm`, false)])
    .then(([map, nor, arm]) => [n, { map, nor, arm }] as const);
  const LO = new Set(["wooden_crate_01", "barrel_03", "wooden_bucket_01", "wooden_barrels_01", "wooden_crate_02"]);
  const glb = (dir: string, m: string) => gl.loadAsync(staticFile(LO.has(m) ? `ph/mol/glb/${m}_lo.glb` : `${dir}/${m}.glb`)).then((g) => [m, g.scene] as const);
  cache = Promise.all([
    Promise.all([...PH_GLB.map((m) => glb("ph/glb", m)), ...MOL_GLB.map((m) => glb("ph/mol/glb", m)), ...ST_GLB.map((m) => glb("ph/stink/glb", m))]),
    Promise.all([...PH_TEX.map((n) => set("ph/tex", n)), ...MOL_TEX.map((n) => set("ph/mol/tex", n)), ...ST_TEX.map((n) => set("ph/stink/tex", n))]),
    Promise.all(Object.entries(HDRIS).map(([k, n]) => rl.loadAsync(staticFile(`ph/hdri/${n}_4k.hdr`)).then((h) => { h.mapping = THREE.EquirectangularReflectionMapping; return [k, h] as const; }))),
  ]).then(([g, t, h]) => ({ glb: Object.fromEntries(g) as unknown as StinkKit["glb"], tex: Object.fromEntries(t) as unknown as StinkKit["tex"], hdr: Object.fromEntries(h) as unknown as StinkKit["hdr"] }));
  return cache;
}

/** clone a GLB with shadows on; optional uniform scale and placement */
export function cloneGlb(kit: StinkKit, name: GlbName, x = 0, y = 0, z = 0, yaw = 0, s = 1) {
  const g = new THREE.Group(); const o = kit.glb[name].clone(true); g.add(o);
  g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(s);
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
/** PBR material from a texture set (UVs in metres / uv scale from Buckets) */
export function pbr(kit: StinkKit, name: TexName, o: THREE.MeshStandardMaterialParameters & { nscale?: number } = {}) {
  const t = kit.tex[name]; const { nscale = 1, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughnessMap: t.arm, roughness: 1, metalness: 0, ...rest });
  m.normalScale.set(nscale, nscale); return m;
}
/** "painted": texture luminance modulates the vertex colour (any paint colour, keeps grain / mortar strokes), plus a
 *  large-scale world-space mottling (uMot) so big surfaces never read flat, and baked cavity darkening via vertex colour */
export function painted(kit: StinkKit, name: TexName, o: { gain?: number; base?: number; nscale?: number; rough?: number; metal?: number; mot?: number; side?: THREE.Side } = {}) {
  const t = kit.tex[name], { gain = 2.2, base = 0.3, nscale = 1, rough = 0.8, metal = 0, mot = 0.18 } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughness: rough, metalness: metal, vertexColors: true, side: o.side ?? THREE.FrontSide });
  m.normalScale.set(nscale, nscale);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPW;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vPW;
      float pH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float pN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(pH(i), pH(i+vec3(1,0,0)), f.x), mix(pH(i+vec3(0,1,0)), pH(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(pH(i+vec3(0,0,1)), pH(i+vec3(1,0,1)), f.x), mix(pH(i+vec3(0,1,1)), pH(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <map_fragment>", `
      vec4 tcol = texture2D(map, vMapUv); float tl = dot(tcol.rgb, vec3(0.299, 0.587, 0.114));
      float mot = pN(vPW * 0.35) * 0.6 + pN(vPW * 1.3) * 0.4;
      diffuseColor.rgb *= clamp(${base.toFixed(3)} + tl * ${gain.toFixed(3)}, 0.0, 1.6) * (1.0 + (mot - 0.5) * ${(mot * 2).toFixed(3)});`);
  };
  m.customProgramCacheKey = () => `stpaint_${name}_${base}_${gain}_${mot}`;
  return m;
}
