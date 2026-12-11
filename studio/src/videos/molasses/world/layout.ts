// MOLASSES WORLD: the map (metres, y up, ground y = 0). The harbour is at -z, the town climbs away at +z.
//  - Commercial Street runs along x (roadway z -6..4, brick sidewalks to z -8 / 6); the El runs above it.
//  - The tank stands on a fenced lot on the harbour side of Commercial St, centred on x = 0.
//  - Foster Street (the "street" of most shots) runs inland along +z from Commercial St, x -7..7, so a camera in it
//    looking -z sees the El crossing the view and the tank looming at the end of the street.
//  - Quay edge at z = -42, sea level y = -1.6. Wharf + pier at x = 22. Fireboat out at (44, -1.6, -84).
import * as THREE from "three";

export const SEA_Y = -1.6;
export const QUAY_Z = -42;
export const TANK = { x: 0, z: -24, r: 12.5, h: 15, roof: 2.6 };
export const COMM = { z0: -6, z1: 4, walk0: -8, walk1: 6 };     // Commercial St roadway + sidewalks
export const FOSTER = { x0: -7, x1: 7, road0: -4.5, road1: 4.5 }; // Foster St (walls at +-7, roadway +-4.5)
export const EL = { z: -1, colZ: [-5.2, 3.2] as const, colX0: -2, span: 13, bottom: 6.0, girder: 1.5, x0: -125, x1: 125 };
export const LOT = { x0: -19, x1: 19, z0: -40, z1: -8.6, gate: [-6.5, 8.5] as const };
export const WHARF = { x: 22, z: QUAY_Z };

/** ground top at (x, z): land 0, sea below the quay line (except the pier, which is a model) */
export const groundY = (_x: number, z: number) => (z < QUAY_Z ? SEA_Y : 0);

/** wave front: distance travelled from the tank wall, t = seconds since the burst: 16 m/s at the wall, stalling as it
 *  thickens (22 m by 2.2 s, 27 m by 3.5 s), then creeping at 1 m/s. Timings fit the lead's shot plan (see README). */
export const frontDist = (t: number) => (t <= 0 ? 0 : 27.2 * (1 - Math.exp(-t / 1.7)) + 1.0 * t);
export const FRONT_MAX = 200;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const ANCHORS = {
  tankLot: V(0, 0, -24),
  tankBase: V(0, 0, -24),             // centre of the tank on the ground (wall radius 12.5)
  kidSpot: V(0, 0, -24 + 12.5 + 1.6), // ground under the leaking seam, wall 1.6 m behind (-z)
  painterLadder: V(-6.6, 0, -11.8),   // ladder foot, 1.4 m out; the ladder leans on the wall, top at y 5.4
  streetCentre: V(0, 0, 18.5),        // Foster St near the corner; wave front reaches it at ~4.6 s (dry before ~4 s)
  streetFar: V(0, 0, 10.5),           // toward the tank from streetCentre; front reaches it at ~2.25 s, streetFar+4 at ~3.1 s
  elColumn: V(-2, 0, 3.2),            // foot of the El column at the Foster St corner (the bent span is x -15..-2)
  wharf: V(22, 0, -42),               // quay edge at the pier foot
  harborView: V(35, 0, 95),           // ground point inland; aerial cameras go +40..60 m above it looking at tankLot
  wagon: V(24, 0, -3),                // the wagon that gets swept to the harbour (state.wagon 0 here)
  rescueSpot: V(1.5, 0, 13),         // in the flood, Foster St
  fireboat: V(44, -1.6, -84),
  houseTilt: V(-12.5, 0, 13),         // the wooden house that is knocked off its foundation
  courtroomFloor: V(500, 0, 2),
  courtroomBench: V(500, 0, -5),      // judge's platform floor is y 0.8 here (soles at +0.8)
  officeDoor: V(600, 0, 3),           // threshold; camera stands in the doorway looking -z
  officeDesk: V(600, 0, -2.2),        // the accountant sits / stands behind this (at -0.6)
  kitchenCounter: V(700, 0, -1.5),    // floor in front of the counter (front edge z -2.0, top y 0.92); honey jar at (700.35, 0.93, -2.18); icebox centre (698, -2.15)
};
export type AnchorName = keyof typeof ANCHORS;
