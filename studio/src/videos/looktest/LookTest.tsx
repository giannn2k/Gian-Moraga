// Look test: does "real CC0 assets + HDRI sky/IBL + water + flat cartoon card + ink/DOF/bloom/grade" reach the reference?
// One daytime harbour-dock shot. Not part of the film; it fixes the recipe the builders follow.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { InkPass, noInkFallback, NOINK } from "../lighthouse/ink";
import { LensBlur } from "../lighthouse/lensblur";
import { GradeEffect, GradeParams } from "../lighthouse/grade";
import { Pool, Actor } from "../lighthouse/actors";
import { bodyFront, Outfit } from "../lighthouse/toon";

type Kit = Record<string, THREE.Object3D>;
const MODELS = ["modular_wooden_pier", "wooden_barrels_01", "barrel_03", "wooden_crate_01", "wooden_crate_02", "lifebuoy", "ocean_buoy",
  "wooden_lantern_01", "street_lamp_01", "coastal_cliff_01", "coastal_cliff_02", "coast_rocks_01", "coast_rocks_02", "coast_land_rocks_02",
  "grass_medium_01", "wooden_bucket_01", "wooden_ladder", "rock_moss_set_01", "coast_rocks_03"];
const DECK = 1.3;
const look = () => (getInputProps() as { look?: { hdri?: string; exp?: number } }).look ?? {};

const useAssets = () => {
  const [a, setA] = useState<{ kit: Kit; hdr: THREE.DataTexture } | null>(null);
  const [h] = useState(() => delayRender("assets", { timeoutInMilliseconds: 170000 }));
  useEffect(() => {
    const gl = new GLTFLoader();
    Promise.all([
      Promise.all(MODELS.map((m) => gl.loadAsync(staticFile(`ph/glb/${m}.glb`)).then((g) => [m, g.scene] as const))),
      new RGBELoader().loadAsync(staticFile(`ph/hdri/${look().hdri ?? "kloofendal_48d_partly_cloudy_puresky"}_4k.hdr`)),
    ]).then(([ms, hdr]) => { setA({ kit: Object.fromEntries(ms), hdr }); continueRender(h); });
  }, [h]);
  return a;
};

const fit = (o: THREE.Object3D, size: number, axis: "x" | "y" | "z" = "y") => {
  const b = new THREE.Box3().setFromObject(o), s = new THREE.Vector3(); b.getSize(s);
  o.scale.multiplyScalar(size / Math.max(s[axis], 1e-6));
  const b2 = new THREE.Box3().setFromObject(o); o.position.y -= b2.min.y; return o;
};
const place = (root: THREE.Object3D, kit: Kit, name: string, size: number, x: number, y: number, z: number, yaw = 0, axis: "x" | "y" | "z" = "y") => {
  const o = fit(kit[name].clone(true), size, axis);
  const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.rotation.y = yaw;
  g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  root.add(g); return g;
};
// procedural tileable water normal map
const waterNormals = () => {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!;
  const img = g.createImageData(N, N), h = new Float32Array(N * N);
  const waves = Array.from({ length: 28 }, (_, i) => ({ kx: Math.round(Math.cos(i * 2.4) * (2 + (i % 7) * 2)), ky: Math.round(Math.sin(i * 2.4) * (2 + (i % 5) * 2)), a: 1 / (1 + (i % 7)), p: i * 1.7 }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / N) * Math.PI * 2 + w.p); h[y * N + x] = v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const n = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize(), i = (y * N + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};

// stylised sea: saturated deep blue body, fresnel to the sky horizon colour, scrolling normal-map ripples, sun glints.
// No mirror render target (deterministic, cheap, and the ref's water reads as painted, not as a photo mirror).
const stylSea = (nrm: THREE.Texture, sunDir: THREE.Vector3) => {
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsLib.fog, uN: { value: nrm }, uT: { value: 0 }, uSun: { value: sunDir },
      uDeep: { value: new THREE.Color("#0a3f86") }, uShal: { value: new THREE.Color("#04406a") }, uSky: { value: new THREE.Color("#79b4f4") } },
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uN; uniform float uT; uniform vec3 uSun, uDeep, uShal, uSky; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      vec3 nm(vec2 p){ return texture2D(uN, p).xyz * 2. - 1.; }
      void main(){
        vec2 p = vW.xz;
        vec3 n = nm(p * 0.045 + vec2(uT * 0.011, uT * 0.006)) + nm(p * 0.11 + vec2(-uT * 0.017, uT * 0.013)) * 0.7 + nm(p * 0.31 + vec2(uT * 0.03, -uT * 0.02)) * 0.4;
        n = normalize(vec3(n.x, 1.1, n.y));
        vec3 v = normalize(cameraPosition - vW);
        float fr = 0.04 + 0.96 * pow(1. - max(dot(n, v), 0.), 5.);
        float dist = length(cameraPosition - vW);
        vec3 body = mix(uShal, uDeep, smoothstep(5., 60., dist));
        vec3 r = reflect(-v, n);
        float g = pow(max(dot(r, normalize(uSun)), 0.), 220.);
        float rip = smoothstep(-0.25, 0.35, n.x + n.z);
        vec3 c = mix(body * (0.75 + 0.5 * rip), uSky, clamp(fr * 1.6, 0., 0.8)) + vec3(1., .95, .85) * g * 6.;
        c += vec3(0.6, 0.75, 0.85) * smoothstep(0.62, 0.9, n.x * 0.5 + n.z * 0.5 + 0.5) * 0.06;
        gl_FragColor = vec4(c, 1.);
        #include <fog_fragment>
      }` });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), m); w.rotation.x = -Math.PI / 2; w.receiveShadow = false; return w;
};
// painted saturated sky: deep blue zenith -> light horizon, fbm cumulus (ref skies are stylised, not photographic)
const skyDome = () => {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {},
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; }`,
    fragmentShader: `varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        float y = clamp(vD.y, 0., 1.);
        vec3 zen = vec3(0.020, 0.105, 0.52), mid = vec3(0.07, 0.30, 0.86), hor = vec3(0.42, 0.66, 0.95);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, y)); c = mix(c, zen, smoothstep(0.2, 0.75, y));
        vec2 uv = vD.xz / max(vD.y + 0.12, 0.05) * 1.3;
        float cl = fbm(uv * 0.9 + 3.1); cl = smoothstep(0.56, 0.74, cl) * smoothstep(0.02, 0.12, y);
        float sh = fbm(uv * 0.9 + 3.1 + vec2(0.05, 0.08));
        vec3 cc = mix(vec3(1.35, 1.33, 1.3), vec3(0.62, 0.7, 0.88), smoothstep(0.6, 0.8, sh) * 0.6);
        gl_FragColor = vec4(mix(c, cc, cl), 1.);
      }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), m); s.renderOrder = -1; return s;
};

const DAY: GradeParams = { ky: [0.03, 0.12, 0.29, 0.58, 0.83, 0.945, 1], sat: [1.05, 1.45, 1.25], tintS: [0.012, -0.01], tintM: [0, 0], tintH: [-0.01, 0.006], vig: [0.18, 0.42] };
const ADA: Outfit = { jacket: "#cf9a3a", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#b7bccb", dress: "#3f7d6e", skin: "#fbeee4", build: "adult" };

const Inner: React.FC<{ kit: Kit; hdr: THREE.DataTexture }> = ({ kit, hdr }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const W = useMemo(() => {
    const root = new THREE.Group();
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(gl); const env = pm.fromEquirectangular(hdr).texture;
    scene.background = null; scene.environment = env; root.add(skyDome());
    scene.backgroundIntensity = 1.0; scene.environmentIntensity = 0.9;
    scene.fog = new THREE.Fog("#8fc0f2", 90, 600);
    const sun = new THREE.DirectionalLight("#fff1dc", 3.2); sun.position.set(-25, 30, 18); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 150 }); root.add(sun, sun.target);
    const water = stylSea(waterNormals(), sun.position.clone().normalize()); root.add(water);
    // the dock: Poly Haven models are in real metres -> native scale. Pier deck raised to DECK above the water.
    const put = (name: string, x: number, y: number, z: number, yaw = 0, k = 1) => {
      const g = new THREE.Group(); g.add(kit[name].clone(true)); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(k);
      g.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      root.add(g); return g;
    };
    const pier = put("modular_wooden_pier", 0, 0, 0);
    pier.updateMatrixWorld(true);
    const rc = new THREE.Raycaster(new THREE.Vector3(0, 30, -3), new THREE.Vector3(0, -1, 0));
    const hit = rc.intersectObject(pier, true)[0]; const top = hit ? hit.point.y : 1;
    pier.position.y = DECK - top;
    const D = DECK;
    put("wooden_barrels_01", 0.9, D, -4.5, 0.4, 0.6);
    put("barrel_03", -1.0, D, 0.2, 0.2);
    put("wooden_crate_01", 1.0, D, -0.6, 0.3);
    put("wooden_crate_02", 0.95, D, 0.4, 0.1);
    put("wooden_crate_01", 1.05, D + 0.35, -0.5, 1.2);
    put("lifebuoy", -1.35, D + 0.46, -1.5, Math.PI / 2);
    put("wooden_lantern_01", 1.1, D + 0.81, 0.3, 0.5);
    put("wooden_bucket_01", -0.8, D, 2.6, 0);
    put("wooden_ladder", -1.5, D - 1.0, -6, 1.57);
    put("street_lamp_01", 1.2, D, -8, 0);
    put("ocean_buoy", 9, -0.9, -22, 0.3);
    put("ocean_buoy", -12, -0.9, -40, 1.3);
    put("coastal_cliff_01", -30, -1, -140, 0.35, 1.6);
    put("coastal_cliff_02", 60, -1, -170, -0.4, 1.8);
    put("coast_rocks_03", -22, -0.6, -30, 0.3, 0.6);
    put("rock_moss_set_01", 14, -0.4, -12, 1.7);
    void pier;
    const pool = new Pool(), ada = new Actor(root);
    ada.r = pool.req("ada", 900, 1500, 1.5, (p) => bodyFront(p, ADA, { mode: "stand", expr: "stern", look: 0.3, facing: 0, seed: 7 }));
    pool.flush(); ada.bind(); ada.mesh.visible = true; ada.mesh.position.set(-0.3, DECK, 2.2); ada.mesh.scale.setScalar(0.78);
    return { root, ada, water };
  }, [kit, hdr, gl, scene]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 4.0, widthFar: 2.6, color: "#0e0c14", angleLo: 48, angleHi: 62 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 1.0, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.7 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(DAY, 1),
  }), [camera, scene]);
  const cam = camera as THREE.PerspectiveCamera;
  const t = f / 30;
  cam.position.set(-1.0 + t * 0.05, DECK + 1.55, 6.8 - t * 0.3); cam.lookAt(0.1, DECK + 1.25, 0); cam.fov = 40; cam.updateProjectionMatrix();
  W.ada.mesh.rotation.y = Math.atan2(cam.position.x - W.ada.mesh.position.x, cam.position.z - W.ada.mesh.position.z);
  W.ada.mesh.layers.set(NOINK);
  ((W.water as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uT.value = t;
  noInkFallback(W.root);
  fx.lens.focus = cam.position.distanceTo(W.ada.mesh.position); fx.lens.cInf = 7;
  return (<>
    <primitive object={W.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const LookTest: React.FC = () => {
  const a = useAssets();
  if (!a) return null;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, toneMappingExposure: look().exp ?? 1.0 }} camera={{ fov: 40, near: 0.1, far: 2000 }}>
        <Inner kit={a.kit} hdr={a.hdr} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
