// STINK WORLD: public API (same shape as MolWorld). See README.md in this folder.
//   const kit = await preloadStinkWorld();               // under delayRender
//   const W = new StinkWorld(kit, gl, scene); scene.add(W.root);
//   W.update(frame, { light: "day", stink: 0.8 }, camera);  // every frame AFTER placing the camera; deterministic
//   post chain (NO ink pass on the world): LensBlur -> Bloom -> ToneMapping NEUTRAL -> GradeEffect(W.grade);
//   W.bloom {intensity, threshold}, W.exposure -> gl.toneMappingExposure; characters: W.charLight {tint, key}
import * as THREE from "three";
import { GradeParams } from "../../lighthouse/grade";
import { StinkKit, preloadStinkWorld } from "./assets";
import { PRESETS, StinkLight, Preset, keyDir } from "./presets";
import { skyDome } from "./sky";
import { makeMats, Mats } from "./mats";
import { River } from "./river";
import { Palace } from "./palace";
import { Banks } from "./banks";
import { Street } from "./street";
import { Interiors, Practical } from "./interiors";
import { Tunnel } from "./tunnel";
import { ANCHORS } from "./layout";
import { PalaceFire, Cellar } from "./fire";
import { Roof, Aura } from "./roof";
import type { FightState } from "./fightfx";

export { preloadStinkWorld, PRESETS, ANCHORS };
export type { StinkKit, StinkLight };
export type StinkState = {
  light: StinkLight;
  stink?: number;     // 0..1 bubbles + stink clouds (default .7; 0 when clean)
  clean?: boolean;    // cleaned-future river (default: light === "clean")
  sludge?: number;    // 0..1 outfall flow (default 1; 0 when clean)
  boat?: number;      // 0..1 rowing boat travel (+x, 60 m)
  privyDoor?: number; // 0..1 privy door swing
  door?: number;      // 0..1 chamber double doors open
  calendar?: number;  // calendar page (float; fractional part = page in flight). 0 = June 1858
  gavel?: number;     // 0..1 gavel raise (0..0.6), strike (0.75), settle
  murk?: number;      // 0..1 cloudiness of the water in the glass (default .4)
  steam?: number;     // 0..1 steam over the bleach tub (default 1)
  smoke?: number;     // 0..1 chimney smoke (default .8)
  fire?: number;      // 0..1 the palace burning (spreads from the Lords end, +x)
  old?: boolean;      // 1834 palace: no clock tower / Victoria Tower / spire (rise slides them up)
  rise?: number;      // 0..1 the new towers rising (with old)
  furnace?: number;   // 0..1 cellar furnace glow
  sticks?: number;    // 0..1 tally sticks left in the cellar
  nugget?: number;    // roof: 1 = the nugget is on the plate
  crack?: number; crackX?: number; crackZ?: number; // roof: ground cracks 0..1
  auras?: Aura[];     // roof: anime aura flames
  table?: number;     // roof: 0 hides the nugget table
} & FightState;
export type Set = "river" | "street" | "corridor" | "chamber" | "study" | "desk" | "tunnel" | "cellar" | "roof" | "school";
/** which set a camera position is in (by x band / height) */
export const setOf = (p: THREE.Vector3): Set => p.x > 1250 ? "school" : p.x > 1150 ? "roof" : p.x > 1050 ? "cellar" : p.x > 950 ? "tunnel" : p.x > 750 ? "desk" : p.x > 650 ? "study" : p.x > 550 ? "chamber" : p.x > 450 ? "corridor" : p.x < -125 && p.z < -36 ? "street" : "river";

export class StinkWorld {
  root = new THREE.Group();
  anchors: Record<string, THREE.Vector3> = Object.fromEntries(Object.entries(ANCHORS).map(([k, v]) => [k, v.clone()]));
  grade: GradeParams = PRESETS.day.grade;
  bloom = { ...PRESETS.day.bloom };
  exposure = 1;
  charLight = { tint: [1, 1, 1] as [number, number, number], key: new THREE.Vector3(0, 1, 0) };
  preset: Preset = PRESETS.day;
  calendar: Interiors["calendar"];
  private scene: THREE.Scene; private env: Record<string, THREE.Texture> = {};
  private sun: THREE.DirectionalLight; private hemi: THREE.HemisphereLight; private points: THREE.PointLight[] = [];
  private sky = skyDome(); private M: Mats;
  private river: River; private palace: Palace; private banks: Banks; private street: Street; private inter: Interiors; private tunnel: Tunnel; private fire = new PalaceFire(); private cellar: Cellar; private roof: Roof;
  constructor(kit: StinkKit, gl: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.scene = scene;
    const pm = new THREE.PMREMGenerator(gl);
    for (const [k, h] of Object.entries(kit.hdr)) this.env[k] = pm.fromEquirectangular(h).texture;
    pm.dispose();
    scene.background = null; scene.fog = new THREE.Fog("#b4b2d8", 90, 900);
    this.M = makeMats(kit);
    this.sun = new THREE.DirectionalLight("#ffd9a8", 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight("#8fa6e0", "#9a5040", 1);
    for (let i = 0; i < 8; i++) { const p = new THREE.PointLight("#ffc890", 0, 10, 2); p.visible = false; this.points.push(p); this.root.add(p); }
    this.root.add(this.sun, this.sun.target, this.hemi, this.sky.mesh);
    this.river = new River(kit); this.palace = new Palace(this.M); this.banks = new Banks(kit, this.M); this.street = new Street(kit, this.M);
    this.inter = new Interiors(kit, this.M); this.tunnel = new Tunnel(kit, this.M); this.cellar = new Cellar(this.M); this.roof = new Roof(this.M);
    this.root.add(this.fire.group, this.cellar.group, this.roof.group);
    this.root.add(this.river.group, this.palace.group, this.banks.group, this.street.group, this.inter.group, this.tunnel.group);
    this.calendar = this.inter.calendar;
  }

  update(f: number, s: StinkState, cam: THREE.PerspectiveCamera) {
    const P = PRESETS[s.light] ?? PRESETS.day; this.preset = P;
    const t = f / 30, clean = s.clean ?? s.light === "clean", set = setOf(cam.position), inside = set !== "river" && set !== "street";
    // ---- light, sky, fog, post params
    this.sky.apply(P); this.sky.mesh.position.copy(cam.position);
    const fog = this.scene.fog as THREE.Fog; fog.color.set(P.fog); fog.near = P.fogNear; fog.far = P.fogFar;
    this.scene.environment = this.env[P.hdri]; this.scene.environmentIntensity = P.envI;
    const kd = keyDir(P);
    this.sun.color.set(P.keyCol); this.sun.intensity = P.keyI;
    this.hemi.color.set(P.hemiSky); this.hemi.groundColor.set(P.hemiGround); this.hemi.intensity = P.hemiI;
    this.grade = P.grade; this.bloom = { ...P.bloom };
    this.exposure = P.exposure * ({ chamber: 1.22, tunnel: 1.08, desk: 0.94, study: 1.05 } as Record<string, number>)[set] || P.exposure;
    this.charLight = { tint: P.charTint, key: kd.clone() };
    const prac = P.practical; this.M.lampGlass.color.setRGB(0.9 + 1.6 * prac, 0.7 + 1.1 * prac, 0.45 + 0.5 * prac); this.M.winGlow.color.setRGB(1.5 + 0.5 * prac, 0.72 + 0.3 * prac, 0.28 + 0.1 * prac);
    // ---- shadow frustum follows what the camera looks at (texel snapped)
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    let focus: THREE.Vector3, half: number;
    if (set === "roof") { focus = cam.position.clone().addScaledVector(dir, 5); focus.y = Math.min(focus.y, 1); half = 14; }
    else if (inside) { const d = Math.min(8, Math.max(2, set === "chamber" ? 9 : 4)); focus = cam.position.clone().addScaledVector(dir, d); half = set === "chamber" ? 17 : set === "tunnel" ? 16 : set === "desk" ? 4 : 9; }
    else if (cam.position.y > 30) { focus = cam.position.clone().addScaledVector(dir, Math.min(220, cam.position.y / Math.max(0.15, -dir.y))); focus.y = 0; half = 120; }
    else { const d = dir.y < -0.05 ? Math.min(30, cam.position.y / -dir.y) : 24; focus = cam.position.clone().addScaledVector(dir, Math.max(8, Math.min(30, d))); focus.y = Math.min(focus.y, 6); half = 36; }
    const texel = (half * 2) / 2048, L = new THREE.Matrix4().lookAt(new THREE.Vector3(), kd.clone().negate(), new THREE.Vector3(0, 1, 0)), Li = L.clone().invert();
    const fl = focus.clone().applyMatrix4(Li); fl.x = Math.round(fl.x / texel) * texel; fl.y = Math.round(fl.y / texel) * texel; fl.applyMatrix4(L);
    this.sun.target.position.copy(fl); this.sun.position.copy(fl).addScaledVector(kd, 200);
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 420 }); this.sun.shadow.camera.updateProjectionMatrix();
    // ---- parts (only the active set's moving bits are updated)
    const stink = clean ? 0 : (s.stink ?? 0.7);
    const outside = !inside;
    this.river.group.visible = this.palace.group.visible = this.banks.group.visible = this.street.group.visible = outside;
    const nug = set === "roof" || set === "school";
    this.inter.group.visible = inside && set !== "tunnel" && set !== "cellar" && !nug; this.roof.group.visible = nug; this.tunnel.group.visible = set === "tunnel"; this.cellar.group.visible = set === "cellar";
    this.fire.group.visible = outside;
    if (outside) {
      this.river.update(t, { stink, clean, boat: s.boat ?? 0, sludge: clean ? 0 : (s.sludge ?? 1) }, cam, kd, new THREE.Color(P.skyHor).lerp(new THREE.Color(P.skyMid), clean ? 0.75 : 0.35), new THREE.Color(P.keyCol));
      this.palace.update(t); this.palace.setEra(!!s.old, s.rise ?? 0); this.fire.update(t, cam, s.fire ?? 0); this.banks.update(t, clean, cam, s.smoke ?? 0.8); this.street.update(t, s.privyDoor ?? 0);
    } else if (set === "tunnel") this.tunnel.update(t);
    else if (nug) this.roof.update(t, cam, s, set === "school", f);
    else if (set === "cellar") this.cellar.update(t, cam, s.furnace ?? 0.5, s.sticks ?? 1);
    else this.inter.update(t, { gavel: s.gavel ?? 0, murk: s.murk ?? 0.4, calendar: s.calendar ?? 0, door: s.door ?? 0, steam: s.steam ?? 1 }, cam, P.shaft);
    // ---- point lights: nearest practicals to the camera
    for (const p of this.points) p.visible = false;
    if (P.pointLights > 0) {
      let cand: Practical[] = set === "school" ? this.roof.practicals : set === "cellar" ? this.cellar.practicals : outside && (s.fire ?? 0) > 0.05 ? this.fire.lights.map((p, i) => ({ p, color: "#ff8a40", i: 60 * (s.fire ?? 0) * (1 + 0.15 * Math.sin(t * 9 + i)), dist: 120 })) : set === "tunnel" ? this.tunnel.practicals : inside ? this.inter.practicals
        : [...this.street.practicals, ...this.banks.practicals].map((p) => ({ p, color: "#ffb870", i: 6 * P.practical, dist: 12 }));
      cand = cand.slice().sort((a, b) => a.p.distanceToSquared(cam.position) - b.p.distanceToSquared(cam.position)).slice(0, Math.min(8, P.pointLights));
      cand.forEach((c, i) => { const Lp = this.points[i]; Lp.visible = true; Lp.position.copy(c.p); Lp.color.set(c.color); Lp.intensity = c.i * P.practical; Lp.distance = c.dist; Lp.decay = 1.5; });
    }
  }
}
