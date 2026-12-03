/**
 * High-Precision Computer Vision & Photometric Skin Tone Analyzer
 *
 * Pipeline:
 * 1. Local MediaPipe 468-Landmark Face Detection (hosted locally in /mediapipe/models/face_landmarker.task)
 * 2. Multi-Region Dense Pixel Segmentation across 4 clean facial zones:
 *    - Forehead (avoiding hairline & eyebrows)
 *    - Left Cheek / Side Face (avoiding left eye, nose crease, moustache/beard)
 *    - Right Cheek / Side Face (avoiding right eye, nose crease, moustache/beard)
 *    - Upper Chin (strictly below lower lip, with automatic beard/stubble rejection)
 * 3. Explicit Polygon Exclusion Masks for Eyes, Eyebrows, Lips, and High-Variance Facial Hair
 * 4. Scene White-Point & Illuminant White-Balance Normalization
 * 5. Central-Quartile Weighted Median CIELAB Colorimetry (L*, a*, b*, ITA°)
 * 6. Synthesizes a 4-Zone Pure Skin Composite Image for Maximum-Thinking AI Vision Verification
 */

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import {
  rgbToLab as paletteRgbToLab,
  hexToLab,
  hexToRgb,
  getSkinToneFromLabL,
  classifySkinFromLab,
  classifySkinFromHex,
  SKIN_TONE_HEX_PALETTE,
  SkinToneClass,
  UndertoneClass,
} from './skinColorPalette';

export type { SkinToneClass, UndertoneClass };
export {
  classifySkinFromHex,
  classifySkinFromLab,
  getSkinToneFromLabL,
  SKIN_TONE_HEX_PALETTE,
  hexToLab,
  hexToRgb,
};

export interface ZoneSkinMetric {
  name: 'Forehead' | 'Left Side' | 'Right Side' | 'Upper Chin';
  pixelCount: number;
  hexColor: string;
  lab: { L: number; a: number; b: number };
  included: boolean;
  exclusionReason?: string;
}

export interface SkinAnalysisOutput {
  skinTone: SkinToneClass | 'Unknown';
  undertone: UndertoneClass | 'Unknown';
  confidence: number;
  hexColor: string;
  ita: number;
  isReliable: boolean;
  lightingNote?: string;
  lab?: { L: number; a: number; b: number };
  shadowAsymmetry?: number;
  faceDetected?: boolean;
  totalSkinPixels?: number;
  zones?: ZoneSkinMetric[];
  compositePatchDataUrl?: string;
  annotatedFaceDataUrl?: string;
}

export interface LabSample {
  r: number;
  g: number;
  b: number;
  weight: number;
  side: 'left' | 'right' | 'center' | 'chin';
}

export interface WhiteBalanceGains {
  rGain: number;
  gGain: number;
  bGain: number;
  castDescription: 'Neutral Light' | 'Warm Indoor Cast' | 'Cool LED Cast';
  frameMeanL: number;
  sceneWhiteL: number;
}

export interface Point2D {
  x: number;
  y: number;
}

// Official MediaPipe 468 exclusion landmark loops
export const LEFT_EYE_LOOP = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
export const RIGHT_EYE_LOOP = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249];
export const LEFT_BROW_LOOP = [46, 53, 52, 65, 55, 107, 66, 105, 63, 70];
export const RIGHT_BROW_LOOP = [276, 283, 282, 295, 285, 336, 296, 334, 293, 300];
export const OUTER_LIPS_LOOP = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
export const NOSE_SHADOW_LOOP = [98, 97, 2, 326, 327, 294, 4, 64];

// Clean Inner-Malar & Central-Forehead loops (stay well inside hairline, temples, sideburns & jaw)
export const FOREHEAD_LOOP = [104, 69, 108, 151, 337, 299, 333, 296, 336, 9, 107, 66];
export const LEFT_CHEEK_LOOP = [119, 118, 117, 50, 187, 205, 36, 101];
export const RIGHT_CHEEK_LOOP = [348, 347, 346, 280, 411, 425, 266, 330];

let imageLandmarkerPromise: Promise<FaceLandmarker | null> | null = null;

export async function getImageFaceLandmarker(): Promise<FaceLandmarker | null> {
  if (imageLandmarkerPromise) return imageLandmarkerPromise;

  imageLandmarkerPromise = (async () => {
    const originalConsoleError = console.error;
    console.error = (...args: any[]) => {
      const first = typeof args[0] === 'string' ? args[0] : '';
      if (first.includes('INFO: Created TensorFlow Lite')) return;
      originalConsoleError.apply(console, args);
    };

    try {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const localModelPath = '/mediapipe/models/face_landmarker.task';

      // Use CPU XNNPACK delegate for static IMAGE detection to prevent WebGL GPU stalls and ensure reliable dark-tone recall
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: localModelPath, delegate: 'CPU' },
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.2,
          minFacePresenceConfidence: 0.2,
        });
      } catch {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: localModelPath, delegate: 'GPU' },
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.2,
          minFacePresenceConfidence: 0.2,
        });
      }
    } catch (err) {
      console.warn('[SkinToneAnalyzer]: Local MediaPipe IMAGE init failed:', err);
      imageLandmarkerPromise = null;
      return null;
    } finally {
      console.error = originalConsoleError;
    }
  })();

  return imageLandmarkerPromise;
}

/**
 * Downscale and compress image to optimal resolution for rapid processing
 */
export async function downscaleImage(imageSrc: string, maxDim = 800): Promise<string> {
  if (!imageSrc || !imageSrc.startsWith('data:image')) {
    return imageSrc;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width || 600;
        let height = img.naturalHeight || img.height || 600;
        if (width <= maxDim && height <= maxDim) {
          resolve(imageSrc);
          return;
        }
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageSrc);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.92));
      } catch {
        resolve(imageSrc);
      }
    };
    img.onerror = () => resolve(imageSrc);
    img.src = imageSrc;
  });
}

export function rgbToLab(r: number, g: number, b: number): { L: number; a: number; b: number } {
  return paletteRgbToLab(r, g, b);
}

function componentToHex(c: number): string {
  const hex = Math.max(0, Math.min(255, Math.round(c))).toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + componentToHex(r) + componentToHex(g) + componentToHex(b);
}

/**
 * Standard Human Skin Tone Reference Definitions calibrated to CIELAB L* bands
 */
export interface HumanSkinToneReference {
  tone: SkinToneClass;
  label: string;
  melaninLevel: string;
  hex: string;
  r: number;
  g: number;
  b: number;
  L: number;
  a: number;
  bVal: number;
}

export const HUMAN_SKIN_TONE_REFERENCES: HumanSkinToneReference[] = [
  { tone: 'Very Fair', label: 'Very Fair', melaninLevel: 'Very Fair Melanin', hex: '#F8E4D6', r: 248, g: 228, b: 214, L: 91.8, a: 4.6, bVal: 9.3 },
  { tone: 'Fair', label: 'Fair', melaninLevel: 'Fair Melanin', hex: '#E6C9A8', r: 230, g: 201, b: 168, L: 79.0, a: 5.3, bVal: 20.3 },
  { tone: 'Light', label: 'Light', melaninLevel: 'Light Golden Melanin', hex: '#D1AC8A', r: 209, g: 172, b: 138, L: 72.8, a: 8.7, bVal: 22.6 },
  { tone: 'Medium', label: 'Medium / Wheatish', melaninLevel: 'Wheatish Melanin', hex: '#B98C6B', r: 185, g: 140, b: 107, L: 61.8, a: 12.8, bVal: 24.2 },
  { tone: 'Tan', label: 'Tan / Dusky Bronze', melaninLevel: 'High Melanin', hex: '#8F6B4A', r: 143, g: 107, b: 74, L: 48.1, a: 10.0, bVal: 24.0 },
  { tone: 'Deep', label: 'Deep / Espresso', melaninLevel: 'Very High Melanin', hex: '#5A3E2B', r: 90, g: 62, b: 43, L: 28.9, a: 9.7, bVal: 16.5 },
];

/**
 * Geometry helpers for polygon rasterization & exclusion
 */
export function buildScaledPolygon(
  landmarks: Array<{ x: number; y: number }>,
  indices: number[],
  w: number,
  h: number,
  scale = 1.0
): Point2D[] {
  const pts: Point2D[] = [];
  let cx = 0;
  let cy = 0;
  for (const id of indices) {
    const lm = landmarks[id];
    if (!lm) continue;
    const x = lm.x * w;
    const y = lm.y * h;
    pts.push({ x, y });
    cx += x;
    cy += y;
  }
  if (pts.length === 0) return pts;
  cx /= pts.length;
  cy /= pts.length;
  if (scale === 1.0) return pts;
  return pts.map((p) => ({
    x: cx + (p.x - cx) * scale,
    y: cy + (p.y - cy) * scale,
  }));
}

/**
 * Builds a hair-free, brow-free central Forehead polygon strictly in the middle forehead
 * (~22%..56% up from eyebrow line toward hairline, bounded horizontally by inner-mid brows).
 */
export function buildForeheadPolygon(
  landmarks: Array<{ x: number; y: number }>,
  w: number,
  h: number
): Point2D[] {
  const browLeft = landmarks[105];
  const browCenterL = landmarks[107];
  const glabella = landmarks[9];
  const browCenterR = landmarks[336];
  const browRight = landmarks[334];

  const hairLeft = landmarks[67];
  const hairCenter = landmarks[10];
  const hairRight = landmarks[297];

  if (!browLeft || !glabella || !browRight || !hairCenter) return [];

  const lerpPt = (
    pLow: { x: number; y: number },
    pHigh: { x: number; y: number },
    t: number
  ): Point2D => ({
    x: (pLow.x + (pHigh.x - pLow.x) * t) * w,
    y: (pLow.y + (pHigh.y - pLow.y) * t) * h,
  });

  // Lower edge sits safely above eyebrows (t = 0.18), top edge stops well below bangs/hairline (t = 0.56)
  return [
    lerpPt(browLeft, hairLeft || hairCenter, 0.22),
    lerpPt(browCenterL || glabella, hairCenter, 0.18),
    lerpPt(browCenterR || glabella, hairCenter, 0.18),
    lerpPt(browRight, hairRight || hairCenter, 0.22),
    lerpPt(browRight, hairRight || hairCenter, 0.54),
    lerpPt(glabella, hairCenter, 0.56),
    lerpPt(browLeft, hairLeft || hairCenter, 0.54),
  ];
}

export function buildUpperChinPolygon(
  landmarks: Array<{ x: number; y: number }>,
  w: number,
  h: number
): Point2D[] {
  const lowerLipBotY = Math.max(landmarks[17].y, landmarks[84].y, landmarks[314].y) * h;
  const upperLipTopY = landmarks[0].y * h;
  const lipHeight = Math.max(4, lowerLipBotY - upperLipTopY);
  const chinTipY = landmarks[152].y * h;
  const chinSpan = Math.max(10, chinTipY - lowerLipBotY);

  // Strictly below the lower lip border and strictly in the upper clean mentalis pocket (avoiding bottom jaw beard)
  const topY = lowerLipBotY + lipHeight * 0.30;
  const botY = Math.min(chinTipY - 5, lowerLipBotY + chinSpan * 0.54);
  const leftX = landmarks[181].x * w;
  const rightX = landmarks[405].x * w;
  const padX = Math.max(2, (rightX - leftX) * 0.12);

  if (botY <= topY + 2 || rightX <= leftX + 4) return [];

  return [
    { x: leftX + padX, y: topY },
    { x: rightX - padX, y: topY },
    { x: rightX - padX * 1.4, y: botY },
    { x: leftX + padX * 1.4, y: botY },
  ];
}

export function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Checks local 3x3 & 5x5 pixel luminance contrast to reject hair strands, eyelashes, brow hairs, and beard stubble.
 */
export function isHairOrStubbleTexture(
  imgData: Uint8ClampedArray,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  if (x <= 2 || x >= w - 3 || y <= 2 || y >= h - 3) return false;
  const cIdx = (y * w + x) * 4;
  const cLuma = 0.299 * imgData[cIdx] + 0.587 * imgData[cIdx + 1] + 0.114 * imgData[cIdx + 2];

  let maxDiff3 = 0;
  let neighborSum3 = 0;
  let count3 = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nIdx = ((y + dy) * w + (x + dx)) * 4;
      const nLuma = 0.299 * imgData[nIdx] + 0.587 * imgData[nIdx + 1] + 0.114 * imgData[nIdx + 2];
      const diff = Math.abs(cLuma - nLuma);
      if (diff > maxDiff3) maxDiff3 = diff;
      neighborSum3 += nLuma;
      count3++;
    }
  }
  const meanNeighbor3 = neighborSum3 / count3;
  if ((meanNeighbor3 - cLuma > 16) || maxDiff3 > 34) return true;

  // 5x5 sparse ring check catches wider hair wisps / stubble clusters
  let maxRingLuma = cLuma;
  const offsets = [-2, 0, 2];
  for (const dy of offsets) {
    for (const dx of offsets) {
      if (dx === 0 && dy === 0) continue;
      const nIdx = ((y + dy) * w + (x + dx)) * 4;
      const nLuma = 0.299 * imgData[nIdx] + 0.587 * imgData[nIdx + 1] + 0.114 * imgData[nIdx + 2];
      if (nLuma > maxRingLuma) maxRingLuma = nLuma;
    }
  }
  return maxRingLuma - cLuma > 28;
}

/**
 * Estimates gentle scene illuminant white-balance gains AND neutral white-point luminance
 * using low-saturation frame highlights/neutrals so dim rooms or yellow bulbs are normalized accurately.
 */
export function estimateFrameWhiteBalance(
  imgData: Uint8ClampedArray,
  width: number,
  height: number
): WhiteBalanceGains {
  let sumR = 0, sumG = 0, sumB = 0, count = 0;
  let totalLuma = 0, lumaCount = 0;
  const neutralLumas: number[] = [];

  const step = 3;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];

      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      totalLuma += luma;
      lumaCount++;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;

      // Only sample genuinely achromatic whites/grays (ignores colored walls like pink/peach backdrops!)
      if (luma > 80 && luma < 248 && sat < 0.12 && max - min < 20) {
        sumR += r;
        sumG += g;
        sumB += b;
        count++;
        neutralLumas.push(Math.round((luma / 255) * 100));
      }
    }
  }

  const frameMeanL = lumaCount > 0 ? totalLuma / lumaCount : 128;
  let sceneWhiteL = 94;
  if (neutralLumas.length >= 20) {
    neutralLumas.sort((a, b) => a - b);
    sceneWhiteL = neutralLumas[Math.min(neutralLumas.length - 1, Math.floor(neutralLumas.length * 0.94))];
  }

  if (count < 40) {
    return { rGain: 1, gGain: 1, bGain: 1, castDescription: 'Neutral Light', frameMeanL, sceneWhiteL };
  }

  const avgR = sumR / count;
  const avgG = sumG / count;
  const avgB = sumB / count;
  const avgGray = (avgR + avgG + avgB) / 3;

  // Gentle damped (24%) von Kries adaptation, tightly clamped so real skin tone warmth/olive stays true
  const damp = 0.24;
  const clampGain = (raw: number) => Math.max(0.91, Math.min(1.09, 1 + (raw - 1) * damp));

  const rGain = clampGain(avgGray / Math.max(20, avgR));
  const gGain = clampGain(avgGray / Math.max(20, avgG));
  const bGain = clampGain(avgGray / Math.max(20, avgB));

  let castDescription: WhiteBalanceGains['castDescription'] = 'Neutral Light';
  if (avgR - avgB > 12) castDescription = 'Warm Indoor Cast';
  else if (avgB - avgR > 12) castDescription = 'Cool LED Cast';

  return { rGain, gGain, bGain, castDescription, frameMeanL, sceneWhiteL };
}

export function applyWhiteBalanceToRgb(
  r: number,
  g: number,
  b: number,
  wb: WhiteBalanceGains
): { r: number; g: number; b: number } {
  return {
    r: Math.max(0, Math.min(255, r * wb.rGain)),
    g: Math.max(0, Math.min(255, g * wb.gGain)),
    b: Math.max(0, Math.min(255, b * wb.bGain)),
  };
}

/**
 * Classifies skin tone directly from the 6 calibrated CIELAB L* bands:
 *   82 - 100  -> Very Fair
 *   76 - 81   -> Fair
 *   69 - 75   -> Light
 *   58 - 68   -> Medium
 *   48 - 57   -> Tan
 *   Below 48  -> Deep
 */
export function getClosestHumanSkinTone(
  r: number,
  g: number,
  b: number,
  L?: number,
  a?: number,
  bVal?: number
): SkinToneClass {
  const lab = L !== undefined && a !== undefined && bVal !== undefined ? { L, a, b: bVal } : rgbToLab(r, g, b);
  return getSkinToneFromLabL(lab.L);
}

export function getClosestHumanSkinToneFromHex(hex: string): SkinToneClass {
  return classifySkinFromHex(hex).skinTone;
}

/**
 * Undertone Classification via Closest Calibrated Hex Code in CIELAB space.
 */
export function classifyUndertoneFromLab(avgL: number, avgA: number, avgLabB: number): UndertoneClass {
  return classifySkinFromLab({ L: avgL, a: avgA, b: avgLabB }).undertone;
}

export function isHumanSkinPixel(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);

  // Reject pure specular white glare, black hair, and monochrome grays
  if (max < 28 || min > 246) return false;
  if (max - min < 9) return false;

  // Reject very dark hair/eye pupil/deep shadow cores
  if (r + g + b < 84) return false;

  // Melanin spectral characteristic: Red must meaningfully exceed Blue and not lose to Green
  if (r < g * 0.94 || r < b * 1.03 || r - b < 9) return false;

  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (max === r) {
    h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  } else if (max === g) {
    h = ((b - r) / d + 2) * 60;
  } else {
    h = ((r - g) / d + 4) * 60;
  }

  // Human skin hue range: 0° to 48° (red to golden-yellow) or 338° to 360° (rosy red)
  const isSkinHue = (h >= 0 && h <= 48) || (h >= 338 && h <= 360);
  if (!isSkinHue) return false;

  // Reject washed-out gray/sky background (s < 0.08) or vivid lipstick/neon (s > 0.76)
  if (s < 0.08 || s > 0.76) return false;

  // Verify genuine hemoglobin+melanin chroma in CIELAB (rejects flat gray/taupe walls like #b7a7a4)
  const lab = rgbToLab(r, g, b);
  const chroma = Math.hypot(lab.a, lab.b);
  if (lab.a < 4.0 || chroma < 8.5 || (lab.b < 5.0 && lab.a < 6.5)) return false;

  return true;
}

/**
 * Secondary pixel filter used ONLY inside already-verified MediaPipe cheek/forehead polygons
 * (eyes, brows, lips, and nose shadows already masked out) when strict chroma leaves too few pixels
 * on Very Fair rosy, Cool, or dimly lit Deep skin tones.
 */
function isVerifiedFacialSkinPixel(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 18 || min > 250) return false;
  if (r + g + b < 45) return false;
  if (max - min < 5) return false;
  if (r < g * 0.88 || r < b * 0.98) return false;
  return true;
}

/**
 * Checks whether an image is black-and-white / monochrome so skin analysis never hallucinates color.
 */
function isMonochromeFrame(imgData: Uint8ClampedArray, width: number, height: number): boolean {
  let chromaSum = 0;
  let count = 0;
  const step = 4;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      chromaSum += Math.max(r, g, b) - Math.min(r, g, b);
      count++;
    }
  }
  const meanChroma = count > 0 ? chromaSum / count : 0;
  return meanChroma < 4.5;
}

/**
 * Computes robust CIELAB metrics from validated clean skin samples.
 */
export function computeCalibratedSkinMetrics(
  samples: LabSample[],
  wb: WhiteBalanceGains
): {
  hexColor: string;
  skinTone: SkinToneClass;
  undertone: UndertoneClass;
  confidence: number;
  ita: number;
  lab: { L: number; a: number; b: number };
  lightingNote: string;
  shadowAsymmetry: number;
} | null {
  if (samples.length < 15) return null;

  interface ProcessedSample {
    r: number;
    g: number;
    b: number;
    L: number;
    a: number;
    bVal: number;
    weight: number;
    side: LabSample['side'];
  }

  const processed: ProcessedSample[] = [];
  let leftSumL = 0, leftCnt = 0;
  let rightSumL = 0, rightCnt = 0;

  for (const s of samples) {
    const corrected = applyWhiteBalanceToRgb(s.r, s.g, s.b, wb);
    const lab = rgbToLab(corrected.r, corrected.g, corrected.b);
    processed.push({
      r: corrected.r,
      g: corrected.g,
      b: corrected.b,
      L: lab.L,
      a: lab.a,
      bVal: lab.b,
      weight: s.weight,
      side: s.side,
    });
    if (s.side === 'left') {
      leftSumL += lab.L;
      leftCnt++;
    } else if (s.side === 'right') {
      rightSumL += lab.L;
      rightCnt++;
    }
  }

  // Asymmetric side-lighting or hair/shadow occlusion guard across cheeks:
  // If one cheek is hair-darkened (meanL < 34 while other >= 50, or gap > 22), drop it.
  // If both are genuine illuminated skin but one side is overexposed window/ring glare (> 74 vs ambient 50..69), gently prefer the ambient side so glare doesn't wash out pigment!
  let shadowAsymmetry = 0;
  let favoredSide: 'left' | 'right' | null = null;
  let lightingModeNote = '';
  if (leftCnt >= 10 && rightCnt >= 10) {
    const leftMeanL = leftSumL / leftCnt;
    const rightMeanL = rightSumL / rightCnt;
    shadowAsymmetry = Math.abs(leftMeanL - rightMeanL);
    const higherSide = leftMeanL > rightMeanL ? 'left' : 'right';
    const lowerSide = higherSide === 'left' ? 'right' : 'left';
    const highL = Math.max(leftMeanL, rightMeanL);
    const lowL = Math.min(leftMeanL, rightMeanL);

    if (shadowAsymmetry > 9 && highL >= 75 && lowL >= 48 && lowL <= 72) {
      favoredSide = lowerSide;
      lightingModeNote = ' · Glare-Balanced';
    } else if ((shadowAsymmetry > 20 && lowL < 42) || (lowL < 34 && highL >= 50)) {
      favoredSide = higherSide;
      lightingModeNote = ' · Occluded-Side Excluded';
    } else if (shadowAsymmetry > 7) {
      favoredSide = higherSide;
      lightingModeNote = ' · Balanced Asymmetric Light';
    }
  }

  if (favoredSide) {
    for (const p of processed) {
      if (p.side === favoredSide) {
        p.weight *= 1.8;
      } else if (p.side === 'left' || p.side === 'right') {
        p.weight *= lightingModeNote.includes('Occluded')
          ? 0.05
          : lightingModeNote.includes('Glare')
            ? 0.25
            : 0.65;
      }
    }
  }

  // Keep central true skin distribution anchored around the weighted median so glare-downweighted pixels cannot evict clean ambient cheeks
  processed.sort((p1, p2) => p1.L - p2.L);
  const totalSampleW = processed.reduce((acc, p) => acc + p.weight, 0);
  let wAcc = 0;
  let medianL = processed[Math.floor(processed.length * 0.5)].L;
  for (const p of processed) {
    wAcc += p.weight;
    if (wAcc >= totalSampleW * 0.5) {
      medianL = p.L;
      break;
    }
  }
  const clusterWindow = lightingModeNote.includes('Glare') ? 22.0 : 16.0;
  const clusterFiltered = processed.filter(
    (p) => p.L >= medianL - clusterWindow && p.L <= medianL + clusterWindow
  );
  const basePool = clusterFiltered.length >= 12 ? clusterFiltered : processed;

  const start = Math.floor(basePool.length * 0.25);
  const end = Math.ceil(basePool.length * 0.78);
  const trimmed = basePool.slice(start, Math.max(start + 4, end));

  const midStart = Math.floor(trimmed.length * 0.20);
  const midEnd = Math.ceil(trimmed.length * 0.80);
  const core = trimmed.slice(midStart, Math.max(midStart + 1, midEnd));

  let totalW = 0;
  let sumR = 0, sumG = 0, sumB = 0;
  let sumL = 0, sumA = 0, sumLabB = 0;

  for (const p of core) {
    sumR += p.r * p.weight;
    sumG += p.g * p.weight;
    sumB += p.b * p.weight;
    sumL += p.L * p.weight;
    sumA += p.a * p.weight;
    sumLabB += p.bVal * p.weight;
    totalW += p.weight;
  }

  if (totalW <= 0) return null;

  const avgR = sumR / totalW;
  const avgG = sumG / totalW;
  const avgB = sumB / totalW;
  let avgL = sumL / totalW;
  const avgA = sumA / totalW;
  const avgLabB = sumLabB / totalW;

  // Mild highlight guard only when entire frame is blown out (no blind dark-background brightening!)
  let adjR = avgR;
  let adjG = avgG;
  let adjB = avgB;
  if (wb.frameMeanL > 215 && wb.sceneWhiteL >= 95 && avgL > 72) {
    const exposureScale = Math.max(0.92, 1 - Math.min(3.5, (wb.frameMeanL - 215) * 0.12) / Math.max(40, avgL));
    adjR = avgR * exposureScale;
    adjG = avgG * exposureScale;
    adjB = avgB * exposureScale;
  }

  const hexColor = rgbToHex(adjR, adjG, adjB);
  // Derive skinTone & undertone directly from the extracted hex code's CIELAB L* and closest calibrated reference hex
  const matched = classifySkinFromHex(hexColor);
  const lightingNote = `${wb.castDescription}${lightingModeNote}`;

  const confidence = Math.min(
    97,
    Math.max(85, Math.round(90 + (core.length > 80 ? 5 : 2) - (shadowAsymmetry > 14 ? 2 : 0)))
  );

  return {
    hexColor,
    skinTone: matched.skinTone,
    undertone: matched.undertone,
    confidence,
    ita: matched.ita,
    lab: matched.lab,
    lightingNote,
    shadowAsymmetry: Number(shadowAsymmetry.toFixed(1)),
  };
}

/**
 * Helper to compute hair-free clean central skin cluster median Lab + Hex for a single zone.
 */
function summarizeZonePixels(
  pixels: Array<{ r: number; g: number; b: number }>,
  wb: WhiteBalanceGains
): {
  hexColor: string;
  lab: { L: number; a: number; b: number };
  cleanPixels: Array<{ r: number; g: number; b: number }>;
  cleanCalibratedPixels: Array<{ r: number; g: number; b: number }>;
} | null {
  if (pixels.length < 8) return null;
  const converted = pixels.map((p, idx) => {
    const c = applyWhiteBalanceToRgb(p.r, p.g, p.b, wb);
    return { idx, raw: p, ...c, lab: rgbToLab(c.r, c.g, c.b) };
  });
  converted.sort((a, b) => a.lab.L - b.lab.L);

  // Use 55th-percentile lightness to avoid both dark hair strands AND bright specular highlights
  const p55L = converted[Math.min(converted.length - 1, Math.floor(converted.length * 0.55))].lab.L;
  const cleanBand = converted.filter((c) => c.lab.L >= p55L - 11.0 && c.lab.L <= p55L + 13.0);
  const pool = cleanBand.length >= 8 ? cleanBand : converted;

  const s = Math.floor(pool.length * 0.20);
  const e = Math.ceil(pool.length * 0.82);
  const core = pool.slice(s, Math.max(s + 1, e));

  let sr = 0, sg = 0, sb = 0, sL = 0, sa = 0, sB = 0;
  for (const c of core) {
    sr += c.r; sg += c.g; sb += c.b;
    sL += c.lab.L; sa += c.lab.a; sB += c.lab.b;
  }
  const n = core.length;

  // Restore spatial scan order for clean visual mosaic rendering
  const spatialCore = [...core].sort((a, b) => a.idx - b.idx);

  return {
    hexColor: rgbToHex(sr / n, sg / n, sb / n),
    lab: {
      L: Number((sL / n).toFixed(1)),
      a: Number((sa / n).toFixed(1)),
      b: Number((sB / n).toFixed(1)),
    },
    cleanPixels: spatialCore.map((c) => c.raw),
    cleanCalibratedPixels: spatialCore.map((c) => ({
      r: Math.round(c.r),
      g: Math.round(c.g),
      b: Math.round(c.b),
    })),
  };
}

/**
 * Builds a pure 4-Zone Facial Skin Composite Canvas Image packing verified pure skin pixels
 * from Forehead, Left Side, Right Side, and Upper Chin edge-to-edge (zero background, eyes,
 * lips, or hair leakage) plus a combined pixel mosaic + balanced CIELAB swatch bar.
 */
function createCompositePatchImage(
  zoneBoxes: Array<{
    name: ZoneSkinMetric['name'];
    fillHex: string;
    included: boolean;
    cleanCalibratedPixels: Array<{ r: number; g: number; b: number }>;
  }>,
  combinedHex: string
): string | undefined {
  try {
    const tile = 128;
    const pad = 12;
    const barHeight = 64;
    const width = tile * 2 + pad * 3;
    const height = tile * 2 + barHeight + pad * 4;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) return undefined;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const coords = [
      { x: pad, y: pad },
      { x: pad * 2 + tile, y: pad },
      { x: pad, y: pad * 2 + tile },
      { x: pad * 2 + tile, y: pad * 2 + tile },
    ];

    const allCombinedPixels: Array<{ r: number; g: number; b: number }> = [];

    zoneBoxes.forEach((zone, idx) => {
      const pos = coords[idx];
      if (!pos) return;

      if (zone.included && zone.cleanCalibratedPixels.length > 0) {
        const pxList = zone.cleanCalibratedPixels;
        for (let k = 0; k < pxList.length; k++) {
          allCombinedPixels.push(pxList[k]);
        }

        // Fill the 128x128 tile wall-to-wall strictly from verified pure skin pixels
        const tileImg = ctx.createImageData(tile, tile);
        const totalTilePx = tile * tile;
        const srcLen = pxList.length;
        for (let i = 0; i < totalTilePx; i++) {
          const srcPx = pxList[Math.floor((i * srcLen) / totalTilePx)];
          const o = i * 4;
          tileImg.data[o] = srcPx.r;
          tileImg.data[o + 1] = srcPx.g;
          tileImg.data[o + 2] = srcPx.b;
          tileImg.data[o + 3] = 255;
        }
        ctx.putImageData(tileImg, pos.x, pos.y);
      } else {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(pos.x, pos.y, tile, tile);
      }

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.strokeRect(pos.x, pos.y, tile, tile);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
      ctx.fillRect(pos.x, pos.y + tile - 20, tile, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 10px sans-serif';
      const label = zone.included
        ? `${zone.name} (${zone.cleanCalibratedPixels.length} px)`
        : `${zone.name} (Excluded)`;
      ctx.fillText(label, pos.x + 6, pos.y + tile - 6);
    });

    // Bottom bar: Left half pure multi-zone combined pixel mosaic, Right half uniform calibrated Hex swatch
    const barY = pad * 3 + tile * 2;
    const barW = tile * 2 + pad;
    const halfW = Math.floor(barW / 2);

    if (allCombinedPixels.length > 0) {
      const mosaicH = barHeight - 22;
      const mosaicImg = ctx.createImageData(halfW, mosaicH);
      const srcLen = allCombinedPixels.length;
      const total = halfW * mosaicH;
      for (let i = 0; i < total; i++) {
        const srcPx = allCombinedPixels[Math.floor((i * srcLen) / total)];
        const o = i * 4;
        mosaicImg.data[o] = srcPx.r;
        mosaicImg.data[o + 1] = srcPx.g;
        mosaicImg.data[o + 2] = srcPx.b;
        mosaicImg.data[o + 3] = 255;
      }
      ctx.putImageData(mosaicImg, pad, barY);
    } else {
      ctx.fillStyle = combinedHex;
      ctx.fillRect(pad, barY, halfW, barHeight - 22);
    }

    ctx.fillStyle = combinedHex;
    ctx.fillRect(pad + halfW, barY, barW - halfW, barHeight - 22);

    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(pad, barY, barW, barHeight);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(pad, barY + barHeight - 22, barW, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 11px sans-serif';
    ctx.fillText(
      `COMBINED PURE SKIN (${allCombinedPixels.length} px · ${combinedHex})`,
      pad + 8,
      barY + barHeight - 7
    );

    return out.toDataURL('image/jpeg', 0.92);
  } catch {
    return undefined;
  }
}

/**
 * Generates an annotated face verification thumbnail highlighting the 4 sampled zones
 * and marking eyes, brows, and lips as excluded so the user sees exact detection accuracy.
 */
function createAnnotatedFacePreview(
  sourceCanvas: HTMLCanvasElement,
  zones: Array<{ name: ZoneSkinMetric['name']; poly: Point2D[]; included: boolean }>,
  exclusions: Point2D[][]
): string | undefined {
  try {
    const out = document.createElement('canvas');
    out.width = sourceCanvas.width;
    out.height = sourceCanvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(sourceCanvas, 0, 0);

    // Draw inclusion skin zones
    for (const z of zones) {
      if (z.poly.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(z.poly[0].x, z.poly[0].y);
      for (let i = 1; i < z.poly.length; i++) ctx.lineTo(z.poly[i].x, z.poly[i].y);
      ctx.closePath();
      ctx.fillStyle = z.included ? 'rgba(0, 212, 255, 0.16)' : 'rgba(244, 63, 94, 0.22)';
      ctx.fill();
      ctx.strokeStyle = z.included ? '#00D4FF' : '#FB7185';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Draw exclusion masks (eyes, brows, lips)
    for (const ex of exclusions) {
      if (ex.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ex[0].x, ex[0].y);
      for (let i = 1; i < ex.length; i++) ctx.lineTo(ex[i].x, ex[i].y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    return out.toDataURL('image/jpeg', 0.85);
  } catch {
    return undefined;
  }
}

/**
 * Multi-pass MediaPipe face landmark detection:
 * Pass 1: Direct canvas
 * Pass 2: Generous 0.40 neutral-padded frame (detects tight/close-up selfies filling the frame)
 * Pass 3: Tight 0.18 neutral-padded frame
 * Pass 4: Pixel-level gamma & brightness lifted padded frame (detects dark/Deep tones reliably across all browsers)
 * Pass 5: Upper-portrait zoomed crop (detects smaller or waist-up portraits)
 * Pass 6: Gentle tilt correction (+/- 18 deg) padded passes
 * Landmarks are always mapped back to original [0..1] canvas coordinates so color sampling reads unfiltered pixels.
 */
function detectFaceLandmarksMultiPass(
  detector: FaceLandmarker,
  sourceCanvas: HTMLCanvasElement
): Array<{ x: number; y: number; z?: number }> | null {
  try {
    const direct = detector.detect(sourceCanvas);
    if (direct?.faceLandmarks?.[0] && direct.faceLandmarks[0].length >= 400) {
      return direct.faceLandmarks[0];
    }
  } catch {
    // continue to padded/enhanced passes
  }

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  const tryPaddedPass = (padFrac: number, gammaBoost = false): Array<{ x: number; y: number; z?: number }> | null => {
    try {
      const pw = Math.round(w * (1 + padFrac * 2));
      const ph = Math.round(h * (1 + padFrac * 2));
      const ox = Math.round(w * padFrac);
      const oy = Math.round(h * padFrac);

      const auxCanvas = document.createElement('canvas');
      auxCanvas.width = pw;
      auxCanvas.height = ph;
      const auxCtx = auxCanvas.getContext('2d');
      if (!auxCtx) return null;

      auxCtx.fillStyle = '#808080';
      auxCtx.fillRect(0, 0, pw, ph);
      auxCtx.drawImage(sourceCanvas, ox, oy, w, h);

      if (gammaBoost) {
        const imgData = auxCtx.getImageData(0, 0, pw, ph);
        const d = imgData.data;
        const lut = new Uint8ClampedArray(256);
        for (let i = 0; i < 256; i++) {
          lut[i] = Math.min(255, Math.round(Math.pow(i / 255, 0.68) * 255 * 1.06));
        }
        for (let i = 0; i < d.length; i += 4) {
          d[i] = lut[d[i]];
          d[i + 1] = lut[d[i + 1]];
          d[i + 2] = lut[d[i + 2]];
        }
        auxCtx.putImageData(imgData, 0, 0);
      }

      const res = detector.detect(auxCanvas);
      if (res?.faceLandmarks?.[0] && res.faceLandmarks[0].length >= 400) {
        return res.faceLandmarks[0].map((lm) => ({
          x: (lm.x * pw - ox) / w,
          y: (lm.y * ph - oy) / h,
          z: lm.z,
        }));
      }
    } catch {
      // continue
    }
    return null;
  };

  // Pass 2: Wide padding for close-up selfies
  const widePad = tryPaddedPass(0.40, false);
  if (widePad) return widePad;

  // Pass 3: Moderate padding
  const midPad = tryPaddedPass(0.18, false);
  if (midPad) return midPad;

  // Pass 4: Pixel-level gamma lift for dim / Deep-tone photos
  const liftedPad = tryPaddedPass(0.28, true);
  if (liftedPad) return liftedPad;

  // Pass 5: Sliding / Zoomed Portrait Crops (catches smaller or off-center faces)
  const cropConfigs = [
    { cx: 0.14, cy: 0.04, cw: 0.72, ch: 0.62 },
    { cx: 0.10, cy: 0.12, cw: 0.80, ch: 0.76 },
  ];
  for (const cfg of cropConfigs) {
    try {
      const cx = Math.round(w * cfg.cx);
      const cy = Math.round(h * cfg.cy);
      const cw = Math.round(w * cfg.cw);
      const ch = Math.round(h * cfg.ch);
      const zoomCanvas = document.createElement('canvas');
      zoomCanvas.width = 480;
      zoomCanvas.height = Math.max(240, Math.round((ch / cw) * 480));
      const zCtx = zoomCanvas.getContext('2d');
      if (zCtx) {
        zCtx.drawImage(sourceCanvas, cx, cy, cw, ch, 0, 0, zoomCanvas.width, zoomCanvas.height);
        const zoomRes = detector.detect(zoomCanvas);
        if (zoomRes?.faceLandmarks?.[0] && zoomRes.faceLandmarks[0].length >= 400) {
          return zoomRes.faceLandmarks[0].map((lm) => ({
            x: (cx + lm.x * cw) / w,
            y: (cy + lm.y * ch) / h,
            z: lm.z,
          }));
        }
      }
    } catch {
      // continue
    }
  }

  // Pass 6: Gentle tilt angles (-18 deg, +18 deg) for tilted selfies
  for (const deg of [-18, 18]) {
    try {
      const rad = (deg * Math.PI) / 180;
      const padFrac = 0.25;
      const pw = Math.round(w * (1 + padFrac * 2));
      const ph = Math.round(h * (1 + padFrac * 2));
      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = pw;
      rotCanvas.height = ph;
      const rCtx = rotCanvas.getContext('2d');
      if (!rCtx) continue;
      rCtx.fillStyle = '#808080';
      rCtx.fillRect(0, 0, pw, ph);
      rCtx.save();
      rCtx.translate(pw * 0.5, ph * 0.5);
      rCtx.rotate(rad);
      rCtx.drawImage(sourceCanvas, -w * 0.5, -h * 0.5, w, h);
      rCtx.restore();

      const rotRes = detector.detect(rotCanvas);
      if (rotRes?.faceLandmarks?.[0] && rotRes.faceLandmarks[0].length >= 400) {
        const cosA = Math.cos(-rad);
        const sinA = Math.sin(-rad);
        return rotRes.faceLandmarks[0].map((lm) => {
          const rx = lm.x * pw - pw * 0.5;
          const ry = lm.y * ph - ph * 0.5;
          const origX = rx * cosA - ry * sinA + w * 0.5;
          const origY = rx * sinA + ry * cosA + h * 0.5;
          return {
            x: origX / w,
            y: origY / h,
            z: lm.z,
          };
        });
      }
    } catch {
      // continue
    }
  }

  return null;
}

/**
 * Loads an image safely into an HTMLImageElement, using Blob fetch for remote http(s) URLs
 * to prevent Chrome's CORS cache-mismatch tainting errors.
 */
async function loadImageSafely(imageSrc: string): Promise<{ img: HTMLImageElement; cleanup?: () => void }> {
  let activeUrl = imageSrc;
  let objectUrl: string | undefined;

  if (imageSrc.startsWith('http://') || imageSrc.startsWith('https://')) {
    try {
      const res = await fetch(imageSrc, { mode: 'cors' });
      if (res.ok) {
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        activeUrl = objectUrl;
      }
    } catch {
      // Fall back to direct URL loading with crossOrigin below
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!activeUrl.startsWith('data:') && !activeUrl.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      resolve({
        img,
        cleanup: objectUrl ? () => URL.revokeObjectURL(objectUrl!) : undefined,
      });
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to load image for facial analysis'));
    };
    img.src = activeUrl;
  });
}

/**
 * Analyzes an HTML image or base64 data URI via MediaPipe 468-landmark face recognition,
 * dense multi-pixel extraction across Forehead, Left Side, Right Side, and Upper Chin
 * (strictly excluding Hair, Eyes, Brows, Lips, Nose Shadows, and Beard/Stubble),
 * CIELAB colorimetry, and synthesizes the 4-zone composite image for verification.
 * Strictly fails (faceDetected: false, isReliable: false) if no human face is detected.
 */
export async function analyzeSkinFromImageSrc(imageSrc: string): Promise<SkinAnalysisOutput> {
  let cleanup: (() => void) | undefined;
  try {
    const loaded = await loadImageSafely(imageSrc);
    const img = loaded.img;
    cleanup = loaded.cleanup;

    const canvas = document.createElement('canvas');
    const maxDim = 840;
    let width = img.naturalWidth || img.width || 360;
    let height = img.naturalHeight || img.height || 360;

    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) {
      return getInsufficientQualityAnalysis('Unable to initialize image canvas.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const fullFrame = ctx.getImageData(0, 0, width, height).data;

    // Guard 1: Reject black-and-white / monochrome photos
    if (isMonochromeFrame(fullFrame, width, height)) {
      return getInsufficientQualityAnalysis('Black-and-white or monochrome photo — color face photo required.');
    }

    const wb = estimateFrameWhiteBalance(fullFrame, width, height);

    // 1. Run local MediaPipe 468-landmark multi-pass detector
    const detector = await Promise.race<FaceLandmarker | null>([
      getImageFaceLandmarker(),
      new Promise((r) => setTimeout(() => r(null), 10000)),
    ]);

    if (!detector) {
      return getInsufficientQualityAnalysis('Face detection model is still initializing. Please try again.');
    }

    const landmarks = detectFaceLandmarksMultiPass(detector, canvas);

    // STRICT NO-FACE POLICY: If no clear human face is detected, do NOT guess or show results!
    if (!landmarks || landmarks.length < 400) {
      return getInsufficientQualityAnalysis(
        'No human face detected in this photo. Please provide a clear photo showing your face.'
      );
    }

    const faceDetected = true;
    const allSamples: LabSample[] = [];
    const zoneMetrics: ZoneSkinMetric[] = [];
    let compositePatchDataUrl: string | undefined;
    let annotatedFaceDataUrl: string | undefined;

    // Strict exclusion masks (Eyes, Eyebrows, Lips, Nostril creases)
    const exclusions: Point2D[][] = [
      buildScaledPolygon(landmarks, LEFT_EYE_LOOP, width, height, 1.45),
      buildScaledPolygon(landmarks, RIGHT_EYE_LOOP, width, height, 1.45),
      buildScaledPolygon(landmarks, LEFT_BROW_LOOP, width, height, 1.35),
      buildScaledPolygon(landmarks, RIGHT_BROW_LOOP, width, height, 1.35),
      buildScaledPolygon(landmarks, OUTER_LIPS_LOOP, width, height, 1.22),
      buildScaledPolygon(landmarks, NOSE_SHADOW_LOOP, width, height, 1.08),
    ];

    // 4 Tight Anatomical Skin Zones (no hairline, no temples, no sideburns)
    const foreheadPoly = buildForeheadPolygon(landmarks, width, height);
    const leftCheekPoly = buildScaledPolygon(landmarks, LEFT_CHEEK_LOOP, width, height, 0.92);
    const rightCheekPoly = buildScaledPolygon(landmarks, RIGHT_CHEEK_LOOP, width, height, 0.92);
    const upperChinPoly = buildUpperChinPolygon(landmarks, width, height);

    const regionDefs: Array<{
      name: ZoneSkinMetric['name'];
      poly: Point2D[];
      side: LabSample['side'];
      weight: number;
    }> = [
      { name: 'Forehead', poly: foreheadPoly, side: 'center', weight: 1.30 },
      { name: 'Left Side', poly: leftCheekPoly, side: 'left', weight: 1.50 },
      { name: 'Right Side', poly: rightCheekPoly, side: 'right', weight: 1.50 },
      { name: 'Upper Chin', poly: upperChinPoly, side: 'chin', weight: 1.10 },
    ];

    const zonePixelBuckets: Record<
      ZoneSkinMetric['name'],
      {
        raw: Array<{ r: number; g: number; b: number }>;
        relaxed: Array<{ r: number; g: number; b: number }>;
        totalAreaPixels: number;
      }
    > = {
      Forehead: { raw: [], relaxed: [], totalAreaPixels: 0 },
      'Left Side': { raw: [], relaxed: [], totalAreaPixels: 0 },
      'Right Side': { raw: [], relaxed: [], totalAreaPixels: 0 },
      'Upper Chin': { raw: [], relaxed: [], totalAreaPixels: 0 },
    };

    // Dense step=1 pixel rasterization across every included facial zone
    for (const reg of regionDefs) {
      if (reg.poly.length < 3) continue;
      let minX = width, maxX = 0, minY = height, maxY = 0;
      for (const p of reg.poly) {
        if (p.x < minX) minX = Math.max(0, Math.floor(p.x));
        if (p.x > maxX) maxX = Math.min(width - 1, Math.ceil(p.x));
        if (p.y < minY) minY = Math.max(0, Math.floor(p.y));
        if (p.y > maxY) maxY = Math.min(height - 1, Math.ceil(p.y));
      }

      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (!pointInPolygon(x, y, reg.poly)) continue;
          if (exclusions.some((ex) => pointInPolygon(x, y, ex))) continue;

          zonePixelBuckets[reg.name].totalAreaPixels++;
          const idx = (y * width + x) * 4;
          const r = fullFrame[idx];
          const g = fullFrame[idx + 1];
          const b = fullFrame[idx + 2];

          if (!isHairOrStubbleTexture(fullFrame, x, y, width, height)) {
            if (isHumanSkinPixel(r, g, b)) {
              zonePixelBuckets[reg.name].raw.push({ r, g, b });
            } else if (isVerifiedFacialSkinPixel(r, g, b)) {
              zonePixelBuckets[reg.name].relaxed.push({ r, g, b });
            }
          }
        }
      }
    }

    // If strict filter dropped too many pixels on Pale/Cool/Deep verified faces, merge verified facial skin fallback
    const totalStrictCount =
      zonePixelBuckets.Forehead.raw.length +
      zonePixelBuckets['Left Side'].raw.length +
      zonePixelBuckets['Right Side'].raw.length;
    if (totalStrictCount < 60) {
      for (const zName of ['Forehead', 'Left Side', 'Right Side'] as const) {
        if (zonePixelBuckets[zName].raw.length < 20 && zonePixelBuckets[zName].relaxed.length > 0) {
          zonePixelBuckets[zName].raw.push(...zonePixelBuckets[zName].relaxed);
        }
      }
    }

    const interimSummaries = {
      Forehead: summarizeZonePixels(zonePixelBuckets.Forehead.raw, wb),
      'Left Side': summarizeZonePixels(zonePixelBuckets['Left Side'].raw, wb),
      'Right Side': summarizeZonePixels(zonePixelBuckets['Right Side'].raw, wb),
      'Upper Chin': summarizeZonePixels(zonePixelBuckets['Upper Chin'].raw, wb),
    };

    const validNonChin = (['Forehead', 'Left Side', 'Right Side'] as const)
      .map((zName) => {
        const s = interimSummaries[zName];
        const b = zonePixelBuckets[zName];
        const density = b.totalAreaPixels > 0 ? b.raw.length / b.totalAreaPixels : 0;
        return s && b.raw.length >= 12 && density >= 0.25
          ? { name: zName, L: s.lab.L, density, count: b.raw.length }
          : null;
      })
      .filter(Boolean) as Array<{ name: string; L: number; density: number; count: number }>;

    const anchorMaxL =
      validNonChin.length > 0 ? Math.max(...validNonChin.map((z) => z.L)) : 60;

    const cleanPool = validNonChin.filter((z) => z.L >= anchorMaxL - 9.0);
    const baselineL =
      cleanPool.length > 0
        ? cleanPool.reduce((acc, z) => acc + z.L, 0) / cleanPool.length
        : anchorMaxL;

    const zoneRenderList: Array<{
      name: ZoneSkinMetric['name'];
      poly: Point2D[];
      fillHex: string;
      included: boolean;
      cleanCalibratedPixels: Array<{ r: number; g: number; b: number }>;
    }> = [];

    for (const reg of regionDefs) {
      const bucket = zonePixelBuckets[reg.name];
      const summary = interimSummaries[reg.name];
      const skinDensity = bucket.totalAreaPixels > 0 ? bucket.raw.length / bucket.totalAreaPixels : 0;

      let included = Boolean(summary && summary.cleanPixels.length >= 10 && skinDensity >= 0.22);
      let exclusionReason: string | undefined;

      if (!summary || bucket.raw.length < 10) {
        included = false;
        exclusionReason =
          reg.name === 'Upper Chin'
            ? 'Insufficient clean skin (possible facial hair)'
            : 'Occluded / obscured region';
      } else if (reg.name === 'Upper Chin') {
        if (skinDensity < 0.35) {
          included = false;
          exclusionReason = 'Beard / facial hair detected';
        } else if (summary.lab.L < baselineL - 6.5) {
          included = false;
          exclusionReason = 'Stubble / shadow detected below lip';
        }
      } else {
        if (skinDensity < 0.22) {
          included = false;
          exclusionReason = 'Hair or heavy occlusion over skin zone';
        } else if (
          validNonChin.length >= 2 &&
          ((summary.lab.L < 36 && anchorMaxL >= 50) ||
            (summary.lab.L < anchorMaxL - 21.0 && skinDensity < 0.58))
        ) {
          included = false;
          exclusionReason = 'Hair / deep shadow occlusion excluded';
        }
      }

      if (included && summary) {
        for (const px of summary.cleanPixels) {
          allSamples.push({ r: px.r, g: px.g, b: px.b, weight: reg.weight, side: reg.side });
        }
      }

      zoneMetrics.push({
        name: reg.name,
        pixelCount: summary ? summary.cleanPixels.length : 0,
        hexColor: summary?.hexColor || '#64748B',
        lab: summary?.lab || { L: 0, a: 0, b: 0 },
        included,
        exclusionReason,
      });

      zoneRenderList.push({
        name: reg.name,
        poly: reg.poly,
        fillHex: summary?.hexColor || '#CBD5E1',
        included,
        cleanCalibratedPixels: summary?.cleanCalibratedPixels || [],
      });
    }

    const metrics = computeCalibratedSkinMetrics(allSamples, wb);
    if (!metrics) {
      return getInsufficientQualityAnalysis(
        'Face detected, but clean unoccluded skin pixels were insufficient. Please use clearer lighting without heavy filters or obstructions.'
      );
    }

    compositePatchDataUrl = createCompositePatchImage(zoneRenderList, metrics.hexColor);
    annotatedFaceDataUrl = createAnnotatedFacePreview(canvas, zoneRenderList, exclusions);

    return {
      skinTone: metrics.skinTone,
      undertone: metrics.undertone,
      confidence: metrics.confidence,
      hexColor: metrics.hexColor,
      ita: metrics.ita,
      isReliable: true,
      lightingNote: metrics.lightingNote,
      lab: metrics.lab,
      shadowAsymmetry: metrics.shadowAsymmetry,
      faceDetected,
      totalSkinPixels: allSamples.length,
      zones: zoneMetrics.length > 0 ? zoneMetrics : undefined,
      compositePatchDataUrl,
      annotatedFaceDataUrl,
    };
  } catch (err) {
    console.warn('Canvas skin analysis notice:', err);
    return getInsufficientQualityAnalysis('Unable to process this image for facial skin analysis.');
  } finally {
    if (cleanup) cleanup();
  }
}

function getInsufficientQualityAnalysis(reason?: string): SkinAnalysisOutput {
  return {
    skinTone: 'Unknown',
    undertone: 'Unknown',
    confidence: 0,
    hexColor: '',
    ita: 0,
    isReliable: false,
    faceDetected: false,
    lightingNote: reason || 'No human face detected in this picture.',
  };
}
