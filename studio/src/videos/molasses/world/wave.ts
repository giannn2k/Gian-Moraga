// MOLASSES WORLD: THE WAVE. A radial dam-break front leaving the tank, built on the CPU every frame (deterministic):
// for each of NT directions a profile curve (toe -> overhanging face -> curling lip -> crest -> long back slope down to
// the flood depth -> back up to the falling level at the open tank wall). Ropey folds on the face, lumpy crest along the
// front, molasses blobs flung off the lip, debris (planks, barrels, crates, a wheel) riding the back slope and then
// stranded in the flood. state.wave = seconds since the burst, flood 0..1 = settled sheet, cool 0..1 = gloss -> matte.
import * as THREE from "three";
import { MolKit } from "./assets";
import { addMolAttrs } from "./tank";
import { rngOf, clamp, smooth, vnoise } from "../../lastmatch/world/util";
import { TANK, frontDist, QUAY_Z, SEA_Y } from "./layout";

const NT = 480, NFRONT = 18, NBACK = 34, NP = NFRONT + NBACK;

/** crest height (m) at time t: 14 m column at the wall, ~7.5 m in Commercial St, ~5.4 m by 3.4 s, settling to the flood depth */
export const crestH = (t: number) => {
  if (t < 1.2) return 14 - (14 - 8.45) * smooth(0, 1.2, t);
  const h = 1.25 + 7.2 * Math.exp(-(t - 1.2) / 5.5);
  return t < 3.8 ? h : 1.25 + (h - 1.25) * Math.exp(-(t - 3.8) / 0.8); // collapses once it stalls (shot 20 camera at 2.5 m stays dry)
};
export const tankLevel = (t: number) => 1.2 + 13.1 * Math.exp(-t / 1.3);
const sectorK = (th: number) => { const a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); return 1 - 0.5 * smooth(1.6, 2.6, a); };

type Prof = { s: Float32Array; y: Float32Array; thin: Float32Array };

export class Wave {
  group = new THREE.Group();
  mesh: THREE.Mesh;
  private prof: Prof = { s: new Float32Array(NP), y: new Float32Array(NP), thin: new Float32Array(NP) };
  private drops: THREE.InstancedMesh;
  private debris: { o: THREE.Object3D; th: number; s: number; stop: number; seed: number; float: number }[] = [];
  state = { t: 0, F: 0, H: 0, D: 0, on: false };
  private stranded: { o: THREE.Object3D; x: number; z: number; sink: number; rx: number; rz: number; yaw: number; t0: number }[] = [];
  constructor(kit: MolKit, mol: THREE.Material) {
    const g = new THREE.BufferGeometry(), n = (NT + 1) * NP;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const idx: number[] = [];
    for (let i = 0; i < NT; i++) for (let j = 0; j < NP - 1; j++) { const a = i * NP + j, b = (i + 1) * NP + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx);
    addMolAttrs(g, 0, () => [0, 0]);
    this.mesh = new THREE.Mesh(g, mol); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = "wave";
    this.group.add(this.mesh);
    // flung blobs
    this.drops = new THREE.InstancedMesh(addMolAttrs(new THREE.SphereGeometry(1, 8, 6), 0.25, (p) => [p.x, p.y]), mol, 120); this.drops.frustumCulled = false; this.drops.castShadow = true;
    this.group.add(this.drops);
    // debris
    const r = rngOf(1919015);
    const plankM = new THREE.MeshStandardMaterial({ color: "#a07850", roughness: 0.8, map: kit.tex.weathered_planks.map });
    const kinds = ["plank", "plank", "plank", "barrel", "crate", "plank", "barrel", "wheel", "plank", "crate", "plank", "barrel", "plank", "plank", "crate", "plank", "barrel", "plank"];
    kinds.forEach((k, i) => {
      let o: THREE.Object3D;
      if (k === "plank") { o = new THREE.Mesh(new THREE.BoxGeometry(2.2 + r() * 2.5, 0.06, 0.25), plankM); }
      else if (k === "barrel") { o = kit.glb.barrel_03.clone(true); }
      else if (k === "crate") { o = kit.glb.wooden_crate_01.clone(true); }
      else { const w = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 24), new THREE.MeshStandardMaterial({ color: "#c43a22", roughness: 0.6 })); w.add(rim);
        for (let sp = 0; sp < 10; sp++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), rim.material); b.rotation.z = (sp / 10) * Math.PI; w.add(b); } o = w; }
      o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      const th = (r() - 0.5) * 1.6 + (i % 3 === 0 ? 0 : 0) , sgo: THREE.Group = new THREE.Group(); sgo.add(o); this.group.add(sgo);
      this.debris.push({ o: sgo, th, s: 1.5 + r() * 9, stop: 2.4 + r() * 2.6, seed: r(), float: k === "plank" ? 0.02 : k === "wheel" ? 0.1 : 0.3 });
    });
    this.strand(kit);
  }

  /** wreckage left stranded in the settled flood (Commercial St, Foster St, the lot): appears once the front has passed */
  private strand(kit: MolKit) {
    const r = rngOf(515), wood = new THREE.MeshStandardMaterial({ color: "#6e5038", roughness: 0.85, map: kit.tex.weathered_planks.map });
    const paint = ["#2f6a44", "#8a2a22", "#7a6a52", "#2a4a7a"];
    for (let i = 0; i < 46; i++) {
      const zone = r(); let x: number, z: number;
      if (zone < 0.45) { x = -40 + r() * 80; z = -6 + r() * 10; } else if (zone < 0.85) { x = -4.2 + r() * 8.4; z = 4 + r() * 26; } else { x = -16 + r() * 32; z = -10 + r() * 3; }
      let o: THREE.Object3D; const k = r();
      if (k < 0.5) { const g = new THREE.Group(); const n = 1 + Math.floor(r() * 3); for (let j = 0; j < n; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4 + r() * 2.8, 0.05, 0.2 + r() * 0.12), r() < 0.3 ? new THREE.MeshStandardMaterial({ color: paint[j % 4], roughness: 0.7 }) : wood); m.position.set((r() - 0.5) * 0.6, j * 0.05, (r() - 0.5) * 0.8); m.rotation.y = (r() - 0.5) * 1.2; g.add(m); } o = g; }
      else if (k < 0.7) o = kit.glb.barrel_03.clone(true);
      else if (k < 0.85) o = kit.glb.wooden_crate_01.clone(true);
      else if (k < 0.93) o = kit.glb.wooden_bucket_01.clone(true);
      else { const g = new THREE.Group(); const w = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 6, 22), new THREE.MeshStandardMaterial({ color: "#c49a2a", roughness: 0.6 })); g.add(w); for (let sp = 0; sp < 6; sp++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.95, 0.035), w.material); b.rotation.z = (sp / 6) * Math.PI; g.add(b); } o = g; }
      o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      const g = new THREE.Group(); g.add(o); this.group.add(g);
      const th = Math.atan2(x - TANK.x, z - TANK.z), rr = Math.hypot(x - TANK.x, z - TANK.z) - TANK.r;
      let t0 = 0; while (t0 < 40 && frontDist(t0) * (0.75 + 0.25 * sectorK(th)) < rr) t0 += 0.25;
      this.stranded.push({ o: g, x, z, sink: k < 0.5 ? 0.0 : 0.25 + r() * 0.35, rx: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.7, yaw: r() * 6.3, t0: t0 + 1.5 });
    }
  }

  /** profile for crest height h, front travel F (from the wall), tail depth D, level at the wall lvl */
  private profile(h: number, F: number, D: number, lvl: number, open: number, th: number, t: number) {
    const k = clamp((h - 1.3) / 6.0), pr = this.prof;
    // front: control points in (s, y), s < 0 is ahead of the nominal front (overhang)
    const fc: [number, number, number][] = [
      [0.35, 0, 0.55], [0.08 - 0.05 * h * k, 0.1 * h, 0.2], [-0.07 * h * k, 0.34 * h, 0.0], [-0.22 * h * k, 0.6 * h, 0.0], [-0.38 * h * k, 0.82 * h, 0.1],
      [-0.46 * h * k, 0.94 * h, 0.75], [-0.34 * h * k, 1.03 * h, 0.5], [-0.05 * h * k, 1.06 * h, 0.1], [0.35 * h, 1.0 * h, 0.0], [0.75 * h + 0.3, 0.9 * h, 0.0]];
    if (k < 0.05) { fc[0][0] = 1.6; fc[1][0] = 0.9; } // low bore: a gentler ramp
    const curve = new THREE.CatmullRomCurve3(fc.map(([s, y, w]) => new THREE.Vector3(s, y, w)), false, "centripetal");
    for (let j = 0; j < NFRONT; j++) { const p = curve.getPoint(j / (NFRONT - 1)); pr.s[j] = p.x; pr.y[j] = p.y; pr.thin[j] = p.z; }
    // back slope: geometric spacing out to the wall
    const s0 = pr.s[NFRONT - 1], sEnd = Math.max(s0 + 0.5, F), lam = 2.4 * h + 3, yb = pr.y[NFRONT - 1];
    for (let j = 0; j < NBACK; j++) {
      const u = (j + 1) / NBACK, s = s0 + (sEnd - s0) * (Math.pow(u, 1.8));
      let y = D + (yb - D) * Math.exp(-(s - s0) / lam);
      y += (lvl - y) * smooth(sEnd - 7, sEnd, s) * open;
      y += 0.08 * h * (vnoise(th * 9, s * 0.35 - t * 0.8) - 0.5);
      pr.s[NFRONT + j] = s; pr.y[NFRONT + j] = Math.max(y, 0.02); pr.thin[NFRONT + j] = 0;
    }
    // compress if the front is still near the wall
    if (F < s0 + 0.5) for (let j = 0; j < NP; j++) pr.s[j] = Math.min(pr.s[j], F);
    return pr;
  }

  update(sw: { wave: number; flood: number; cool: number; burst: number }) {
    let t = sw.wave;
    if (sw.flood > 0 && t <= 0) t = 30;
    const on = t > 0.02 && (sw.burst > 0 || sw.flood > 0);
    this.mesh.visible = on; this.drops.visible = on && sw.cool < 0.5; for (const d of this.debris) d.o.visible = on; for (const d of this.stranded) d.o.visible = false;
    this.state.on = on; if (!on) return;
    const F = frontDist(t), Hc = crestH(t), D = Math.max(1.0 + 0.45 * Math.exp(-t / 5), 1.25 * sw.flood), lvl = tankLevel(t), open = 1 - smooth(0.7, 3, t) * 0.0;
    this.state = { t, F, H: Hc, D, on };
    const g = this.mesh.geometry, P = g.attributes.position.array as Float32Array, FL = g.attributes.aFlow.array as Float32Array, TH = g.attributes.aThin.array as Float32Array;
    const tm = t * (1 - 0.9 * sw.cool);
    for (let i = 0; i <= NT; i++) {
      const th = -Math.PI + (i / NT) * Math.PI * 2, sk = sectorK(th);
      const lump = 1 + 0.34 * (vnoise(th * 22 + 3, tm * 0.35) - 0.5) + 0.12 * (vnoise(th * 45 + 9, tm * 0.6) - 0.5);
      const lobe = 2.2 * (vnoise(th * 19, 1.7 + tm * 0.15) - 0.5) + 1.0 * (vnoise(th * 47, 4.1) - 0.5);
      const h = Math.max(D, (Hc - D) * sk * lump + D), Fi = Math.max(0, F * (0.75 + 0.25 * sk) + lobe * Math.min(1, F / 10) + 1.2 * Math.exp(-th * th * 30));
      const pr = this.profile(h, Fi, D, lvl, sk > 0.9 ? 1 : 0.4, th, tm);
      const dx = Math.sin(th), dz = Math.cos(th);
      for (let j = 0; j < NP; j++) {
        const v = i * NP + j;
        let rr = TANK.r + Fi - pr.s[j];
        // ropey folds on the face (radial), stronger on the steep part
        const face = j < NFRONT ? 1 : 0;
        const fy = pr.y[j], arc = th * (TANK.r + Fi);
        const bulge = vnoise(arc * 0.35 + 0.2 * fy, fy * 0.32 - tm * 0.9) - 0.5, rope = vnoise(arc * 1.3 + 0.6 * fy, fy * 0.18 - tm * 1.6) - 0.5;
        rr += face * (0.7 * bulge + 0.14 * rope) * Math.min(1, h / 3);
        rr = Math.max(rr, TANK.r - 0.3);
        const x = TANK.x + dx * rr, z = TANK.z + dz * rr;
        const gy = z < QUAY_Z - 0.5 ? SEA_Y : z < QUAY_Z + 0.5 ? SEA_Y * smooth(QUAY_Z + 0.5, QUAY_Z - 0.5, z) : 0;
        let y = pr.y[j];
        if (gy < 0) y = Math.max(0.05, y * (1 + gy / 3)) ; // drains into the harbour
        P[v * 3] = x; P[v * 3 + 1] = gy + y; P[v * 3 + 2] = z;
        FL[v * 2] = th * rr; FL[v * 2 + 1] = pr.s[j] * 1.0 + (j < NFRONT ? -pr.y[j] : 0);
        TH[v] = pr.thin[j] * (h > 2 ? 1 : 0.5);
      }
    }
    g.attributes.position.needsUpdate = true; (g.attributes.aFlow as THREE.BufferAttribute).needsUpdate = true; (g.attributes.aThin as THREE.BufferAttribute).needsUpdate = true;
    g.computeVertexNormals(); (g.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    // blobs flung off the lip (only while the crest is steep)
    const r = rngOf(4242), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), big = clamp((Hc - 2) / 4) * (1 - sw.cool);
    for (let i = 0; i < this.drops.count; i++) {
      const th = (r() - 0.5) * 2.4, sk = sectorK(th), ph = (t * (1.1 + r() * 0.8) + r()) % 1, sz = 0.03 + r() * 0.07;
      const h = (Hc - D) * sk + D, rr = TANK.r + F * (0.75 + 0.25 * sk) + 0.45 * h * clamp((h - 1.3) / 6) + ph * (1 + r() * 2.5);
      const y = 1.0 * h + ph * (0.6 + r() * 1.2) - ph * ph * (1.6 + 0.9 * h);
      if (big <= 0 || y < 0.1) { mm.makeScale(0, 0, 0); this.drops.setMatrixAt(i, mm); continue; }
      mm.compose(new THREE.Vector3(TANK.x + Math.sin(th) * rr, y, TANK.z + Math.cos(th) * rr), q, new THREE.Vector3(sz, sz * 1.6, sz).multiplyScalar(big));
      this.drops.setMatrixAt(i, mm);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    this.placeStranded(t, sw.cool);
    // debris: ride the back slope at s behind the front until it stops, then float in the flood
    for (const d of this.debris) {
      const tt = Math.min(t, d.stop), Fd = frontDist(tt) * (0.75 + 0.25 * sectorK(d.th)), rr = TANK.r + Fd - d.s;
      if (rr < TANK.r + 1) { d.o.visible = false; continue; }
      const hh = crestH(tt), yRide = Math.max(D, D + (hh * 0.95 - D) * Math.exp(-Math.max(0, d.s - 0.75 * hh) / (2.4 * hh + 3)));
      const y = yRide + (D - yRide) * smooth(d.stop, d.stop + 2.5, t) - d.float * 0.5;
      const sp = 1 - sw.cool;
      d.o.position.set(TANK.x + Math.sin(d.th) * rr, y, TANK.z + Math.cos(d.th) * rr);
      d.o.rotation.set(Math.sin(tt * 1.3 + d.seed * 9) * 0.5 * (t < d.stop ? 1 : 0.2), d.seed * 6 + tt * 0.8 * sp, Math.cos(tt * 1.1 + d.seed * 5) * 0.4 * (t < d.stop ? 1 : 0.15));
    }
  }

  private placeStranded(t: number, cool: number) {
    for (const d of this.stranded) {
      if (t < d.t0) continue;
      const k = smooth(d.t0, d.t0 + 3, t), y = this.heightAt(d.x, d.z);
      d.o.visible = true; d.o.position.set(d.x, y - d.sink, d.z);
      d.o.rotation.set(d.rx * k, d.yaw + (1 - k) * 0.6 * (1 - cool), d.rz * k);
    }
  }

  /** flood / wave surface height at (x, z) (no small noise), for placing things in it */
  heightAt(x: number, z: number) {
    if (!this.state.on) return 0;
    const th = Math.atan2(x - TANK.x, z - TANK.z), r = Math.hypot(x - TANK.x, z - TANK.z), sk = sectorK(th);
    const F = this.state.F * (0.75 + 0.25 * sk), s = TANK.r + F - r, h = (this.state.H - this.state.D) * sk + this.state.D;
    if (s < 0) return 0;
    if (s < 0.75 * h) return h;
    return this.state.D + (h * 0.92 - this.state.D) * Math.exp(-(s - 0.75 * h) / (2.4 * h + 3));
  }
}
