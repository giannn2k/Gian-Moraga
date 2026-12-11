// MOLASSES WORLD: light presets. One world, four looks. Colours are sRGB hex; angles in degrees.
// Sun azimuth: 0 = sun toward +z (behind a camera that looks down the street to the tank, i.e. toward -z), 90 = toward +x.
import * as THREE from "three";
import { GradeParams } from "../../lighthouse/grade";

export type MolLight = "winter" | "warm" | "interior" | "dusk";
export type Preset = {
  skyTop: string; skyMid: string; skyHor: string; sunGlow: string; cloudLit: string; cloudShade: string; cloudCover: number; sunDisc: number; stars: number;
  keyAz: number; keyEl: number; keyCol: string; keyI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  hdri: "day" | "dusk" | "soft"; envI: number;
  fog: string; fogNear: number; fogFar: number;
  seaDeep: string; seaNear: string; seaSky: string;
  snow: number;        // snow coverage on the street (roofs always snowy)
  wet: number;         // melt water / gloss on cobbles
  practical: number;   // 0..1 street lamps, window glow strength
  pointLights: number; // max point lights used (<= 8)
  grade: GradeParams; bloom: { intensity: number; threshold: number }; exposure: number;
  charTint: [number, number, number];
};

export const GRADE_WINTER: GradeParams = { ky: [0.02, 0.11, 0.28, 0.58, 0.835, 0.95, 1], sat: [1.1, 1.42, 1.2], tintS: [0.026, -0.012], tintM: [0.004, -0.002], tintH: [-0.006, 0.004], vig: [0.2, 0.42] };
export const GRADE_WARM: GradeParams = { ky: [0.02, 0.11, 0.285, 0.59, 0.84, 0.95, 1], sat: [1.08, 1.4, 1.2], tintS: [0.02, -0.008], tintM: [-0.004, 0.006], tintH: [-0.016, 0.012], vig: [0.2, 0.42] };
export const GRADE_INTERIOR: GradeParams = { ky: [0.0, 0.07, 0.24, 0.57, 0.83, 0.945, 1], sat: [1.05, 1.32, 1.15], tintS: [0.018, -0.01], tintM: [-0.006, 0.008], tintH: [-0.03, 0.02], vig: [0.28, 0.38] };
export const GRADE_DUSK: GradeParams = { ky: [0.0, 0.06, 0.24, 0.6, 0.86, 0.96, 1], sat: [0.98, 1.3, 1.05], tintS: [0.03, -0.02], tintM: [0.012, -0.008], tintH: [-0.04, 0.016], vig: [0.3, 0.38] };

export const PRESETS: Record<MolLight, Preset> = {
  winter: {
    skyTop: "#0a2c9a", skyMid: "#1d62dc", skyHor: "#9ccaf6", sunGlow: "#fff2dc", cloudLit: "#ffffff", cloudShade: "#93a6d2", cloudCover: 0.42, sunDisc: 1, stars: 0,
    keyAz: 38, keyEl: 25, keyCol: "#fff0dc", keyI: 3.6, hemiSky: "#8fbaff", hemiGround: "#6d6a74", hemiI: 0.5,
    hdri: "day", envI: 0.85, fog: "#b2d2f6", fogNear: 110, fogFar: 760,
    seaDeep: "#073c8c", seaNear: "#0b5f96", seaSky: "#86bff4",
    snow: 1, wet: 0.1, practical: 0.25, pointLights: 0,
    grade: GRADE_WINTER, bloom: { intensity: 0.75, threshold: 0.88 }, exposure: 1.0, charTint: [0.98, 0.99, 1.04],
  },
  warm: {
    skyTop: "#0c33a4", skyMid: "#2b6fe0", skyHor: "#b4d6f6", sunGlow: "#fff0d0", cloudLit: "#fffaf0", cloudShade: "#a2acd0", cloudCover: 0.5, sunDisc: 1, stars: 0,
    keyAz: 70, keyEl: 28, keyCol: "#ffe7c4", keyI: 3.9, hemiSky: "#98bcf4", hemiGround: "#7a6a60", hemiI: 0.5,
    hdri: "day", envI: 0.9, fog: "#bcd6f2", fogNear: 110, fogFar: 760,
    seaDeep: "#083f8a", seaNear: "#0d6292", seaSky: "#92c4f2",
    snow: 0.55, wet: 0.7, practical: 0.2, pointLights: 0,
    grade: GRADE_WARM, bloom: { intensity: 0.8, threshold: 0.86 }, exposure: 1.0, charTint: [1.03, 1.0, 0.95],
  },
  interior: {
    skyTop: "#1a3c9a", skyMid: "#3c78d8", skyHor: "#bcd8f2", sunGlow: "#fff0d0", cloudLit: "#ffffff", cloudShade: "#9aa8d0", cloudCover: 0.4, sunDisc: 0, stars: 0,
    keyAz: -62, keyEl: 30, keyCol: "#ffdcaa", keyI: 5.5, hemiSky: "#c9b49a", hemiGround: "#3a2a22", hemiI: 0.28,
    hdri: "soft", envI: 0.35, fog: "#3a2c26", fogNear: 60, fogFar: 400,
    seaDeep: "#073c8c", seaNear: "#0b5f96", seaSky: "#86bff4",
    snow: 1, wet: 0, practical: 1, pointLights: 4,
    grade: GRADE_INTERIOR, bloom: { intensity: 1.05, threshold: 0.82 }, exposure: 1.0, charTint: [1.04, 0.96, 0.86],
  },
  dusk: {
    skyTop: "#141f5e", skyMid: "#2e3f8c", skyHor: "#a58aa6", sunGlow: "#e8a07a", cloudLit: "#c9a2b4", cloudShade: "#2c3670", cloudCover: 0.55, sunDisc: 0, stars: 0.4,
    keyAz: -40, keyEl: 9, keyCol: "#b0bcff", keyI: 2.3, hemiSky: "#6a7ac8", hemiGround: "#3a3040", hemiI: 1.35,
    hdri: "dusk", envI: 0.8, fog: "#4a4f86", fogNear: 60, fogFar: 520,
    seaDeep: "#17296a", seaNear: "#1d2e64", seaSky: "#6f6fa6",
    snow: 0.8, wet: 0.3, practical: 1, pointLights: 6,
    grade: GRADE_DUSK, bloom: { intensity: 1.25, threshold: 0.78 }, exposure: 1.3, charTint: [0.85, 0.88, 1.0],
  },
};

/** unit vector toward the key light */
export const keyDir = (p: Preset) => {
  const az = THREE.MathUtils.degToRad(p.keyAz), el = THREE.MathUtils.degToRad(p.keyEl);
  return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
};
