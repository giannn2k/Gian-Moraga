// WORLD: the 1906 fishing town on the slope behind the quay. ~28 procedural gabled houses (plaster / brick / painted
// clapboard), plinths, painted shutters and doors, window frames + sills, eaves boards, chimneys with pots, door lamps,
// a church with a spire, fish sheds on the east beach. Geometry is merged per material; window glass is one mesh with
// a shader that is sky-reflective by day and warm, varied and partly lit by night.
import * as THREE from "three";
import { WorldKit } from "./assets";
import { H } from "./terrain";
import { painted, textured, vflat } from "./mats";
import { roofTiles } from "./tex";
import { boxUV, norm, rngOf, tint } from "./util";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Practical = { p: THREE.Vector3; color: THREE.Color; i: number; dist: number; kind: "window" | "lamp" | "lantern" | "boat" | "lamproom" | "shaft" | "door" };

const PLASTER = ["#efc75e", "#ee7d5b", "#8fc6e4", "#f4ead6", "#a9cc86", "#f3a9a0", "#d9e7f0", "#f0b45c"];
const PLANK = ["#2f78a8", "#c8433a", "#f4f0e6", "#3f8a5e", "#f2c14e", "#6aa6c8"];
const ROOF = ["#b5462f", "#5d6777", "#8a3a2a", "#4a5566", "#a5553a", "#3f4a5a"];
const SHUTTER = ["#1f7a8c", "#2b4f9e", "#3f8f4f", "#b33a3a", "#f2b134", "#2a6a5a"];
const DOOR = ["#7b2d26", "#1d4e89", "#2e6b3a", "#5c3a21", "#a0522d", "#26456e"];
const TRIM = ["#f7f3ea", "#efe6d0", "#ffffff"];

type Spec = { x: number; z: number; w: number; d: number; h: number; yaw: number; pitch: number; type: "plaster" | "brick" | "plank"; seed: number; shed?: boolean };

export class Town {
  group = new THREE.Group();
  glassMat: THREE.ShaderMaterial;
  practicals: Practical[] = [];
  doorBulbs: THREE.MeshBasicMaterial;
  smokeAnchors: THREE.Vector3[] = [];
  constructor(kit: WorldKit) {
    const parts: Record<string, THREE.BufferGeometry[]> = {};
    const glass: { m: THREE.Matrix4; w: number; h: number; warm: THREE.Color; on: number }[] = [];
    const bulbs: THREE.BufferGeometry[] = [];
    const put = (key: string, g: THREE.BufferGeometry, local: THREE.Matrix4, house: THREE.Matrix4, col: string | THREE.Color, uv = 2.5, swap = false, ox = 0) => {
      let h = g.clone().applyMatrix4(local); h = norm(h); boxUV(h, uv, ox, ox * 0.37);
      if (swap) { const a = h.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const u = a.getX(i); a.setX(i, a.getY(i)); a.setY(i, u); } }
      tint(h, col); h.applyMatrix4(house); (parts[key] ??= []).push(h);
    };
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const specs = layout();
    const rr = rngOf(7);
    for (const s of specs) {
      const r = rngOf(s.seed);
      const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
      const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      // lowest ground under the footprint
      let gmin = Infinity, gmax = -Infinity;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const lx = (a * s.w) / 2, lz = (b * s.d) / 2; const y = H(s.x + lx * cs + lz * sn, s.z - lx * sn + lz * cs); gmin = Math.min(gmin, y); gmax = Math.max(gmax, y); }
      const base = gmax + 0.15; // floor level (front plinth shows on the downhill side)
      const HM = new THREE.Matrix4().compose(new THREE.Vector3(s.x, base, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.yaw, 0)), new THREE.Vector3(1, 1, 1));
      const wallKey = s.type, wallCol = s.type === "plaster" ? pick(PLASTER) : s.type === "plank" ? pick(PLANK) : "#ffffff";
      const trim = pick(TRIM), shut = pick(SHUTTER), door = pick(DOOR), roof = pick(ROOF), hasShut = r() < 0.6 && !s.shed;
      const { w, d, h } = s, ox = r() * 10;
      // plinth
      const pl = base - gmin + 0.9;
      put("stone", box(w + 0.16, pl, d + 0.16), T(0, 0.35 - pl / 2, 0), HM, "#c8c0b4", 2.2, false, ox);
      // walls
      put(wallKey, box(w, h, d), T(0, h / 2 + 0.3, 0), HM, wallCol, wallKey === "brick" ? 1.6 : wallKey === "plank" ? 1.8 : 2.6, wallKey === "plank", ox);
      // gables (ridge along local x: gables on the +-x ends)
      const rh = (d / 2) * Math.tan(s.pitch), top = h + 0.3;
      const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
      const gg = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false });
      for (const sx of [-1, 1]) put(wallKey, gg, T(sx * (w / 2 - 0.1) - 0.1 * (sx > 0 ? 1 : -1) * 0 - (sx > 0 ? 0.2 : 0) * 0, top, 0, 0, Math.PI / 2, 0).multiply(T(0, 0, -0.1)), HM, wallCol, wallKey === "brick" ? 1.6 : wallKey === "plank" ? 1.8 : 2.6, wallKey === "plank", ox);
      // roof slabs + ridge + eaves boards
      const ov = 0.45, slope = d / 2 / Math.cos(s.pitch) + ov, rl = w + 2 * ov * 0.8;
      for (const sz of [-1, 1]) {
        const cy = top + rh / 2 - (ov / 2) * Math.sin(s.pitch) + 0.08, cz = sz * (d / 4 + (ov / 2) * Math.cos(s.pitch));
        put("roof", box(rl, 0.16, slope), T(0, cy, cz, sz * s.pitch, 0, 0), HM, roof, 2.0, false, ox);
        put("trim", box(rl + 0.04, 0.22, 0.06), T(0, top - ov * Math.sin(s.pitch) - 0.02, sz * (d / 2 + ov * Math.cos(s.pitch) - 0.02)), HM, trim, 3);
      }
      put("trim", box(rl + 0.06, 0.22, 0.22), T(0, top + rh + 0.14, 0, Math.PI / 4, 0, 0), HM, roof, 3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // barge boards along the gable rakes
        const L = slope, cy = top + rh / 2 - 0.05, cz = sz * d / 4;
        put("trim", box(0.06, 0.24, L), T(sx * (rl / 2), cy, cz, sz * s.pitch, 0, 0), HM, trim, 3);
      }
      // corner boards (plank) / quoins (plaster)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(wallKey === "plaster" ? "stone" : "trim", box(0.2, h, 0.2), T(sx * (w / 2), h / 2 + 0.3, sz * (d / 2)), HM, wallKey === "plaster" ? "#d8d0c2" : trim, 2.2);
      if (wallKey !== "plank" && h > 4.5) for (const sz of [-1, 1]) put("trim", box(w + 0.1, 0.14, 0.1), T(0, 3.0, sz * (d / 2 + 0.02)), HM, trim, 3);
      // chimneys
      const nch = s.shed ? 0 : r() < 0.4 ? 2 : 1;
      for (let c = 0; c < nch; c++) {
        const cx = (c === 0 ? 1 : -1) * (w / 2 - 0.7), cz = (r() - 0.5) * d * 0.3, chH = rh + 1.4 + r() * 0.8;
        put("brick", box(0.75, chH, 0.75), T(cx, top + chH / 2, cz), HM, "#ffffff", 1.6);
        put("stone", box(0.95, 0.16, 0.95), T(cx, top + chH, cz), HM, "#9a948c", 2);
        put("pot", new THREE.CylinderGeometry(0.13, 0.16, 0.45, 8), T(cx + 0.15, top + chH + 0.3, cz), HM, "#a8583a", 2);
        put("pot", new THREE.CylinderGeometry(0.13, 0.16, 0.38, 8), T(cx - 0.17, top + chH + 0.27, cz + 0.1), HM, "#9c5034", 2);
        this.smokeAnchors.push(new THREE.Vector3(cx, top + chH + 0.6, cz).applyMatrix4(HM));
      }
      // windows + door on the sea front (local -z), the gable ends get one per floor + an attic window
      const floors = Math.max(1, Math.floor((h - 0.4) / 2.5)), nwin = Math.max(1, Math.floor((w - 0.6) / 1.9));
      const doorAt = s.shed ? 0 : Math.floor(r() * nwin);
      const addWin = (lx: number, ly: number, lz: number, ry: number, ww: number, wh: number) => {
        const W = T(lx, ly, lz, 0, ry, 0);
        const fr = (dx: number, dy: number, bw: number, bh: number, bd = 0.1) => put("trim", box(bw, bh, bd), W.clone().multiply(T(dx, dy, bd / 2)), HM, trim, 3);
        fr(0, wh / 2 + 0.06, ww + 0.24, 0.12); fr(0, -wh / 2 - 0.06, ww + 0.34, 0.1, 0.18); fr(-ww / 2 - 0.06, 0, 0.12, wh); fr(ww / 2 + 0.06, 0, 0.12, wh);
        fr(0, 0, 0.05, wh, 0.05); fr(0, wh * 0.1, ww, 0.05, 0.05);
        if (hasShut) for (const sx of [-1, 1]) put("shutter", box(ww * 0.55, wh + 0.05, 0.05), W.clone().multiply(T(sx * (ww * 0.55 / 2 + ww / 2 + 0.14), 0, 0.03)), HM, shut, 1.0, true);
        const on = rr() < 0.72 ? 1 : 0, k = 0.7 + rr() * 0.8, warm = new THREE.Color(2.6 * k, (1.25 + rr() * 0.45) * k, (0.38 + rr() * 0.25) * k);
        glass.push({ m: HM.clone().multiply(W).multiply(T(0, 0, 0.015)), w: ww, h: wh, warm, on });
        return on;
      };
      for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nwin; i++) {
        const lx = -w / 2 + (w / nwin) * (i + 0.5), ly = 0.3 + 1.45 + fl * 2.5;
        if (fl === 0 && i === doorAt) {
          const D = T(lx, 0.3, -d / 2, 0, Math.PI, 0);
          put("door", box(1.0, 2.1, 0.08), D.clone().multiply(T(0, 1.05, 0.04)), HM, door, 1.2, true);
          put("trim", box(1.3, 0.16, 0.14), D.clone().multiply(T(0, 2.18, 0.07)), HM, trim, 3);
          for (const sx of [-1, 1]) put("trim", box(0.12, 2.1, 0.12), D.clone().multiply(T(sx * 0.56, 1.05, 0.06)), HM, trim, 3);
          put("stone", box(1.5, 0.3, 0.6), D.clone().multiply(T(0, 0.12, 0.3)), HM, "#b8b0a4", 2);
          if (r() < 0.55) { // door lamp
            const bp = new THREE.Vector3(0, 2.55, 0.28).applyMatrix4(D).applyMatrix4(HM);
            const sg = new THREE.SphereGeometry(0.12, 10, 8); sg.translate(bp.x, bp.y, bp.z); bulbs.push(norm(sg));
            const arm = box(0.05, 0.05, 0.3); put("iron", arm, D.clone().multiply(T(0, 2.7, 0.15)), HM, "#222222", 3);
            this.practicals.push({ p: bp.clone().add(new THREE.Vector3(0, 0, 0)), color: new THREE.Color("#ffa04a"), i: 5, dist: 9, kind: "door" });
          }
          continue;
        }
        const on = addWin(lx, ly, -d / 2, Math.PI, 0.82, 1.2);
        if (on && fl === 0 && rr() < 0.35) this.practicals.push({ p: new THREE.Vector3(lx, ly - 0.3, -d / 2 - 0.8).applyMatrix4(HM), color: new THREE.Color("#ff9a4a"), i: 4, dist: 8, kind: "window" });
      }
      for (const sx of [-1, 1]) {
        for (let fl = 0; fl < floors; fl++) if (d > 4.5) addWin(sx * w / 2, 0.3 + 1.45 + fl * 2.5, (r() - 0.5) * d * 0.3, sx * Math.PI / 2, 0.75, 1.1);
        if (!s.shed) addWin(sx * w / 2, top + rh * 0.3, 0, sx * Math.PI / 2, 0.5, 0.6);
      }
      if (!s.shed) for (let i = 0; i < Math.max(1, nwin - 1); i++) addWin(-w / 2 + (w / Math.max(1, nwin - 1)) * (i + 0.5), 0.3 + 1.45 + (floors - 1) * 2.5, d / 2, 0, 0.8, 1.15);
    }
    this.buildChurch(parts, glass, put, box, T);
    // materials
    const rt = roofTiles();
    const mats: Record<string, THREE.Material> = {
      plaster: painted(kit, "painted_plaster_wall", { gain: 1.8, base: 0.0, nscale: 1.2 }),
      brick: textured(kit, "castle_brick_02_red", { nscale: 1.2, vc: true }),
      plank: painted(kit, "weathered_planks", { gain: 2.6, base: 0.12, nscale: 1.4 }),
      stone: textured(kit, "rock_wall_08", { nscale: 1.0, color: "#e8e2da", vc: true }),
      roof: new THREE.MeshStandardMaterial({ map: rt.map, normalMap: rt.nor, vertexColors: true, roughness: 0.8 }),
      trim: painted(kit, "wood_planks_dirt", { gain: 1.1, base: 0.55, nscale: 0.6, rough: 0.6 }),
      shutter: painted(kit, "weathered_planks", { gain: 2.2, base: 0.3, nscale: 1.2, rough: 0.6 }),
      door: painted(kit, "weathered_planks", { gain: 2.0, base: 0.35, nscale: 1.2, rough: 0.6 }),
      pot: vflat({ roughness: 0.9 }), iron: vflat({ roughness: 0.5, metalness: 0.4 }),
    };
    for (const [k, list] of Object.entries(parts)) {
      const g = mergeGeometries(list, false); if (!g) continue;
      const m = new THREE.Mesh(g, mats[k]); m.castShadow = true; m.receiveShadow = true; m.name = "town_" + k; this.group.add(m);
    }
    // glass
    const gl: THREE.BufferGeometry[] = [];
    for (const q of glass) {
      const p = new THREE.PlaneGeometry(q.w, q.h); p.applyMatrix4(q.m);
      const n = p.attributes.position.count, wa = new Float32Array(n * 3), on = new Float32Array(n);
      for (let i = 0; i < n; i++) { wa[i * 3] = q.warm.r; wa[i * 3 + 1] = q.warm.g; wa[i * 3 + 2] = q.warm.b; on[i] = q.on; }
      p.setAttribute("aWarm", new THREE.BufferAttribute(wa, 3)); p.setAttribute("aOn", new THREE.BufferAttribute(on, 1)); gl.push(p);
    }
    this.glassMat = windowGlassMaterial();
    const gm = new THREE.Mesh(mergeGeometries(gl, false)!, this.glassMat); gm.name = "town_glass"; gm.receiveShadow = false; this.group.add(gm);
    this.doorBulbs = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.85, 0.7) });
    if (bulbs.length) { const b = new THREE.Mesh(mergeGeometries(bulbs, false)!, this.doorBulbs); b.name = "town_bulbs"; this.group.add(b); }
  }
  // the church at the top of the town: nave + tower + spire
  private buildChurch(_parts: Record<string, THREE.BufferGeometry[]>, glass: { m: THREE.Matrix4; w: number; h: number; warm: THREE.Color; on: number }[],
    put: (key: string, g: THREE.BufferGeometry, local: THREE.Matrix4, house: THREE.Matrix4, col: string | THREE.Color, uv?: number, swap?: boolean, ox?: number) => void,
    box: (w: number, h: number, d: number) => THREE.BoxGeometry, T: (x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => THREE.Matrix4) {
    const x = 14, z = 66, base = H(x, z) + 0.2, HM = T(x, base, z, 0, 0.12, 0);
    put("stone", box(8, 9, 15), T(0, 4.2, 0), HM, "#e6dccb", 3);
    const tri = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(0, 4)]);
    for (const sz of [-1, 1]) put("stone", new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }), T(0, 8.7, sz * 7.4 - 0.1), HM, "#e6dccb", 3);
    for (const sx of [-1, 1]) put("roof", box(0.16, 5.9, 16), T(sx * 2.05, 10.7, 0, 0, 0, sx * 0.785), HM, "#4a5566", 2);
    put("stone", box(4.2, 15, 4.2), T(0, 7.3, -8.8), HM, "#ece3d2", 3);
    put("roof", new THREE.ConeGeometry(3.1, 9, 4), T(0, 19.3, -8.8, 0, Math.PI / 4, 0), HM, "#3f4a5a", 2);
    put("iron", box(0.08, 1.6, 0.08), T(0, 24.5, -8.8), HM, "#c9a865", 3); put("iron", box(0.7, 0.08, 0.08), T(0, 24.8, -8.8), HM, "#c9a865", 3);
    // tall windows
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) glass.push({ m: HM.clone().multiply(T(sx * 4.02, 4.6, -4.5 + i * 3, 0, sx * Math.PI / 2, 0)), w: 1.0, h: 3.2, warm: new THREE.Color(2.2, 1.4, 0.6), on: 1 });
    glass.push({ m: HM.clone().multiply(T(0, 12, -10.92, 0, Math.PI, 0)), w: 1.3, h: 1.3, warm: new THREE.Color(2.6, 1.8, 0.7), on: 1 });
    glass.push({ m: HM.clone().multiply(T(0, 3.6, -10.92, 0, Math.PI, 0)), w: 1.4, h: 2.6, warm: new THREE.Color(2.4, 1.3, 0.5), on: 1 });
  }
  setNight(k: number, sky: THREE.Color) {
    this.glassMat.uniforms.uNight.value = k; this.glassMat.uniforms.uSky.value.copy(sky);
    this.doorBulbs.color.setRGB(0.9 + 5 * k, 0.85 + 2.4 * k, 0.7 + 0.6 * k);
  }
}

function windowGlassMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uNight: { value: 0 }, uSky: { value: new THREE.Color("#86bdf2") } },
    vertexShader: `attribute vec3 aWarm; attribute float aOn; varying vec3 vWarm; varying float vOn; varying vec2 vUv; varying vec3 vWp;
      #include <fog_pars_vertex>
      void main(){ vWarm = aWarm; vOn = aOn; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uNight; uniform vec3 uSky; varying vec3 vWarm; varying float vOn; varying vec2 vUv; varying vec3 vWp;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        vec2 u = vUv;
        float bars = max(step(abs(u.x - 0.5), 0.035), step(abs(u.y - 0.55), 0.03));
        // day: dark glass with a painted sky reflection streak
        float streak = smoothstep(0.1, 0.0, abs(u.x + u.y * 0.6 - 0.75)) * 0.8 + smoothstep(0.06, 0.0, abs(u.x + u.y * 0.6 - 0.45)) * 0.4;
        vec3 day = mix(vec3(0.02, 0.035, 0.06), uSky * 0.55, u.y * 0.6) + uSky * streak * 0.5;
        // night: warm interior, brighter low, curtains darker at the sides, flicker-free variation
        float h = fract(sin(dot(floor(vWp.xz * 3.0), vec2(12.9, 78.2))) * 43758.5);
        vec3 lit = vWarm * (0.75 + 0.45 * (1.0 - u.y)) * (1.0 - 0.55 * smoothstep(0.32, 0.5, abs(u.x - 0.5))) * (0.85 + 0.3 * h);
        vec3 dark = vec3(0.012, 0.016, 0.03) + uSky * 0.05 * streak;
        vec3 night = mix(dark, lit, vOn);
        vec3 c = mix(day, night, uNight);
        c = mix(c, vec3(0.05, 0.04, 0.04), bars * 0.9);
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
}

/** deterministic layout: rows up the slope (sea front at -z), fish sheds on the east beach */
function layout(): Spec[] {
  const r = rngOf(1906), out: Spec[] = [];
  const rows: [number, number, number][] = [[19.5, -27, 26], [28.5, -15, 26], [37.5, -18, 24], [46.5, -14, 22], [55.5, -10, 6], [64, -6, 8], [64, 22, 34], [73, -14, 30]];
  let seed = 100;
  for (const [z, x0, x1] of rows) {
    let x = x0 + r() * 2;
    while (x < x1) {
      const w = 5.2 + r() * 3.2, d = 5 + r() * 2.2, gap = 0.6 + r() * 1.8, cx = x + w / 2;
      if (cx > x1) break;
      const nearGraves = Math.hypot(cx - (-24), z - 26) < 9;
      if (!nearGraves) {
        const t = r(), type: Spec["type"] = t < 0.45 ? "plaster" : t < 0.7 ? "brick" : "plank";
        const floors = r() < 0.55 ? 2 : r() < 0.85 ? 1 : 3;
        const rot = r() < 0.3 ? Math.PI / 2 : 0;
        out.push({ x: cx, z: z + (r() - 0.5) * 2.5, w: rot ? d : w, d: rot ? w : d, h: 0.4 + floors * 2.5 - 0.2 + r() * 0.4, yaw: rot + (r() - 0.5) * 0.12, pitch: 0.62 + r() * 0.25, type, seed: seed++ });
      }
      x += w + gap;
    }
  }
  // fish sheds on the east beach (low plank sheds)
  for (const [x, z, yaw] of [[19, 8, -0.15], [26, 6.5, -0.3], [33.5, 3.5, -0.45]] as const) out.push({ x, z, w: 6, d: 4.2, h: 2.6, yaw, pitch: 0.5, type: "plank", seed: seed++, shed: true });
  return out;
}
