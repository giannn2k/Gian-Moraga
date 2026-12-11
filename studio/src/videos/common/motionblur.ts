// Camera motion blur (reference: whips/fly-throughs carry 30-60 px streaks @576 = 55-110 px @1080).
// A screen-space blur along the camera's per-frame image motion: linear (pan/tilt/whip) + radial (push/pull), 180° shutter.
// Put it after the lens blur, before bloom. velocityOf() derives the uniforms from two camera states (this frame, previous).
import { Effect } from "postprocessing";
import * as THREE from "three";

const frag = /* glsl */ `
uniform vec2 mbVel;    // uv units over the open shutter
uniform float mbZoom;  // radial scale change over the open shutter
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (abs(mbVel.x) + abs(mbVel.y) + abs(mbZoom) < 0.0006) { outputColor = inputColor; return; }
  vec4 acc = vec4(0.0);
  const int N = 16;
  for (int k = 0; k < N; k++) {
    float s = float(k) / float(N - 1) - 0.5;
    vec2 q = vec2(0.5) + (uv - vec2(0.5)) * (1.0 + mbZoom * s) + mbVel * s;
    acc += texture2D(inputBuffer, clamp(q, vec2(0.001), vec2(0.999)));
  }
  outputColor = acc / float(N);
}`;

export class MotionBlur extends Effect {
  constructor() {
    super("MotionBlur", frag, { uniforms: new Map<string, THREE.Uniform>([["mbVel", new THREE.Uniform(new THREE.Vector2())], ["mbZoom", new THREE.Uniform(0)]]) });
  }
  set(vel: THREE.Vector2, zoom: number) { (this.uniforms.get("mbVel")!.value as THREE.Vector2).copy(vel); this.uniforms.get("mbZoom")!.value = zoom; }
}

type CamState = { p: [number, number, number]; l: [number, number, number]; fov: number; roll: number };
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
/** image-space motion from `prev` to `cur` (both camOf results), scaled by `shutter` (0.5 = 180°), aspect = W/H */
export function velocityOf(cur: CamState, prev: CamState, aspect: number, shutter = 0.5, focusDist = 8) {
  const mk = (c: CamState) => {
    const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.05, 3000);
    cam.position.set(...c.p); cam.up.set(0, 1, 0); cam.lookAt(...c.l); cam.rotateZ(c.roll); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    return cam;
  };
  const a = mk(cur), b = mk(prev);
  // a point straight ahead of the current camera at the focus distance: where was it on the previous frame's image?
  a.getWorldDirection(tmpA); const P = a.position.clone().addScaledVector(tmpA, focusDist);
  const now = P.clone().project(a), was = P.clone().project(b);
  const vel = new THREE.Vector2((now.x - was.x) * 0.5, (now.y - was.y) * 0.5).multiplyScalar(shutter);
  // radial: change of apparent size of the focus plane (push) plus fov change (zoom)
  b.getWorldDirection(tmpB);
  const dPrev = Math.max(0.3, P.clone().sub(b.position).dot(tmpB));
  const fovK = Math.tan((prev.fov * Math.PI) / 360) / Math.tan((cur.fov * Math.PI) / 360);
  const zoom = (dPrev / focusDist) * fovK - 1;
  const cap = 0.16;
  if (vel.length() > cap) vel.setLength(cap);
  return { vel, zoom: Math.max(-0.2, Math.min(0.2, zoom * shutter)) };
}
