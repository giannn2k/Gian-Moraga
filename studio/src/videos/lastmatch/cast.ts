// LEAD: puts the cast (shots.ts CastItem[]) into the world as flat cards, plus hand props (match flame, lantern glow).
// drawFor() is the only place that knows the character drawing API.
import * as THREE from "three";
import { Pool, Actor } from "../lighthouse/actors";
import type { CastItem } from "../common/film";
import type { WorldState } from "./world";
import { drawFor as drawLM, handOf as handLM } from "./drawcast";
export type Drawer = { drawFor: (it: CastItem, st: WorldState) => { key: string; w: number; h: number; k: number; draw: (p: never) => void }; handOf: (it: CastItem) => [number, number] };

const glowTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,250,230,1)"); gr.addColorStop(0.18, "rgba(255,200,110,0.9)");
    gr.addColorStop(0.5, "rgba(255,140,40,0.25)"); gr.addColorStop(1, "rgba(255,120,30,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();

type Prop = { glow: THREE.Sprite; light: THREE.PointLight };
export class Cast {
  private pool = new Pool();
  private actors: Actor[] = [];
  private props: Prop[] = [];
  constructor(private root: THREE.Object3D, private dr: Drawer = { drawFor: drawLM as Drawer["drawFor"], handOf: handLM as Drawer["handOf"] }) {}
  private prop(i: number) {
    while (this.props.length <= i) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(4, 3, 2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      const light = new THREE.PointLight("#ffab55", 0, 9, 1.8);
      glow.layers.set(3); this.root.add(glow, light); this.props.push({ glow, light });
    }
    return this.props[i];
  }
  update(f: number, items: CastItem[], cam: THREE.PerspectiveCamera, _cl: unknown, st: WorldState) {
    while (this.actors.length < items.length) this.actors.push(new Actor(this.root));
    items.forEach((it, i) => {
      const d = this.dr.drawFor(it, st);
      this.actors[i].r = this.pool.req(d.key, d.w, d.h, d.k, d.draw as never);
    });
    this.pool.flush();
    let np = 0;
    this.actors.forEach((ac, i) => {
      const it = items[i];
      ac.mesh.visible = !!it;
      if (!it) return;
      ac.bind();
      const s = it.scale ?? (it.who.startsWith("worker") || it.who === "master" ? 0.84 : 0.78);
      ac.mesh.position.set(it.p[0], it.p[1], it.p[2]);
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - it.p[0], cam.position.z - it.p[2]), 0);
      ac.mesh.scale.setScalar(s);
      ac.mesh.castShadow = st.light !== "storm";
      // hand prop light
      if (it.hand === "match" || it.hand === "lantern") {
        const h = this.dr.handOf(it); // design-space offset in metres at scale 1: [right, up]
        const pr = this.prop(np++);
        const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ac.mesh.rotation.y);
        const pos = ac.mesh.position.clone().addScaledVector(right, h[0] * s).add(new THREE.Vector3(0, h[1] * s + (it.hand === "match" ? 0.06 : 0), 0));
        pos.addScaledVector(new THREE.Vector3().subVectors(cam.position, pos).normalize(), 0.05);
        const flick = 0.9 + 0.1 * Math.sin(f * 1.7) * Math.sin(f * 0.63);
        const on = it.hand === "match" ? (it.flame ?? 0) : 1;
        pr.glow.position.copy(pos); pr.glow.scale.setScalar((it.hand === "match" ? 0.22 : 0.42) * on * flick * (it.hand === "match" && on < 1 ? 1 + (1 - on) * 2 : 1));
        pr.glow.visible = on > 0.01;
        pr.light.position.copy(pos); pr.light.intensity = (it.hand === "match" ? 6 : 4) * on * flick;
      }
    });
    for (let i = np; i < this.props.length; i++) { this.props[i].glow.visible = false; this.props[i].light.intensity = 0; }
  }
}
