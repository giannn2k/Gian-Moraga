// STINK WORLD: shared materials (one instance each so merged buckets share programs). Big surfaces are "painted"
// (texture luma x vertex colour x world mottling) so nothing reads flat.
import * as THREE from "three";
import { StinkKit, painted, pbr } from "./assets";
import { traceryTex, leadedGlass, leafTex } from "./tex";

export type Mats = Record<string, THREE.Material> & { lampGlass: THREE.MeshBasicMaterial; winGlow: THREE.MeshBasicMaterial; flame: THREE.MeshBasicMaterial };

export function makeMats(kit: StinkKit): Mats {
  const tr = traceryTex();
  const tracery = new THREE.MeshStandardMaterial({ map: tr.map, normalMap: tr.nor, vertexColors: true, roughness: 0.85 });
  tracery.normalScale.set(1.2, 1.2);
  const glass = new THREE.MeshStandardMaterial({ map: leadedGlass(), vertexColors: true, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.6, side: THREE.DoubleSide });
  const leaf = new THREE.MeshStandardMaterial({ map: leafTex(), vertexColors: true, roughness: 0.85 });
  return {
    stone: painted(kit, "large_sandstone_blocks", { gain: 1.25, base: 0.42, nscale: 1.1, rough: 0.85, mot: 0.22 }),
    stone2: painted(kit, "stone_block_wall", { gain: 1.4, base: 0.35, nscale: 1.0, rough: 0.85, mot: 0.2 }),
    tracery,
    roof: painted(kit, "roof_slates_02", { gain: 1.6, base: 0.3, nscale: 1.0, rough: 0.55, mot: 0.25 }),
    glass,
    gold: new THREE.MeshStandardMaterial({ color: "#e0b050", vertexColors: true, metalness: 0.85, roughness: 0.3 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.5 }),
    brick: painted(kit, "red_bricks_04", { gain: 1.5, base: 0.3, nscale: 1.2, rough: 0.85, mot: 0.25 }),
    brick2: painted(kit, "dark_brick_wall", { gain: 1.7, base: 0.3, nscale: 1.2, rough: 0.85, mot: 0.25 }),
    brick3: painted(kit, "factory_brick", { gain: 1.4, base: 0.35, nscale: 1.1, rough: 0.85, mot: 0.25 }),
    sewerBrick: painted(kit, "brick_wall_02", { gain: 1.9, base: 0.2, nscale: 2.0, rough: 0.7, mot: 0.25, side: THREE.DoubleSide }),
    granite: painted(kit, "granite_tile", { gain: 1.2, base: 0.4, nscale: 0.9, rough: 0.7, mot: 0.15 }),
    pavers: painted(kit, "stone_pavers", { gain: 1.3, base: 0.38, nscale: 1.0, rough: 0.8, mot: 0.2 }),
    cobble: painted(kit, "cobblestone_floor_04", { gain: 1.5, base: 0.3, nscale: 1.2, rough: 0.8, mot: 0.25 }),
    mud: painted(kit, "brown_mud_02", { gain: 1.6, base: 0.25, nscale: 1.0, rough: 0.45, mot: 0.3 }),
    wood: painted(kit, "weathered_planks", { gain: 1.6, base: 0.3, nscale: 1.0, rough: 0.75, mot: 0.2 }),
    planks: painted(kit, "old_planks_02", { gain: 1.6, base: 0.3, nscale: 1.0, rough: 0.7, mot: 0.2, side: THREE.DoubleSide }),
    timber: painted(kit, "brown_planks_05", { gain: 1.6, base: 0.3, nscale: 1.0, rough: 0.7, mot: 0.15 }),
    vault: painted(kit, "stone_block_wall", { gain: 1.4, base: 0.35, nscale: 1.0, rough: 0.85, mot: 0.2, side: THREE.DoubleSide }),
    plaster: painted(kit, "painted_plaster_wall", { gain: 1.0, base: 0.45, nscale: 0.7, rough: 0.85, mot: 0.18 }),
    panel: painted(kit, "dark_paneled_wood", { gain: 2.0, base: 0.3, nscale: 1.0, rough: 0.5, mot: 0.12 }),
    panel2: painted(kit, "wooden_panels", { gain: 1.8, base: 0.3, nscale: 1.0, rough: 0.5, mot: 0.12 }),
    floorWood: painted(kit, "plank_flooring", { gain: 1.5, base: 0.35, nscale: 1.0, rough: 0.5, mot: 0.12 }),
    flags: painted(kit, "monastery_stone_floor", { gain: 1.3, base: 0.38, nscale: 1.0, rough: 0.6, mot: 0.18 }),
    leather: painted(kit, "fabric_leather_02", { gain: 1.6, base: 0.35, nscale: 0.9, rough: 0.45, mot: 0.1 }),
    velvet: painted(kit, "velour_velvet", { gain: 1.8, base: 0.3, nscale: 1.0, rough: 0.8, mot: 0.1, side: THREE.DoubleSide }),
    table: painted(kit, "wood_table_worn", { gain: 1.6, base: 0.3, nscale: 0.8, rough: 0.4, mot: 0.1 }),
    slateRoof: painted(kit, "castle_wall_slates", { gain: 1.4, base: 0.35, nscale: 1.0, rough: 0.6, mot: 0.2 }),
    leaf, bark: pbr(kit, "wood_planks_dirt", { vertexColors: true, roughness: 0.9 }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    book: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    plainS: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
    far: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    bone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    lampGlass: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9) }),
    winGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.55) }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 1.0) }),
  } as Mats;
}
