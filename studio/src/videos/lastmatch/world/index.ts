// WORLD: public API of the Last Match world (full/CONTRACT.md). One world, three light presets, deterministic per frame.
import * as THREE from "three";
import { GradeParams } from "../../lighthouse/grade";
import { preloadWorld, WorldKit } from "./assets";
import { Boats } from "./boats";
import { Crane } from "./crane";
import { DECK, Harbour, LAMPS, POINT, STACKS } from "./harbour";
import { LAMP_Y, Lighthouse, R0, T1 } from "./lighthouse";
import { keyDir, LightName, Preset, PRESETS } from "./presets";
import { Rain } from "./rain";
import { Sea } from "./sea";
import { Sky } from "./sky";
import { buildTerrain, CRANE, GRAVES, H, LANDING, TOWER } from "./terrain";
import { Practical, Town } from "./town";
import { buildNature } from "./nature";

export { preloadWorld, PRESETS, H as groundHeight };
export type { WorldKit, LightName };
export type WorldState = {
  light: LightName;
  lightning: number;
  towerStage: "none" | "frame" | "done";
  lamp: number;
  beamYaw: number;
  craneSwing: number;
  cableSnapped: number;
  rain: number;
  boats: number;
  rowboat: { x: number; z: number; yaw: number; oar: number } | null;
  inside?: boolean;
};

const NPL = 8; // real point lights; every other practical is emissive + bloom
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export class World {
  root = new THREE.Group();
  anchors: Record<string, THREE.Vector3>;
  grade: GradeParams = PRESETS.day.grade;
  bloom = { ...PRESETS.day.bloom };
  exposure = 1;
  charLight: { tint: [number, number, number]; key: THREE.Vector3 } = { tint: [1, 1, 1], key: V(0, 1, 0) };
  private gl: THREE.WebGLRenderer; private scene: THREE.Scene; private kit: WorldKit;
  private sky: Sky; private sea: Sea; private town: Town; private harbour: Harbour; private tower: Lighthouse; private crane: Crane; private boats: Boats; private rain: Rain;
  private key: THREE.DirectionalLight; private hemi: THREE.HemisphereLight; private pls: THREE.PointLight[] = [];
  private envs: Partial<Record<LightName, THREE.Texture>> = {};
  private cur: LightName | null = null; private P: Preset = PRESETS.day;
  private practicals: Practical[] = [];
  private keyCol = new THREE.Color();
  /** perf / debug switches (sandbox only) */
  dbg: { noPL?: boolean; noShadow?: boolean; noSea?: boolean; noGrass?: boolean; noHeavy?: boolean; noFoam?: boolean } = {};

  constructor(kit: WorldKit, gl: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.kit = kit; this.gl = gl; this.scene = scene;
    const R = this.root; R.name = "lastmatch_world";
    this.sky = new Sky(R);
    buildTerrain(kit, R);
    buildNature(kit, R);
    const land = STACKS.map((s) => ({ x: s.x, z: s.z, r: s.r * 1.05 }));
    for (let z = -1; z > -19; z -= 2) land.push({ x: 0, z, r: 1.4 });
    this.sea = new Sea(R, land);
    this.town = new Town(kit); R.add(this.town.group);
    this.harbour = new Harbour(kit); R.add(this.harbour.group);
    this.tower = new Lighthouse(kit); R.add(this.tower.group);
    this.crane = new Crane(kit); R.add(this.crane.group);
    this.boats = new Boats(kit); R.add(this.boats.group);
    this.rain = new Rain(R);
    this.practicals = [...this.harbour.practicals, ...this.town.practicals, ...this.tower.practicals, ...this.crane.practicals, ...this.boats.practicals];
    // lights
    this.key = new THREE.DirectionalLight("#ffffff", 3); this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.03;
    Object.assign(this.key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 });
    R.add(this.key, this.key.target);
    this.hemi = new THREE.HemisphereLight("#ffffff", "#444444", 0.5); R.add(this.hemi);
    for (let i = 0; i < NPL; i++) { const p = new THREE.PointLight("#ffa050", 0, 12, 2); p.castShadow = false; this.pls.push(p); R.add(p); }
    scene.fog = new THREE.Fog("#ffffff", 100, 900);
    const a: Record<string, THREE.Vector3> = {
      quayCentre: V(-8, DECK, 7), pierFoot: V(0, DECK, -0.6), pierEnd: V(0, DECK, -18.5), signTable: V(5, DECK, 5), netCorner: V(-8, DECK, 4),
      lampPost1: V(LAMPS[0][0], DECK, LAMPS[0][1]), lampPost2: V(LAMPS[1][0], DECK, LAMPS[1][1]), lampPost3: V(LAMPS[2][0], DECK, LAMPS[2][1]),
      craneBase: V(CRANE.x, CRANE.y, CRANE.z), craneHook: V(CRANE.x, CRANE.y + 15, CRANE.z),
      towerBase: V(TOWER.x, TOWER.y, TOWER.z), towerDoor: V(TOWER.x, TOWER.y, TOWER.z + R0 + 0.25),
      stairBottom: V(TOWER.x, TOWER.y + 0.06, TOWER.z), stairTop: V(TOWER.x, T1 - 0.4, TOWER.z),
      lanternRoom: V(TOWER.x + 0.53, T1, TOWER.z + 0.62), lampCentre: V(TOWER.x, LAMP_Y, TOWER.z),
      gallery: V(TOWER.x + 0.54 * 3.45, T1, TOWER.z + 0.84 * 3.45),
      graves: V(GRAVES.x, H(GRAVES.x, GRAVES.z), GRAVES.z), pointRocks: V(POINT.x, 0, POINT.z), landing: V(LANDING.x, LANDING.y, LANDING.z),
      boat1: V(0, 0, 0), boat2: V(0, 0, 0), boat3: V(0, 0, 0), rowboat: V(2, 0, -21.5), townLights: V(0, 9, 36),
    };
    this.anchors = a;
    this.update(0, { light: "day", lightning: 0, towerStage: "frame", lamp: 0, beamYaw: 0, craneSwing: 0, cableSnapped: 0, rain: 0, boats: 0, rowboat: null }, new THREE.PerspectiveCamera());
  }

  private env(l: LightName) {
    if (!this.envs[l]) {
      const pm = new THREE.PMREMGenerator(this.gl);
      this.envs[l] = pm.fromEquirectangular(this.kit.hdr[l]).texture; pm.dispose();
    }
    return this.envs[l]!;
  }

  private applyPreset(l: LightName) {
    const p = PRESETS[l]; this.P = p; this.cur = l;
    const kd = keyDir(p);
    this.keyCol.set(p.keyCol);
    this.sky.set(p, kd);
    this.sea.set(p, kd, this.keyCol.clone().multiplyScalar(l === "day" ? 1.2 : 1.6), l === "storm" ? 0.45 : 1);
    const fog = this.scene.fog as THREE.Fog; fog.color.set(p.fog); fog.near = p.fogNear; fog.far = p.fogFar;
    this.scene.background = null; this.scene.environment = this.env(l); this.scene.environmentIntensity = p.envI;
    this.hemi.color.set(p.hemiSky); this.hemi.groundColor.set(p.hemiGround);
    this.grade = p.grade; this.bloom = { ...p.bloom }; this.exposure = p.exposure;
    this.charLight = { tint: [...p.charTint] as [number, number, number], key: kd.clone() };
  }

  update(f: number, s: WorldState, cam: THREE.PerspectiveCamera) {
    if (s.light !== this.cur) this.applyPreset(s.light);
    const p = this.P, night = p.windowsOn, fl = s.light === "storm" ? Math.max(0, Math.min(1, s.lightning)) : 0, inside = !!s.inside;
    cam.updateMatrixWorld();
    // key light follows the view (shadow frustum centred ~22 m ahead of the camera, on the ground)
    const kd = keyDir(p), fw = new THREE.Vector3(); cam.getWorldDirection(fw);
    const tgt = cam.position.clone().add(fw.clone().multiplyScalar(inside ? 2 : 22)); tgt.y = Math.min(tgt.y, cam.position.y);
    this.key.target.position.copy(tgt); this.key.position.copy(tgt).add(kd.clone().multiplyScalar(120));
    this.key.color.copy(this.keyCol).lerp(new THREE.Color("#dfe6ff"), fl);
    this.key.intensity = p.keyI * (1 + 3.5 * fl);
    this.hemi.intensity = p.hemiI * (1 + 2.5 * fl);
    this.scene.environmentIntensity = p.envI * (1 + 3 * fl);
    // stages and props
    this.tower.update(s.towerStage, s.lamp, s.beamYaw, cam, s.light === "storm" ? 1 : s.light === "dawn" ? 0.35 : 0.06, inside, night);
    this.crane.update(f, s.towerStage, s.craneSwing, s.cableSnapped, night, cam);
    this.town.setNight(night, new THREE.Color(p.seaSky));
    this.harbour.update(p.practical);
    const lantern = s.light === "day" ? 0 : s.light === "storm" ? 1 : 1 - 0.6 * Math.min(1, s.boats);
    this.boats.update(f, s.boats, s.rowboat, p.swell, p.chop, Math.max(night, 0.6 * (s.light === "dawn" ? 1 : 0)), lantern);
    this.sky.update(f, cam, fl);
    this.sea.update(f, cam, fl);
    this.rain.update(f, cam, inside ? 0 : s.rain, fl);
    // practical lights: the NPL strongest near the camera get a real PointLight
    const lampP = this.tower.practicals.find((q) => q.kind === "lamproom")!; lampP.i = s.towerStage === "done" ? 40 * s.lamp : 0;
    const pr = p.practical;
    const scored = this.practicals.map((q) => {
      let i = q.i;
      if (q.kind === "shaft") i = inside ? q.i * 1.4 : 0;
      else if (q.kind === "boat") i = q.i * (s.light === "day" ? 0 : 1);
      else if (q.kind !== "lamproom") i *= pr;
      if ((q.kind === "door" || q.kind === "shaft") && q.p.distanceTo(this.anchors.towerBase) < 30 && s.towerStage !== "done") i = 0;
      const d = q.p.distanceTo(cam.position);
      return { q, i, sc: i > 0 ? i / (1 + (d / (q.dist * 2.5)) ** 2) : 0 };
    }).filter((x) => x.sc > 0).sort((x, y) => y.sc - x.sc).slice(0, NPL);
    this.pls.forEach((L, k) => {
      const x = scored[k];
      if (!x) { L.intensity = 0; return; }
      L.position.copy(x.q.p); L.color.copy(x.q.color); L.distance = x.q.dist * 1.6; L.decay = 1.6; L.intensity = x.i * 2.2;
    });
    if (this.dbg.noPL) this.pls.forEach((L) => (L.visible = false));
    if (this.dbg.noShadow) this.key.castShadow = false;
    if (this.dbg.noSea) this.sea.mesh.visible = false;
    this.sea.mat.uniforms.uFoamK.value = this.dbg.noFoam ? 0 : 1;
    if (this.dbg.noHeavy) this.harbour.heavy.forEach((o) => (o.visible = false));
    // anchors that move
    this.anchors.craneHook.copy(this.crane.hookWorld);
    for (let k = 0; k < 3; k++) { const b = this.boats.fishing[k].g.position; this.anchors[`boat${k + 1}`].copy(b); }
    this.anchors.rowboat.copy(this.boats.row.g.position);
  }
}
