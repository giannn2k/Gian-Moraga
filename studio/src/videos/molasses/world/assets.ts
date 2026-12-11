// MOLASSES WORLD: asset kit. Poly Haven CC0 GLBs at native metres (public/ph/glb + public/ph/mol/glb), 1k PBR texture
// sets (public/ph/tex + public/ph/mol/tex) and HDRIs for IBL. Loaded once, cached at module level.
import * as THREE from "three";
import { staticFile } from "remotion";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

const PH_GLB = ["modular_wooden_pier", "wooden_barrels_01", "barrel_03", "wooden_crate_01", "wooden_crate_02", "lifebuoy", "ocean_buoy",
  "street_lamp_01", "wooden_lantern_01", "wooden_bucket_01", "wooden_ladder", "painted_wooden_bench", "wooden_stool_01", "vintage_oil_lamp"] as const;
const MOL_GLB = ["WoodenChair_01", "barrel_stove", "book_encyclopedia_set_01", "fire_hydrant", "hanging_picture_frame_01", "jug_01", "brass_candleholders",
  "painted_wooden_cabinet", "pot_enamel_01", "vintage_grandfather_clock_01", "wine_barrel_01", "wooden_bookshelf_worn", "wooden_bucket_02", "wooden_cutting_board"] as const;
export type GlbName = (typeof PH_GLB)[number] | (typeof MOL_GLB)[number];
const PH_TEX = ["castle_brick_02_red", "painted_plaster_wall", "weathered_planks", "wood_planks_dirt", "rock_wall_08"] as const;
const MOL_TEX = ["cobblestone_floor_04", "square_cobblestone", "red_bricks_04", "red_brick_03", "rusty_painted_metal", "snow_02", "wood_floor_worn",
  "dark_wooden_planks", "roof_slates_02", "plaster_brick_pattern", "wood_table_worn"] as const;
export type TexName = (typeof PH_TEX)[number] | (typeof MOL_TEX)[number];
export type TexSet = { map: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture };
export const HDRIS = { day: "kloofendal_48d_partly_cloudy_puresky", dusk: "qwantani_moonrise_puresky", soft: "kloofendal_overcast_puresky" } as const;

export type MolKit = { glb: Record<GlbName, THREE.Object3D>; tex: Record<TexName, TexSet>; hdr: Record<keyof typeof HDRIS, THREE.DataTexture> };

let cache: Promise<MolKit> | null = null;
export function preloadMolWorld(): Promise<MolKit> {
  if (cache) return cache;
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), rl = new RGBELoader();
  const tex = (dir: string, name: string, srgb: boolean) => tl.loadAsync(staticFile(`${dir}/${name}_1k.jpg`)).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  const set = (dir: string, n: string) => Promise.all([tex(dir, `${n}_diff`, true), tex(dir, `${n}_nor`, false), tex(dir, `${n}_arm`, false)])
    .then(([map, nor, arm]) => [n, { map, nor, arm }] as const);
  // heavy props use decimated copies (public/ph/mol/glb/<name>_lo.glb, gltf-transform simplify + 512 px textures)
  const LO = new Set(["street_lamp_01", "fire_hydrant", "wooden_crate_01", "barrel_03", "wooden_bucket_01", "wooden_barrels_01", "wooden_crate_02"]);
  const glb = (dir: string, m: string) => gl.loadAsync(staticFile(LO.has(m) ? `ph/mol/glb/${m}_lo.glb` : `${dir}/${m}.glb`)).then((g) => [m, g.scene] as const);
  cache = Promise.all([
    Promise.all([...PH_GLB.map((m) => glb("ph/glb", m)), ...MOL_GLB.map((m) => glb("ph/mol/glb", m))]),
    Promise.all([...PH_TEX.map((n) => set("ph/tex", n)), ...MOL_TEX.map((n) => set("ph/mol/tex", n))]),
    Promise.all(Object.entries(HDRIS).map(([k, n]) => rl.loadAsync(staticFile(`ph/hdri/${n}_4k.hdr`)).then((h) => { h.mapping = THREE.EquirectangularReflectionMapping; return [k, h] as const; }))),
  ]).then(([g, t, h]) => ({ glb: Object.fromEntries(g) as unknown as MolKit["glb"], tex: Object.fromEntries(t) as unknown as MolKit["tex"], hdr: Object.fromEntries(h) as unknown as MolKit["hdr"] }));
  return cache;
}

/** clone a GLB with shadows on; optional uniform scale and placement */
export function cloneGlb(kit: MolKit, name: GlbName, x = 0, y = 0, z = 0, yaw = 0, s = 1) {
  const g = new THREE.Group(); const o = kit.glb[name].clone(true); g.add(o);
  g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(s);
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
/** PBR material from a texture set, UVs in metres / scale (see util.boxUV); vertex colours multiply when vc */
export function pbr(kit: MolKit, name: TexName, o: THREE.MeshStandardMaterialParameters & { nscale?: number } = {}) {
  const t = kit.tex[name]; const { nscale = 1, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughnessMap: t.arm, roughness: 1, metalness: 0, ...rest });
  m.normalScale.set(nscale, nscale); return m;
}
/** "painted": texture luminance modulates the vertex colour (any paint colour, keeps the grain / mortar strokes) */
export function painted(kit: MolKit, name: TexName, o: { gain?: number; base?: number; nscale?: number; rough?: number; metal?: number } = {}) {
  const t = kit.tex[name], { gain = 2.2, base = 0.3, nscale = 1, rough = 0.8, metal = 0 } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughness: rough, metalness: metal, vertexColors: true });
  m.normalScale.set(nscale, nscale);
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
      vec4 tcol = texture2D(map, vMapUv); float tl = dot(tcol.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb *= clamp(${base.toFixed(3)} + tl * ${gain.toFixed(3)}, 0.0, 1.6);`);
  };
  m.customProgramCacheKey = () => `molpaint_${name}_${base}_${gain}`;
  return m;
}
