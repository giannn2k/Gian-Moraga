// LEAD: the Stink cast as flat egg-style cards in the 3D world (pooled canvases, yaw-billboarded, NOINK layer so the
// world ink pass never outlines them: the cards carry their own drawn outline).
// Shadows (reference: real shaped card shadows + contact darkening):
//  - "sun" (default): an invisible shadow proxy per card, the same alpha-tested silhouette (MeshDepthMaterial +
//    alphaTest on the card texture) turned to face the sun so the ground gets the full figure shape whatever the camera
//    yaw, and pushed BIAS metres along the light ray (projection along the ray keeps the footprint; the extra depth stops
//    the proxy from shadowing its own card). The feet gap that this leaves is covered by
//  - a soft contact blob on the ground under the feet (multiply-dark plum, scaled with the card, fades on jumps).
//  - "card": the visible card itself casts (thin when the sun is side-on); "off": no cast shadow.
import * as THREE from "three";
import { Pool, Actor } from "../lighthouse/actors";
import { NOINK } from "../lighthouse/ink";
import type { CastItem } from "../common/film";
import { drawFor as drawStink, handOf as handStink } from "./drawstink";

export type CardReq = { key: string; w: number; h: number; k: number; draw: (p: never) => void };
export type Drawer = { drawFor: (it: CastItem, st: unknown, f: number) => CardReq; handOf: (it: CastItem, f?: number) => [number, number] };
export type CastOpts = { shadows?: "sun" | "card" | "off"; blob?: boolean; bias?: number; blobOpacity?: number };

const blobTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c); return t;
  };
})();
const BLOB_GEO = (() => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; })();

type Extra = { proxy: THREE.Mesh; pdm: THREE.MeshDepthMaterial; blob: THREE.Mesh };
const _v = new THREE.Vector3(), _d = new THREE.Vector3();

export class Cast {
  private pool = new Pool();
  private actors: Actor[] = [];
  private extras: Extra[] = [];
  private sun: THREE.DirectionalLight | null | undefined;
  opts: Required<CastOpts>;
  constructor(private root: THREE.Object3D, private dr: Drawer = { drawFor: drawStink as unknown as Drawer["drawFor"], handOf: handStink as Drawer["handOf"] }, opts: CastOpts = {}) {
    this.opts = { shadows: "sun", blob: true, bias: 0.35, blobOpacity: 0.55, ...opts };
  }
  /** the scene's shadow-casting directional light (searched once from the scene root; pass one to override) */
  setSun(l: THREE.DirectionalLight | null) { this.sun = l; }
  private findSun() {
    if (this.sun !== undefined && this.sun !== null) return this.sun;
    let top: THREE.Object3D = this.root; while (top.parent) top = top.parent;
    let best: THREE.DirectionalLight | null = null;
    top.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isDirectionalLight && (!best || (l.castShadow && !best.castShadow) || l.intensity > best.intensity)) best = l; });
    if (best) this.sun = best;
    return best as THREE.DirectionalLight | null;
  }
  private extra(i: number, ac: Actor) {
    while (this.extras.length <= i) {
      const pdm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide });
      // NB three's shadow pass copies map / alphaTest / side from the object's OWN material onto the depth material,
      // so the invisible proxy material carries the card texture + alphaTest too
      const proxy = new THREE.Mesh(ac.mesh.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, alphaTest: 0.5, side: THREE.DoubleSide }));
      proxy.customDepthMaterial = pdm; proxy.castShadow = true; proxy.receiveShadow = false; proxy.frustumCulled = false; proxy.renderOrder = -10;
      proxy.layers.set(NOINK); proxy.rotation.order = "YXZ";
      // white radial alpha gradient tinted plum (ref shadows are violet-plum, not black)
      const blob = new THREE.Mesh(BLOB_GEO, new THREE.MeshBasicMaterial({ map: blobTex(), color: "#2c1830", transparent: true, depthWrite: false, opacity: 0.4,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false, fog: false }));
      blob.layers.set(NOINK); blob.renderOrder = 0; blob.castShadow = false; blob.receiveShadow = false;
      this.root.add(proxy, blob);
      this.extras.push({ proxy, pdm, blob });
    }
    return this.extras[i];
  }
  update(f: number, items: CastItem[], cam: THREE.Camera, _cl?: unknown, st?: unknown) {
    cam.layers.enable(NOINK); // cards, proxies and blobs live on NOINK: the camera must see that layer (shadow pass uses it too)
    while (this.actors.length < items.length) this.actors.push(new Actor(this.root));
    items.forEach((it, i) => {
      const d = this.dr.drawFor(it, st, f);
      this.actors[i].r = this.pool.req(d.key, d.w, d.h, d.k, d.draw as never);
    });
    this.pool.flush();
    const sun = this.opts.shadows === "sun" ? this.findSun() : null;
    if (sun) { sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); _d.setFromMatrixPosition(sun.target.matrixWorld).sub(_v.setFromMatrixPosition(sun.matrixWorld)).normalize(); } // sun -> scene
    this.actors.forEach((ac, i) => {
      const it = items[i] as CastItem & { blob?: boolean; pose: string };
      const ex = this.extra(i, ac);
      ac.mesh.visible = !!it;
      ex.proxy.visible = !!it && this.opts.shadows === "sun"; ex.blob.visible = false;
      if (!it) return;
      ac.bind();
      const s = it.scale ?? 0.8;
      ac.mesh.position.set(it.p[0], it.p[1], it.p[2]);
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - it.p[0], cam.position.z - it.p[2]), 0);
      ac.mesh.scale.setScalar(s);
      ac.mesh.castShadow = this.opts.shadows === "card";
      ac.mesh.receiveShadow = true;
      if (ex.proxy.visible) {
        const pm = ex.proxy.material as THREE.MeshBasicMaterial;
        if (!ex.pdm.map && ac.mat.map) { ex.pdm.needsUpdate = true; pm.needsUpdate = true; }
        ex.pdm.map = ac.mat.map; pm.map = ac.mat.map;
        if (sun) {
          ex.proxy.rotation.set(0, Math.atan2(-_d.x, -_d.z), 0);
          ex.proxy.position.copy(ac.mesh.position).addScaledVector(_d, this.opts.bias * s);
        } else { ex.proxy.rotation.copy(ac.mesh.rotation); ex.proxy.position.copy(ac.mesh.position); }
        ex.proxy.scale.setScalar(s);
      }
      // contact blob under the feet (none in the water / mid-air)
      const who = it.who, jump = it.pose === "jump", swim = it.pose === "swim" || who === "fish";
      if (this.opts.blob && it.blob !== false && !swim) {
        const m = ex.blob.material as THREE.MeshBasicMaterial;
        const w = (who === "germ" ? 0.75 : 0.62) * s * (jump ? 0.7 : 1);
        ex.blob.visible = true;
        ex.blob.position.set(it.p[0], it.p[1] + 0.012, it.p[2]);
        ex.blob.scale.set(w, 1, w * 0.55);
        ex.blob.rotation.set(0, ac.mesh.rotation.y, 0);
        m.opacity = this.opts.blobOpacity * (jump ? 0.5 : 1);
      }
    });
    for (let i = items.length; i < this.extras.length; i++) { this.extras[i].proxy.visible = false; this.extras[i].blob.visible = false; }
  }
  /** prop working point for item i in world space (e.g. to spawn drips / smoke at the hand) */
  handWorld(it: CastItem, f: number, cam: THREE.Camera): THREE.Vector3 {
    const h = this.dr.handOf(it, f), s = it.scale ?? 0.8, yaw = Math.atan2(cam.position.x - it.p[0], cam.position.z - it.p[2]);
    return new THREE.Vector3(it.p[0], it.p[1], it.p[2]).add(new THREE.Vector3(h[0] * s, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)).add(new THREE.Vector3(0, h[1] * s, 0));
  }
}
