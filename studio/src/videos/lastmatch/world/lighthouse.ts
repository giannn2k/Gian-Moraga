// WORLD: the NEW lighthouse on the headland, three stages:
//   "none"  - nothing (bare headland, the winter before),
//   "frame" - stone tower to ~60 % (raw stone, ragged top course) in timber scaffolding with plank walkways and ladders,
//   "done"  - 22 m white tower with red bands, door with a lamp, slit windows, corbelled gallery + railing, black lantern
//             room with glazing and mullions, roof with ventilator ball / vane, the big Fresnel lamp and its beam.
// The interior is real geometry: a hollow spiral stair (centre kept clear for the camera), wall sconces, the lantern
// room floor, lens on its pedestal.
import * as THREE from "three";
import { NOINK } from "../../lighthouse/ink";
import { WorldKit } from "./assets";
import { painted, textured, vflat } from "./mats";
import { towerStone } from "./tex";
import { TOWER } from "./terrain";
import { Practical } from "./town";
import { rngOf, shadowAll } from "./util";

export const T0 = TOWER.y, T1 = 30, R0 = 3.4, R1 = 2.5, WALL = 0.5;
export const LAMP_Y = 31.2, ROOM_R = 2.9, DECK_R = 4.1, RAIL_R = 3.95;
export const rOut = (y: number) => R0 + ((R1 - R0) * (y - T0)) / (T1 - T0);
const FRAME_TOP = T0 + 13.2;
const DOOR_DIR = new THREE.Vector3(0, 0, 1); // door faces +z (the town / crane side)
const IRON = "#17191f";

export class Lighthouse {
  group = new THREE.Group(); frame = new THREE.Group(); done = new THREE.Group(); interior = new THREE.Group();
  beam: THREE.Group; beamMat: THREE.ShaderMaterial; flare: THREE.Mesh; flareMat: THREE.ShaderMaterial;
  lensMat: THREE.MeshStandardMaterial; flameMat: THREE.MeshBasicMaterial; sconceMat: THREE.MeshBasicMaterial; doorLampMat: THREE.MeshBasicMaterial;
  winMat: THREE.MeshBasicMaterial; glassMat: THREE.MeshBasicMaterial;
  practicals: Practical[] = [];
  constructor(kit: WorldKit) {
    this.group.position.set(TOWER.x, 0, TOWER.z);
    this.group.add(this.frame, this.done);
    const stoneP = towerStone(true), stoneR = towerStone(false);
    for (const t of [stoneP.map, stoneP.nor, stoneR.map, stoneR.nor]) t.repeat.set(2, 1);
    const paintedM = new THREE.MeshStandardMaterial({ map: stoneP.map, normalMap: stoneP.nor, roughness: 0.75 });
    const rawM = new THREE.MeshStandardMaterial({ map: stoneR.map, normalMap: stoneR.nor, roughness: 0.9 });
    const plaster = textured(kit, "painted_plaster_wall", { color: "#f3efe6" });
    const rock = textured(kit, "rock_wall_08", { color: "#d8d2c8" });
    const iron = vflat({ color: IRON, roughness: 0.45, metalness: 0.55, vertexColors: false });
    const wood = painted(kit, "weathered_planks", { gain: 2.2, base: 0.25 });
    const woodRaw = textured(kit, "wood_planks_dirt", { color: "#e8d2b0" });
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a24a", metalness: 0.9, roughness: 0.3 });
    this.winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.025, 0.04) });
    this.sconceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.5) });
    this.doorLampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.5) });

    // ---------- shared base apron (both built stages) ----------
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(R0 + 0.9, R0 + 1.3, 1.6, 40), rock); apron.position.y = T0 - 0.55;
    uvCyl(apron.geometry, R0 + 1.1, 1.6, 2.5);
    this.frame.add(apron.clone()); this.done.add(apron);

    // ---------- DONE: shell ----------
    const H = T1 - T0;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(R1, R0, H, 64, 6, true), paintedM); shell.position.y = T0 + H / 2; this.done.add(shell);
    const plasterB = plaster.clone(); plasterB.side = THREE.BackSide;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(R1 - WALL, R0 - WALL, H, 48, 4, true), plasterB);
    uvCyl(inner.geometry, R0 - WALL, H, 2.4); inner.position.y = T0 + H / 2; this.interior.add(inner);
    // plinth course + string course under the corbel
    const ring = (r0: number, r1: number, h: number, y: number, m: THREE.Material, seg = 48) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); c.position.y = y; return c; };
    this.done.add(ring(R0 + 0.12, R0 + 0.06, 0.5, T0 + 0.25, rock));
    // corbel flare + deck
    const corbel = new THREE.Mesh(new THREE.CylinderGeometry(DECK_R - 0.15, R1 + 0.02, 1.3, 48, 1, true), paintedM); corbel.position.y = T1 - 0.25 - 0.65; this.done.add(corbel);
    this.done.add(ring(DECK_R, DECK_R, 0.28, T1 - 0.14, rock));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.0, 0.5), rock); b.position.set(Math.cos(a) * (R1 + 0.55), T1 - 0.9, Math.sin(a) * (R1 + 0.55)); b.rotation.y = -a; b.rotation.z = 0.5; this.done.add(b); }
    // door (faces +z), surround, step, lamp above
    const dz = R0 + 0.02;
    const surround = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.75, 0.4), rock); surround.position.set(0, T0 + 1.37, dz - 0.05); this.done.add(surround);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, 0.12), wood); door.position.set(0, T0 + 1.13, dz + 0.17); tintGeom(door.geometry, "#2f5f3a"); this.done.add(door);
    for (const y of [0.5, 1.7]) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.04), iron); s.position.set(0, T0 + y, dz + 0.25); this.done.add(s); }
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 1.1), rock); step.position.set(0, T0 + 0.05, dz + 0.55); this.done.add(step);
    const dl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), this.doorLampMat); dl.position.set(0, T0 + 3.05, dz + 0.42); this.done.add(dl);
    const dlb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), iron); dlb.position.set(0, T0 + 3.25, dz + 0.22); this.done.add(dlb);
    const dlc = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), iron); dlc.position.set(0, T0 + 3.27, dz + 0.42); this.done.add(dlc);
    this.practicals.push({ p: new THREE.Vector3(TOWER.x, T0 + 3.0, TOWER.z + dz + 0.6), color: new THREE.Color("#ff9c48"), i: 6, dist: 9, kind: "door" });
    // slit windows (outer dark panes + frames; inner bright moonlit panes)
    const wins: [number, number][] = [[12.5, 0.4], [16.5, 2.6], [20.5, 4.4], [24.5, 0.9], [27.5, 3.3]];
    for (const [y, a] of wins) {
      const r = rOut(y), dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.25), rock); f.position.copy(dir.clone().multiplyScalar(r)).setY(y); f.lookAt(dir.clone().multiplyScalar(r * 3).setY(y)); this.done.add(f);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.05), this.winMat); g.position.copy(dir.clone().multiplyScalar(r + 0.13)).setY(y); g.lookAt(dir.clone().multiplyScalar(r * 3).setY(y)); this.done.add(g);
      const gi = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.45, 0.85) })); gi.position.copy(dir.clone().multiplyScalar(r - WALL - 0.02)).setY(y); gi.lookAt(new THREE.Vector3(0, y, 0)); this.interior.add(gi);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.4), rock); sill.position.copy(dir.clone().multiplyScalar(r - WALL - 0.1)).setY(y - 0.57); sill.lookAt(new THREE.Vector3(0, y - 0.57, 0)); this.interior.add(sill);
    }
    // ---------- interior: floor, hollow spiral stair, rail, sconces, ceiling ----------
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R0 - WALL + 0.02, 40), rock); floor.rotation.x = -Math.PI / 2; floor.position.y = T0 + 0.06; uvFlat(floor.geometry, 1.5); this.interior.add(floor);
    const STEPS = 104, RISE = (T1 - 0.45 - T0) / STEPS, DA = (Math.PI * 2) / 19, CORE = 1.05;
    const stepG = new THREE.BoxGeometry(1, 0.14, 1); stepG.translate(0.5, -0.07, 0);
    const steps = new THREE.InstancedMesh(stepG, textured(kit, "rock_wall_08", { color: "#cfc6b8" }), STEPS);
    const balG = new THREE.CylinderGeometry(0.018, 0.018, 0.95, 5); balG.translate(0, 0.475, 0);
    const bals = new THREE.InstancedMesh(balG, iron, STEPS);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), railPts: THREE.Vector3[] = [];
    for (let i = 0; i < STEPS; i++) {
      const y = T0 + 0.2 + i * RISE, a = i * DA + 0.6, rin = rOut(y) - WALL + 0.05, len = rin - CORE;
      const tw = DA * (CORE + rin) * 0.5 * 1.08;
      q.setFromEuler(new THREE.Euler(0, -a, 0)); m.compose(new THREE.Vector3(Math.cos(a) * CORE, y, Math.sin(a) * CORE), q, new THREE.Vector3(len, 1, tw));
      steps.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(Math.cos(a) * (CORE + 0.08), y, Math.sin(a) * (CORE + 0.08)), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); bals.setMatrixAt(i, m);
      railPts.push(new THREE.Vector3(Math.cos(a) * (CORE + 0.08), y + 0.95, Math.sin(a) * (CORE + 0.08)));
    }
    steps.castShadow = steps.receiveShadow = true; this.interior.add(steps, bals);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 400, 0.035, 6), brass); this.interior.add(rail);
    // step nosings (thin dark edge strip per step for a drawn look)
    for (let k = 0; k < 4; k++) {
      const y = T0 + 3.5 + k * 5.2, a = k * 1.7 + 0.3, r = rOut(y) - WALL - 0.12;
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.3), iron); br.position.set(Math.cos(a) * r, y, Math.sin(a) * r); br.lookAt(0, y, 0); this.interior.add(br);
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), this.sconceMat); s.position.set(Math.cos(a) * (r - 0.18), y - 0.05, Math.sin(a) * (r - 0.18)); this.interior.add(s);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 6), iron); cap.position.set(Math.cos(a) * (r - 0.18), y + 0.12, Math.sin(a) * (r - 0.18)); this.interior.add(cap);
      this.practicals.push({ p: new THREE.Vector3(TOWER.x + Math.cos(a) * (r - 0.35), y, TOWER.z + Math.sin(a) * (r - 0.35)), color: new THREE.Color("#ffa45a"), i: 3.5, dist: 7, kind: "shaft" });
    }
    // ceiling of the shaft (underside of the lantern room floor) with a hatch
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(R1 - WALL + 0.02, 40), woodRaw); ceil.rotation.x = Math.PI / 2; ceil.position.y = T1 - 0.3; uvFlat(ceil.geometry, 1.2); this.interior.add(ceil);
    for (let i = -2; i <= 2; i++) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 2 * (R1 - WALL)), woodRaw); j.position.set(i * 0.75, T1 - 0.42, 0); this.interior.add(j); }
    const hatch = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.07, 0.14) })); hatch.rotation.x = Math.PI / 2; hatch.position.set(Math.cos(0.6 + STEPS * DA) * 1.4, T1 - 0.31, Math.sin(0.6 + STEPS * DA) * 1.4); this.interior.add(hatch);
    this.done.add(this.interior);

    // ---------- gallery: railing ----------
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1.05, 0.06), iron, 40);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; m.compose(new THREE.Vector3(Math.cos(a) * RAIL_R, T1 + 0.52, Math.sin(a) * RAIL_R), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); posts.setMatrixAt(i, m); }
    this.done.add(posts);
    for (const y of [T1 + 1.05, T1 + 0.55, T1 + 0.12]) { const t = new THREE.Mesh(new THREE.TorusGeometry(RAIL_R, y > T1 + 1 ? 0.045 : 0.025, 6, 96), iron); t.rotation.x = Math.PI / 2; t.position.y = y; this.done.add(t); }
    // ---------- lantern room ----------
    const ironD = iron.clone(); ironD.side = THREE.DoubleSide;
    const parapet = new THREE.Mesh(new THREE.CylinderGeometry(ROOM_R, ROOM_R, 0.9, 32, 1, true), ironD); parapet.position.y = T1 + 0.45; this.done.add(parapet);
    const GL0 = T1 + 0.9, GL1 = T1 + 3.3;
    const mull = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, GL1 - GL0, 0.12), iron, 12);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; q.setFromEuler(new THREE.Euler(0, -a, 0)); m.compose(new THREE.Vector3(Math.cos(a) * ROOM_R, (GL0 + GL1) / 2, Math.sin(a) * ROOM_R), q, new THREE.Vector3(1, 1, 1)); mull.setMatrixAt(i, m); }
    this.done.add(mull);
    for (const y of [GL0, GL0 + 0.8, GL0 + 1.6, GL1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(ROOM_R, 0.05, 5, 12), iron); t.rotation.x = Math.PI / 2; t.rotation.z = Math.PI / 12; t.position.y = y; this.done.add(t); }
    this.glassMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.65, 0.85), transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(ROOM_R - 0.01, ROOM_R - 0.01, GL1 - GL0, 12, 1, true), this.glassMat); glass.position.y = (GL0 + GL1) / 2; glass.layers.set(NOINK); this.done.add(glass);
    const corn = new THREE.Mesh(new THREE.CylinderGeometry(ROOM_R + 0.22, ROOM_R + 0.05, 0.3, 32), iron); corn.position.y = GL1 + 0.15; this.done.add(corn);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(ROOM_R + 0.25, 1.9, 32, 1, true), ironD); roof.position.y = GL1 + 0.3 + 0.95; this.done.add(roof);
    const vent = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), iron); vent.position.y = GL1 + 2.35; this.done.add(vent);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), iron); rod.position.y = GL1 + 3.1; this.done.add(rod);
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.02), brass); vane.position.y = GL1 + 3.4; vane.rotation.y = 0.7; this.done.add(vane);
    // room floor (grating look) - inside the parapet
    const rf = new THREE.Mesh(new THREE.CircleGeometry(ROOM_R - 0.02, 40), textured(kit, "wood_planks_dirt", { color: "#b8a890" })); rf.rotation.x = -Math.PI / 2; rf.position.y = T1 + 0.005; uvFlat(rf.geometry, 1.5); this.done.add(rf);
    // ---------- the lamp: pedestal + brass frame + glass prism rings + flame ----------
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, LAMP_Y - T1 - 0.75, 12), iron); ped.position.y = T1 + (LAMP_Y - T1 - 0.75) / 2; this.done.add(ped);
    const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.18, 24), brass); pedTop.position.y = LAMP_Y - 0.78; this.done.add(pedTop);
    this.lensMat = new THREE.MeshStandardMaterial({ color: "#d8f0f4", metalness: 0.2, roughness: 0.08, emissive: new THREE.Color(1, 0.62, 0.28), emissiveIntensity: 0, envMapIntensity: 1.6 });
    for (let i = 0; i < 13; i++) {
      const t = (i - 6) / 6, y = LAMP_Y + t * 0.68, rr = 0.48 - Math.abs(t) ** 2 * 0.2;
      const tor = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.03 + 0.015 * (1 - Math.abs(t)), 6, 32), this.lensMat); tor.rotation.x = Math.PI / 2; tor.position.y = y; this.done.add(tor);
    }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.5, 0.035), brass); b.position.set(Math.cos(a) * 0.62, LAMP_Y, Math.sin(a) * 0.62); this.done.add(b); }
    for (const y of [LAMP_Y - 0.74, LAMP_Y + 0.74]) { const t = new THREE.Mesh(new THREE.TorusGeometry(y > LAMP_Y ? 0.34 : 0.5, 0.04, 6, 32), brass); t.rotation.x = Math.PI / 2; t.position.y = y; this.done.add(t); }
    const capL = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.3, 16), brass); capL.position.y = LAMP_Y + 0.9; this.done.add(capL);
    this.flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.15, 0.1) });
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), this.flameMat); flame.scale.y = 1.5; flame.position.y = LAMP_Y; this.done.add(flame);
    // beam: two opposing soft cones (additive, NOINK)
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { k: { value: 0 }, col: { value: new THREE.Color(1.0, 0.78, 0.45) } },
      vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float k; uniform vec3 col; varying float vY; varying vec3 vN; varying vec3 vV;
        void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = pow(vY, 1.8) * edge * k; gl_FragColor = vec4(col * a, a); }`,
    });
    this.beam = new THREE.Group(); this.beam.position.y = LAMP_Y;
    for (const s of [1, -1]) {
      const bg = new THREE.CylinderGeometry(0.55, 16, 240, 40, 1, true); bg.translate(0, -120, 0); bg.rotateZ(s * Math.PI / 2);
      const bm = new THREE.Mesh(bg, this.beamMat); bm.layers.set(NOINK); bm.frustumCulled = false; this.beam.add(bm);
    }
    this.done.add(this.beam);
    this.flareMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false, uniforms: { k: { value: 0 }, s: { value: 1 } },
      vertexShader: `uniform float s; varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform float k; varying vec2 vUv; void main(){ float r = length(vUv); float a = (exp(-r * 6.0) * 1.6 + exp(-r * 2.2) * 0.35 + exp(-abs(vUv.y) * 40.0) * exp(-abs(vUv.x) * 1.5) * 0.5) * k; gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * a, a); }`,
    });
    this.flare = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), this.flareMat); this.flare.position.y = LAMP_Y; this.flare.layers.set(NOINK); this.flare.frustumCulled = false; this.flare.renderOrder = 5; this.done.add(this.flare);
    this.practicals.push({ p: new THREE.Vector3(TOWER.x, LAMP_Y, TOWER.z), color: new THREE.Color("#ffb060"), i: 0, dist: 40, kind: "lamproom" });

    // ---------- FRAME stage ----------
    const fh = FRAME_TOP - T0, rTop = rOut(FRAME_TOP);
    const fshell = new THREE.Mesh(new THREE.CylinderGeometry(rTop, R0, fh, 64, 3, true), rawM); fshell.position.y = T0 + fh / 2;
    const fuv = fshell.geometry.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < fuv.count; i++) fuv.setY(i, fuv.getY(i) * (fh / H));
    this.frame.add(fshell);
    const rawB = rawM.clone(); rawB.side = THREE.BackSide;
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(rTop - WALL, R0 - WALL, fh, 40, 1, true), rawB); fin.position.y = T0 + fh / 2; this.frame.add(fin);
    const topRing = new THREE.Mesh(new THREE.RingGeometry(rTop - WALL, rTop, 48), rawM); topRing.rotation.x = -Math.PI / 2; topRing.position.y = FRAME_TOP; this.frame.add(topRing);
    // ragged top course of blocks
    const r = rngOf(77), blk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.42, 0.5), rawM, 60); let nb = 0;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2; if (r() < 0.3 && i > 4) continue;
      const layers = 1 + (Math.sin(a * 1.0 + 0.3) > -0.1 ? 1 : 0) + (r() < 0.25 ? 1 : 0);
      for (let l = 0; l < layers && nb < 60; l++) {
        q.setFromEuler(new THREE.Euler(0, -a + Math.PI / 2 + (l % 2) * 0.06, 0));
        m.compose(new THREE.Vector3(Math.cos(a) * (rTop - WALL / 2), FRAME_TOP + 0.21 + l * 0.42, Math.sin(a) * (rTop - WALL / 2)), q, new THREE.Vector3(1, 1, 1)); blk.setMatrixAt(nb++, m);
      }
    }
    blk.count = nb; this.frame.add(blk);
    // scaffolding: standards, ledgers, braces (one instanced unit box), plank walkways, ladders
    const SR = R0 + 1.3, NP = 14, LV = [10, 12, 14, 16, 18, 20, 22];
    const beams: THREE.Matrix4[] = [];
    const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, t = 0.11) => {
      const d = b.clone().sub(a), L = d.length(), mid = a.clone().add(b).multiplyScalar(0.5);
      const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      beams.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(t, L, t)));
    };
    const P = (i: number, y: number) => { const a = (i / NP) * Math.PI * 2 + 0.11; const rr = SR + (R0 - rOut(y)) * -0.0; return new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr); };
    for (let i = 0; i < NP; i++) {
      beamBetween(P(i, T0 - 0.2), P(i, FRAME_TOP + 2.2), 0.13);
      for (const y of LV) beamBetween(P(i, y), P(i + 1, y), 0.1);
      if (i % 2 === 0) for (let k = 0; k < LV.length - 1; k += 2) beamBetween(P(i, LV[k]), P(i + 1, LV[k + 1]), 0.08);
      // putlogs into the wall at walkway levels
      for (const y of [12, 16, 20]) { const a = (i / NP) * Math.PI * 2 + 0.11; beamBetween(new THREE.Vector3(Math.cos(a) * (rOut(y) - 0.1), y - 0.08, Math.sin(a) * (rOut(y) - 0.1)), new THREE.Vector3(Math.cos(a) * (SR + 0.25), y - 0.08, Math.sin(a) * (SR + 0.25)), 0.09); }
    }
    const scaf = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), woodRaw, beams.length);
    beams.forEach((bm, i) => scaf.setMatrixAt(i, bm)); this.frame.add(scaf);
    // walkway planks (tangential boards on the putlogs)
    const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.05, 1), wood, 3 * 70); let np = 0;
    for (const y of [12, 16, 20]) for (let k = 0; k < 70; k++) {
      const a = (k / 70) * Math.PI * 2, rr = rOut(y) + 0.25 + (k % 4) * 0.28 + 0.05;
      q.setFromEuler(new THREE.Euler(0, -a, 0)); m.compose(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), q, new THREE.Vector3(1, 1, (2 * Math.PI * rr) / 70 * 1.6)); planks.setMatrixAt(np++, m);
    }
    tintGeom(planks.geometry, "#d9b98a"); this.frame.add(planks);
    // ladders between walkway levels
    for (const [y0, y1, a] of [[T0, 12, 0.35], [12, 16, 2.2], [16, 20, 4.0], [20, FRAME_TOP + 1.2, 5.4]] as const) {
      const lad = ladder(y1 - y0 + 0.9, woodRaw); const rr = SR - 0.55; lad.position.set(Math.cos(a) * rr, y0, Math.sin(a) * rr); lad.rotation.y = -a + Math.PI / 2; lad.rotation.z = 0; lad.rotateX(-0.12); this.frame.add(lad);
    }
    // stone blocks stacked on the ground, a block on a pallet
    const pile = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.42, 0.5), rawM, 30);
    for (let i = 0; i < 30; i++) { const L = Math.floor(i / 10), k = i % 10; q.setFromEuler(new THREE.Euler(0, 0.4 + (r() - 0.5) * 0.1, 0)); m.compose(new THREE.Vector3(5.6 + (k % 5) * 0.76 - L * 0.1, T0 + 0.21 + L * 0.42, 4.2 + Math.floor(k / 5) * 0.55), q, new THREE.Vector3(1, 1, 1)); pile.setMatrixAt(i, m); }
    pile.count = 26; this.frame.add(pile);
    shadowAll(this.group);
    this.interior.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
  }
  update(stage: "none" | "frame" | "done", lamp: number, beamYaw: number, cam: THREE.Camera, beamK: number, inside: boolean, night: number) {
    this.frame.visible = stage === "frame"; this.done.visible = stage === "done"; this.group.visible = stage !== "none";
    this.interior.visible = stage === "done";
    const L = lamp;
    this.lensMat.emissiveIntensity = L * 0.22;
    this.flameMat.color.setRGB(0.2 + L * 14, 0.15 + L * 9, 0.1 + L * 4);
    this.beam.rotation.y = beamYaw; this.beam.visible = L > 0.01 && !inside && beamK > 0;
    this.beamMat.uniforms.k.value = L * beamK;
    // flare when the beam points toward the camera
    const lampW = new THREE.Vector3(TOWER.x, LAMP_Y, TOWER.z), toCam = cam.position.clone().sub(lampW); toCam.y = 0; const dist = toCam.length(); toCam.normalize();
    const bd = new THREE.Vector3(Math.cos(beamYaw), 0, -Math.sin(beamYaw));
    const al = Math.abs(bd.dot(toCam));
    this.flare.visible = L > 0.01 && dist > 6;
    this.flareMat.uniforms.k.value = L * (0.25 + 1.6 * Math.pow(al, 24)) * (0.5 + 0.5 * beamK) * Math.min(1, dist / 30);
    this.flareMat.uniforms.s.value = Math.max(0.6, dist / 70);
    this.sconceMat.color.setRGB(0.4 + 5 * night, 0.32 + 3 * night, 0.2 + 1.2 * night);
    this.doorLampMat.color.setRGB(0.4 + 5 * night, 0.32 + 3 * night, 0.2 + 1.2 * night);
    this.glassMat.opacity = inside ? 0.04 : 0.1;
  }
}

function ladder(h: number, m: THREE.Material) {
  const g = new THREE.Group();
  for (const s of [-0.24, 0.24]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), m); r.position.set(s, h / 2, 0); g.add(r); }
  for (let y = 0.3; y < h; y += 0.32) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), m); r.position.set(0, y, 0); g.add(r); }
  return g;
}
function uvCyl(g: THREE.BufferGeometry, r: number, h: number, scale: number) {
  const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * Math.PI * r) / scale, (uv.getY(i) * h) / scale);
}
function uvFlat(g: THREE.BufferGeometry, scale: number) {
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / scale, p.getY(i) / scale);
}
function tintGeom(g: THREE.BufferGeometry, c: string) {
  const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
}
export const DOOR = DOOR_DIR;
