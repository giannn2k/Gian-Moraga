// MOLASSES WORLD: the tank. Riveted lap-jointed steel courses (one shader: plate texture with rivet rows, rust, leak
// streaks down the seams, brown paint that spreads from the painter with state.paint), cone roof with snow, external
// spiral stair, foundation ring, the transfer pipe to the wharf. Animated:
//  - drip: a pressurised leak that arcs from a seam ~2.6 m up the wall to kidSpot, blobs running down it, a puddle
//  - rivets: real rivet heads round the leak; they quiver, then pop in sequence and fly, each leaving a squirting jet
//  - burst: the front plates tear from a seam and peel outward like petals (some tumble away), the roof drops in,
//    the level inside falls as the wave (wave.ts) leaves.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MolKit, painted } from "./assets";
import { leakStreaks, tankPlate } from "./tex";
import { Buckets, rngOf, clamp, smooth } from "../../lastmatch/world/util";
import { TANK, WHARF, QUAY_Z, ANCHORS } from "./layout";
import { snowMat } from "./mats";

const NC = 7, NCOL = 32, DTH = (Math.PI * 2) / NCOL, CH = TANK.h / NC;
const SECTOR = (78 * Math.PI) / 180, TEAR = (4 * Math.PI) / 180;
export const LEAK = { th: 0, y: 2.6 };
export const LADDER_TOP = 5.4; // where the ladder rests on the wall (m)
const wpos = (th: number, y: number, r = TANK.r) => new THREE.Vector3(TANK.x + r * Math.sin(th), y, TANK.z + r * Math.cos(th));

type Plate = { start: number; count: number; hinge: THREE.Vector3; sign: number; delay: number; swing: number; droop: number; fly: number; c: number; th: number };
type Rivet = { p: THREE.Vector3; n: THREE.Vector3; t: number; pop: boolean; seed: number };

export function addMolAttrs(g: THREE.BufferGeometry, thin: number | ((i: number) => number), flow: (p: THREE.Vector3, i: number) => [number, number]) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n), f = new Float32Array(n * 2), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { a[i] = typeof thin === "number" ? thin : thin(i); v.fromBufferAttribute(p, i); const q = flow(v, i); f[i * 2] = q[0]; f[i * 2 + 1] = q[1]; }
  g.setAttribute("aThin", new THREE.BufferAttribute(a, 1)); g.setAttribute("aFlow", new THREE.BufferAttribute(f, 2)); return g;
}

export class Tank {
  group = new THREE.Group();
  shellMat: THREE.MeshStandardMaterial;
  shellU = { uPaint: { value: 0 }, uPaintAt: { value: new THREE.Vector2(0, 0) } };
  private dyn: THREE.Mesh; private dynSrc: Float32Array; private dynNrm: Float32Array; private plates: Plate[] = [];
  private roof = new THREE.Group();
  private rivets: Rivet[] = []; private rivetMesh: THREE.InstancedMesh; private jetMesh: THREE.InstancedMesh;
  private stream: THREE.Mesh; private blobs: THREE.InstancedMesh; private fill: THREE.Mesh; private puddle: THREE.Mesh;
  constructor(kit: MolKit, mol: THREE.Material) {
    const r = rngOf(1915);
    // ---------- shell material
    const pl = tankPlate(), st = leakStreaks(NC, NCOL), rust = kit.tex.rusty_painted_metal.map.clone(); rust.needsUpdate = true; rust.repeat.set(10, 3);
    pl.nor.repeat.set(NCOL, NC);
    const m = new THREE.MeshStandardMaterial({ map: rust, normalMap: pl.nor, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide });
    m.normalScale.set(1.2, 1.2);
    const U = { ...this.shellU, tPlate: { value: pl.map }, tStreak: { value: st } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRaw;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRaw = uv;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec2 vRaw; uniform sampler2D tPlate, tStreak; uniform float uPaint; uniform vec2 uPaintAt;
        float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }`)
        .replace("#include <map_fragment>", `
          vec4 rc = texture2D(map, vMapUv); float lum = dot(rc.rgb, vec3(0.3, 0.55, 0.15));
          float plateK = texture2D(tPlate, vRaw * vec2(${NCOL}.0, ${NC}.0)).r;
          vec4 sk = texture2D(tStreak, vRaw);
          float du = (fract(vRaw.x - uPaintAt.x + 0.5) - 0.5) * ${(2 * Math.PI * TANK.r).toFixed(2)}, dv = (vRaw.y - uPaintAt.y) * ${TANK.h.toFixed(1)};
          float rad = uPaint * 70.0 + (tn(vRaw * vec2(180.0, 40.0)) - 0.5) * 0.9;
          float pm = uPaint > 0.999 ? 1.0 : smoothstep(rad, rad - 0.25, length(vec2(du, dv * 1.4)));
          float rustK = smoothstep(0.09, 0.03, lum) * 0.75 + 0.15 * tn(vRaw * vec2(90.0, 20.0));
          vec3 steel = mix(vec3(0.085, 0.052, 0.036), vec3(0.11, 0.045, 0.016), clamp(rustK * 0.6, 0.0, 1.0)) * (0.8 + 0.8 * lum);
          vec3 paint = vec3(0.115, 0.04, 0.016) * (0.8 + 0.45 * lum);
          vec3 base = mix(steel, paint, pm) * (0.5 + 0.65 * plateK);
          float sr = sk.r * mix(1.0, 0.45, pm);
          base = mix(base, vec3(0.012, 0.003, 0.001), clamp(sr * 1.25, 0.0, 0.97));
          if (!gl_FrontFacing) base = vec3(0.03, 0.009, 0.002);
          diffuseColor.rgb = base;`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          roughnessFactor = mix(mix(0.62, 0.42, pm), 0.12, sk.g * sk.r * mix(1.0, 0.6, pm)); if (!gl_FrontFacing) roughnessFactor = 0.15;`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
          metalnessFactor = mix(0.06, 0.0, pm);`);
    };
    m.customProgramCacheKey = () => "moltank_v1";
    this.shellMat = m;
    // ---------- courses of plates (static ones merged, front sector dynamic)
    const statG: THREE.BufferGeometry[] = [], dynG: THREE.BufferGeometry[] = [];
    let vcount = 0;
    for (let c = 0; c < NC; c++) for (let k = 0; k < NCOL; k++) {
      const th0 = k * DTH - Math.PI, thc = th0 + DTH / 2, rr = TANK.r + (c % 2) * 0.035;
      const g = new THREE.CylinderGeometry(rr, rr, CH + 0.06, 4, 1, true, th0 + Math.PI / 2 * 0, DTH);
      // CylinderGeometry: theta measured from +z toward +x (x = r sin th, z = r cos th) -> matches wpos
      g.translate(TANK.x, c * CH + CH / 2, TANK.z);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) - TANK.x, z = p.getZ(i) - TANK.z; let a = Math.atan2(x, z); if (a < 0) a += Math.PI * 2; uv.setXY(i, a / (Math.PI * 2), p.getY(i) / TANK.h); }
      // fix the seam wrap so a plate never spans u 0..1
      for (let i = 0; i < p.count; i++) if (Math.abs(uv.getX(i) - (((thc + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2))) > 0.5) uv.setX(i, uv.getX(i) + (uv.getX(i) < 0.5 ? 1 : -1));
      const ng = g.toNonIndexed();
      const rel = Math.atan2(Math.sin(thc), Math.cos(thc));
      if (Math.abs(rel) < SECTOR) {
        const side = rel > TEAR ? 1 : -1, hth = side > 0 ? th0 + DTH : th0;
        const hinge = wpos(hth, 0, rr);
        const d = Math.abs(rel - TEAR) / SECTOR;
        const pl: Plate = { start: vcount, count: ng.attributes.position.count, hinge, sign: 0, delay: d * 0.42 + (c / NC) * 0.12 + r() * 0.05, swing: 1.6 + r() * 0.7, droop: (r() - 0.5) * 0.5, fly: c >= 2 && r() < 0.3 ? 1 : 0, c, th: thc };
        // pick the swing sign that moves the plate centre outward
        const ctr = wpos(thc, 0, rr), test = (s: number) => ctr.clone().sub(hinge).applyAxisAngle(new THREE.Vector3(0, 1, 0), s * 0.3).add(hinge);
        const R0 = (v: THREE.Vector3) => Math.hypot(v.x - TANK.x, v.z - TANK.z);
        pl.sign = R0(test(1)) > R0(test(-1)) ? 1 : -1;
        this.plates.push(pl); vcount += pl.count; dynG.push(ng);
      } else statG.push(ng);
    }
    const sm = new THREE.Mesh(mergeGeometries(statG, false)!, m); sm.castShadow = true; sm.receiveShadow = true; this.group.add(sm);
    const dg = mergeGeometries(dynG, false)!;
    this.dynSrc = (dg.attributes.position.array as Float32Array).slice(); this.dynNrm = (dg.attributes.normal.array as Float32Array).slice();
    this.dyn = new THREE.Mesh(dg, m); this.dyn.castShadow = true; this.dyn.receiveShadow = true; this.dyn.frustumCulled = false; this.group.add(this.dyn);
    // ---------- static extras: foundation, top ring, stair, pipe
    const P = new Buckets(), T = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(1, 1, 1));
    P.add("conc", new THREE.CylinderGeometry(TANK.r + 0.5, TANK.r + 0.6, 0.6, 64, 1), T(TANK.x, 0.1, TANK.z), "#bdb5aa", 2);
    P.add("snow", new THREE.CylinderGeometry(TANK.r + 0.45, TANK.r + 0.5, 0.08, 64, 1, false), T(TANK.x, 0.43, TANK.z), "#ffffff", 2);
    P.add("steel", new THREE.TorusGeometry(TANK.r + 0.05, 0.09, 6, 96), T(TANK.x, TANK.h + 0.02, TANK.z, 0, Math.PI / 2), "#3a2a22", 2);
    // spiral stair on the back half, with railing posts + handrail
    const steps = 80, a0 = (100 * Math.PI) / 180, a1 = (262 * Math.PI) / 180, rail: THREE.Vector3[] = [];
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1), a = a0 + (a1 - a0) * t, y = 0.3 + t * (TANK.h - 0.3), p = wpos(a, y, TANK.r + 0.55);
      P.add("steel", new THREE.BoxGeometry(0.95, 0.05, 0.32), T(p.x, y, p.z, a), "#2e2622", 2);
      P.add("steel", new THREE.BoxGeometry(0.06, 0.06, 0.34), T(wpos(a, y - 0.15, TANK.r + 0.12).x, y - 0.15, wpos(a, y - 0.15, TANK.r + 0.12).z, a + Math.PI / 2), "#2e2622", 2);
      const q = wpos(a, y, TANK.r + 1.0); rail.push(new THREE.Vector3(q.x, y + 1.0, q.z));
      if (i % 3 === 0) P.add("steel", new THREE.BoxGeometry(0.04, 1.0, 0.04), T(q.x, y + 0.5, q.z), "#2e2622", 2);
    }
    const railG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 160, 0.03, 4); railG.deleteAttribute("uv");
    P.add("steel", railG, undefined, "#2e2622");
    // transfer pipe from the back of the tank to the wharf, on saddles
    const pth = (150 * Math.PI) / 180, pa = wpos(pth, 0.8, TANK.r + 0.1), pb = new THREE.Vector3(WHARF.x - 4, 0.8, QUAY_Z + 1.2);
    const pipe = new THREE.CatmullRomCurve3([pa, pa.clone().add(new THREE.Vector3(2, 0, -1)), new THREE.Vector3(pb.x - 6, 0.8, pb.z + 1), pb]);
    const pg = new THREE.TubeGeometry(pipe, 40, 0.32, 10); pg.deleteAttribute("uv"); P.add("steel", pg, undefined, "#4a3a30");
    for (let i = 1; i < 10; i++) { const q = pipe.getPoint(i / 10); P.add("conc", new THREE.BoxGeometry(0.8, 0.5, 0.8), T(q.x, 0.25, q.z), "#bdb5aa", 2); }
    P.add("steel", new THREE.CylinderGeometry(0.5, 0.5, 0.5, 12), T(pb.x, 1.3, pb.z), "#7a1f1a", 2);
    const steelM = painted(kit, "rusty_painted_metal", { gain: 0.9, base: 0.4, nscale: 0.6, rough: 0.5, metal: 0.3 });
    const built = P.build({ conc: painted(kit, "painted_plaster_wall", { gain: 1, base: 0.35, nscale: 0.6 }), steel: steelM, snow: snowMat(kit) }, this.group);
    void built;
    // ---------- roof cone (+ snow cap, vent cupola), dynamic group
    const cone = new THREE.ConeGeometry(TANK.r + 0.25, TANK.roof, 64, 4, true); cone.translate(0, TANK.roof / 2, 0);
    { const p = cone.attributes.position, uv = cone.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); uv.setXY(i, a / (Math.PI * 2) + 0.5, 0.96 + (p.getY(i) / TANK.roof) * 0.04); } }
    const roofM = new THREE.Mesh(cone, m); roofM.castShadow = true; roofM.receiveShadow = true; this.roof.add(roofM);
    const snowCap = new THREE.ConeGeometry(TANK.r * 0.97, TANK.roof * 0.97, 96, 4, true); snowCap.translate(0, TANK.roof * 0.485 + 0.14, 0);
    { const p = snowCap.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); const e = 1 - p.getY(i) / TANK.roof; const k = 1 - 0.07 * Math.max(0, Math.sin(a * 11) + 0.6 * Math.sin(a * 27 + 1)) * e * e; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } snowCap.computeVertexNormals(); }
    snowCap.setAttribute("color", new THREE.BufferAttribute(new Float32Array(snowCap.attributes.position.count * 3).fill(1), 3));
    const sc = new THREE.Mesh(snowCap, snowMat(kit)); sc.castShadow = true; sc.receiveShadow = true; this.roof.add(sc);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 1.2, 12), steelM); cup.position.y = TANK.roof + 0.3;
    (cup.geometry as THREE.BufferGeometry).setAttribute("color", new THREE.BufferAttribute(new Float32Array(cup.geometry.attributes.position.count * 3).fill(0.4), 3));
    this.roof.add(cup); const cupS = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.7, 12), snowMat(kit)); cupS.position.y = TANK.roof + 1.2;
    (cupS.geometry as THREE.BufferGeometry).setAttribute("color", new THREE.BufferAttribute(new Float32Array(cupS.geometry.attributes.position.count * 3).fill(1), 3)); this.roof.add(cupS);
    this.roof.position.set(TANK.x, TANK.h, TANK.z); this.group.add(this.roof);
    // ---------- molasses inside (visible once the wall opens)
    const fillG = addMolAttrs(new THREE.CircleGeometry(TANK.r - 0.05, 64).rotateX(-Math.PI / 2), 0, (p) => [p.x, p.z]);
    this.fill = new THREE.Mesh(fillG, mol); this.fill.position.set(TANK.x, 14.3, TANK.z); this.fill.receiveShadow = true; this.group.add(this.fill);
    // ---------- rivet heads round the leak (real geometry for the close-ups) + the ones that pop
    for (let s = 1; s <= 3; s++) for (let a = -0.42; a <= 0.42; a += 0.0075) { const y = s * CH + 0.12; this.rivets.push({ p: wpos(a, y, TANK.r + 0.035 * (s % 2) + 0.02), n: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), t: 2, pop: false, seed: r() }); }
    for (let k = -4; k <= 4; k++) for (let y = 0.15; y < 3 * CH; y += 0.09) { const aa = k * DTH + 0.012; this.rivets.push({ p: wpos(aa, y, TANK.r + 0.04), n: new THREE.Vector3(Math.sin(aa), 0, Math.cos(aa)), t: 2, pop: false, seed: r() }); }
    // popping order: rivets nearest the leak (th ~ 0, y 1.5..5) go first, spreading outward, with jitter (machine gun)
    const cand = this.rivets.map((v, i) => ({ i, d: Math.hypot(Math.atan2(v.n.x, v.n.z) * TANK.r * 0.8, (v.p.y - 3.2) * 1.2) })).filter((c) => c.d < 5.5).sort((a, b) => a.d - b.d);
    cand.forEach((c, j) => { const rv = this.rivets[c.i]; if (j % 2 === 0 || rv.seed < 0.5) { rv.pop = true; rv.t = 0.1 + 0.86 * (j / cand.length) + (rv.seed - 0.5) * 0.05; } });
    const rg = new THREE.SphereGeometry(0.032, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
    this.rivetMesh = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: "#5a4a40", roughness: 0.4, metalness: 0.6 }), this.rivets.length);
    this.rivetMesh.castShadow = false; this.rivetMesh.frustumCulled = false; this.group.add(this.rivetMesh);
    // popped rivets leave a dark hole and a glossy dribble that grows down the wall
    const jg = addMolAttrs(new THREE.CapsuleGeometry(1, 1, 2, 6), 0, (p) => [p.x * 4, p.y]);
    this.jetMesh = new THREE.InstancedMesh(jg, mol, this.rivets.filter((v) => v.pop).length * 2); this.jetMesh.frustumCulled = false; this.group.add(this.jetMesh);
    // ---------- the leak stream to kidSpot, running blobs, puddle
    const lp = wpos(LEAK.th, LEAK.y, TANK.r + 0.04), land = ANCHORS.kidSpot.clone().add(new THREE.Vector3(0, 0.02, -0.25));
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector3(lp.x + (land.x - lp.x) * t, lp.y + (land.y - lp.y) * t * t + 0.25 * t * (1 - t) * 0, lp.z + (land.z - lp.z) * Math.sqrt(t)); }));
    this.streamCurve = curve;
    const sg = addMolAttrs(new THREE.TubeGeometry(curve, 40, 0.024, 6), 0.3, (_p, i) => [i % 7, i / 7 * 0.2]);
    this.stream = new THREE.Mesh(sg, mol); this.stream.castShadow = true; this.group.add(this.stream);
    this.blobs = new THREE.InstancedMesh(addMolAttrs(new THREE.SphereGeometry(1, 10, 8), 0.45, (p) => [p.x, p.y]), mol, 6); this.blobs.frustumCulled = false; this.group.add(this.blobs);
    // a dark run down the wall under the seam + the puddle at the foot
    const run = addMolAttrs(new THREE.PlaneGeometry(0.08, LEAK.y + 0.1), 0, (p) => [p.x * 6, p.y]); run.translate(0, LEAK.y / 2, 0);
    const runM = new THREE.Mesh(run, mol); runM.position.copy(wpos(LEAK.th, 0, TANK.r + 0.06)); runM.rotation.y = LEAK.th; this.group.add(runM);
    const pud = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2); { const p = pud.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.25 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 7); p.setX(i, p.getX(i) * k * 0.7); p.setZ(i, p.getZ(i) * k * 0.45); } }
    this.puddle = new THREE.Mesh(addMolAttrs(pud, 0, (p) => [p.x * 3, p.z * 3]), mol); this.puddle.position.set(land.x, 0.03, land.z - 0.1); this.puddle.receiveShadow = true; this.group.add(this.puddle);

    // ---------- the painter's ladder (foot at painterLadder, top resting on the wall at LADDER_TOP) + paint pail
    { const pa = ANCHORS.painterLadder, th = Math.atan2(pa.x - TANK.x, pa.z - TANK.z), top = wpos(th, LADDER_TOP, TANK.r + 0.12);
      const len = Math.hypot(top.x - pa.x, LADDER_TOP, top.z - pa.z), wood = new THREE.MeshStandardMaterial({ color: "#b08a5a", roughness: 0.8, map: kit.tex.weathered_planks.map });
      const parts: THREE.BufferGeometry[] = [];
      for (const sx of [-0.24, 0.24]) parts.push(new THREE.BoxGeometry(0.07, len, 0.05).translate(sx, len / 2, 0));
      for (let y = 0.3; y < len - 0.1; y += 0.32) parts.push(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 6).rotateZ(Math.PI / 2).translate(0, y, 0));
      const lg = mergeGeometries(parts.map((g) => g.toNonIndexed())); lg.computeVertexNormals();
      this.ladder = new THREE.Group(); const lm = new THREE.Mesh(lg, wood); lm.castShadow = true; lm.receiveShadow = true;
      lm.rotation.x = -Math.atan2(Math.hypot(top.x - pa.x, top.z - pa.z), LADDER_TOP); this.ladder.add(lm);
      this.ladder.position.set(pa.x, 0, pa.z); this.ladder.rotation.y = th; this.group.add(this.ladder);
      const pail = kit.glb.wooden_bucket_01.clone(true); pail.position.set(pa.x + 0.55 * Math.cos(th), 0, pa.z - 0.55 * Math.sin(th)); this.ladder.parent!.add(pail); this.pail = pail; }
  }
  ladder!: THREE.Group; pail!: THREE.Object3D;
  streamCurve: THREE.CatmullRomCurve3;

  update(s: { drip: number; rivets: number; burst: number; wave: number; paint: number }) {
    // paint spreads from the painter's seam
    const pa = ANCHORS.painterLadder; let a = Math.atan2(pa.x - TANK.x, pa.z - TANK.z); if (a < 0) a += Math.PI * 2;
    this.ladder.visible = this.pail.visible = s.burst <= 0;
    this.shellU.uPaint.value = s.paint; this.shellU.uPaintAt.value.set(a / (Math.PI * 2), 3.8 / TANK.h);
    // ---- plates
    const b = s.burst, pos = this.dyn.geometry.attributes.position as THREE.BufferAttribute, nrm = this.dyn.geometry.attributes.normal as THREE.BufferAttribute;
    const P = pos.array as Float32Array, N = nrm.array as Float32Array, M = new THREE.Matrix4(), R = new THREE.Matrix4(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const bulge = s.rivets > 0 && b <= 0 ? 0.04 * smooth(0, 0.1, s.rivets) : 0;
    for (const pl of this.plates) {
      const k = clamp((b - pl.delay) / 0.38), e = 1 - Math.pow(1 - k, 2.2);
      const tang = new THREE.Vector3(Math.cos(pl.th), 0, -Math.sin(pl.th));
      M.identity();
      if (e > 0) {
        const ang = pl.sign * pl.swing * e, fly = pl.fly * clamp((b - pl.delay - 0.25) / 0.5);
        M.makeTranslation(pl.hinge.x, 0, pl.hinge.z).multiply(R.makeRotationAxis(Y, ang)).multiply(new THREE.Matrix4().makeRotationAxis(tang, pl.droop * e))
          .multiply(new THREE.Matrix4().makeTranslation(-pl.hinge.x, 0, -pl.hinge.z));
        if (fly > 0) { const out = new THREE.Vector3(Math.sin(pl.th), 0, Math.cos(pl.th)); const tt = fly * 2.2;
          M.premultiply(new THREE.Matrix4().makeTranslation(out.x * 14 * tt, 4 * tt - 6 * tt * tt * 0.5 + 0, out.z * 14 * tt).multiply(new THREE.Matrix4().makeRotationAxis(tang, tt * 3))); }
      } else if (bulge > 0) {
        const out = new THREE.Vector3(Math.sin(pl.th), 0, Math.cos(pl.th)), w = Math.exp(-Math.abs(Math.atan2(Math.sin(pl.th), Math.cos(pl.th))) * 3) * (pl.c < 3 ? 1 : 0.4);
        M.makeTranslation(out.x * bulge * w, 0, out.z * bulge * w);
      }
      const nm = new THREE.Matrix3().getNormalMatrix(M);
      for (let i = pl.start; i < pl.start + pl.count; i++) {
        v.set(this.dynSrc[i * 3], this.dynSrc[i * 3 + 1], this.dynSrc[i * 3 + 2]).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
        v.set(this.dynNrm[i * 3], this.dynNrm[i * 3 + 1], this.dynNrm[i * 3 + 2]).applyMatrix3(nm).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z;
      }
    }
    pos.needsUpdate = true; nrm.needsUpdate = true; this.dyn.geometry.computeBoundingSphere();
    // ---- roof drops in, tilting
    const rk = smooth(0.15, 0.85, b);
    this.roof.position.set(TANK.x + 1.2 * rk, TANK.h - 8.5 * rk, TANK.z - 0.8 * rk); this.roof.rotation.set(-0.16 * rk, 0, 0.12 * rk);
    // ---- level inside
    const t = Math.max(0, s.wave), lvl = b > 0 ? 1.2 + 13.1 * Math.exp(-t / 1.3) * (1 - 0.2 * rk) : 14.3;
    this.fill.position.y = lvl; this.fill.visible = b > 0.02;
    // ---- rivets: quiver before popping, then fly (1 unit of state.rivets ~ 1.2 s)
    const q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1), mm = new THREE.Matrix4();
    let ji = 0; const jq = new THREE.Quaternion();
    this.rivets.forEach((rv, i) => {
      const age = (s.rivets - rv.t) * 1.2;
      let p = rv.p.clone();
      q.setFromUnitVectors(z, rv.n); sc.set(1, 1, 1);
      if (b > 0.05 && !rv.pop) sc.set(0, 0, 0); // with the wall open these ride on peeled plates: hide (the texture has rivets)
      if (rv.pop && age > 0) {
        const tt = Math.min(age, 1.6), sp = 6 + rv.seed * 5, side = (rv.seed - 0.5) * 3;
        p = rv.p.clone().addScaledVector(rv.n, sp * tt).add(new THREE.Vector3(side * tt * Math.cos(rv.seed * 9), 2.5 * tt - 4.9 * tt * tt, side * tt * Math.sin(rv.seed * 9)));
        if (p.y < 0.03) p.y = 0.03;
        q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tt * 25 * (0.5 + rv.seed)));
        sc.setScalar(1.3);
        if (b < 0.05) {
          const L = Math.min(1, age * 0.8) * (0.25 + rv.seed * 0.45), sq = rv.p.clone().addScaledVector(rv.n, 0.004);
          jq.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rv.n);
          mm.compose(sq, jq, new THREE.Vector3(0.03, 0.03, 0.006)); this.jetMesh.setMatrixAt(ji++, mm);                     // hole / bead
          mm.compose(sq.clone().add(new THREE.Vector3(0, -L / 2, 0)), jq, new THREE.Vector3(0.016 + 0.006 * rv.seed, Math.max(0.001, L / 2), 0.008)); this.jetMesh.setMatrixAt(ji++, mm); // dribble
        }
      } else if (rv.pop && s.rivets > 0 && b <= 0) {
        // quiver: rivets about to go shiver along the normal
        const w = Math.sin((s.rivets * 300 + rv.seed * 50)) * 0.006 * smooth(-0.2, 0, -age);
        p.addScaledVector(rv.n, w);
      }
      mm.compose(p, q, sc); this.rivetMesh.setMatrixAt(i, mm);
    });
    this.jetMesh.count = ji; this.jetMesh.visible = ji > 0; // draw only the live holes/dribbles
    this.rivetMesh.visible = b < 0.3 || s.wave < 1.5;
    this.rivetMesh.instanceMatrix.needsUpdate = true; this.jetMesh.instanceMatrix.needsUpdate = true;
    // ---- drip stream: on while the tank stands; blobs run down it; puddle grows a little
    const on = b <= 0.02 && s.drip > 0;
    this.stream.visible = on; this.puddle.visible = b <= 0.3;
    for (let k = 0; k < 6; k++) {
      const ph = ((s.drip * 0.55 + k / 6) % 1), pt = this.streamCurve.getPoint(Math.min(0.999, ph * ph));
      mm.compose(pt, q.identity(), on ? new THREE.Vector3(0.035, 0.05 + 0.03 * ph, 0.035) : new THREE.Vector3(0, 0, 0)); this.blobs.setMatrixAt(k, mm);
    }
    this.blobs.instanceMatrix.needsUpdate = true;
    this.puddle.scale.setScalar(on ? 0.8 + 0.25 * Math.min(1, s.drip / 6) : 0.9);
  }
}
