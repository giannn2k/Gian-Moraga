// WORLD: the three light presets (one world, three looks). Colours are scene-linear inputs (THREE.Color from sRGB hex).
import * as THREE from "three";
import { GradeParams } from "../../lighthouse/grade";

export type LightName = "day" | "storm" | "dawn";
export type Preset = {
  // sky dome (sRGB hex)
  skyTop: string; skyMid: string; skyHor: string; skyGlow: string; cloudLit: string; cloudBody: string; cloudDark: string;
  cloudCover: number; cloudSoft: number; stars: number; moon: number; sunDisc: number;
  // key light (sun or moon): azimuth from +x toward -z (deg), elevation (deg)
  keyAz: number; keyEl: number; keyCol: string; keyI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  envI: number; envRot: number;
  fog: string; fogNear: number; fogFar: number;
  // sea
  seaDeep: string; seaNear: string; seaSky: string; seaFoam: string; swell: number; chop: number;
  // practicals 0..1 (windows, lamps, lanterns)
  practical: number; windowsOn: number;
  grade: GradeParams; bloom: { intensity: number; threshold: number }; exposure: number;
  charTint: [number, number, number];
};

export const GRADE_LM_DAY: GradeParams = { ky: [0.03, 0.12, 0.29, 0.58, 0.83, 0.945, 1], sat: [1.05, 1.45, 1.25], tintS: [0.012, -0.01], tintM: [0, 0], tintH: [-0.01, 0.006], vig: [0.18, 0.42] };
export const GRADE_LM_STORM: GradeParams = { ky: [0.0, 0.05, 0.25, 0.63, 0.89, 0.975, 1], sat: [0.95, 1.35, 1.0], tintS: [0.012, -0.026], tintM: [0.004, -0.008], tintH: [-0.05, 0.012], vig: [0.32, 0.38] };
export const GRADE_LM_DAWN: GradeParams = { ky: [0.0, 0.08, 0.25, 0.56, 0.82, 0.94, 1], sat: [1.0, 1.25, 1.2], tintS: [0.02, -0.006], tintM: [0, 0.004], tintH: [-0.03, 0.02], vig: [0.22, 0.4] };

export const PRESETS: Record<LightName, Preset> = {
  day: {
    skyTop: "#0b2f9e", skyMid: "#1f63d6", skyHor: "#8cc0f4", skyGlow: "#fff4e0", cloudLit: "#ffffff", cloudBody: "#e6ebf7", cloudDark: "#8d9fcc",
    cloudCover: 0.6, cloudSoft: 0.1, stars: 0, moon: 0, sunDisc: 0,
    keyAz: 300, keyEl: 40, keyCol: "#fff0d8", keyI: 3.4, hemiSky: "#9cc4ff", hemiGround: "#5a5038", hemiI: 0.45,
    envI: 0.85, envRot: 0,
    fog: "#a9cdf4", fogNear: 120, fogFar: 900,
    seaDeep: "#073a82", seaNear: "#0a5d8c", seaSky: "#4f8ad6", seaFoam: "#f2f6fa", swell: 0.18, chop: 0.6,
    practical: 0, windowsOn: 0,
    grade: GRADE_LM_DAY, bloom: { intensity: 0.7, threshold: 0.9 }, exposure: 1.0,
    charTint: [1.0, 0.98, 0.95],
  },
  storm: {
    skyTop: "#121c55", skyMid: "#1c2a6a", skyHor: "#3b4685", skyGlow: "#4d6fca", cloudLit: "#7f9be0", cloudBody: "#27356f", cloudDark: "#121b4a",
    cloudCover: 0.62, cloudSoft: 0.22, stars: 1, moon: 1, sunDisc: 0,
    keyAz: 75, keyEl: 26, keyCol: "#b8c8ff", keyI: 1.5, hemiSky: "#4d64b8", hemiGround: "#141a30", hemiI: 0.55,
    envI: 0.22, envRot: 0,
    fog: "#2e3a6e", fogNear: 60, fogFar: 520,
    seaDeep: "#16296e", seaNear: "#101a3a", seaSky: "#3b4685", seaFoam: "#a9b6dc", swell: 1.0, chop: 1.0,
    practical: 1, windowsOn: 1,
    grade: GRADE_LM_STORM, bloom: { intensity: 1.3, threshold: 0.8 }, exposure: 1.0,
    charTint: [0.86, 0.9, 1.0],
  },
  dawn: {
    skyTop: "#2c3f8f", skyMid: "#8f6fa6", skyHor: "#ffb47e", skyGlow: "#ffd7a0", cloudLit: "#ffd2a8", cloudBody: "#c99ab8", cloudDark: "#7a6a9e",
    cloudCover: 0.48, cloudSoft: 0.16, stars: 0.35, moon: 0, sunDisc: 1,
    keyAz: 20, keyEl: 6, keyCol: "#ffb27a", keyI: 4.0, hemiSky: "#c9a8c8", hemiGround: "#5a4a60", hemiI: 0.55,
    envI: 0.55, envRot: 0,
    fog: "#d9a3a0", fogNear: 70, fogFar: 650,
    seaDeep: "#1e3a6e", seaNear: "#1c3670", seaSky: "#c98f96", seaFoam: "#ffe6d4", swell: 0.22, chop: 0.5,
    practical: 0.55, windowsOn: 0.45,
    grade: GRADE_LM_DAWN, bloom: { intensity: 1.0, threshold: 0.85 }, exposure: 1.0,
    charTint: [1.0, 0.88, 0.8],
  },
};

/** unit vector toward the key light */
export const keyDir = (p: Preset) => {
  const az = THREE.MathUtils.degToRad(p.keyAz), el = THREE.MathUtils.degToRad(p.keyEl);
  return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az));
};
