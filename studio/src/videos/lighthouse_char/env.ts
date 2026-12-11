// ENV owner: the built world (rock island, lighthouse + lamp + beam, shore cliff, twelve crosses, harbour town,
// rowboat) and its painted textures. world.ts calls buildEnv() once and animates the handles it returns.
import * as THREE from "three";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { TOP, ROOM_Y, LAMP, DOOR_ADA } from "./story";

export const lam = (color: THREE.ColorRepresentation, o: THREE.MeshLambertMaterialParameters = {}) => twoTone(new THREE.MeshLambertMaterial({ color, ...o }));
const rngOf = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

const stripeTex = () => {
  const c = document.createElement("canvas"); c.width = 128; c.height = 1024; const g = c.getContext("2d")!; const r = rngOf(5);
  g.fillStyle = "#e3dccd"; g.fillRect(0, 0, 128, 1024);
  g.fillStyle = "#a33a2c"; for (let i = 0; i < 4; i++) g.fillRect(0, 80 + i * 256, 128, 112);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(40,30,25,${0.03 + r() * 0.06})`; g.fillRect(r() * 128, r() * 1024, 1 + r() * 3, 30 + r() * 220); } // rain streaks
  for (let y = 0; y < 1024; y += 64) { g.fillStyle = "rgba(20,15,10,0.18)"; g.fillRect(0, y, 128, 2); } // stone courses
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 5; t.anisotropy = 8; return t;
};

/** handles world.ts animates every frame (contract between ENV and WORLD: keep these names and types) */
export type Env = {
  lampMat: THREE.MeshLambertMaterial; lampLight: THREE.PointLight; beam: THREE.Mesh; beamMat: THREE.ShaderMaterial;
  boat: THREE.Group; oars: THREE.Group[]; boatLantern: THREE.PointLight; townGlow: THREE.PointLight;
  /** optional per-frame hook for anything ENV animates itself (flags, flickering windows, ...) */
  update?: (f: number, cam: THREE.PerspectiveCamera) => void;
};

export function buildEnv(R: THREE.Object3D, rnd: () => number): Env {
  const E: Env = {
    lampMat: null as unknown as THREE.MeshLambertMaterial, lampLight: new THREE.PointLight("#ffa24a", 0, 70, 1.6),
    beam: null as unknown as THREE.Mesh, beamMat: null as unknown as THREE.ShaderMaterial,
    boat: new THREE.Group(), oars: [], boatLantern: new THREE.PointLight("#ff9a3c", 0, 12, 2), townGlow: new THREE.PointLight("#ff9a4a", 0, 28, 1.6),
  };
    // rock island
    const rockM = lam("#55606e", { flatShading: true });
    const rock = (x: number, y: number, z: number, s: number, sy = 1) => {
      const g = new THREE.DodecahedronGeometry(1, 1); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 0.8 + rnd() * 0.4; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, rockM); m.position.set(x, y, z); m.scale.set(s, s * sy, s); m.rotation.set(rnd() * 3, rnd() * 3, 0);
      m.castShadow = m.receiveShadow = true; R.add(m);
    };
    rock(0, -1, 0, 7, 0.55); rock(4.5, -0.6, 3, 3.6, 0.7); rock(-4.6, -0.8, 2.5, 3.8, 0.6); rock(2, -0.8, -4.5, 4.2, 0.6); rock(-3, -0.4, 5.8, 2.2, 0.8); rock(6.5, -0.6, -1, 2.4, 0.8);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.6), lam("#6b7480")); step.position.set(DOOR_ADA[0], DOOR_ADA[1] - 0.6, DOOR_ADA[2] - 0.2); step.rotation.y = -0.3; step.receiveShadow = step.castShadow = true; R.add(step);

    // lighthouse
    const iron = lam("#2a2f38"), capM = lam("#8a2a22");
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.8, TOP, 40), lam("#d2cabc", { map: stripeTex() }));
    body.position.y = TOP / 2 + 1.5; body.castShadow = body.receiveShadow = true; R.add(body);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.35, 40), iron); gallery.position.y = TOP + 1.6; gallery.castShadow = gallery.receiveShadow = true; R.add(gallery);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), iron); p.position.set(Math.cos(a) * 2.8, TOP + 2.2, Math.sin(a) * 2.8); R.add(p); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.045, 6, 64), iron); rail.rotation.x = Math.PI / 2; rail.position.y = TOP + 2.67; R.add(rail);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), iron); p.position.set(Math.cos(a) * 1.75, TOP + 3.1, Math.sin(a) * 1.75); p.castShadow = true; R.add(p); }
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: "#9cc0e0", transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.y = TOP + 3.1; glass.layers.set(NOINK); R.add(glass);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.12, 24), lam("#3a3f48")); floor.position.y = ROOM_Y - 0.06; floor.receiveShadow = true; R.add(floor);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.6, 8), capM); cap.position.y = TOP + 5.2; cap.castShadow = true; R.add(cap);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), capM); ball.position.y = TOP + 6.1; R.add(ball);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.25), lam("#3b2a20")); door.position.set(-0.95, 2.45, 2.45); door.rotation.y = -0.36; R.add(door);
    for (const [y, a] of [[9, 2.1], [16, 2.6], [21, 1.9]]) { const r = THREE.MathUtils.lerp(2.8, 1.9, (y - 1.5) / TOP) + 0.03; const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.12), iron); w.position.set(Math.cos(a) * r, y, Math.sin(a) * r); w.lookAt(0, y, 0); R.add(w); }
    // the lamp: brass drum + lens; emissive goes HDR when lit (bloom threshold 1.0 only catches it then)
    E.lampMat = lam("#c9a865", { emissive: new THREE.Color("#ffb560"), emissiveIntensity: 0 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 1.25, 20), E.lampMat); lamp.position.set(...LAMP); lamp.castShadow = true; R.add(lamp);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 0.8, 12), iron); stand.position.set(LAMP[0], ROOM_Y + 0.4, LAMP[2]); R.add(stand);
    E.lampLight.position.set(LAMP[0], LAMP[1] + 0.1, LAMP[2]); R.add(E.lampLight);
    E.beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { k: { value: 0 } },
      vertexShader: "varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform float k; varying float vY; void main(){ float a = pow(vY, 2.4) * k; gl_FragColor = vec4(vec3(1.0,0.7,0.36)*a, a); }",
    });
    const bg = new THREE.CylinderGeometry(0.45, 10, 150, 32, 1, true); bg.translate(0, -75, 0); bg.rotateX(Math.PI / 2);
    E.beam = new THREE.Mesh(bg, E.beamMat); E.beam.position.set(...LAMP); E.beam.layers.set(NOINK); R.add(E.beam);

    // shore cliff, the twelve crosses, the harbour town
    const cg = new THREE.BoxGeometry(60, 14, 22, 60, 14, 22); const cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); cp.setXYZ(i, x + Math.sin(y * 0.9 + z) * 0.4, y + (y > 6 ? Math.sin(x * 0.3) * 0.35 + Math.sin(z * 0.7) * 0.2 - 0.3 : 0), z + Math.sin(y * 1.3 + x * 0.4) * 0.9); }
    cg.computeVertexNormals();
    const cliff = new THREE.Mesh(cg, lam("#4a5a4a", { flatShading: true })); cliff.position.set(-34, 0, 64); cliff.castShadow = cliff.receiveShadow = true; R.add(cliff);
    const wood = lam("#6a4b32");
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(), row = i % 2, k = Math.floor(i / 2);
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), wood); v.position.y = 0.62;
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.13, 0.13), wood); h.position.y = 0.9;
      v.castShadow = h.castShadow = true; g.add(v, h);
      const x = -29.3 + k * 1.55 + row * 0.75; g.position.set(x >= -25.9 && x <= -24.5 ? x + (row ? 1.5 : -1.5) : x, 6.68, 55.2 + row * 1.5 + Math.sin(k) * 0.3);
      g.rotation.set((rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.16); R.add(g);
    }
    const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.25, 0.5) });
    for (let i = 0; i < 9; i++) {
      const hw = 2.4 + rnd() * 1.6, hh = 2.2 + rnd() * 1.4, hx = -50 + i * 4.4 + rnd(), hz = 66 + rnd() * 4;
      const house = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 2.8), lam(["#8a6a52", "#5e6c7a", "#9a7a5a"][i % 3])); house.position.set(hx, 6.8 + hh / 2, hz); house.castShadow = house.receiveShadow = true; R.add(house);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.78, 1.4, 4), lam("#3a3236")); roof.rotation.y = Math.PI / 4; roof.position.set(hx, 6.8 + hh + 0.7, hz); R.add(roof);
      if (rnd() < 0.85) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), win); w.position.set(hx + (rnd() - 0.5) * hw * 0.5, 6.8 + hh * 0.55, hz - 1.42); w.rotation.y = Math.PI; R.add(w); }
    }
    E.townGlow.position.set(-30, 10, 62); R.add(E.townGlow);

    // the rowboat
    const hg = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); hg.scale(0.95, 0.55, 2.3);
    const hull = new THREE.Mesh(hg, lam("#8a5532", { side: THREE.DoubleSide })); hull.position.y = 0.45; hull.castShadow = hull.receiveShadow = true; E.boat.add(hull);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 48), lam("#4a2e1c")); rim.rotation.x = Math.PI / 2; rim.scale.set(0.95, 2.3, 1); rim.position.y = 0.45; E.boat.add(rim);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.35), lam("#7a5236")); seat.position.set(0, 0.32, 0.25); E.boat.add(seat);
    const oarM = lam("#b89a70");
    for (const s of [-1, 1]) {
      const oar = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), oarM); shaft.rotation.z = Math.PI / 2; shaft.position.x = s * 1.3;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.26), oarM); blade.position.x = s * 2.75;
      oar.add(shaft, blade); oar.position.set(0, 0.62, 0.1); oar.userData.s = s; E.oars.push(oar); E.boat.add(oar);
    }
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.4, 0.8) }));
    bl.position.set(0, 1.0, -1.85); E.boat.add(bl);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6), iron); pole.position.set(0, 0.68, -1.85); E.boat.add(pole);
    E.boatLantern.position.set(0, 1.05, -1.85); E.boat.add(E.boatLantern);
    R.add(E.boat);

    return E;
}
