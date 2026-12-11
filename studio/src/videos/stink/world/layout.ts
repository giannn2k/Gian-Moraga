// STINK WORLD: the map (metres, y up). Seven sets placed apart in one scene.
//  RIVER (x -300..+300): the Thames runs along x. Water surface y = 0. North bank river wall face z = -36 (top y 3.2),
//    Palace of Westminster facade at z = -40 (faces +z / the river), x -120..+62; Victoria Tower at the west end,
//    clock tower at x +78, old stone Westminster Bridge at x +104 crossing z -36..+72. South (far) bank wall at z = +72:
//    timber wharves, warehouses, chimneys, the Lambeth shot tower; in the clean future the Albert Embankment (granite
//    wall, promenade at y 4, lamps, trees). Hazy skyline beyond both banks.
//  STREET (x -230..-130, north bank, west of the palace): terrace houses stepping down a lane toward the river, a privy
//    at the top, a cutaway drain running down the lane to the brick outfall in the river wall at x = -160.
//  Interiors far away: corridor x 500, chamber x 600, study x 700, desk x 800, tunnel x 1000.
import * as THREE from "three";

export const WATER_Y = 0;
export const NWALL_Z = -36;   // north river wall face
export const SWALL_Z = 72;    // south river wall face
export const BANK_Y = 3.2;    // north bank top / palace terrace
export const SBANK_Y = 4.0;   // south bank top
export const PALACE = { x0: -120, x1: 62, z: -40, depth: 34, h: 21 };
export const CLOCK = { x: 78, z: -50, w: 12, h: 96 };
export const VICTORIA = { x: -132, z: -58, w: 22, h: 98 };
export const BRIDGE = { x: 104, w: 14, y: 8.2, z0: -40, z1: 76 };
export const OUTFALL = { x: -166.6, y: 1.25, r: 0.95 };
export const LANE = { x: -168, z0: -38, z1: -96, w: 5 };

/** north bank ground height (street set slopes up away from the river; flat elsewhere) */
export const northGround = (x: number, z: number) => {
  const slope = Math.max(0, Math.min(1, (-122 - x) / 14)); // 0 at the palace end, 1 west of x -136
  return BANK_Y + slope * Math.max(0, -38 - z) * 0.15;
};

/** the drain from the privy to the outfall (centre line of the pipe) */
export const PIPE_PTS = [-86, -70, -55, -44, -38.5]
  .map((z, i, a) => new THREE.Vector3(OUTFALL.x, i === a.length - 1 ? OUTFALL.y + 0.15 : northGround(OUTFALL.x, z) - 1.15, z));
PIPE_PTS.push(new THREE.Vector3(OUTFALL.x, OUTFALL.y, NWALL_Z + 1.4));

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const ANCHORS = {
  // ---- river
  riverMid: V(-10, 0, 18),            // water surface, mid river in front of the palace
  palaceFront: V(-20, BANK_Y, -37.5), // terrace in front of the river facade (facade face z -40)
  palaceWindow: V(-24.75, 8.9, -40.3),// centre of the lit first-floor window we can push into (glass plane faces +z)
  outfall: V(OUTFALL.x, OUTFALL.y, NWALL_Z + 1.4), // mouth of the brick outfall pipe (pours toward +z)
  boat: V(-36, 0, 10),                // rowing boat (water level); state.boat moves it toward +x
  bridge: V(BRIDGE.x, BRIDGE.y, 16),  // bridge deck centre line over mid river
  skylineAerial: V(-40, 0, 150),      // ground point on the far side; aerial cameras go +60..90 m above, look at palaceFront
  embankmentWalk: V(-20, SBANK_Y, 77),// Albert Embankment promenade (state.clean), looking north across to the palace
  // ---- street / rooftops
  privy: V(OUTFALL.x, northGround(OUTFALL.x, -85.5), -85.5), // in front of the privy door (privy centre z -87, door faces +z / down the lane)
  pipeStart: PIPE_PTS[0].clone(),     // drain centre under the privy
  pipeEnd: PIPE_PTS[PIPE_PTS.length - 1].clone(), // = outfall mouth
  streetLane: V(LANE.x, northGround(LANE.x, -62), -62), // middle of the sloping lane between the terraces
  // ---- interiors
  corridorTub: V(500.6, 0, -4),       // tub centre on the floor (rim y 0.9)
  corridorWindow: V(497.85, 2.9, -4), // window on the -x wall (centre of glass)
  corridorEnd: V(500, 0, -18),
  chamberCentre: V(600, 0, 0),        // floor between the two sides of benches
  chamberDoor: V(600, 0, 13.4),       // floor at the big doors (doors in the +z wall, open with state.door)
  chamberBench: V(596.0, 0.62, 0),    // seat of the front bench on the -x side (members face +x)
  doctorDesk: V(700, 0, -1.2),        // floor in front of the desk (desk top y 0.78 at z -1.8; doctor sits at z -2.4)
  lawDesk: V(800, 0.8, -0.4),         // desk top centre (y = top surface)
  glass: V(800.3, 0.8, -0.12),        // base of the water glass on the desk (tumbler r 0.064, 0.21 tall)
  calendar: V(800, 1.75, -1.45),      // centre of the wall calendar (faces +z)
  tunnelMouth: V(1000, 0, 0),         // floor at the shaft / construction end of the sewer (tunnel runs toward -z)
  tunnelDeep: V(1000, 0, -46),
  cellarMid: V(1100, 0, -5),          // cellar under the Lords (fire.ts Cellar): floor centre
  cellarFurnace: V(1097.8, 0, -11.6), // floor in front of the left furnace mouth (mouth centre y .75, faces +z)
  cellarPile: V(1097.4, 0, -6.5),     // big tally-stick pile        // floor in the finished section
};
export type AnchorName = keyof typeof ANCHORS;
