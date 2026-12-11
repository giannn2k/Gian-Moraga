// STINK WORLD: light presets (COMPARISON.md merged spec): warm sun key #ffd9a8 at 40-50 deg, cool hemisphere fill so
// shadows go violet-plum, cobalt -> lavender gradient sky with soft painted clouds, haze in the horizon colour.
// Sun azimuth: 0 = sun toward +z (behind a camera on the river looking north at the palace), 90 = toward +x.
import * as THREE from "three";
import { GradeParams } from "../../lighthouse/grade";

export type StinkLight = "day" | "interior" | "tunnel" | "clean" | "night" | "cellar" | "sunset" | "school" | "nightcity";
export type Preset = {
  skyTop: string; skyMid: string; skyHor: string; sunGlow: string; cloudLit: string; cloudShade: string; cloudCover: number; sunDisc: number;
  keyAz: number; keyEl: number; keyCol: string; keyI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  hdri: "day" | "soft"; envI: number;
  fog: string; fogNear: number; fogFar: number;
  practical: number;   // lamp / window glow strength
  pointLights: number; // max point lights used (<= 8)
  shaft: number;       // interior sun-shaft card strength
  grade: GradeParams; bloom: { intensity: number; threshold: number }; exposure: number;
  charTint: [number, number, number];
};

export const GRADE_STINK_DAY: GradeParams = { ky: [0.02, 0.11, 0.27, 0.53, 0.8, 0.93, 1], sat: [1.15, 1.25, 1.05], tintS: [0.06, 0.035], tintM: [0.0, 0.004], tintH: [-0.012, 0.008], vig: [0.24, 0.3] };
export const GRADE_STINK_INT: GradeParams = { ky: [0.02, 0.13, 0.32, 0.62, 0.87, 0.965, 1], sat: [1.15, 1.25, 1.05], tintS: [0.08, 0.04], tintM: [0.0, 0.0], tintH: [-0.015, 0.01], vig: [0.24, 0.3] };
export const GRADE_STINK_TUN: GradeParams = { ky: [0.02, 0.11, 0.28, 0.55, 0.84, 0.95, 1], sat: [1.05, 1.1, 1.0], tintS: [0.09, 0.04], tintM: [0.004, 0.004], tintH: [-0.012, 0.008], vig: [0.24, 0.3] };
export const GRADE_STINK_CLEAN: GradeParams = { ky: [0.02, 0.11, 0.27, 0.53, 0.8, 0.93, 1], sat: [1.15, 1.22, 1.05], tintS: [0.06, 0.035], tintM: [0.002, 0.0], tintH: [-0.01, 0.004], vig: [0.24, 0.3] };

export const PRESETS: Record<StinkLight, Preset> = {
  day: {
    skyTop: "#3268c4", skyMid: "#4f80d1", skyHor: "#a6b2dc", sunGlow: "#fff0d8", cloudLit: "#fffaf2", cloudShade: "#a9a8d2", cloudCover: 0.5, sunDisc: 1,
    keyAz: 32, keyEl: 44, keyCol: "#ffd9a8", keyI: 3.4, hemiSky: "#8fa6e0", hemiGround: "#9a5040", hemiI: 0.9,
    hdri: "day", envI: 0.55, fog: "#b4b2d8", fogNear: 90, fogFar: 900,
    practical: 0.3, pointLights: 0, shaft: 0,
    grade: GRADE_STINK_DAY, bloom: { intensity: 0.6, threshold: 0.85 }, exposure: 0.92, charTint: [1.03, 1.0, 0.95],
  },
  clean: {
    skyTop: "#3470cc", skyMid: "#5c8ad6", skyHor: "#b0bde2", sunGlow: "#fff4e2", cloudLit: "#ffffff", cloudShade: "#b0b2da", cloudCover: 0.38, sunDisc: 1,
    keyAz: 50, keyEl: 40, keyCol: "#ffdcb0", keyI: 3.3, hemiSky: "#94b0e6", hemiGround: "#8a5a48", hemiI: 0.9,
    hdri: "day", envI: 0.6, fog: "#bcc2e4", fogNear: 110, fogFar: 1100,
    practical: 0.2, pointLights: 0, shaft: 0,
    grade: GRADE_STINK_CLEAN, bloom: { intensity: 0.6, threshold: 0.85 }, exposure: 1.0, charTint: [1.02, 1.0, 0.97],
  },
  interior: {
    skyTop: "#3268c4", skyMid: "#4f80d1", skyHor: "#a6b2dc", sunGlow: "#fff0d8", cloudLit: "#fffaf2", cloudShade: "#a9a8d2", cloudCover: 0.4, sunDisc: 0,
    keyAz: -64, keyEl: 42, keyCol: "#ffd9a8", keyI: 6.0, hemiSky: "#9a9ce0", hemiGround: "#7a4a5a", hemiI: 1.6,
    hdri: "soft", envI: 0.45, fog: "#6a5a70", fogNear: 40, fogFar: 260,
    practical: 1, pointLights: 4, shaft: 1,
    grade: GRADE_STINK_INT, bloom: { intensity: 0.75, threshold: 0.84 }, exposure: 1.0, charTint: [1.04, 0.98, 0.9],
  },
  tunnel: {
    skyTop: "#3268c4", skyMid: "#4f80d1", skyHor: "#a6b2dc", sunGlow: "#fff0d8", cloudLit: "#fffaf2", cloudShade: "#a9a8d2", cloudCover: 0.4, sunDisc: 0,
    keyAz: 20, keyEl: 62, keyCol: "#ffd9a8", keyI: 2.2, hemiSky: "#9a90e0", hemiGround: "#7a4a5a", hemiI: 1.8,
    hdri: "soft", envI: 0.35, fog: "#6a4c6a", fogNear: 14, fogFar: 120,
    practical: 1, pointLights: 8, shaft: 0.6,
    grade: GRADE_STINK_TUN, bloom: { intensity: 0.9, threshold: 0.82 }, exposure: 1.0, charTint: [1.05, 0.96, 0.9],
  },
  // 16 Oct 1834, evening: the palace on fire. Key = fire light from the palace side (north, -z), low and orange;
  // cobalt-violet night sky with an orange horizon glow; violet fill so shadows stay plum, not black.
  night: {
    skyTop: "#121640", skyMid: "#2c2764", skyHor: "#c8683c", sunGlow: "#ff9450", cloudLit: "#e08a5a", cloudShade: "#3a2c54", cloudCover: 0.35, sunDisc: 0,
    keyAz: 180, keyEl: 24, keyCol: "#ff9a52", keyI: 2.6, hemiSky: "#4a4a9a", hemiGround: "#3a1a26", hemiI: 0.85,
    hdri: "soft", envI: 0.18, fog: "#3a2a4a", fogNear: 120, fogFar: 900,
    practical: 1.4, pointLights: 6, shaft: 0,
    grade: GRADE_STINK_TUN, bloom: { intensity: 1.0, threshold: 0.8 }, exposure: 1.05, charTint: [1.08, 0.9, 0.82],
  },
  // the cellar under the House of Lords: furnace glow + one oil lamp, violet ambient
  cellar: {
    skyTop: "#3268c4", skyMid: "#4f80d1", skyHor: "#a6b2dc", sunGlow: "#fff0d8", cloudLit: "#fffaf2", cloudShade: "#a9a8d2", cloudCover: 0.4, sunDisc: 0,
    keyAz: 10, keyEl: 30, keyCol: "#ff9a52", keyI: 1.2, hemiSky: "#8a80d0", hemiGround: "#5a3040", hemiI: 1.4,
    hdri: "soft", envI: 0.3, fog: "#4a3048", fogNear: 10, fogFar: 60,
    practical: 1, pointLights: 4, shaft: 0,
    grade: GRADE_STINK_TUN, bloom: { intensity: 1.0, threshold: 0.8 }, exposure: 1.05, charTint: [1.08, 0.94, 0.86],
  },
  // "The Last Nugget": rooftop at golden hour. Low sun behind the fighters (toward -z), peach horizon, magenta mid, indigo top.
  sunset: {
    skyTop: "#2c2f7a", skyMid: "#b0508a", skyHor: "#ffb060", sunGlow: "#ffd090", cloudLit: "#ffc08a", cloudShade: "#8a4a8a", cloudCover: 0.42, sunDisc: 1,
    keyAz: 196, keyEl: 9, keyCol: "#ffb06a", keyI: 3.2, hemiSky: "#8a7ad8", hemiGround: "#7a4050", hemiI: 1.25,
    hdri: "soft", envI: 0.35, fog: "#e08a7a", fogNear: 70, fogFar: 520,
    practical: 0.6, pointLights: 0, shaft: 0,
    grade: GRADE_STINK_DAY, bloom: { intensity: 0.8, threshold: 0.82 }, exposure: 1.02, charTint: [1.1, 0.96, 0.9],
  },
  // rooftop fight at night: cool moon key, indigo sky with a violet city-glow horizon, lit windows below
  nightcity: {
    skyTop: "#070a26", skyMid: "#1c1d52", skyHor: "#6a3e78", sunGlow: "#b8c4ff", cloudLit: "#6a6aa8", cloudShade: "#1a1a3a", cloudCover: 0.38, sunDisc: 1,
    keyAz: 200, keyEl: 34, keyCol: "#a8bcff", keyI: 1.9, hemiSky: "#5a64b8", hemiGround: "#3a2236", hemiI: 1.25,
    hdri: "soft", envI: 0.22, fog: "#2a2650", fogNear: 60, fogFar: 460,
    practical: 1.3, pointLights: 0, shaft: 0,
    grade: GRADE_STINK_TUN, bloom: { intensity: 1.0, threshold: 0.78 }, exposure: 1.12, charTint: [0.95, 0.97, 1.08],
  },
  // flashback school cafeteria (graded sepia in the compositor)
  school: {
    skyTop: "#3268c4", skyMid: "#4f80d1", skyHor: "#a6b2dc", sunGlow: "#fff0d8", cloudLit: "#fffaf2", cloudShade: "#a9a8d2", cloudCover: 0.4, sunDisc: 0,
    keyAz: 20, keyEl: 40, keyCol: "#fff0d8", keyI: 3.0, hemiSky: "#c8d0f0", hemiGround: "#9a8a80", hemiI: 1.8,
    hdri: "soft", envI: 0.5, fog: "#c8c8d0", fogNear: 30, fogFar: 200,
    practical: 1, pointLights: 2, shaft: 0,
    grade: GRADE_STINK_INT, bloom: { intensity: 0.6, threshold: 0.86 }, exposure: 1.0, charTint: [1.0, 1.0, 1.0],
  },
};

/** unit vector toward the key light */
export const keyDir = (p: Preset) => {
  const az = THREE.MathUtils.degToRad(p.keyAz), el = THREE.MathUtils.degToRad(p.keyEl);
  return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
};
