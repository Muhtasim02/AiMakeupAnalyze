import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import {
  buildForeheadPolygon,
  buildScaledPolygon,
  buildUpperChinPolygon,
  computeCalibratedSkinMetrics,
  estimateFrameWhiteBalance,
  isHairOrStubbleTexture,
  isHumanSkinPixel,
  LabSample,
  LEFT_BROW_LOOP,
  LEFT_CHEEK_LOOP,
  LEFT_EYE_LOOP,
  NOSE_SHADOW_LOOP,
  OUTER_LIPS_LOOP,
  Point2D,
  pointInPolygon,
  RIGHT_BROW_LOOP,
  RIGHT_CHEEK_LOOP,
  RIGHT_EYE_LOOP,
  SkinToneClass,
  UndertoneClass,
} from './skinToneAnalyzer';

export type FaceShapeType = 'Oval' | 'Round' | 'Square' | 'Heart' | 'Diamond' | 'Oblong';
export type FaceSizeCategory = 'Compact' | 'Balanced Medium' | 'Close / Large';

export interface NormalizedPoint {
  x: number; // 0..1 (in mirrored display coordinates)
  y: number; // 0..1
}

export interface ProportionLine {
  start: NormalizedPoint;
  end: NormalizedPoint;
  label: string;
}

export interface FaceShapeFeatures {
  foreheadWidth: number;
  cheekWidth: number;
  jawWidth: number;
  chinWidth: number;
  faceHeight: number;
  aspectRatio: number;
  foreheadToCheek: number;
  jawToCheek: number;
  foreheadToJaw: number;
  chinToCheek: number;
  jawAngleDeg: number;
  chinAngleDeg: number;
  jawCurvature: number;
  frameCoveragePct: number;
  widthPx: number;
  heightPx: number;
}

export interface LiveFaceAnalysisResult {
  detected: boolean;
  /** True ONLY when full 468-landmark face is unclipped, well-sized, AND facing straight at camera */
  isFullFace: boolean;
  /** True ONLY when yaw, roll, and pitch are straight toward the camera */
  isStraightAtCamera: boolean;
  /** Specific alignment error shown in the side diagnostics panel when not facing straight */
  alignmentError: string | null;
  readinessHint: string;
  engine: 'mediapipe' | 'cv_fallback';
  /** Normalized bounding box 0..1 in display (mirrored) space */
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
  /** 36-point outer face oval perimeter contour (forehead -> temples -> cheeks -> jaw -> chin) */
  perimeterPoints: NormalizedPoint[];
  /** Key wireframe vertices + edges for complete anatomical mesh overlay */
  meshPoints: NormalizedPoint[];
  meshEdges: Array<[number, number]>;
  /** Canonical 4 studio face-shape measurement lines (Forehead, Cheeks, Jawline, Length Axis) */
  proportionLines?: {
    forehead: ProportionLine;
    cheeks: ProportionLine;
    jawline: ProportionLine;
    lengthAxis: ProportionLine;
  } | null;
  /** Pose-corrected 2D frontal feature vector for multi-frame temporal median fusion */
  shapeFeatures: FaceShapeFeatures | null;
  /** Anatomical studio shape measurements */
  faceShape: FaceShapeType | null;
  shapeConfidence: number;
  shapeScores?: Record<FaceShapeType, number>;
  shapeMetrics: {
    jawAngleDeg: number;
    chinAngleDeg: number;
    foreheadToJawRatio: number;
    cheekToJawRatio: number;
    foreheadToCheekRatio: number;
    poseStatus: 'Centered' | 'Look Straight at Camera';
    yawDeg: number;
    rollDeg: number;
    contourNote: string;
  } | null;
  faceSize: FaceSizeCategory | null;
  faceDimensions: {
    widthPx: number;
    heightPx: number;
    aspectRatio: number;
    frameCoveragePct: number;
  } | null;
  /** Real-time 4-zone illuminant-normalized CIELAB detection */
  color: {
    hexColor: string;
    skinTone: SkinToneClass;
    undertone: UndertoneClass;
    confidence: number;
    ita: number;
    lightingNote: string;
    pixelCount?: number;
  } | null;
}

let visionFilesetPromise: Promise<Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>> | null = null;
let faceLandmarkerPromise: Promise<FaceLandmarker | null> | null = null;
let lastFaceTimestampMs = 0;
let consecutiveMisses = 0;

function getVisionFileset() {
  if (!visionFilesetPromise) {
    visionFilesetPromise = FilesetResolver.forVisionTasks('/mediapipe/wasm');
  }
  return visionFilesetPromise;
}

/**
 * Lazily initializes MediaPipe FaceLandmarker using local WASM + local .task model assets in /public/mediapipe/.
 * Uses XNNPACK CPU delegate first for instant startup (~250ms, no WebGL shader freeze) and zero silent texture drops.
 */
export async function initLiveFaceDetector(): Promise<FaceLandmarker | null> {
  if (faceLandmarkerPromise) return faceLandmarkerPromise;

  faceLandmarkerPromise = (async () => {
    const originalConsoleError = console.error;
    console.error = (...args: any[]) => {
      const first = typeof args[0] === 'string' ? args[0] : '';
      if (first.includes('INFO: Created TensorFlow Lite')) return;
      originalConsoleError.apply(console, args);
    };

    try {
      const vision = await getVisionFileset();
      const modelAssetPath = '/mediapipe/models/face_landmarker.task';

      const opts = {
        runningMode: 'VIDEO' as const,
        numFaces: 1,
        minFaceDetectionConfidence: 0.22,
        minFacePresenceConfidence: 0.22,
        minTrackingConfidence: 0.22,
      };

      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'CPU',
          },
          ...opts,
        });
      } catch {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'GPU',
          },
          ...opts,
        });
      }
    } catch (err) {
      console.warn('[LiveFaceAnalyzer]: MediaPipe initialization notice:', err);
      faceLandmarkerPromise = null;
      return null;
    } finally {
      console.error = originalConsoleError;
    }
  })();

  return faceLandmarkerPromise;
}

// Canonical 36-point outer face oval perimeter in clockwise order
export const FACE_OVAL_IDS = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];

// Full 58-vertex anatomical biometric wireframe covering all facial regions
const WIREFRAME_LANDMARK_IDS = [
  10,   // 0: Top center forehead
  67,   // 1: Left upper forehead
  297,  // 2: Right upper forehead
  54,   // 3: Left temple
  284,  // 4: Right temple
  151,  // 5: Mid-forehead center
  9,    // 6: Brow center / glabella upper
  70,   // 7: Left outer brow
  105,  // 8: Left mid brow
  107,  // 9: Left inner brow
  336,  // 10: Right inner brow
  334,  // 11: Right mid brow
  300,  // 12: Right outer brow
  168,  // 13: Glabella / nose bridge top
  6,    // 14: Upper nose bridge
  197,  // 15: Mid-upper nose bridge
  195,  // 16: Mid-lower nose bridge
  4,    // 17: Nose tip
  2,    // 18: Subnasale (nose base)
  98,   // 19: Left nostril wing
  327,  // 20: Right nostril wing
  33,   // 21: Left eye outer
  159,  // 22: Left eye top
  133,  // 23: Left eye inner
  145,  // 24: Left eye bottom
  362,  // 25: Right eye inner
  386,  // 26: Right eye top
  263,  // 27: Right eye outer
  374,  // 28: Right eye bottom
  234,  // 29: Left cheekbone outer (zygion)
  50,   // 30: Left mid cheek
  205,  // 31: Left malar lower cheek
  425,  // 32: Right malar lower cheek
  280,  // 33: Right mid cheek
  454,  // 34: Right cheekbone outer (zygion)
  61,   // 35: Left mouth corner
  39,   // 36: Left upper lip arch
  0,    // 37: Upper lip center
  269,  // 38: Right upper lip arch
  291,  // 39: Right mouth corner
  405,  // 40: Right lower lip curve
  17,   // 41: Lower lip center
  181,  // 42: Left lower lip curve
  21,   // 43: Left upper temple edge
  251,  // 44: Right upper temple edge
  127,  // 45: Left upper zygomatic arch
  356,  // 46: Right upper zygomatic arch
  58,   // 47: Left upper jaw / ramus
  172,  // 48: Left gonion (jaw angle)
  136,  // 49: Left mid jawline
  149,  // 50: Left lower chin curve
  176,  // 51: Left chin base
  152,  // 52: Chin tip (menton)
  400,  // 53: Right chin base
  378,  // 54: Right lower chin curve
  365,  // 55: Right mid jawline
  397,  // 56: Right gonion (jaw angle)
  288,  // 57: Right upper jaw / ramus
];

// Complete structural wireframe edges across forehead, brows, eyes, nose, lips, cheeks & jawline
const WIREFRAME_EDGES: Array<[number, number]> = [
  // Forehead arch & hairline dome
  [0, 1], [0, 2], [1, 3], [2, 4], [3, 43], [4, 44],
  [0, 5], [1, 5], [2, 5], [5, 6], [6, 13],
  [1, 8], [2, 11], [5, 8], [5, 11], [3, 7], [4, 12],
  // Eyebrows & glabella bridge
  [7, 8], [8, 9], [9, 6], [6, 10], [10, 11], [11, 12],
  [9, 13], [10, 13],
  // Left eye contour + structural struts
  [21, 22], [22, 23], [23, 24], [24, 21],
  [43, 21], [7, 21], [8, 22], [9, 23], [13, 23],
  // Right eye contour + structural struts
  [25, 26], [26, 27], [27, 28], [28, 25],
  [44, 27], [12, 27], [11, 26], [10, 25], [13, 25],
  // Nose dorsum, bridge & alar wings
  [13, 14], [14, 15], [15, 16], [16, 17], [17, 18],
  [23, 14], [25, 14], [23, 19], [25, 20],
  [15, 19], [15, 20], [17, 19], [17, 20], [19, 18], [20, 18],
  // Zygomatic arches & malar cheek mesh
  [43, 45], [45, 29], [29, 30], [21, 29], [24, 30], [23, 30], [30, 19], [30, 31], [31, 19],
  [44, 46], [46, 34], [34, 33], [27, 34], [28, 33], [25, 33], [33, 20], [33, 32], [32, 20],
  [29, 47], [30, 47], [34, 57], [33, 57],
  // Lips contour + commissure struts
  [35, 36], [36, 37], [37, 38], [38, 39], [39, 40], [40, 41], [41, 42], [42, 35],
  [35, 39], [18, 37], [19, 36], [20, 38], [31, 35], [32, 39],
  // Lower jawline, gonion & chin symmetry lattice
  [47, 48], [48, 49], [49, 50], [50, 51], [51, 52],
  [52, 53], [53, 54], [54, 55], [55, 56], [56, 57],
  [30, 48], [31, 48], [31, 49], [35, 48], [35, 50], [42, 51], [41, 52],
  [33, 56], [32, 56], [32, 55], [39, 56], [39, 54], [40, 53],
  [47, 35], [57, 39],
];

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function toVec3(lm: { x: number; y: number; z?: number }, vw: number, vh: number): Vec3 {
  return {
    x: lm.x * vw,
    y: lm.y * vh,
    z: (lm.z || 0) * vw,
  };
}

function subVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function midVec(a: Vec3, b: Vec3): Vec3 {
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
}

function dotVec(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function crossVec(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normVec(v: Vec3): Vec3 {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Smooth Gaussian / radial response helper (prevents cliff flips at threshold boundaries)
 */
function gaussianScore(val: number, ideal: number, sigma: number): number {
  const d = (val - ideal) / Math.max(1e-4, sigma);
  return Math.exp(-0.5 * d * d);
}

/**
 * Smooth ramp 0..1 between low and high
 */
function smoothStep(val: number, edge0: number, edge1: number): number {
  const t = clamp((val - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function medianOfSorted(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  // Trimmed median: average central 50% for maximum outlier resistance
  const start = Math.floor(sorted.length * 0.25);
  const end = Math.max(start + 1, Math.ceil(sorted.length * 0.75));
  let sum = 0;
  for (let i = start; i < end; i++) sum += sorted[i];
  return sum / (end - start);
}

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Interior angle at vertex in the roll-aligned 2D frontal plane (u, v).
 * Eliminates 3D Z-depth foreshortening cone bias on chin & gonion corners.
 */
function angle2DFrontal(a: Vec2, vertex: Vec2, c: Vec2): number {
  const v1x = a.x - vertex.x;
  const v1y = a.y - vertex.y;
  const v2x = c.x - vertex.x;
  const v2y = c.y - vertex.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-4 || m2 < 1e-4) return 135;
  const cos = clamp((v1x * v2x + v1y * v2y) / (m1 * m2), -1, 1);
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Studio 4-Axis Facial Morphology Classifier
 * Classifies Oval, Round, Square, Heart, Diamond, and Oblong strictly from
 * frontal 2D proportions (Aspect Ratio, Forehead:Cheek:Jaw ratios, Gonion Jaw Angle,
 * Lower Chin-Tip V/U Angle, and Jaw Curvature) with zero Heart bias.
 */
export function classifyFaceShapeFromFeatures(f: FaceShapeFeatures): {
  shape: FaceShapeType;
  confidence: number;
  scores: Record<FaceShapeType, number>;
  contourNote: string;
} {
  const {
    aspectRatio,
    foreheadToCheek,
    jawToCheek,
    foreheadToJaw,
    chinToCheek,
    jawAngleDeg,
    chinAngleDeg,
    jawCurvature,
  } = f;

  // Symmetry between upper forehead width & bigonial jaw width (1.0 = square/oblong match)
  const widthSymmetry = 1 - Math.min(1, Math.abs(foreheadToJaw - 1.0) / 0.28);
  const cheekOverForehead = 1 / Math.max(0.5, foreheadToCheek);
  const cheekOverJaw = 1 / Math.max(0.5, jawToCheek);

  // 1. OVAL: Classic balanced proportions (aspect ~1.36–1.49), cheekbones slightly wider than temples/jaw,
  // smooth rounded jaw (~130–145°) & U-shaped chin (~131–146°) without extreme forehead flare or sharp V-point.
  const ovalScore =
    32 * gaussianScore(aspectRatio, 1.42, 0.095) +
    20 * gaussianScore(jawToCheek, 0.78, 0.08) +
    16 * gaussianScore(foreheadToCheek, 0.90, 0.06) +
    14 * gaussianScore(foreheadToJaw, 1.15, 0.09) +
    10 * gaussianScore(jawAngleDeg, 136, 9) +
    8 * gaussianScore(chinAngleDeg, 137, 9);

  // 2. ROUND: Compact length (<= 1.33), full wide cheeks & curved jaw, wide soft jaw & U-chin angles
  const roundScore =
    36 * (1 - smoothStep(aspectRatio, 1.18, 1.35)) +
    18 * smoothStep(jawAngleDeg, 131, 145) +
    16 * smoothStep(chinAngleDeg, 134, 148) +
    16 * smoothStep(jawCurvature, 0.095, 0.165) +
    14 * gaussianScore(jawToCheek, 0.85, 0.08);

  // 3. SQUARE: Strong angular bigonial jaw matching forehead width, flatter broad chin, compact/medium length
  const squareScore =
    30 * smoothStep(jawToCheek, 0.82, 0.95) +
    24 * (1 - smoothStep(jawAngleDeg, 118, 132)) +
    18 * widthSymmetry +
    14 * (1 - smoothStep(aspectRatio, 1.30, 1.44)) +
    14 * smoothStep(chinAngleDeg, 136, 150);

  // 4. HEART: Genuine broad upper forehead vs cheeks & jaw PLUS narrow tapered V-chin
  // Penalized cleanly when forehead is narrower than cheekbones or chin tip is broad/U-shaped.
  const heartBase =
    30 * smoothStep(foreheadToJaw, 1.20, 1.38) +
    26 * smoothStep(foreheadToCheek, 0.93, 1.03) +
    20 * (1 - smoothStep(chinAngleDeg, 121, 136)) +
    14 * (1 - smoothStep(chinToCheek, 0.41, 0.51)) +
    10 * gaussianScore(aspectRatio, 1.34, 0.14);
  const heartGate =
    (foreheadToCheek < 0.91 ? 0.65 : 1.0) *
    (chinAngleDeg > 136 ? 0.68 : 1.0) *
    (foreheadToJaw < 1.17 ? 0.72 : 1.0);
  const heartScore = heartBase * heartGate;

  // 5. DIAMOND: Cheekbones decisively widest against BOTH narrow forehead and narrow tapered jaw/chin
  const diamondBase =
    34 * smoothStep(cheekOverForehead, 1.09, 1.24) +
    28 * smoothStep(cheekOverJaw, 1.22, 1.42) +
    20 * (1 - smoothStep(chinAngleDeg, 120, 135)) +
    18 * (1 - smoothStep(chinToCheek, 0.41, 0.52));
  const diamondGate = foreheadToCheek > 0.94 ? 0.68 : 1.0;
  const diamondScore = diamondBase * diamondGate;

  // 6. OBLONG: Elongated length (>= 1.48) with even forehead, cheek, and jaw width
  const oblongScore =
    52 * smoothStep(aspectRatio, 1.45, 1.60) +
    20 * widthSymmetry +
    14 * smoothStep(jawToCheek, 0.76, 0.90) +
    14 * gaussianScore(foreheadToCheek, 0.91, 0.08);

  const scores: Record<FaceShapeType, number> = {
    Oval: Number(ovalScore.toFixed(1)),
    Round: Number(roundScore.toFixed(1)),
    Square: Number(squareScore.toFixed(1)),
    Heart: Number(heartScore.toFixed(1)),
    Diamond: Number(diamondScore.toFixed(1)),
    Oblong: Number(oblongScore.toFixed(1)),
  };

  const sorted = (Object.entries(scores) as Array<[FaceShapeType, number]>).sort((a, b) => b[1] - a[1]);
  const best = sorted[0];
  const second = sorted[1];
  const margin = Math.max(0, best[1] - second[1]);
  const confidence = Math.min(99, Math.max(82, Math.round(85 + Math.min(14, margin * 0.7))));

  const noteMap: Record<FaceShapeType, string> = {
    Oval: `Balanced ${aspectRatio.toFixed(2)}:1 length-to-width · Gentle ${Math.round(jawAngleDeg)}° jaw taper`,
    Round: `Compact ${aspectRatio.toFixed(2)}:1 ratio · Soft ${Math.round(jawAngleDeg)}° curved jawline`,
    Square: `Strong ${Math.round(jawAngleDeg)}° mandibular corner · Even forehead & jaw width`,
    Heart: `Broad upper forehead (${foreheadToJaw.toFixed(2)}× jaw) · Tapered ${Math.round(chinAngleDeg)}° chin`,
    Diamond: `Dominant cheekbones · Narrower temples & tapered ${Math.round(chinAngleDeg)}° chin`,
    Oblong: `Elongated ${aspectRatio.toFixed(2)}:1 profile · Balanced forehead, cheek & jaw span`,
  };

  return {
    shape: best[0],
    confidence,
    scores,
    contourNote: noteMap[best[0]],
  };
}

/**
 * Aggregates accumulated pose-corrected frame features using trimmed median
 * and enforces strong hysteresis against the previously locked shape so it never flickers.
 */
export function aggregateLiveFeaturesAndClassify(
  featureHistory: FaceShapeFeatures[],
  lockedShape: FaceShapeType | null
): {
  features: FaceShapeFeatures;
  shape: FaceShapeType;
  confidence: number;
  scores: Record<FaceShapeType, number>;
  contourNote: string;
} | null {
  if (featureHistory.length === 0) return null;

  const agg: FaceShapeFeatures = {
    foreheadWidth: medianOfSorted(featureHistory.map((f) => f.foreheadWidth)),
    cheekWidth: medianOfSorted(featureHistory.map((f) => f.cheekWidth)),
    jawWidth: medianOfSorted(featureHistory.map((f) => f.jawWidth)),
    chinWidth: medianOfSorted(featureHistory.map((f) => f.chinWidth)),
    faceHeight: medianOfSorted(featureHistory.map((f) => f.faceHeight)),
    aspectRatio: medianOfSorted(featureHistory.map((f) => f.aspectRatio)),
    foreheadToCheek: medianOfSorted(featureHistory.map((f) => f.foreheadToCheek)),
    jawToCheek: medianOfSorted(featureHistory.map((f) => f.jawToCheek)),
    foreheadToJaw: medianOfSorted(featureHistory.map((f) => f.foreheadToJaw)),
    chinToCheek: medianOfSorted(featureHistory.map((f) => f.chinToCheek)),
    jawAngleDeg: medianOfSorted(featureHistory.map((f) => f.jawAngleDeg)),
    chinAngleDeg: medianOfSorted(featureHistory.map((f) => f.chinAngleDeg)),
    jawCurvature: medianOfSorted(featureHistory.map((f) => f.jawCurvature)),
    frameCoveragePct: Math.round(medianOfSorted(featureHistory.map((f) => f.frameCoveragePct))),
    widthPx: Math.round(medianOfSorted(featureHistory.map((f) => f.widthPx))),
    heightPx: Math.round(medianOfSorted(featureHistory.map((f) => f.heightPx))),
  };

  const result = classifyFaceShapeFromFeatures(agg);

  // Hysteresis lock within a straight-facing lock session
  if (lockedShape && result.shape !== lockedShape) {
    const lockedScore = result.scores[lockedShape] ?? 0;
    const bestScore = result.scores[result.shape] ?? 0;
    if (bestScore - lockedScore < 14) {
      return {
        features: agg,
        shape: lockedShape,
        confidence: Math.max(85, result.confidence - 2),
        scores: result.scores,
        contourNote: result.contourNote,
      };
    }
  }

  return {
    features: agg,
    shape: result.shape,
    confidence: result.confidence,
    scores: result.scores,
    contourNote: result.contourNote,
  };
}

function classifyFaceSize(coveragePct: number): FaceSizeCategory {
  if (coveragePct < 13) return 'Compact';
  if (coveragePct > 32) return 'Close / Large';
  return 'Balanced Medium';
}

function samplePolygonPixels(
  poly: Point2D[],
  exclusions: Point2D[][],
  imgData: Uint8ClampedArray,
  w: number,
  h: number,
  side: LabSample['side'],
  weight: number
): { samples: LabSample[]; totalArea: number } {
  const samples: LabSample[] = [];
  let totalArea = 0;
  if (poly.length < 3) return { samples, totalArea };

  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (const p of poly) {
    if (p.x < minX) minX = Math.max(0, Math.floor(p.x));
    if (p.x > maxX) maxX = Math.min(w - 1, Math.ceil(p.x));
    if (p.y < minY) minY = Math.max(0, Math.floor(p.y));
    if (p.y > maxY) maxY = Math.min(h - 1, Math.ceil(p.y));
  }

  for (let y = minY; y <= maxY; y += 2) {
    for (let x = minX; x <= maxX; x += 2) {
      if (!pointInPolygon(x, y, poly)) continue;
      if (exclusions.some((ex) => pointInPolygon(x, y, ex))) continue;
      totalArea++;
      const idx = (y * w + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      if (isHumanSkinPixel(r, g, b) && !isHairOrStubbleTexture(imgData, x, y, w, h)) {
        samples.push({ r, g, b, weight, side });
      }
    }
  }

  return { samples, totalArea };
}

/**
 * Analyzes a single video frame in real-time using MediaPipe 468-point FaceLandmarker
 * with frontal 2D 4-axis studio proportion geometry, strict straight-at-camera gating,
 * and 4-zone dense pixel extraction (Forehead, Left Cheek, Right Cheek, Upper Chin).
 */
export function analyzeLiveVideoFrame(
  video: HTMLVideoElement,
  workCanvas: HTMLCanvasElement,
  detector: FaceLandmarker | null,
  timestampMs: number,
  options?: { computeColor?: boolean }
): LiveFaceAnalysisResult {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const shouldComputeColor = options?.computeColor !== false;

  const emptyResult: LiveFaceAnalysisResult = {
    detected: false,
    isFullFace: false,
    isStraightAtCamera: false,
    alignmentError: detector
      ? 'No face detected — look straight at the camera inside the frame.'
      : null,
    readinessHint: detector ? 'Look straight at the camera' : 'Loading 468-landmark face engine...',
    engine: detector ? 'mediapipe' : 'cv_fallback',
    box: null,
    perimeterPoints: [],
    meshPoints: [],
    meshEdges: [],
    proportionLines: null,
    shapeFeatures: null,
    faceShape: null,
    shapeConfidence: 0,
    shapeMetrics: null,
    faceSize: null,
    faceDimensions: null,
    color: null,
  };

  if (!vw || !vh || !detector) return emptyResult;

  const sampleW = 256;
  const sampleH = Math.max(144, Math.round((vh / vw) * sampleW));
  if (workCanvas.width !== sampleW || workCanvas.height !== sampleH) {
    workCanvas.width = sampleW;
    workCanvas.height = sampleH;
  }

  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return emptyResult;

  ctx.filter = 'none';
  ctx.drawImage(video, 0, 0, sampleW, sampleH);

  try {
    const safeTs = Math.max(lastFaceTimestampMs + 1, Math.round(timestampMs));
    lastFaceTimestampMs = safeTs;
    let mpResult = detector.detectForVideo(workCanvas, safeTs);
    let landmarks = mpResult?.faceLandmarks?.[0];
    let usedBrightnessBoost = false;

    // If lighting is dim/backlit, retry on a brightness/contrast-boosted detection frame
    if (!landmarks || landmarks.length < 468) {
      consecutiveMisses += 1;
      if (consecutiveMisses >= 2) {
        const boostTs = lastFaceTimestampMs + 1;
        lastFaceTimestampMs = boostTs;
        ctx.filter = 'brightness(1.42) contrast(1.16)';
        ctx.drawImage(video, 0, 0, sampleW, sampleH);
        ctx.filter = 'none';
        mpResult = detector.detectForVideo(workCanvas, boostTs);
        landmarks = mpResult?.faceLandmarks?.[0];
        usedBrightnessBoost = true;
      }
    }

    if (!landmarks || landmarks.length < 468) {
      return emptyResult;
    }

    consecutiveMisses = 0;

    // Check core face visibility bounds
    const boundaryIds = [10, 152, 234, 454, 33, 263, 4];
    let clipped = false;
    for (const id of boundaryIds) {
      const lm = landmarks[id];
      if (!lm || lm.x < 0.008 || lm.x > 0.992 || lm.y < 0.008 || lm.y > 0.992) {
        clipped = true;
        break;
      }
    }

    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const lm of landmarks) {
      if (lm.x < minX) minX = lm.x;
      if (lm.x > maxX) maxX = lm.x;
      if (lm.y < minY) minY = lm.y;
      if (lm.y > maxY) maxY = lm.y;
    }

    const rawH = maxY - minY;
    const rawW = maxX - minX;
    const padTop = rawH * 0.14;
    const padSide = rawW * 0.08;
    const padBottom = rawH * 0.05;

    const boxTop = Math.max(0.02, minY - padTop);
    const boxBottom = Math.min(0.98, maxY + padBottom);
    const boxLeftRaw = Math.max(0.02, minX - padSide);
    const boxRightRaw = Math.min(0.98, maxX + padSide);

    const boxW = boxRightRaw - boxLeftRaw;
    const boxH = boxBottom - boxTop;
    const mirroredBoxX = Math.max(0.02, 1 - boxRightRaw);

    // Build orthonormal 2D roll-aligned + 3D head-local basis
    const L_eye = midVec(toVec3(landmarks[33], vw, vh), toVec3(landmarks[133], vw, vh));
    const R_eye = midVec(toVec3(landmarks[263], vw, vh), toVec3(landmarks[362], vw, vh));
    const E_mid = midVec(L_eye, R_eye);
    const P_forehead = toVec3(landmarks[10], vw, vh);
    const P_chin = toVec3(landmarks[152], vw, vh);

    const axisX = normVec(subVec(R_eye, L_eye));
    const axisYRaw = normVec(subVec(P_forehead, P_chin));
    const axisZ = normVec(crossVec(axisX, axisYRaw));
    const axisY = normVec(crossVec(axisZ, axisX));

    const toLocal = (idx: number): Vec3 => {
      const rel = subVec(toVec3(landmarks[idx], vw, vh), E_mid);
      return {
        x: dotVec(rel, axisX), // u (left-right head axis)
        y: dotVec(rel, axisY), // v (bottom-to-top head axis)
        z: dotVec(rel, axisZ), // w (depth toward camera)
      };
    };

    // Pure roll-corrected 2D frontal plane coordinates (no Z cone distortion)
    const eyeDx = R_eye.x - L_eye.x;
    const eyeDy = R_eye.y - L_eye.y;
    const eyeLen = Math.hypot(eyeDx, eyeDy) || 1;
    const ux = eyeDx / eyeLen;
    const uy = eyeDy / eyeLen;
    // Perpendicular upward head axis in image space (y decreases upward in pixels -> negate)
    const vx = uy;
    const vy = -ux;

    const toLocal2D = (idx: number): Vec2 => {
      const p = toVec3(landmarks[idx], vw, vh);
      const dx = p.x - E_mid.x;
      const dy = p.y - E_mid.y;
      return {
        x: dx * ux + dy * uy,
        y: dx * vx + dy * vy, // positive upward
      };
    };

    const rollDeg = (Math.atan2(eyeDy, eyeDx) * 180) / Math.PI;
    const noseTipL = toLocal(4);
    const leftCheekL = toLocal(234);
    const rightCheekL = toLocal(454);
    const halfSpan = Math.max(1, (rightCheekL.x - leftCheekL.x) * 0.5);
    const yawRatio = (noseTipL.x - (leftCheekL.x + rightCheekL.x) * 0.5) / halfSpan;
    const yawDeg = yawRatio * 45;

    // Pitch check in 2D vertical head axis: glabella (9) -> nose tip (4) vs glabella (9) -> chin (152)
    const glabella2D = toLocal2D(9);
    const noseTip2D = toLocal2D(4);
    const chin2D = toLocal2D(152);
    const pitchRatio = (noseTip2D.y - glabella2D.y) / Math.min(-1, chin2D.y - glabella2D.y) - 0.43;

    const tooSmall = rawW < 0.09 || rawH < 0.12;
    const isYawStraight = Math.abs(yawDeg) <= 10.5;
    const isRollStraight = Math.abs(rollDeg) <= 9.5;
    const isPitchStraight = Math.abs(pitchRatio) <= 0.17;
    const isStraightAtCamera = !clipped && !tooSmall && isYawStraight && isRollStraight && isPitchStraight;
    const isFullFace = isStraightAtCamera;

    let alignmentError: string | null = null;
    if (clipped) {
      alignmentError = 'Full face not in frame — move back slightly so forehead and chin are clearly visible.';
    } else if (tooSmall) {
      alignmentError = 'Face too far away — move closer and look straight at the camera.';
    } else if (!isYawStraight) {
      alignmentError = 'Face is not straight at the camera — turn your head to face the lens directly.';
    } else if (!isRollStraight) {
      alignmentError = 'Head is tilted sideways — level your head and look straight at the camera.';
    } else if (pitchRatio > 0.17) {
      alignmentError = 'Chin angled down — lift your chin slightly and look straight at the camera.';
    } else if (pitchRatio < -0.17) {
      alignmentError = 'Chin angled up — lower your chin slightly and look straight at the camera.';
    }

    const readinessHint = alignmentError
      ? (clipped
          ? 'Move back to show full face'
          : tooSmall
          ? 'Move closer to camera'
          : 'Look straight at camera')
      : 'Full face locked straight-on';

    const poseStatus: 'Centered' | 'Look Straight at Camera' = isStraightAtCamera
      ? 'Centered'
      : 'Look Straight at Camera';

    // Studio 4-axis widths measured cleanly in frontal 2D plane (since pose is gated straight)
    const span2D = (iL: number, iR: number): number => {
      const pL = toLocal2D(iL);
      const pR = toLocal2D(iR);
      return Math.abs(pR.x - pL.x);
    };

    const foreheadW = span2D(54, 284) * 0.62 + span2D(103, 332) * 0.38;
    const cheekW = span2D(234, 454) * 0.68 + span2D(127, 356) * 0.32;
    const jawW = span2D(172, 397) * 0.64 + span2D(58, 288) * 0.36;
    const chinW = span2D(149, 378) * 0.60 + span2D(176, 400) * 0.40;

    // Anatomical trichion-to-menton vertical axis (10->152 scaled ~1.22x blended with glabella thirds ~1.49x)
    const foreheadTop2D = toLocal2D(10);
    const directHeight2D = Math.abs(foreheadTop2D.y - chin2D.y) * 1.22;
    const thirdsHeight2D = Math.abs(glabella2D.y - chin2D.y) * 1.49;
    const faceH = directHeight2D * 0.60 + thirdsHeight2D * 0.40;

    // True frontal 2D gonion corner angle (234 -> 172 -> 152) and lower chin-tip angle (149 -> 152 -> 378)
    const leftJawAngle = angle2DFrontal(toLocal2D(234), toLocal2D(172), chin2D);
    const rightJawAngle = angle2DFrontal(toLocal2D(454), toLocal2D(397), chin2D);
    const jawAngleDeg = (leftJawAngle + rightJawAngle) * 0.5;
    const chinAngleDeg = angle2DFrontal(toLocal2D(149), chin2D, toLocal2D(378));

    // Frontal jawline curvature: perpendicular bow of mid-chin curve (149/378) from gonion-to-menton chord
    const pointLineOffset2D = (a: Vec2, p: Vec2, b: Vec2): number => {
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const apx = p.x - a.x;
      const apy = p.y - a.y;
      const len = Math.hypot(abx, aby) || 1;
      return Math.abs(abx * apy - aby * apx) / len / len;
    };
    const leftCurv = pointLineOffset2D(toLocal2D(172), toLocal2D(149), chin2D);
    const rightCurv = pointLineOffset2D(toLocal2D(397), toLocal2D(378), chin2D);
    const jawCurvature = (leftCurv + rightCurv) * 0.5;

    const maxW = Math.max(foreheadW, cheekW, jawW, 1);
    const aspectRatio = faceH / maxW;
    const frameCoveragePct = Math.round(boxW * boxH * 100);
    const widthPx = Math.round(cheekW);
    const heightPx = Math.round(faceH);

    const shapeFeatures: FaceShapeFeatures = {
      foreheadWidth: foreheadW,
      cheekWidth: cheekW,
      jawWidth: jawW,
      chinWidth: chinW,
      faceHeight: faceH,
      aspectRatio: Number(aspectRatio.toFixed(3)),
      foreheadToCheek: foreheadW / Math.max(1, cheekW),
      jawToCheek: jawW / Math.max(1, cheekW),
      foreheadToJaw: foreheadW / Math.max(1, jawW),
      chinToCheek: chinW / Math.max(1, cheekW),
      jawAngleDeg,
      chinAngleDeg,
      jawCurvature,
      frameCoveragePct,
      widthPx,
      heightPx,
    };

    const shapeRes = classifyFaceShapeFromFeatures(shapeFeatures);
    const faceSize = classifyFaceSize(frameCoveragePct);

    let metrics: ReturnType<typeof computeCalibratedSkinMetrics> = null;
    let sampledPixelCount = 0;

    if (shouldComputeColor) {
      if (usedBrightnessBoost) {
        ctx.filter = 'none';
        ctx.drawImage(video, 0, 0, sampleW, sampleH);
      }
      const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
      const wb = estimateFrameWhiteBalance(imgData, sampleW, sampleH);

      const exclusions: Point2D[][] = [
        buildScaledPolygon(landmarks, LEFT_EYE_LOOP, sampleW, sampleH, 1.42),
        buildScaledPolygon(landmarks, RIGHT_EYE_LOOP, sampleW, sampleH, 1.42),
        buildScaledPolygon(landmarks, LEFT_BROW_LOOP, sampleW, sampleH, 1.32),
        buildScaledPolygon(landmarks, RIGHT_BROW_LOOP, sampleW, sampleH, 1.32),
        buildScaledPolygon(landmarks, OUTER_LIPS_LOOP, sampleW, sampleH, 1.20),
        buildScaledPolygon(landmarks, NOSE_SHADOW_LOOP, sampleW, sampleH, 1.08),
      ];

      const foreheadPoly = buildForeheadPolygon(landmarks, sampleW, sampleH);
      const leftCheekPoly = buildScaledPolygon(landmarks, LEFT_CHEEK_LOOP, sampleW, sampleH, 0.88);
      const rightCheekPoly = buildScaledPolygon(landmarks, RIGHT_CHEEK_LOOP, sampleW, sampleH, 0.88);
      const upperChinPoly = buildUpperChinPolygon(landmarks, sampleW, sampleH);

      const fRes = samplePolygonPixels(foreheadPoly, exclusions, imgData, sampleW, sampleH, 'center', 1.30);
      const lRes = samplePolygonPixels(leftCheekPoly, exclusions, imgData, sampleW, sampleH, 'left', 1.50);
      const rRes = samplePolygonPixels(rightCheekPoly, exclusions, imgData, sampleW, sampleH, 'right', 1.50);
      const cRes = samplePolygonPixels(upperChinPoly, exclusions, imgData, sampleW, sampleH, 'chin', 1.10);

      const samples: LabSample[] = [...fRes.samples, ...lRes.samples, ...rRes.samples];
      const chinDensity = cRes.totalArea > 0 ? cRes.samples.length / cRes.totalArea : 0;
      if (chinDensity >= 0.38 && cRes.samples.length >= 10) {
        samples.push(...cRes.samples);
      }

      sampledPixelCount = samples.length;
      metrics = computeCalibratedSkinMetrics(samples, wb);
    }

    const toMirroredNorm = (id: number): NormalizedPoint => ({
      x: 1 - landmarks[id].x,
      y: landmarks[id].y,
    });

    const perimeterPoints: NormalizedPoint[] = FACE_OVAL_IDS.map((id) => toMirroredNorm(id));
    const meshPoints: NormalizedPoint[] = WIREFRAME_LANDMARK_IDS.map((id) => toMirroredNorm(id));

    const proportionLines = {
      forehead: { start: toMirroredNorm(54), end: toMirroredNorm(284), label: 'FOREHEAD' },
      cheeks: { start: toMirroredNorm(234), end: toMirroredNorm(454), label: 'CHEEKS' },
      jawline: { start: toMirroredNorm(172), end: toMirroredNorm(397), label: 'JAWLINE' },
      lengthAxis: { start: toMirroredNorm(10), end: toMirroredNorm(152), label: 'LENGTH' },
    };

    return {
      detected: true,
      isFullFace,
      isStraightAtCamera,
      alignmentError,
      readinessHint,
      engine: 'mediapipe',
      box: {
        x: mirroredBoxX,
        y: boxTop,
        width: boxW,
        height: boxH,
      },
      perimeterPoints,
      meshPoints,
      meshEdges: WIREFRAME_EDGES,
      proportionLines,
      shapeFeatures,
      faceShape: shapeRes.shape,
      shapeConfidence: shapeRes.confidence,
      shapeScores: shapeRes.scores,
      shapeMetrics: {
        jawAngleDeg: Math.round(jawAngleDeg),
        chinAngleDeg: Math.round(chinAngleDeg),
        foreheadToJawRatio: Number((foreheadW / Math.max(1, jawW)).toFixed(2)),
        cheekToJawRatio: Number((cheekW / Math.max(1, jawW)).toFixed(2)),
        foreheadToCheekRatio: Number((foreheadW / Math.max(1, cheekW)).toFixed(2)),
        poseStatus,
        yawDeg: Math.round(yawDeg),
        rollDeg: Math.round(rollDeg),
        contourNote: shapeRes.contourNote,
      },
      faceSize,
      faceDimensions: {
        widthPx,
        heightPx,
        aspectRatio: Number(aspectRatio.toFixed(2)),
        frameCoveragePct,
      },
      color: metrics
        ? {
            hexColor: metrics.hexColor,
            skinTone: metrics.skinTone,
            undertone: metrics.undertone,
            confidence: metrics.confidence,
            ita: metrics.ita,
            lightingNote: metrics.lightingNote,
            pixelCount: sampledPixelCount,
          }
        : null,
    };
  } catch (mpErr) {
    console.warn('[LiveFaceAnalyzer]: MediaPipe frame error:', mpErr);
    return emptyResult;
  }
}
