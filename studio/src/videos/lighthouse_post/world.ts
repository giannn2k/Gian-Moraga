// The lighthouse world: storm sea, rock island + lighthouse, the shore cliff with twelve crosses and the harbour town,
// Ada's rowboat, rain, lightning, the lamp and its beam. All world materials are the skill's two-tone Lambert
// (shade.ts) lit by a cold moon (directional light 0, the only shadow caster); warm light only from practicals
// (point lights, added back through shade.ts pointAcc). Ada is a lit flat card (actors.ts / cardshade.ts) on NOINK.
// Everything is a pure function of the frame number (Remotion may render frames out of order).
import * as THREE from "three";
import { LIGHTS } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor } from "./actors";
import { buildEnv, Env, lam } from "./env";
import { CARD_K } from "./cardshade";
import { INK } from "./toon";
import { adaCard } from "./ada";
import {
  FPS, TOP, ROOM_Y, LAMP, GRAVE_ADA, DOOR_ADA, ROOM_ADA, MATCH_F, STRIKE_F, LAMP_F, boatXZ, shotAt, camAt, lightningAt, lampAt, adaAnim,
  seg, smooth, V3,
} from "./story";

const P = LIGHTS.storm;
const rngOf = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const V = (a: V3) => new THREE.Vector3(...a);


// ---------------- sea ----------------
export const waveH = (x: number, z: number, t: number) =>
  0.55 * Math.sin(x * 0.17 + t * 1.3 + Math.sin(z * 0.11) * 1.4)
  + 0.38 * Math.sin(z * 0.23 - t * 1.7 + x * 0.05)
  + 0.18 * Math.sin((x + z) * 0.47 + t * 2.6)
  + 0.08 * Math.sin(x * 1.1 - z * 0.9 + t * 3.4);


export class World {
  root = new THREE.Group();
  private moon = new THREE.DirectionalLight("#ffffff", 1);
  private sea: THREE.Mesh; private seaBase: Float32Array;
  private foam: THREE.InstancedMesh; private foamXZ: [number, number, number][] = [];
  private sky: THREE.Mesh;
  private handLantern = new THREE.Group(); private handLight = new THREE.PointLight("#ff9a3c", 0, 10, 2);
  private flame: THREE.Mesh; private flameLight = new THREE.PointLight("#ff9142", 0, 8, 2);
  private rain: THREE.LineSegments; private rainSeed: number[][] = [];
  private pool = new Pool(); private ada: Actor;
  private E: Env;

  constructor() {
    const R = this.root, rnd = rngOf(11);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048); this.moon.shadow.bias = P.bias; this.moon.shadow.normalBias = P.normalBias;
    R.add(this.moon, this.moon.target);

    // sky dome: untoned gradient from horizon to top, storm bands, lightning lift
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uHor: { value: untone(P.hor) }, uTop: { value: untone(P.top) }, uFl: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform vec3 uHor; uniform vec3 uTop; uniform float uFl; varying vec3 vP;
        void main(){ float e = clamp(vP.y, 0.0, 1.0); vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.55, e));
          float band = 0.78 + 0.22 * sin(vP.x * 9.0 + vP.z * 5.0 + sin(vP.z * 13.0) * 1.5) * sin(e * 24.0);
          c *= mix(1.0, band, smoothstep(0.03, 0.2, e));
          c += vec3(0.55, 0.65, 0.95) * uFl * (0.4 + e);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.sky.layers.set(NOINK); this.sky.renderOrder = -10; R.add(this.sky);

    // sea: flat-shaded swell, recomputed every frame
    const seaGeo = new THREE.PlaneGeometry(240, 240, 190, 190); seaGeo.rotateX(-Math.PI / 2); seaGeo.translate(-10, 0, 25);
    this.seaBase = Float32Array.from(seaGeo.attributes.position.array as Float32Array);
    this.sea = new THREE.Mesh(seaGeo, lam("#245a8a", { flatShading: true }));
    this.sea.receiveShadow = true; R.add(this.sea);
    const FOAM = 1400;
    this.foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), lam("#c9d8e6"), FOAM);
    for (let i = 0; i < FOAM; i++) this.foamXZ.push([-60 + rnd() * 100, -20 + rnd() * 95, rnd() * 6]);
    R.add(this.foam);

    this.E = buildEnv(R, rnd);
    const iron = lam("#2a2f38");

    // Ada's hand lantern (graves, door) and the match flame
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.2, 0.75) }));
    const lt = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 8), iron); lt.position.y = 0.17;
    const lh = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 4, 12, Math.PI), iron); lh.position.y = 0.24;
    this.handLantern.add(lb, lt, lh); this.handLight.position.set(0, 0, 0.2); this.handLantern.add(this.handLight); R.add(this.handLantern);
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.8, 0.6) }));
    R.add(this.flame, this.flameLight);

    // rain around the camera
    const RAIN = 5000, rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RAIN * 6), 3));
    for (let i = 0; i < RAIN; i++) this.rainSeed.push([rnd(), rnd(), rnd(), 0.6 + rnd() * 0.6]);
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: "#b7cbea", transparent: true, opacity: 0.3, fog: false, depthWrite: false }));
    this.rain.frustumCulled = false; this.rain.layers.set(NOINK); R.add(this.rain);

    this.ada = new Actor(R);
    CARD_K.uNorm.value = 0; // night: let the cool moon tint darken the card instead of re-normalising it to day brightness
  }

  /** pose the world for frame f; returns the camera look target */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3 {
    const t = f / FPS, id = shotAt(f).id, fl = lightningAt(f), lit = lampAt(f);
    // camera
    const c = camAt(f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    if (cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();

    // light: moon two-tone, lightning lifts everything for a few frames
    const L = (a: number[], k: number) => new THREE.Vector3(a[0] * k, a[1] * k, a[2] * k);
    TONE.uLitCol.value.copy(L(P.lit, 1 + 2.2 * fl)); TONE.uShadeCol.value.copy(L(P.shade, 1 + 2.5 * fl)); TONE.uShadeLift.value.copy(L(P.lift, 1 + fl));
    TONE.uLambert.value = P.lambert; TONE.uSideK.value = P.sideK; TONE.uTerm.value = P.term; TONE.uSat.value = 1.05; TONE.uBounce.value.set(0, 0, 0);
    CHAR.uCharTint.value.copy(L(P.charTint, 1 + 0.9 * fl)); CHAR.uCharShade.value = P.charShade; CHAR.uGrad.value = P.charGrad; CHAR.uBodyGrad.value = P.bodyGrad; CHAR.uSideTint.value.set(...P.sideTint);
    (this.sky.material as THREE.ShaderMaterial).uniforms.uFl.value = fl;
    scene.fog = new THREE.Fog(untone(P.fog), P.fogNear, P.fogFar * (1 + fl * 0.5));

    // shadow box follows the shot subject; moon from high behind-left
    const subj: V3 = id === 1 ? GRAVE_ADA : id === 2 ? [0, 12, 0] : id === 3 ? [boatXZ(f)[0], 0, boatXZ(f)[1]] : id === 4 ? [0, 10, 2] : ROOM_ADA;
    const half = id === 2 || id === 4 ? 30 : id === 5 ? 6 : 14;
    Object.assign(this.moon.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 260 });
    this.moon.shadow.camera.updateProjectionMatrix();
    this.moon.target.position.set(...subj); this.moon.position.set(subj[0] - 45, subj[1] + 70, subj[2] - 30);
    this.moon.color.set("#ffffff"); this.moon.intensity = 1;

    // sea + foam
    const sp = this.sea.geometry.attributes.position.array as Float32Array, b = this.seaBase;
    for (let i = 0; i < sp.length; i += 3) sp[i + 1] = waveH(b[i], b[i + 2], t);
    this.sea.geometry.attributes.position.needsUpdate = true; this.sea.geometry.computeVertexNormals();
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
    this.foamXZ.forEach(([x, z, ph], i) => {
      const y = waveH(x, z, t), s = y > 0.45 ? (y - 0.45) * 2.2 * (0.6 + 0.4 * Math.sin(t * 2 + ph)) : 0;
      m4.compose(v.set(x, y + 0.05, z), q0, s3.set(s * 2.4, s * 0.35, s * 1.6)); this.foam.setMatrixAt(i, m4);
    });
    this.foam.instanceMatrix.needsUpdate = true;
    this.E.update?.(f, cam);

    // the boat rides the swell toward the island
    const [bx, bz] = boatXZ(f);
    this.E.boat.visible = id === 3;
    this.E.boat.position.set(bx, waveH(bx, bz, t) - 0.25, bz);
    this.E.boat.rotation.set(Math.sin(t * 1.7) * 0.08, Math.atan2(-6.3, -17), Math.sin(t * 1.3 + 1) * 0.1);
    const stroke = Math.sin(t * 4.2);
    for (const o of this.E.oars) { const s = o.userData.s as number; o.rotation.y = s * stroke * 0.45; o.rotation.z = s * (0.25 + Math.cos(t * 4.2) * 0.12); }
    this.E.boat.updateMatrixWorld(true);
    this.E.boatLantern.intensity = id === 3 ? 7 * (0.88 + 0.12 * Math.sin(t * 23) * Math.sin(t * 7)) : 0;
    this.E.townGlow.intensity = id === 1 ? 18 : 0;

    // lamp + beam
    this.E.lampMat.emissiveIntensity = lit * 2.2;
    this.E.lampLight.intensity = lit * 38;
    this.E.beamMat.uniforms.k.value = lit * 0.5; this.E.beam.visible = lit > 0;
    this.E.beam.rotation.y = -2.55 + (f - LAMP_F) / FPS * 1.5;

    // Ada: one card, placed per shot
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    const anim = adaAnim(f);
    let pos: THREE.Vector3;
    if (id === 1) pos = V(GRAVE_ADA);
    else if (id === 2) pos = V(GRAVE_ADA).setY(-50); // off stage
    else if (id === 3) pos = this.E.boat.localToWorld(new THREE.Vector3(0, 0.36, 0.25));
    else if (id === 4) pos = V(DOOR_ADA);
    else pos = V(ROOM_ADA);
    const card = adaCard(f, id, anim);
    this.ada.r = this.pool.req(card.key, card.w, card.h, card.k, card.draw);
    this.pool.flush(); this.ada.bind();
    this.ada.mesh.visible = id !== 2;
    pos.add(new THREE.Vector3(...anim.offset));
    this.ada.mesh.position.copy(pos);
    this.ada.mesh.rotation.set(0, Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z), anim.roll);
    this.ada.mesh.scale.set(1, anim.scaleY, 1);
    this.ada.mesh.castShadow = true;

    // hand lantern beside her lowered hand (graves, door); match flame at the raised hand (lantern room)
    const showHand = id === 1 || id === 4;
    this.handLantern.visible = showHand; this.handLight.intensity = showHand ? 4.5 * (0.9 + 0.1 * Math.sin(t * 19)) : 0;
    if (showHand) this.handLantern.position.copy(pos).addScaledVector(right, 0.42).add(new THREE.Vector3(0, 0.62, 0)).addScaledVector(cam.position.clone().sub(pos).setY(0).normalize(), 0.05);
    const strike = id === 5 && f >= MATCH_F;
    this.flame.visible = strike;
    if (strike) {
      this.flame.position.copy(pos).addScaledVector(right, 0.365).add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(cam.position.clone().sub(pos).setY(0).normalize(), 0.06);
      const flick = 1 + 0.22 * Math.sin(f * 2.7) * Math.sin(f * 1.3);
      const flare = 1 + 1.6 * Math.max(0, 1 - (f - MATCH_F) / 4); // the match head flares as it catches
      this.flame.scale.set(flick * flare, 1.7 * flick * flare, flick * flare);
      this.flameLight.position.copy(this.flame.position); this.flameLight.intensity = 3.2 * flare * flick;
    } else this.flameLight.intensity = 0;

    // rain
    const rp = this.rain.geometry.attributes.position.array as Float32Array, B = 26, C = cam.position;
    this.rainSeed.forEach(([a, bb, d, s], i) => {
      const x = C.x + (a - 0.5) * B, z = C.z + (d - 0.5) * B, y = C.y + B / 2 - ((bb * B + t * 22 * s) % B), o = i * 6;
      rp[o] = x; rp[o + 1] = y; rp[o + 2] = z; rp[o + 3] = x - 0.18; rp[o + 4] = y - 0.9; rp[o + 5] = z + 0.05;
    });
    this.rain.geometry.attributes.position.needsUpdate = true;
    this.rain.visible = !(id === 5 && C.distanceTo(V(LAMP)) < 1.9); // dry inside the lantern room

    return new THREE.Vector3(...c.look);
  }
}
export { INK };
