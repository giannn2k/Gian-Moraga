// MOLASSES WORLD: public API (mirrors full/CONTRACT.md). See README.md in this folder.
//   const kit = await preloadMolWorld();               // under delayRender
//   const W = new MolWorld(kit, gl, scene); scene.add(W.root);
//   W.update(frame, { light: "warm", wave: 1.5, burst: 1, ... }, camera);   // every frame, deterministic
//   post chain: W.grade (GradeParams), W.bloom {intensity, threshold}, W.exposure; characters: W.charLight
import * as THREE from "three";
import { GradeParams } from "../../lighthouse/grade";
import { MolKit, preloadMolWorld, cloneGlb } from "./assets";
import { PRESETS, MolLight, Preset, keyDir } from "./presets";
import { skyDome, harbourSea } from "./skysea";
import { Town } from "./town";
import { Street } from "./street";
import { Tank } from "./tank";
import { Wave } from "./wave";
import { El } from "./el";
import { Interiors } from "./interiors";
import { makeWagon, Fireboat, schooner } from "./props";
import { molassesMaterial } from "./molmat";
import { ANCHORS, QUAY_Z, SEA_Y, WHARF, TANK } from "./layout";
import { clamp, smooth } from "../../lastmatch/world/util";

export { preloadMolWorld, PRESETS };
export type { MolKit, MolLight };
export type MolState = {
  light: MolLight;
  rivets?: number; burst?: number; wave?: number; flood?: number; cool?: number; bend?: number; houseTilt?: number;
  brownHarbor?: number; hose?: number; door?: number; drip?: number; paint?: number; train?: number; wagon?: number;
};

export class MolWorld {
  root = new THREE.Group();
  anchors: Record<string, THREE.Vector3> = Object.fromEntries(Object.entries(ANCHORS).map(([k, v]) => [k, v.clone()]));
  grade: GradeParams = PRESETS.winter.grade;
  bloom = { ...PRESETS.winter.bloom };
  exposure = 1;
  charLight = { tint: [1, 1, 1] as [number, number, number], key: new THREE.Vector3(0, 1, 0) };
  preset: Preset = PRESETS.winter;
  /** surface height of the wave / flood at (x, z) for the current frame (0 when dry) */
  floodAt = (x: number, z: number) => this.wave.heightAt(x, z);

  private scene: THREE.Scene;
  private env: Record<string, THREE.Texture> = {};
  private sun: THREE.DirectionalLight; private hemi: THREE.HemisphereLight; private points: THREE.PointLight[] = [];
  private sky = skyDome(); private sea = harbourSea(SEA_Y, QUAY_Z);
  private town: Town; private street: Street; private tank: Tank; private wave: Wave; private el: El; private inter: Interiors; private boat: Fireboat;
  private mol = molassesMaterial();
  private wagon: THREE.Group; private smoke: THREE.InstancedMesh | null = null;
  constructor(kit: MolKit, gl: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.scene = scene;
    const pm = new THREE.PMREMGenerator(gl);
    for (const [k, h] of Object.entries(kit.hdr)) this.env[k] = pm.fromEquirectangular(h).texture;
    pm.dispose();
    scene.background = null;
    scene.fog = new THREE.Fog("#b2d2f6", 110, 760);
    this.sun = new THREE.DirectionalLight("#fff0dc", 3.5); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight("#8fbaff", "#6d6a74", 0.5);
    for (let i = 0; i < 8; i++) { const p = new THREE.PointLight("#ffc890", 0, 10, 2); p.visible = false; this.points.push(p); this.root.add(p); }
    this.root.add(this.sun, this.sun.target, this.hemi, this.sky.mesh, this.sea.mesh);
    this.town = new Town(kit); this.root.add(this.town.group);
    this.street = new Street(kit); this.root.add(this.street.group);
    this.tank = new Tank(kit, this.mol.mat); this.root.add(this.tank.group);
    this.wave = new Wave(kit, this.mol.mat); this.root.add(this.wave.group);
    this.el = new El(kit); this.root.add(this.el.group);
    this.inter = new Interiors(kit, this.mol.mat); this.root.add(this.inter.group);
    this.boat = new Fireboat(kit, ANCHORS.fireboat, 2.3, new THREE.Vector3(8, 1, QUAY_Z + 4)); this.root.add(this.boat.group, this.boat.spray);
    this.root.add(schooner(kit, new THREE.Vector3(62, SEA_Y + 0.2, QUAY_Z - 5), 0.02));
    this.root.add(schooner(kit, new THREE.Vector3(-55, SEA_Y + 0.2, QUAY_Z - 6), Math.PI - 0.03));
    // wagons: three parked + the one that gets swept
    this.wagon = makeWagon(kit, 1, "barrels"); this.root.add(this.wagon);
    for (const [x, z, yaw, s, l] of [[2.6, 31, Math.PI / 2, 2, "crates"], [-34, -1.4, 0, 3, "barrels"], [48, 2.0, Math.PI, 4, "empty"]] as const) {
      const w = makeWagon(kit, s, l); w.position.set(x, 0, z); w.rotation.y = yaw; this.root.add(w);
    }
    // a few more Poly Haven props round the tank lot and wharf
    this.root.add(cloneGlb(kit, "wooden_barrels_01", 12, 0, -14, 0.4, 0.8), cloneGlb(kit, "painted_wooden_bench", -12, 0.15, 5.3, Math.PI, 1),
      cloneGlb(kit, "lifebuoy", WHARF.x + 8.6, 0.6, QUAY_Z - 9.2, 0, 1), cloneGlb(kit, "wooden_crate_02", WHARF.x - 6, 0, QUAY_Z - 3, 0.3, 1));
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.userData.noShadow) (o as THREE.Mesh).castShadow = false; });
  }

  update(f: number, s: MolState, cam: THREE.PerspectiveCamera) {
    const P = PRESETS[s.light] ?? PRESETS.winter; this.preset = P;
    const t = f / 30;
    const interior = s.light === "interior";
    const night = s.light === "dusk" ? 1 : 0;
    // ---- light + sky + post params
    this.sky.apply(P); this.sea.apply(P);
    const fog = this.scene.fog as THREE.Fog; fog.color.set(P.fog); fog.near = P.fogNear; fog.far = P.fogFar;
    this.scene.environment = this.env[P.hdri]; this.scene.environmentIntensity = P.envI;
    const kd = keyDir(P);
    this.sun.color.set(P.keyCol); this.sun.intensity = P.keyI;
    this.hemi.color.set(P.hemiSky); this.hemi.groundColor.set(P.hemiGround); this.hemi.intensity = P.hemiI;
    this.grade = P.grade; this.bloom = { ...P.bloom }; this.exposure = P.exposure;
    this.charLight = { tint: P.charTint, key: kd.clone() };
    // ---- shadow frustum follows what the camera looks at (texel-snapped)
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    let focus: THREE.Vector3, half: number;
    if (cam.position.x > 400) { const c = cam.position.x < 550 ? 500 : cam.position.x < 650 ? 600 : 700; focus = new THREE.Vector3(c, 1, cam.position.z < 0 ? -2 : 0); half = 13; }
    else if (cam.position.y > 30) { focus = cam.position.clone().addScaledVector(dir, Math.min(120, cam.position.y / Math.max(0.2, -dir.y))); focus.y = 0; half = 95; }
    else { const d = dir.y < -0.05 ? Math.min(30, cam.position.y / -dir.y) : 22; focus = cam.position.clone().addScaledVector(dir, Math.max(10, Math.min(30, d))); focus.y = Math.min(focus.y, 4); half = 32; }
    const texel = (half * 2) / 2048, L = new THREE.Matrix4().lookAt(new THREE.Vector3(), kd.clone().negate(), new THREE.Vector3(0, 1, 0)), Li = L.clone().invert();
    const fl = focus.clone().applyMatrix4(Li); fl.x = Math.round(fl.x / texel) * texel; fl.y = Math.round(fl.y / texel) * texel; fl.applyMatrix4(L);
    this.sun.target.position.copy(fl); this.sun.position.copy(fl).addScaledVector(kd, 150);
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 320 }); this.sun.shadow.camera.updateProjectionMatrix();
    // ---- world parts
    const burst = s.burst ?? 0, wave = s.wave ?? 0, flood = s.flood ?? 0, cool = s.cool ?? 0;
    this.town.setLight(night, P.practical); this.town.setTilt(clamp(s.houseTilt ?? 0));
    this.street.setLight(P.snow, P.wet + (flood > 0 ? 0 : 0), P.practical, night);
    this.tank.update({ drip: s.drip ?? 0, rivets: s.rivets ?? 0, burst, wave, paint: s.paint ?? 0 });
    this.wave.update({ wave, flood, cool, burst });
    this.mol.u.uT.value = wave > 0 ? wave : t; this.mol.u.uCool.value = cool; this.mol.mat.specularIntensity = 1 - 0.55 * cool; this.mol.mat.specularColor.set("#ffc890").lerp(new THREE.Color("#d8b49a"), cool);
    this.el.update(s.train ?? 0.35, s.bend ?? 0, P.practical);
    this.inter.update(s.door ?? 0);
    this.sea.mat.uniforms.uT.value = t; this.sea.mat.uniforms.uBrown.value = s.brownHarbor ?? 0;
    this.boat.update(t, s.hose ?? 0, cam);
    this.boat.group.position.y = SEA_Y + 0.05 * Math.sin(t * 1.3); this.boat.group.rotation.z = 0.015 * Math.sin(t * 0.9);
    this.wagonPose(s.wagon ?? 0, wave);
    // ---- point lights: nearest practicals to the camera
    for (const p of this.points) p.visible = false;
    if (P.pointLights > 0) {
      type C = { p: THREE.Vector3; color: string; i: number; dist: number };
      let cand: C[] = interior ? this.inter.practicals : this.street.lamps.map((p) => ({ p: p.clone().add(new THREE.Vector3(0, 3.3, 0)), color: "#ffb870", i: 9 * P.practical, dist: 14 }));
      cand = cand.slice().sort((a, b) => a.p.distanceToSquared(cam.position) - b.p.distanceToSquared(cam.position)).slice(0, Math.min(8, P.pointLights));
      cand.forEach((c, i) => { const L = this.points[i]; L.visible = true; L.position.copy(c.p); L.color.set(c.color); L.intensity = c.i; L.distance = c.dist; L.decay = 1.6; });
    }
  }

  /** state.wagon 0..1: riding the flood from Commercial St down the wharf lane, off the quay into the harbour */
  private wagonPose(k: number, wave: number) {
    const a = ANCHORS.wagon, w = this.wagon;
    const path = new THREE.CatmullRomCurve3([a.clone(), new THREE.Vector3(25, 0, -16), new THREE.Vector3(23.5, 0, -30), new THREE.Vector3(21, 0, QUAY_Z + 1), new THREE.Vector3(17.5, SEA_Y, QUAY_Z - 8)]);
    const u = smooth(0, 1, k) * 0.999, p = path.getPoint(u), tg = path.getTangent(u);
    const fl = wave > 0 ? this.wave.heightAt(p.x, p.z) : 0;
    const off = p.z < QUAY_Z ? clamp((QUAY_Z - p.z) / 8) : 0;
    w.position.set(p.x, k > 0 ? Math.max(p.y, fl * 0.85 - 0.3) - off * 1.2 : 0, p.z);
    w.rotation.set(k > 0 ? 0.15 * Math.sin(k * 14) + off * 0.9 : 0, k > 0 ? Math.atan2(tg.x, tg.z) - Math.PI / 2 + Math.sin(k * 6) * 0.5 : 0, k > 0 ? 0.2 * Math.sin(k * 9) + off * 0.5 : 0);
  }
}
export { TANK };
