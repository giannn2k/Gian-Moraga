// WORLD: asset kit (Poly Haven CC0 GLBs at native metres, HDRIs for IBL, 1k PBR texture sets). Cached at module level.
import * as THREE from "three";
import { staticFile } from "remotion";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export const GLBS = ["barrel_03", "coast_land_rocks_02", "coast_rocks_01", "coast_rocks_02", "coast_rocks_03", "coastal_cliff_01", "coastal_cliff_02",
  "dead_tree_trunk", "grass_medium_01", "grass_medium_02", "lifebuoy", "modular_wooden_pier", "ocean_buoy", "painted_wooden_bench", "rock_moss_set_01",
  "street_lamp_01", "tree_stump_01", "vintage_oil_lamp", "wooden_barrels_01", "wooden_bucket_01", "wooden_crate_01", "wooden_crate_02", "wooden_ladder",
  "wooden_lantern_01", "wooden_stool_01"] as const;
export type GlbName = (typeof GLBS)[number];
export const TEXSETS = ["weathered_planks", "rock_wall_08", "aerial_grass_rock", "castle_brick_02_red", "painted_plaster_wall", "wood_planks_dirt"] as const;
export type TexName = (typeof TEXSETS)[number];
export type TexSet = { map: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture };
export const HDRIS = { day: "kloofendal_48d_partly_cloudy_puresky", storm: "kloofendal_overcast_puresky", dawn: "qwantani_sunrise_puresky" } as const;

export type WorldKit = {
  glb: Record<GlbName, THREE.Object3D>;
  tex: Record<TexName, TexSet>;
  hdr: Record<keyof typeof HDRIS, THREE.DataTexture>;
};

let cache: Promise<WorldKit> | null = null;
export function preloadWorld(): Promise<WorldKit> {
  if (cache) return cache;
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), rl = new RGBELoader();
  const tex = (name: string, srgb: boolean) => tl.loadAsync(staticFile(`ph/tex/${name}_1k.jpg`)).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  cache = Promise.all([
    Promise.all(GLBS.map((m) => gl.loadAsync(staticFile(`ph/glb/${m}.glb`)).then((g) => [m, g.scene] as const))),
    Promise.all(TEXSETS.map((n) => Promise.all([tex(`${n}_diff`, true), tex(`${n}_nor`, false), tex(`${n}_arm`, false)]).then(([map, nor, arm]) => [n, { map, nor, arm }] as const))),
    Promise.all(Object.entries(HDRIS).map(([k, n]) => rl.loadAsync(staticFile(`ph/hdri/${n}_4k.hdr`)).then((h) => { h.mapping = THREE.EquirectangularReflectionMapping; return [k, h] as const; }))),
  ]).then(([g, t, h]) => ({
    glb: Object.fromEntries(g) as unknown as WorldKit["glb"],
    tex: Object.fromEntries(t) as unknown as WorldKit["tex"],
    hdr: Object.fromEntries(h) as unknown as WorldKit["hdr"],
  }));
  return cache;
}

/** PBR material from a texture set; UVs are expected in metres / `scale` already (see util.boxUV). */
export function pbr(kit: WorldKit, name: TexName, o: THREE.MeshStandardMaterialParameters & { nscale?: number } = {}) {
  const t = kit.tex[name];
  const { nscale = 1, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nor, roughnessMap: t.arm, aoMap: undefined, roughness: 1, metalness: 0, ...rest });
  m.normalScale.set(nscale, nscale);
  return m;
}
