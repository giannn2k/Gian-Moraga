// WORLD: the land. One analytic heightfield H(x, z) (sea level y = 0, -z is the sea, the town at +z):
//  - the quay pad x -30..14, z 0..14 at 1.2 (the stone quay mesh sits on it),
//  - the town slope behind it (z 15..70, +0.26 m per m) with the graves hill at (-24, 26),
//  - the western highland at y ~8 with a cliff edge (polygon below) that runs south into the headland
//    (tower pad at (-45, 8, -35), crane pad at (-37, 8, -29)),
//  - an eastern shore that bends out to sea, hills behind everything.
// Rendered with a grass/rock PBR blend (slope + shore), its own tangent frames, vertex-colour variation.
import * as THREE from "three";
import { WorldKit } from "./assets";
import { clamp, fbm, lerp, smooth } from "./util";

export const TOWER = { x: -45, y: 8, z: -35 };
export const CRANE = { x: -37, y: 8, z: -29 };
export const GRAVES = { x: -24, z: 26 };
export const LANDING = { x: -38, y: 0.9, z: -42 };

// plateau edge (top of the cliff), counter-clockwise
const POLY: [number, number][] = [
  [-160, 70], [-160, -6], [-78, -8], [-64, -18], [-60, -34], [-53, -45], [-44, -46], [-37, -40], [-33, -31], [-32.5, -20],
  [-33, -8], [-33, 2], [-32.5, 14], [-31, 30], [-34, 70],
];
function sdPoly(x: number, z: number) {
  let d = Infinity, s = 1;
  for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
    const [ax, az] = POLY[j], [bx, bz] = POLY[i];
    const ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
    const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez));
    const dx = wx - ex * t, dz = wz - ez * t; d = Math.min(d, dx * dx + dz * dz);
    const c1 = z >= az, c2 = z < bz, c3 = ex * wz > ez * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d); // negative inside
}
/** shore line z of the mainland (east part) */
const coastZ = (x: number) => (x <= 14 ? 0 : -(x - 14) * 0.38 - Math.max(0, x - 40) * 0.25) + Math.sin(x * 0.21) * 1.2 * smooth(14, 24, x);

export function H(x: number, z: number) {
  // mainland (town side)
  const d = z - coastZ(x);
  const quay = x > -31 && x < 15 && z > -0.5 && z < 14.5;
  let hm = lerp(-4.5, 0.6, smooth(-6, 0.5, d)) + 0.8 * smooth(0.5, 6, d);
  hm += 0.26 * Math.max(0, z - 15) - 0.12 * Math.max(0, z - 70) + 2.4 * Math.exp(-((x - GRAVES.x) ** 2 + (z - GRAVES.z) ** 2) / 90);
  hm += (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 5 * smooth(20, 70, z) + (x > 14 ? (fbm(x * 0.05, z * 0.05, 3) - 0.45) * 3 * smooth(2, 14, d) + Math.max(0, x - 40) * 0.12 * smooth(0, 20, d) : 0);
  if (quay) hm = 1.2;
  // highland + headland
  const s = -sdPoly(x, z); // > 0 inside
  const n = fbm(x * 0.11 + 7, z * 0.11, 3) - 0.5;
  let hw = -5 + 13.2 * smooth(-4.5 + n * 3, 2.5 + n * 2, s) + Math.max(0, s - 6) * 0.04 + n * 0.8 * smooth(2, 6, s);
  // flat pads: tower, crane, and the walk between them
  const pad = (cx: number, cz: number, r: number, y: number) => { const k = smooth(r + 3, r, Math.hypot(x - cx, z - cz)); hw = lerp(hw, Math.max(y, hw * 0 + y), k * smooth(0, 1.5, s)); };
  pad(TOWER.x, TOWER.z, 7, 8); pad(CRANE.x, CRANE.z, 6, 8); pad(-35, -18, 5, 8);
  return Math.max(hm, hw);
}
/** rockiness 0..1 at a point (steep or near water) */
const rockAt = (x: number, z: number, h: number, slope: number) => clamp(smooth(0.45, 0.75, slope) + smooth(1.4, 0.2, h) * (x < -29 || x > 14 ? 1 : 0.4));

export function buildTerrain(kit: WorldKit, root: THREE.Object3D) {
  const X0 = -170, X1 = 170, Z0 = -90, Z1 = 210, S = 1.25;
  const nx = Math.round((X1 - X0) / S), nz = Math.round((Z1 - Z0) / S);
  const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const nrm = g.attributes.normal, n = p.count;
  const rock = new Float32Array(n), uvR = new Float32Array(n * 2), uv = g.attributes.uv as THREE.BufferAttribute, col = new Float32Array(n * 3);
  const cG = new THREE.Color(), dirt = new THREE.Color("#a58a62");
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(nrm.getX(i)), az = Math.abs(nrm.getZ(i)), slope = 1 - nrm.getY(i);
    uv.setXY(i, x / 5, z / 5);
    let r = rockAt(x, z, y, slope * 2.2);
    uvR[i * 2] = (az > ax ? x : z) / 13; uvR[i * 2 + 1] = (slope > 0.25 ? y * 1.6 : (az > ax ? z : x)) / 13;
    // vertex colour: patchy greens, warm dry tops, dark wet foot; a dirt path from the quay up the town and to the tower
    const v = fbm(x * 0.05 + 3, z * 0.05, 3);
    cG.setRGB(0.82 + v * 0.35, 0.9 + v * 0.3, 0.62 + v * 0.25);
    const path = Math.max(
      smooth(1.6, 0.6, Math.abs(x - (-4 + Math.sin(z * 0.08) * 3))) * smooth(13, 16, z) * smooth(70, 60, z),
      smooth(1.4, 0.5, distSeg(x, z, -33, -14, -41, -30)) * smooth(0, 1, y - 6),
    );
    if (path > 0) { cG.lerp(dirt, path); r = Math.max(r, path * 0.85); }
    if (y < 0.8) cG.multiplyScalar(0.75);
    rock[i] = r; col[i * 3] = cG.r; col[i * 3 + 1] = cG.g; col[i * 3 + 2] = cG.b;
  }
  g.setAttribute("aRock", new THREE.BufferAttribute(rock, 1));
  g.setAttribute("uvR", new THREE.BufferAttribute(uvR, 2));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = blendMaterial(kit);
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = true; mesh.name = "terrain";
  root.add(mesh);
  return mesh;
}
function distSeg(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez));
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
}

/** MeshStandardMaterial that blends grass and rock texture sets by the aRock attribute (each with its own UV set). */
export function blendMaterial(kit: WorldKit) {
  const G = kit.tex.aerial_grass_rock, R = kit.tex.rock_wall_08;
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tG: { value: G.map }, tGN: { value: G.nor }, tR: { value: R.map }, tRN: { value: R.nor } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aRock; attribute vec2 uvR; varying float vRock; varying vec2 vUvR; varying vec2 vUvG;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvRock = aRock; vUvR = uvR; vUvG = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
uniform sampler2D tG, tGN, tR, tRN; varying float vRock; varying vec2 vUvR; varying vec2 vUvG;
mat3 cotFrame(vec3 p, vec3 N, vec2 uv){ vec3 q0=dFdx(p), q1=dFdy(p); vec2 s0=dFdx(uv), s1=dFdy(uv);
  vec3 q1p=cross(q1,N), q0p=cross(N,q0); vec3 T=q1p*s0.x+q0p*s1.x; vec3 B=q1p*s0.y+q0p*s1.y;
  float det=max(dot(T,T),dot(B,B)); float sc=(det==0.0)?0.0:inversesqrt(det); return mat3(T*sc,B*sc,N); }`)
      .replace("#include <map_fragment>", `
  vec3 gC = texture2D(tG, vUvG).rgb, gC2 = texture2D(tG, vUvG * 0.23 + 0.31).rgb;
  gC = mix(gC, gC2, 0.35);
  vec3 rC = mix(texture2D(tR, vUvR).rgb, texture2D(tR, vUvR.yx * 0.41 + 0.3).rgb, 0.5);
  float strata = 0.5 + 0.5 * sin(vUvR.y * 23.0 + sin(vUvR.x * 5.0) * 1.5);
  rC *= mix(vec3(0.78, 0.74, 0.7), vec3(1.15, 1.08, 0.98), strata) * 1.15;
  float rk = smoothstep(0.0, 1.0, vRock);
  diffuseColor.rgb *= mix(gC * vec3(0.72, 1.12, 0.5), rC * vec3(0.95, 0.92, 0.9), rk);`)
      .replace("#include <normal_fragment_maps>", `
  {
    vec3 nG = texture2D(tGN, vUvG).xyz * 2.0 - 1.0; vec3 nR = texture2D(tRN, vUvR).xyz * 2.0 - 1.0;
    vec3 a = cotFrame(-vViewPosition, normal, vUvG) * vec3(nG.xy * 1.2, nG.z);
    vec3 b = cotFrame(-vViewPosition, normal, vUvR) * vec3(nR.xy * 1.4, nR.z);
    normal = normalize(mix(a, b, rk));
  }`);
  };
  return m;
}
