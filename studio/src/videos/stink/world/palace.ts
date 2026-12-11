// STINK WORLD: the Palace of Westminster (river front with buttress bays, three storeys of gothic windows, blind
// tracery bands, pinnacles, pavilions with corner turrets, steep slate roofs with iron cresting), the Victoria Tower,
// the central lantern spire, the clock tower (clock stage, belfry, spire), the river terrace, and old Westminster
// Bridge (stone arches, cutwaters, pier alcoves, lamps). Not a replica: a readable Victorian gothic silhouette.
import * as THREE from "three";
import { Buckets } from "../../lastmatch/world/util";
import { Mats } from "./mats";
import { T, box, cyl, archShape, archRing, archApex, pyramid } from "./geo";
import { lampPost } from "./props";
import { clockFace, flagTex } from "./tex";
import { PALACE, CLOCK, VICTORIA, BRIDGE, BANK_Y, NWALL_Z, ANCHORS } from "./layout";

const STONE = "#f0cf98", STONE_D = "#dcb682", TRIM = "#f8e2b8", ROOF = "#6a7598", IRON = "#30303c";
type Storey = [number, number, number]; // sill y (relative), height, width

/** gothic window: glass, hood-mould ring, mullion + transom, sill; in local coords of matrix M (facing +z) */
function windowAt(B: Buckets, M: THREE.Matrix4, x: number, sill: number, h: number, w: number, glow = false) {
  const k = 0.75, ap = archApex(w, k), spring = sill + h - ap;
  B.add(glow ? "winGlow" : "glass", new THREE.ShapeGeometry(archShape(w, sill, spring, k) as THREE.Shape, 6), M.clone().multiply(T(x, 0, 0.06)), glow ? "#ffffff" : "#c8d4f0");
  B.add("stone2", archRing(w, spring, k, 0.22, 0.3, sill), M.clone().multiply(T(x, 0, 0.02)), TRIM, 1.5);
  B.add("stone2", box(0.13, h - ap * 0.6, 0.14), M.clone().multiply(T(x, sill + (h - ap * 0.6) / 2, 0.1)), TRIM, 1.5);
  B.add("stone2", box(w, 0.12, 0.14), M.clone().multiply(T(x, sill + (h - ap) * 0.55, 0.1)), TRIM, 1.5);
  B.add("stone2", box(w + 0.5, 0.18, 0.4), M.clone().multiply(T(x, sill - 0.09, 0.15)), TRIM, 1.5);
}

/** a facade strip of length L in local coords (origin = left end at the base, facing +z). */
function facade(B: Buckets, M: THREE.Matrix4, L: number, H: number, bay: number, storeys: Storey[], o: { glowAt?: number; pin?: boolean; bands?: number[] } = {}) {
  const at = (x: number, y: number, z: number) => M.clone().multiply(T(x, y, z));
  B.add("stone", box(L, H, 1.0), at(L / 2, H / 2, -0.5), STONE, 3);
  B.add("stone2", box(L + 0.3, 1.2, 0.3), at(L / 2, 0.6, 0.12), STONE_D, 2);
  const n = Math.max(1, Math.round(L / bay)), bw = L / n;
  for (let i = 0; i <= n; i++) {
    const x = i * bw;
    B.add("stone2", box(0.7, H + 0.6, 0.55), at(x, (H + 0.6) / 2, 0.25), TRIM, 2);
    if (o.pin !== false) { B.add("stone2", box(0.5, 2.2, 0.5), at(x, H + 1.7, 0.25), TRIM, 2); B.add("stone2", pyramid(0.62, 2.4), at(x, H + 2.8, 0.25), TRIM, 2); }
  }
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * bw; for (let s = 0; s < storeys.length; s++) { const [sill, h, w] = storeys[s]; windowAt(B, M, x, sill, h, Math.min(w, bw - 1.2), o.glowAt === i && s === 0); } }
  for (const y of o.bands ?? []) { B.add("tracery", box(L, 1.3, 0.12), at(L / 2, y, 0.06), STONE, 2); B.add("stone2", box(L, 0.28, 0.32), at(L / 2, y + 0.75, 0.16), TRIM, 2); }
  // parapet with a pierced tracery band and small pinnacles
  B.add("tracery", box(L, 1.2, 0.5), at(L / 2, H + 0.6, 0.0), STONE, 2);
  B.add("stone2", box(L + 0.2, 0.2, 0.7), at(L / 2, H + 1.25, 0.0), TRIM, 2);
  for (let x = bw / 2; x < L; x += bw) B.add("stone2", pyramid(0.35, 1.3), at(x, H + 1.35, 0.0), TRIM, 2);
}

/** steep gabled roof range along local x: front at local z = 0 going back `d`, ridge rise r */
function roofRange(B: Buckets, M: THREE.Matrix4, L: number, d: number, y: number, r: number) {
  const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-d, 0), new THREE.Vector2(-d / 2, r)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(L, y, 0);
  B.add("roof", g, M, ROOF, 2.5);
  B.add("iron", box(L, 0.5, 0.06), M.clone().multiply(T(L / 2, y + r + 0.25, -d / 2)), IRON);
  for (let x = 2; x < L; x += 2.5) B.add("iron", cyl(0.03, 0.03, 0.8, 4), M.clone().multiply(T(x, y + r + 0.5, -d / 2)), IRON);
  for (let x = 6; x < L - 3; x += 12) { // little vent turrets / spirelets on the ridge
    B.add("stone2", box(1.6, 2.2, 1.6), M.clone().multiply(T(x, y + r * 0.6 + 1.1, -d / 2)), TRIM, 2);
    B.add("roof", pyramid(1.9, 3.4), M.clone().multiply(T(x, y + r * 0.6 + 2.2, -d / 2)), ROOF, 2);
  }
}

function turret(B: Buckets, x: number, y0: number, z: number, h: number, r: number, cap: number) {
  B.add("tracery", cyl(r, r * 1.08, h, 8), T(x, y0 + h / 2, z), STONE, 2);
  B.add("stone2", cyl(r * 1.2, r * 1.2, 0.4, 8), T(x, y0 + h - 0.2, z), TRIM, 2);
  B.add("roof", cyl(0.02, r * 1.12, cap, 8), T(x, y0 + h + cap / 2, z), ROOF, 2);
  B.add("gold", cyl(0.06, 0.06, 1.4, 4), T(x, y0 + h + cap + 0.6, z), "#ffffff");
}

export class Palace {
  group = new THREE.Group();
  /** post-1834 parts: clock tower (rises with setNew) and Victoria Tower + central spire */
  clockG = new THREE.Group(); newG = new THREE.Group();
  flag: THREE.Mesh;
  constructor(M: Mats) {
    const cells = new Map<number, Buckets>(), cell = (x: number) => { const k = Math.floor(x / 45); if (!cells.has(k)) cells.set(k, new Buckets()); return cells.get(k)!; };
    const NB = new Buckets(), CB = new Buckets();
    const y0 = BANK_Y, H = PALACE.h, zf = PALACE.z;
    const ST: Storey[] = [[1.8, 3.0, 1.6], [6.6, 4.6, 2.0], [12.6, 3.4, 1.7]];
    // ---- river front in segments between the pavilions
    const pav = [{ x: -113, w: 14 }, { x: -60, w: 14 }, { x: 4, w: 14 }, { x: 55, w: 14 }];
    const segs: [number, number][] = []; let cur = PALACE.x0;
    for (const p of pav) { if (p.x - p.w / 2 > cur) segs.push([cur, p.x - p.w / 2]); cur = p.x + p.w / 2; } if (cur < PALACE.x1) segs.push([cur, PALACE.x1]);
    const glowX = ANCHORS.palaceWindow.x;
    for (const [a, b] of segs) {
      const L = b - a, n = Math.round(L / 5), bw = L / n, gi = glowX > a && glowX < b ? Math.floor((glowX - a) / bw) : -1;
      for (let i = 0; i < n; i++) { // per bay so cells can cull
        const xa = a + i * bw, Bk = cell(xa);
        facade(Bk, T(xa, y0, zf), bw, H, bw, ST, { glowAt: i === gi ? 0 : -1, bands: [5.0, 11.2, 16.6] });
      }
      const Bk = cell((a + b) / 2);
      roofRange(Bk, T(a, y0 + H + 0.2, zf - 1.2), L, 10, 0, 6.5);
    }
    // pavilions: project 2.5 m, taller, 4 storeys, hipped roof + corner turrets
    for (const p of pav) {
      const Bk = cell(p.x), zp = zf + 2.5, HP = H + 5;
      facade(Bk, T(p.x - p.w / 2, y0, zp), p.w, HP, 3.5, [...ST, [17.6, 3.0, 1.5]], { bands: [5.0, 11.2, 16.6], pin: false });
      Bk.add("stone", box(p.w, HP, 2.5), T(p.x, y0 + HP / 2, zp - 1.75), STONE, 3);
      const roof = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4); roof.scale(p.w * 0.72, 8, 9 * 0.72); roof.translate(0, 4, 0);
      Bk.add("roof", roof, T(p.x, y0 + HP + 1.2, zp - 4.5), ROOF, 2.5);
      Bk.add("iron", box(p.w * 0.3, 0.7, 0.08), T(p.x, y0 + HP + 9.3, zp - 4.5), IRON);
      for (const s of [-1, 1]) turret(Bk, p.x + s * p.w / 2, y0, zp, HP + 4, 1.0, 5);
    }
    // ---- back mass, side wing facades, second roof range, courts
    {
      const L = PALACE.x1 - PALACE.x0, Bk = cell(-30);
      Bk.add("stone", box(L, H - 1, PALACE.depth - 2), T((PALACE.x0 + PALACE.x1) / 2, y0 + (H - 1) / 2, zf - 1 - (PALACE.depth - 2) / 2), STONE_D, 3);
      roofRange(Bk, T(PALACE.x0, y0 + H - 0.8, zf - 20), L, 11, 0, 7);
      facade(cell(PALACE.x1), T(PALACE.x1, y0, zf, 0, Math.PI / 2), PALACE.depth, H, 5, ST, { bands: [5.0, 11.2, 16.6] });
    }
    // ---- central lantern tower + spire
    {
      const Bk = NB, cx = -30, cz = -64, b = y0 + H;
      Bk.add("tracery", cyl(4.6, 5, 20, 8), T(cx, b + 10, cz), STONE, 2);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; windowAt(Bk, T(cx + Math.sin(a) * 4.45, b + 6, cz + Math.cos(a) * 4.45, 0, a), 0, 0, 8, 1.8); }
      Bk.add("stone2", cyl(5.3, 5.3, 0.8, 8), T(cx, b + 20.4, cz), TRIM, 2);
      Bk.add("roof", cyl(0.05, 4.8, 26, 8), T(cx, b + 21 + 13, cz), ROOF, 2.5);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; Bk.add("stone2", pyramid(0.7, 5), T(cx + Math.sin(a) * 5.1, b + 21, cz + Math.cos(a) * 5.1), TRIM, 2); }
      Bk.add("gold", cyl(0.1, 0.1, 3, 4), T(cx, b + 48, cz), "#ffffff");
    }
    // ---- Victoria Tower
    {
      const V = VICTORIA, Bk = NB, top = y0 + 86, w = V.w;
      Bk.add("tracery", box(w, 86, w), T(V.x, y0 + 43, V.z), STONE, 2);
      for (const [ry, dx, dz] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]] as const) {
        const Mf = T(V.x + dx * w / 2, y0, V.z + dz * w / 2, 0, ry);
        for (const [sill, h] of [[22, 9], [36, 9], [50, 9], [64, 11], [79, 5]]) for (const x of [-6, 0, 6]) windowAt(Bk, Mf, x, sill, h, 2.6);
        for (const y of [20, 34, 48, 62, 77]) Bk.add("stone2", box(w, 0.5, 0.5), Mf.clone().multiply(T(0, y, 0.2)), TRIM, 2);
        if (ry === 0) { Bk.add("stone2", archRing(8, 7, 0.7, 0.7, 0.8, 0), Mf.clone().multiply(T(0, 0, 0.0)), TRIM, 2); Bk.add("dark", new THREE.ShapeGeometry(archShape(8, 0, 7, 0.7) as THREE.Shape, 6), Mf.clone().multiply(T(0, 0, 0.05)), "#3a2a3a"); }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) turret(Bk, V.x + sx * w / 2, y0, V.z + sz * w / 2, 96, 2.3, 6);
      Bk.add("tracery", box(w + 0.6, 2.4, w + 0.6), T(V.x, top + 1.2, V.z), STONE, 2);
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const u = -w / 2 + 2 + i * 2.6; Bk.add("stone2", pyramid(0.6, 3), T(V.x + u, top + 2.4, V.z + s * w / 2), TRIM, 2); Bk.add("stone2", pyramid(0.6, 3), T(V.x + s * w / 2, top + 2.4, V.z + u), TRIM, 2); }
      Bk.add("roof", new THREE.ConeGeometry(w * 0.68, 5, 4, 1).rotateY(Math.PI / 4), T(V.x, top + 3, V.z), ROOF, 2);
      Bk.add("iron", cyl(0.15, 0.2, 22, 6), T(V.x, top + 11, V.z), IRON);
    }
    // ---- clock tower (+ link wing to the palace)
    {
      const C = CLOCK, Bk = CB, w = C.w, sh = 58;
      Bk.add("stone", box(C.x - C.w / 2 - PALACE.x1, 13, 12), T((PALACE.x1 + C.x - C.w / 2) / 2, y0 + 6.5, zf - 6), STONE_D, 3);
      Bk.add("tracery", box(w, sh - y0, w), T(C.x, (sh + y0) / 2, C.z), STONE, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) Bk.add("stone2", box(0.9, sh - y0 + 1, 0.9), T(C.x + sx * w / 2, (sh + y0) / 2, C.z + sz * w / 2), TRIM, 2);
      for (const [ry, dx, dz] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]] as const) {
        const Mf = T(C.x + dx * w / 2, 0, C.z + dz * w / 2, 0, ry);
        for (let y = 12; y < sh - 6; y += 9) for (const x of [-2.6, 0, 2.6]) windowAt(Bk, Mf, x, y, 3.2, 0.9);
        for (let y = 10; y < sh; y += 9) Bk.add("stone2", box(w, 0.35, 0.35), Mf.clone().multiply(T(0, y, 0.15)), TRIM, 2);
        // clock stage face
        const Mc = T(C.x + dx * (w / 2 + 0.6), 0, C.z + dz * (w / 2 + 0.6), 0, ry);
        Bk.add("gold", box(8.4, 8.4, 0.3), Mc.clone().multiply(T(0, 65, 0.05)), "#e8c070");
        Bk.add("gold", new THREE.TorusGeometry(3.65, 0.22, 6, 32), Mc.clone().multiply(T(0, 65, 0.3)), "#ffffff");
        for (const x of [-3.2, 0, 3.2]) { Bk.add("dark", new THREE.ShapeGeometry(archShape(1.7, 74.0, 79.2, 0.8) as THREE.Shape, 4), Mc.clone().multiply(T(x, 0, -1.06)), "#3a2c48");
          Bk.add("stone2", box(0.3, 5.6, 0.3), Mc.clone().multiply(T(x + 1.0, 76.4, -1.0)), TRIM, 2); }
      }
      Bk.add("tracery", box(w + 1.2, 14, w + 1.2), T(C.x, 65, C.z), STONE, 2);
      Bk.add("stone2", box(w + 2.0, 0.8, w + 2.0), T(C.x, 72.4, C.z), TRIM, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { Bk.add("stone2", box(1.0, 3, 1.0), T(C.x + sx * (w / 2 + 0.5), 74.3, C.z + sz * (w / 2 + 0.5)), TRIM, 2); Bk.add("stone2", pyramid(1.2, 4), T(C.x + sx * (w / 2 + 0.5), 75.8, C.z + sz * (w / 2 + 0.5)), TRIM, 2); }
      Bk.add("stone", box(w - 1, 8.4, w - 1), T(C.x, 77, C.z), STONE, 3);
      Bk.add("roof", new THREE.ConeGeometry((w - 0.6) * 0.7071, 16, 4, 1).rotateY(Math.PI / 4).translate(0, 8, 0), T(C.x, 81.2, C.z), "#5a6890", 2);
      for (const [dx, dz, ry] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]] as const) {
        Bk.add("stone2", box(1.8, 2.4, 1.2), T(C.x + dx * 3.6, 85, C.z + dz * 3.6, 0, ry), TRIM, 2);
        Bk.add("gold", pyramid(1.9, 1.6), T(C.x + dx * 3.6, 86.2, C.z + dz * 3.6, 0, ry), "#ffffff");
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) Bk.add("roof", pyramid(1.3, 6), T(C.x + sx * (w / 2 - 0.8), 81.2, C.z + sz * (w / 2 - 0.8)), "#5a6890", 2);
      for (const y of [86.5, 90.5]) { const s = (97.2 - y) / 16 * (w - 0.6); Bk.add("gold", box(s + 0.12, 0.25, s + 0.12), T(C.x, y, C.z), "#ffffff"); }
      Bk.add("gold", cyl(0.12, 0.2, 4, 6), T(C.x, 98.5, C.z), "#ffffff"); Bk.add("gold", new THREE.SphereGeometry(0.45, 10, 8), T(C.x, 99.4, C.z), "#ffffff");
    }
    // ---- terrace: paving + river parapet + lamps
    {
      const Bk = cell(0), x0 = PALACE.x0 - 2, x1 = BRIDGE.x - BRIDGE.w / 2;
      Bk.add("pavers", box(x1 - x0, 0.4, 4.6), T((x0 + x1) / 2, y0 - 0.2, NWALL_Z - 2.3), "#e8dcc8", 2.5);
      Bk.add("tracery", box(x1 - x0, 1.0, 0.45), T((x0 + x1) / 2, y0 + 0.5, NWALL_Z - 0.25), STONE, 2);
      Bk.add("stone2", box(x1 - x0, 0.16, 0.6), T((x0 + x1) / 2, y0 + 1.06, NWALL_Z - 0.25), TRIM, 2);
      for (let x = x0 + 2.5; x < x1; x += 7.5) { Bk.add("stone2", box(0.6, 1.5, 0.6), T(x, y0 + 0.75, NWALL_Z - 0.25), TRIM, 2); Bk.add("stone2", pyramid(0.7, 1.2), T(x, y0 + 1.5, NWALL_Z - 0.25), TRIM, 2); }
      for (let x = x0 + 10; x < x1; x += 30) lampPost(cell(x), x, y0, NWALL_Z - 1.0, 4.0);
    }
    // ---- old Westminster Bridge
    {
      const Bd = BRIDGE, Bk = cell(Bd.x), L = Bd.z1 - Bd.z0, nA = 13, pier = 2.6, ab = 2, span = (L - 2 * ab - (nA - 1) * pier) / nA, spring = 1.8;
      const s = new THREE.Shape(); s.moveTo(-Bd.z1, -3); s.lineTo(-Bd.z0, -3); s.lineTo(-Bd.z0, Bd.y); s.lineTo(-Bd.z1, Bd.y); s.lineTo(-Bd.z1, -3);
      const piers: number[] = [];
      for (let i = 0; i < nA; i++) {
        const zc = Bd.z0 + ab + span / 2 + i * (span + pier), uc = -zc; if (i) piers.push(zc - span / 2 - pier / 2);
        const sc = 1 - Math.abs(i - (nA - 1) / 2) / nA * 0.5, r = span / 2, sp = spring + (1 - sc) * 0.2;
        const p = new THREE.Path(); p.moveTo(uc - r, -2.5); p.lineTo(uc + r, -2.5); p.lineTo(uc + r, sp); p.absarc(uc, sp, r, 0, Math.PI, false); p.lineTo(uc - r, -2.5); s.holes.push(p);
      }
      const g = new THREE.ExtrudeGeometry(s, { depth: Bd.w, bevelEnabled: false, curveSegments: 10 }); g.rotateY(Math.PI / 2); g.translate(Bd.x - Bd.w / 2, 0, 0);
      // rotateY(+90): shape x -> world -z ... we built the shape with u = -z, so z = u * -1 -> correct orientation
      Bk.add("stone2", g, undefined, "#e6d2b0", 2.5);
      Bk.add("cobble", box(Bd.w - 1.2, 0.2, L), T(Bd.x, Bd.y + 0.1, (Bd.z0 + Bd.z1) / 2), "#c8b8a8", 2);
      for (const sx of [-1, 1]) {
        Bk.add("stone2", box(0.6, 1.1, L), T(Bd.x + sx * (Bd.w / 2 - 0.3), Bd.y + 0.55, (Bd.z0 + Bd.z1) / 2), "#ecd8b8", 2);
        Bk.add("stone2", box(0.8, 0.18, L), T(Bd.x + sx * (Bd.w / 2 - 0.3), Bd.y + 1.18, (Bd.z0 + Bd.z1) / 2), "#f6e6c8", 2);
        Bk.add("stone2", box(0.5, 0.45, L), T(Bd.x + sx * (Bd.w / 2 + 0.05), Bd.y - 0.6, (Bd.z0 + Bd.z1) / 2), "#f6e6c8", 2);
        for (const z of piers) {
          Bk.add("stone2", box(2.0, 12, 2.0), T(Bd.x + sx * (Bd.w / 2 + 0.1), Bd.y - 6, z, 0, Math.PI / 4), "#dcc6a4", 2);       // cutwater
          Bk.add("stone2", cyl(1.6, 1.6, 2.6, 8, false), T(Bd.x + sx * (Bd.w / 2 + 0.3), Bd.y + 1.3, z), "#ecd8b8", 2);          // alcove
          Bk.add("stone2", new THREE.SphereGeometry(1.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), T(Bd.x + sx * (Bd.w / 2 + 0.3), Bd.y + 2.6, z), "#f2e2c4", 2);
        }
        for (let z = Bd.z0 + 6; z < Bd.z1; z += 13) lampPost(Bk, Bd.x + sx * (Bd.w / 2 - 0.9), Bd.y + 0.2, z, 3.6);
      }
      // approach ramps
      Bk.add("stone2", box(Bd.w, 6, 22), T(Bd.x, Bd.y - 3.2, Bd.z0 - 10, -Math.atan2(Bd.y - BANK_Y, 22) * 0.0), "#dcc6a4", 2.5);
      Bk.add("stone2", box(Bd.w, 6, 22), T(Bd.x, Bd.y - 3.2, Bd.z1 + 10), "#dcc6a4", 2.5);
    }
    for (const Bk of cells.values()) Bk.build(M, this.group);
    NB.build(M, this.newG); CB.build(M, this.clockG); this.group.add(this.newG, this.clockG);
    // clock faces (4) as separate textured quads
    const cf = new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.4, emissive: new THREE.Color("#30281c"), emissiveMap: null });
    for (const [ry, dx, dz] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]] as const) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(3.5, 40), cf); m.position.set(CLOCK.x + dx * (CLOCK.w / 2 + 0.95), 65, CLOCK.z + dz * (CLOCK.w / 2 + 0.95)); m.rotation.y = ry; m.receiveShadow = true; this.clockG.add(m);
    }
    // flag on the Victoria Tower
    this.flag = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5, 12, 4), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.8 }));
    this.flag.position.set(VICTORIA.x + 4.6, BANK_Y + 86 + 18.5, VICTORIA.z); this.newG.add(this.flag);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  /** old = 1834 palace (no Victoria Tower / spire / clock tower); rise 0..1 slides the clock tower up out of the ground */
  setEra(old: boolean, rise = 1) {
    const k = Math.min(1, Math.max(0, old ? rise : 1));
    this.newG.visible = this.clockG.visible = k > 0.001;
    this.clockG.position.y = -102 * (1 - k); this.newG.position.y = -104 * (1 - Math.min(1, k * 1.15));
  }
  update(t: number) {
    const p = (this.flag.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 4.5; p.setZ(i, Math.sin(x * 0.7 - t * 4) * 0.35 * (x / 9)); }
    p.needsUpdate = true;
  }
}
