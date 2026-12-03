import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Camera,
  X,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Check,
  Info,
  Video,
  ScanFace,
  Ruler,
  Palette,
  CheckCircle2,
  Crown,
} from 'lucide-react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { sampleUploadImages } from '../data/mockData';
import { analyzeSkinWithGemini, consumeLiveCameraQuota, GeminiSkinResponse } from '../services/api';
import { PlanStatusInfo } from '../types';
import { analyzeSkinFromImageSrc, downscaleImage } from '../utils/skinToneAnalyzer';
import {
  analyzeLiveVideoFrame,
  aggregateLiveFeaturesAndClassify,
  FaceShapeFeatures,
  initLiveFaceDetector,
  LiveFaceAnalysisResult,
  FaceShapeType,
  FaceSizeCategory,
  NormalizedPoint,
} from '../utils/liveFaceAnalyzer';

interface AnalyzeSelfiePageProps {
  onAnalyzeComplete: (imageSrc: string, geminiResult: GeminiSkinResponse) => void;
  onNavigate: (page: string) => void;
  planStatus?: PlanStatusInfo | null;
  onRefreshPlanStatus?: () => void;
}

type LiveScanStage = 'scanning' | 'analyzing' | 'locked';

const SHAPE_DESCRIPTIONS: Record<FaceShapeType, string> = {
  Oval: 'Balanced proportions with gently tapered jawline and forehead.',
  Round: 'Soft curved contours with nearly equal face width and length.',
  Square: 'Strong defined jawline with balanced forehead and cheek width.',
  Heart: 'Wider forehead and cheekbones tapering cleanly to a delicate chin.',
  Diamond: 'Prominent cheekbones with narrower forehead and chin.',
  Oblong: 'Elongated vertical length with even forehead, cheek, and jaw width.',
};

export const AnalyzeSelfiePage: React.FC<AnalyzeSelfiePageProps> = ({
  onAnalyzeComplete,
  onNavigate,
  planStatus,
  onRefreshPlanStatus,
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(sampleUploadImages[0]?.url || null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<string>('Detecting face landmarks & extracting 4 pure skin zones...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quotaErrorCta, setQuotaErrorCta] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [videoAspectRatio, setVideoAspectRatio] = useState<number>(4 / 3);

  // Live camera detection & HUD state
  const [scanStage, setScanStage] = useState<LiveScanStage>('scanning');
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [scanHint, setScanHint] = useState<string>('Look straight at the camera inside the frame');
  const [alignmentError, setAlignmentError] = useState<string | null>(null);
  const [liveAnalysis, setLiveAnalysis] = useState<LiveFaceAnalysisResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);

  // Stabilization & smoothing refs for live HUD
  const smoothedBoxRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const smoothedMeshRef = useRef<NormalizedPoint[] | null>(null);
  const smoothedPerimeterRef = useRef<NormalizedPoint[] | null>(null);
  const smoothedPropLinesRef = useRef<LiveFaceAnalysisResult['proportionLines']>(null);
  const firstDetectTimeRef = useRef<number | null>(null);
  const lockStartTimeRef = useRef<number | null>(null);
  const lastDetectTimeRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const lastAlignmentErrRef = useRef<string | null>(null);
  const historyRef = useRef<LiveFaceAnalysisResult[]>([]);
  const featureHistoryRef = useRef<FaceShapeFeatures[]>([]);
  const lockedShapeRef = useRef<FaceShapeType | null>(null);
  const latestStableLiveRef = useRef<LiveFaceAnalysisResult | null>(null);
  const capturedLiveColorRef = useRef<LiveFaceAnalysisResult['color'] | null>(null);
  const lastLiveColorRef = useRef<LiveFaceAnalysisResult['color'] | null>(null);

  // Preload FaceLandmarker immediately on mount so live camera detects instantaneously
  useEffect(() => {
    let cancelled = false;
    initLiveFaceDetector().then((det) => {
      if (!cancelled) detectorRef.current = det;
    });

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Attach MediaStream to <video> after it mounts when isCameraActive becomes true
  useEffect(() => {
    const videoEl = videoRef.current;
    const stream = streamRef.current;
    if (!isCameraActive || !videoEl || !stream) return;

    let unmounted = false;
    videoEl.srcObject = stream;

    const markReadyIfHasFrame = () => {
      if (unmounted) return;
      if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
        setVideoAspectRatio(videoEl.videoWidth / videoEl.videoHeight);
        setIsCameraReady(true);
      }
    };

    const tryPlay = () => {
      videoEl
        .play()
        .then(() => markReadyIfHasFrame())
        .catch((playErr) => {
          console.warn('Video autoplay notice:', playErr);
        });
    };

    if (videoEl.readyState >= 1) {
      tryPlay();
    }
    if (videoEl.readyState >= 2) {
      markReadyIfHasFrame();
    }

    // Ensure MediaPipe face detector is initialized
    if (!detectorRef.current) {
      initLiveFaceDetector().then((det) => {
        if (!unmounted && det) detectorRef.current = det;
      });
    }

    return () => {
      unmounted = true;
      if (videoEl) {
        videoEl.srcObject = null;
      }
    };
  }, [isCameraActive]);

  // Real-time face detection, shape/size/color analysis & HUD rendering loop
  useEffect(() => {
    if (!isCameraActive || !isCameraReady) return;

    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }

    let isRunning = true;
    let lastProcessMs = 0;
    let lastColorProcessMs = 0;

    const getMostFrequent = <T extends string>(arr: T[]): T => {
      const counts = new Map<T, number>();
      let best = arr[0];
      let maxC = 0;
      for (const item of arr) {
        const c = (counts.get(item) || 0) + 1;
        counts.set(item, c);
        if (c > maxC) {
          maxC = c;
          best = item;
        }
      }
      return best;
    };

    const smoothPoints = (
      prev: NormalizedPoint[] | null,
      next: NormalizedPoint[],
      alpha: number
    ): NormalizedPoint[] => {
      if (!prev || prev.length !== next.length) {
        return next.map((p) => ({ ...p }));
      }
      return next.map((p, idx) => ({
        x: prev[idx].x + (p.x - prev[idx].x) * alpha,
        y: prev[idx].y + (p.y - prev[idx].y) * alpha,
      }));
    };

    const drawHud = (
      canvas: HTMLCanvasElement,
      vw: number,
      vh: number,
      res: LiveFaceAnalysisResult | null,
      stage: LiveScanStage,
      nowMs: number
    ) => {
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, vw, vh);

      const box = smoothedBoxRef.current || res?.box || null;
      const isLocked = stage === 'locked' && box !== null && res?.detected;

      // 1. Backdrop tint: Dark scanning shade until full face is calibrated & locked
      if (!isLocked) {
        ctx.fillStyle = 'rgba(8, 13, 25, 0.58)';
        ctx.fillRect(0, 0, vw, vh);
        if (box) {
          const bx = box.x * vw;
          const by = box.y * vh;
          const bw = box.width * vw;
          const bh = box.height * vh;
          ctx.clearRect(bx, by, bw, bh);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
          ctx.fillRect(bx, by, bw, bh);
        }
      } else if (box) {
        const bx = box.x * vw;
        const by = box.y * vh;
        const bw = box.width * vw;
        const bh = box.height * vh;
        ctx.fillStyle = 'rgba(4, 16, 30, 0.24)';
        ctx.fillRect(0, 0, vw, vh);
        ctx.clearRect(bx, by, bw, bh);
      }

      // 2. Active framing box (detected box or center guide frame)
      const activeBox = box || {
        x: 0.26,
        y: 0.12,
        width: 0.48,
        height: 0.76,
      };
      const bx = activeBox.x * vw;
      const by = activeBox.y * vh;
      const bw = activeBox.width * vw;
      const bh = activeBox.height * vh;

      // 3. GREEN BIOMETRIC LINES — strictly hidden until FULL face detection & calibration lock completes
      const meshPts = smoothedMeshRef.current || res?.meshPoints || [];
      const perimPts = smoothedPerimeterRef.current || res?.perimeterPoints || [];
      if (isLocked && res && meshPts.length > 0) {
        const fadeIn = lockStartTimeRef.current
          ? Math.min(1, (nowMs - lockStartTimeRef.current) / 280)
          : 1;

        ctx.save();
        ctx.globalAlpha = fadeIn;

        // 3a. Inner anatomical wireframe triangulation (all eyebrows, eyes, nose, lips, cheeks & jawline struts)
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.82)'; // #4ADE80 biometric green
        ctx.beginPath();
        for (const [iA, iB] of res.meshEdges) {
          const pA = meshPts[iA];
          const pB = meshPts[iB];
          if (!pA || !pB) continue;
          ctx.moveTo(pA.x * vw, pA.y * vh);
          ctx.lineTo(pB.x * vw, pB.y * vh);
        }
        ctx.stroke();

        // 3b. Outer 36-point full face oval & jawline perimeter line
        if (perimPts.length >= 3) {
          ctx.save();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = '#22C55E';
          ctx.shadowColor = 'rgba(34, 197, 94, 0.85)';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(perimPts[0].x * vw, perimPts[0].y * vh);
          for (let i = 1; i < perimPts.length; i++) {
            ctx.lineTo(perimPts[i].x * vw, perimPts[i].y * vh);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }

        // 3c. Precision landmark vertices
        for (const pt of meshPts) {
          ctx.beginPath();
          ctx.arc(pt.x * vw, pt.y * vh, 2.1, 0, Math.PI * 2);
          ctx.fillStyle = '#DCFCE7';
          ctx.fill();
          ctx.strokeStyle = '#16A34A';
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }

        // 3d. Canonical 4 Studio Measurement Lines (Forehead, Cheeks, Jawline & Vertical Axis - lines only, no text words)
        const pLines = smoothedPropLinesRef.current || res.proportionLines;
        if (pLines) {
          const studioAxes = [
            { line: pLines.lengthAxis, color: '#FACC15' },
            { line: pLines.forehead, color: '#38BDF8' },
            { line: pLines.cheeks, color: '#00F5D4' },
            { line: pLines.jawline, color: '#FB7185' },
          ];
          for (const axis of studioAxes) {
            const x1 = axis.line.start.x * vw;
            const y1 = axis.line.start.y * vh;
            const x2 = axis.line.end.x * vw;
            const y2 = axis.line.end.y * vh;

            ctx.save();
            ctx.strokeStyle = axis.color;
            ctx.lineWidth = 1.9;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = axis.color;
            for (const [px, py] of [[x1, y1], [x2, y2]]) {
              ctx.beginPath();
              ctx.arc(px, py, 3.1, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // 4. Dark-mode scanning sweep bar during pre-lock / non-straight calibration
      if (!isLocked && box) {
        const sweep = (nowMs % 1500) / 1500;
        const sy = by + sweep * bh;
        const grad = ctx.createLinearGradient(bx, sy - 10, bx, sy + 10);
        grad.addColorStop(0, 'rgba(51, 65, 85, 0)');
        grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.78)');
        grad.addColorStop(1, 'rgba(51, 65, 85, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(bx, sy - 6, bw, 12);
      }

      // 5. Crisp corner brackets ([ ])
      const bracketLen = Math.max(18, Math.min(bw, bh) * 0.17);
      const isOffStraight = Boolean(box && res && !res.isStraightAtCamera);
      const bracketColor = isLocked ? '#22C55E' : isOffStraight ? '#FB7185' : box ? '#64748B' : '#334155';

      ctx.save();
      ctx.strokeStyle = isLocked
        ? 'rgba(34, 197, 94, 0.35)'
        : isOffStraight
        ? 'rgba(251, 113, 133, 0.45)'
        : 'rgba(71, 85, 105, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.strokeStyle = bracketColor;
      ctx.lineWidth = isLocked ? 4 : 3.2;
      ctx.lineCap = 'square';
      if (isLocked) {
        ctx.shadowColor = 'rgba(34, 197, 94, 0.75)';
        ctx.shadowBlur = 10;
      }

      // Top-left
      ctx.beginPath();
      ctx.moveTo(bx, by + bracketLen);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + bracketLen, by);
      ctx.stroke();

      // Top-right
      ctx.beginPath();
      ctx.moveTo(bx + bw - bracketLen, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + bracketLen);
      ctx.stroke();

      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(bx, by + bh - bracketLen);
      ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx + bracketLen, by + bh);
      ctx.stroke();

      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(bx + bw - bracketLen, by + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx + bw, by + bh - bracketLen);
      ctx.stroke();
      ctx.restore();

      // 6. Top label on face box
      ctx.save();
      const labelText = isLocked && res?.faceShape
        ? `${res.faceShape.toUpperCase()} · ${res.color?.skinTone?.toUpperCase() || 'VERIFIED'}`
        : box
          ? (res?.isStraightAtCamera ? 'CALIBRATING STUDIO PROPORTIONS...' : (res?.readinessHint?.toUpperCase() || 'LOOK STRAIGHT AT CAMERA'))
          : 'LOOK STRAIGHT AT CAMERA...';
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      const padX = 9;
      const textW = ctx.measureText(labelText).width;
      const pillW = textW + padX * 2;
      const pillX = bx;
      const pillY = Math.max(8, by - 26);

      ctx.fillStyle = isLocked
        ? 'rgba(22, 163, 74, 0.92)'
        : isOffStraight
        ? 'rgba(190, 18, 60, 0.92)'
        : 'rgba(15, 23, 42, 0.90)';
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, 20, 6);
      ctx.fill();

      ctx.fillStyle = isLocked || isOffStraight ? '#FFFFFF' : '#CBD5E1';
      ctx.fillText(labelText, pillX + padX, pillY + 14);
      ctx.restore();
    };

    const tick = (now: number) => {
      if (!isRunning) return;
      const videoEl = videoRef.current;
      const overlay = overlayCanvasRef.current;
      const workCanvas = workCanvasRef.current;

      if (videoEl && overlay && workCanvas && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        if (now - lastProcessMs >= 38) {
          lastProcessMs = now;

          const shouldComputeColor =
            !lastLiveColorRef.current || now - lastColorProcessMs >= 150;
          if (shouldComputeColor) {
            lastColorProcessMs = now;
          }

          if (!detectorRef.current) {
            initLiveFaceDetector().then((det) => {
              if (det) detectorRef.current = det;
            });
          }

          // Run ultra-fast continuous live face detection on every tick (~26 FPS)
          const rawRes = analyzeLiveVideoFrame(videoEl, workCanvas, detectorRef.current, now, {
            computeColor: shouldComputeColor,
          });
          if (rawRes.color) {
            lastLiveColorRef.current = rawRes.color;
          } else if (rawRes.detected && lastLiveColorRef.current) {
            rawRes.color = lastLiveColorRef.current;
          }

          if (rawRes.detected && rawRes.box) {
            lastDetectTimeRef.current = now;

            // Smooth bounding box coordinates & landmark mesh
            if (!smoothedBoxRef.current) {
              smoothedBoxRef.current = { ...rawRes.box };
            } else {
              const alpha = 0.45;
              smoothedBoxRef.current = {
                x: smoothedBoxRef.current.x + (rawRes.box.x - smoothedBoxRef.current.x) * alpha,
                y: smoothedBoxRef.current.y + (rawRes.box.y - smoothedBoxRef.current.y) * alpha,
                width: smoothedBoxRef.current.width + (rawRes.box.width - smoothedBoxRef.current.width) * alpha,
                height: smoothedBoxRef.current.height + (rawRes.box.height - smoothedBoxRef.current.height) * alpha,
              };
            }

            if (rawRes.meshPoints.length > 0) {
              smoothedMeshRef.current = smoothPoints(smoothedMeshRef.current, rawRes.meshPoints, 0.52);
            }
            if (rawRes.perimeterPoints.length > 0) {
              smoothedPerimeterRef.current = smoothPoints(smoothedPerimeterRef.current, rawRes.perimeterPoints, 0.52);
            }
            if (rawRes.proportionLines) {
              const lerpPt = (prevPt: NormalizedPoint | undefined, nextPt: NormalizedPoint): NormalizedPoint =>
                prevPt
                  ? { x: prevPt.x + (nextPt.x - prevPt.x) * 0.52, y: prevPt.y + (nextPt.y - prevPt.y) * 0.52 }
                  : { ...nextPt };
              const prevLines = smoothedPropLinesRef.current;
              smoothedPropLinesRef.current = {
                forehead: {
                  ...rawRes.proportionLines.forehead,
                  start: lerpPt(prevLines?.forehead.start, rawRes.proportionLines.forehead.start),
                  end: lerpPt(prevLines?.forehead.end, rawRes.proportionLines.forehead.end),
                },
                cheeks: {
                  ...rawRes.proportionLines.cheeks,
                  start: lerpPt(prevLines?.cheeks.start, rawRes.proportionLines.cheeks.start),
                  end: lerpPt(prevLines?.cheeks.end, rawRes.proportionLines.cheeks.end),
                },
                jawline: {
                  ...rawRes.proportionLines.jawline,
                  start: lerpPt(prevLines?.jawline.start, rawRes.proportionLines.jawline.start),
                  end: lerpPt(prevLines?.jawline.end, rawRes.proportionLines.jawline.end),
                },
                lengthAxis: {
                  ...rawRes.proportionLines.lengthAxis,
                  start: lerpPt(prevLines?.lengthAxis.start, rawRes.proportionLines.lengthAxis.start),
                  end: lerpPt(prevLines?.lengthAxis.end, rawRes.proportionLines.lengthAxis.end),
                },
              };
            }

            // STRICT STRAIGHT-AT-CAMERA GATE:
            // Whenever face is turned/tilted/clipped, immediately clear lock & buffers so a fresh scan runs
            // when the user looks straight back at the camera, and show the alignment error in the side screen.
            if (!rawRes.isStraightAtCamera) {
              firstDetectTimeRef.current = null;
              lockStartTimeRef.current = null;
              featureHistoryRef.current = [];
              historyRef.current = [];
              lockedShapeRef.current = null;
              latestStableLiveRef.current = null;

              const errText = rawRes.alignmentError || 'Look straight at the camera to scan your face.';
              if (lastAlignmentErrRef.current !== errText || now - lastUiSyncRef.current >= 100) {
                lastAlignmentErrRef.current = errText;
                lastUiSyncRef.current = now;
                setAlignmentError(errText);
                setScanProgress(0);
                setScanStage('scanning');
                setScanHint(rawRes.readinessHint);
                setLiveAnalysis(null);
              }
              drawHud(overlay, videoEl.videoWidth, videoEl.videoHeight, rawRes, 'scanning', now);
            } else {
              // User IS looking straight at camera -> clear error immediately & run fresh studio scan
              if (lastAlignmentErrRef.current !== null) {
                lastAlignmentErrRef.current = null;
                setAlignmentError(null);
              }

              if (rawRes.shapeFeatures) {
                if (!firstDetectTimeRef.current) {
                  firstDetectTimeRef.current = now;
                }
                featureHistoryRef.current.push(rawRes.shapeFeatures);
                if (featureHistoryRef.current.length > 90) {
                  featureHistoryRef.current.shift();
                }
                historyRef.current.push(rawRes);
                if (historyRef.current.length > 60) {
                  historyRef.current.shift();
                }
              }

              const CALIBRATION_MS = 450;
              const MIN_CALIBRATION_FRAMES = 5;
              const elapsed = firstDetectTimeRef.current ? now - firstDetectTimeRef.current : 0;
              const timePct = Math.min(1, elapsed / CALIBRATION_MS);
              const framePct = Math.min(1, featureHistoryRef.current.length / MIN_CALIBRATION_FRAMES);
              const pct = Math.min(100, Math.round(Math.min(timePct, framePct) * 100));

              const readyToLock =
                lockedShapeRef.current !== null ||
                (elapsed >= CALIBRATION_MS && featureHistoryRef.current.length >= MIN_CALIBRATION_FRAMES);

              if (readyToLock && featureHistoryRef.current.length > 0) {
                const justLocked = !lockStartTimeRef.current;
                if (justLocked) {
                  lockStartTimeRef.current = now;
                }

                const aggShape = aggregateLiveFeaturesAndClassify(
                  featureHistoryRef.current,
                  lockedShapeRef.current
                );

                if (aggShape) {
                  lockedShapeRef.current = aggShape.shape;
                }

                const tones = historyRef.current.map((h) => h.color?.skinTone).filter(Boolean) as Array<
                  'Very Fair' | 'Fair' | 'Light' | 'Medium' | 'Tan' | 'Deep'
                >;
                const undertones = historyRef.current.map((h) => h.color?.undertone).filter(Boolean) as Array<
                  'Cool' | 'Warm' | 'Neutral' | 'Olive'
                >;
                const sizes = historyRef.current.map((h) => h.faceSize).filter(Boolean) as FaceSizeCategory[];
                const resolvedColor = rawRes.color || lastLiveColorRef.current;

                const stableRes: LiveFaceAnalysisResult = {
                  ...rawRes,
                  faceShape: aggShape ? aggShape.shape : rawRes.faceShape,
                  shapeConfidence: aggShape ? aggShape.confidence : rawRes.shapeConfidence,
                  shapeMetrics: rawRes.shapeMetrics && aggShape
                    ? {
                        ...rawRes.shapeMetrics,
                        jawAngleDeg: Math.round(aggShape.features.jawAngleDeg),
                        chinAngleDeg: Math.round(aggShape.features.chinAngleDeg),
                        foreheadToJawRatio: Number(aggShape.features.foreheadToJaw.toFixed(2)),
                        cheekToJawRatio: Number((aggShape.features.cheekWidth / Math.max(1, aggShape.features.jawWidth)).toFixed(2)),
                        foreheadToCheekRatio: Number(aggShape.features.foreheadToCheek.toFixed(2)),
                        contourNote: aggShape.contourNote,
                      }
                    : rawRes.shapeMetrics,
                  faceSize: sizes.length ? getMostFrequent(sizes) : rawRes.faceSize,
                  faceDimensions: aggShape
                    ? {
                        widthPx: aggShape.features.widthPx,
                        heightPx: aggShape.features.heightPx,
                        aspectRatio: Number(aggShape.features.aspectRatio.toFixed(2)),
                        frameCoveragePct: aggShape.features.frameCoveragePct,
                      }
                    : rawRes.faceDimensions,
                  color: resolvedColor
                    ? {
                        ...resolvedColor,
                        skinTone: tones.length ? getMostFrequent(tones) : resolvedColor.skinTone,
                        undertone: undertones.length ? getMostFrequent(undertones) : resolvedColor.undertone,
                      }
                    : null,
                };

                latestStableLiveRef.current = stableRes;
                if (justLocked || now - lastUiSyncRef.current >= 180) {
                  lastUiSyncRef.current = now;
                  setAlignmentError(null);
                  setScanProgress(100);
                  setScanHint('All facial landmarks & 4 studio lines locked');
                  setScanStage('locked');
                  setLiveAnalysis(stableRes);
                }
                drawHud(overlay, videoEl.videoWidth, videoEl.videoHeight, stableRes, 'locked', now);
              } else {
                if (now - lastUiSyncRef.current >= 90) {
                  lastUiSyncRef.current = now;
                  setAlignmentError(null);
                  setScanProgress(pct);
                  setScanHint('Straight alignment verified — measuring 4 facial lines...');
                  setScanStage('analyzing');
                }
                drawHud(overlay, videoEl.videoWidth, videoEl.videoHeight, rawRes, 'analyzing', now);
              }
            }
          } else {
            // Brief 450ms occlusion grace before clearing lock and signaling no-face in side screen
            const elapsedSinceFace = now - lastDetectTimeRef.current;
            if (elapsedSinceFace <= 450 && latestStableLiveRef.current && smoothedBoxRef.current) {
              const heldStage: LiveScanStage = lockedShapeRef.current ? 'locked' : 'analyzing';
              drawHud(
                overlay,
                videoEl.videoWidth,
                videoEl.videoHeight,
                latestStableLiveRef.current,
                heldStage,
                now
              );
            } else {
              firstDetectTimeRef.current = null;
              lockStartTimeRef.current = null;
              smoothedBoxRef.current = null;
              smoothedMeshRef.current = null;
              smoothedPerimeterRef.current = null;
              smoothedPropLinesRef.current = null;
              historyRef.current = [];
              featureHistoryRef.current = [];
              lockedShapeRef.current = null;
              latestStableLiveRef.current = null;
              lastLiveColorRef.current = null;
              const noFaceErr = detectorRef.current
                ? (rawRes.alignmentError || 'No face detected — look straight at the camera inside the frame.')
                : null;
              if (lastAlignmentErrRef.current !== noFaceErr || now - lastUiSyncRef.current >= 150) {
                lastAlignmentErrRef.current = noFaceErr;
                lastUiSyncRef.current = now;
                setAlignmentError(noFaceErr);
                setScanStage('scanning');
                setScanProgress(0);
                setScanHint(rawRes.readinessHint || 'Look straight at the camera');
                setLiveAnalysis(null);
              }
              drawHud(overlay, videoEl.videoWidth, videoEl.videoHeight, null, 'scanning', now);
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      isRunning = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isCameraActive, isCameraReady]);

  const resetLiveScanLock = () => {
    smoothedBoxRef.current = null;
    smoothedMeshRef.current = null;
    smoothedPerimeterRef.current = null;
    smoothedPropLinesRef.current = null;
    firstDetectTimeRef.current = null;
    lockStartTimeRef.current = null;
    lastAlignmentErrRef.current = null;
    historyRef.current = [];
    featureHistoryRef.current = [];
    lockedShapeRef.current = null;
    latestStableLiveRef.current = null;
    lastLiveColorRef.current = null;
    setAlignmentError(null);
    setScanStage('scanning');
    setScanProgress(0);
    setScanHint('Look straight at the camera inside the frame');
    setLiveAnalysis(null);
  };

  const startCamera = async () => {
    setErrorMessage(null);
    setQuotaErrorCta(false);
    setIsCameraReady(false);
    resetLiveScanLock();

    // Enforce subscription plan Live Camera daily quota before opening camera
    if (planStatus && !planStatus.isAdmin) {
      if (planStatus.dailyLiveLimit === 0) {
        setQuotaErrorCta(true);
        setErrorMessage('Live Camera scanning is not available on the Normal Plan (0 live camera/day). Upgrade to Premium (1/day) or Elite (3/day) via bKash.');
        return;
      }
      if (planStatus.remainingLiveCamera <= 0) {
        setQuotaErrorCta(true);
        setErrorMessage(`Daily Live Camera limit reached (${planStatus.liveUsedToday}/${planStatus.dailyLiveLimit} used on ${planStatus.planName} Plan). Upgrade via bKash for more live camera scans.`);
        return;
      }
    }

    try {
      await consumeLiveCameraQuota();
      onRefreshPlanStatus?.();
    } catch (quotaErr: any) {
      if (quotaErr?.quotaExceeded || quotaErr?.status === 429) {
        setQuotaErrorCta(true);
        setErrorMessage(quotaErr.message || 'Daily live camera limit reached. Please upgrade your plan via bKash.');
        return;
      }
      // If unauthenticated preview without token, continue only if no planStatus was loaded
      if (planStatus) {
        setErrorMessage(quotaErr?.message || 'Unable to verify live camera plan quota.');
        return;
      }
    }

    // Warm up detector immediately in parallel with hardware camera open
    if (!detectorRef.current) {
      void initLiveFaceDetector().then((det) => {
        if (det) detectorRef.current = det;
      });
    }

    // Stop any previous stream cleanly before starting a new one
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMessage('Camera access is not supported by your browser. Please upload an image file instead.');
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640, max: 1280 },
            height: { ideal: 480, max: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
      } catch {
        // Fallback to basic video constraints if ideal constraints fail
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Camera access denied or failed:', err);
      setIsCameraActive(false);
      setErrorMessage('Camera access was blocked or unavailable. Please enable camera permissions or upload a photo.');
    }
  };

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    resetLiveScanLock();
    setIsCameraReady(false);
    setIsCameraActive(false);
  };

  const capturePhoto = (autoAnalyze = false) => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      setErrorMessage('Camera feed is still initializing. Please wait a moment before capturing.');
      return;
    }

    const maxDim = 720;
    const rawW = videoEl.videoWidth;
    const rawH = videoEl.videoHeight;
    const scale = Math.min(1, maxDim / Math.max(rawW, rawH));

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(rawW * scale);
    canvas.height = Math.round(rawH * scale);

    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Preserve stabilized multi-frame colorimetry from live camera right before closing stream
      capturedLiveColorRef.current = latestStableLiveRef.current?.color || liveAnalysis?.color || null;

      // Match mirrored selfie preview (clean capture without overlay)
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      setSelectedImage(dataUrl);
      stopCamera();

      if (autoAnalyze) {
        void handleStartAnalysis(dataUrl);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // Validate file type
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        setErrorMessage('Unsupported file format. Please upload JPG, JPEG, PNG, or WebP.');
        return;
      }

      // Validate size (< 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage('File size exceeds 10MB. Please choose a smaller photo.');
        return;
      }

      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          capturedLiveColorRef.current = null;
          const raw = event.target.result as string;
          const optimized = await downscaleImage(raw, 720);
          setSelectedImage(optimized);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    setErrorMessage(null);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        setErrorMessage('Unsupported file format. Please upload JPG, JPEG, PNG, or WebP.');
        return;
      }

      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          capturedLiveColorRef.current = null;
          const raw = event.target.result as string;
          const optimized = await downscaleImage(raw, 720);
          setSelectedImage(optimized);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleStartAnalysis = async (imageOverride?: string) => {
    const targetImage = typeof imageOverride === 'string' ? imageOverride : selectedImage;
    if (!targetImage) return;

    setErrorMessage(null);
    setQuotaErrorCta(false);

    if (planStatus && !planStatus.isAdmin && planStatus.remainingAnalyses <= 0) {
      setQuotaErrorCta(true);
      setErrorMessage(`Daily skin analysis limit reached (${planStatus.analysesUsedToday}/${planStatus.dailyAnalysisLimit} used on ${planStatus.planName} Plan). Upgrade via bKash to unlock more daily analyses.`);
      return;
    }

    setIsAnalyzing(true);
    setAnalysisStep('Detecting face & extracting Forehead, Cheek & Chin skin pixels...');

    try {
      // Downscale if large data URI
      let workingImage = targetImage;
      if (targetImage.startsWith('data:image')) {
        workingImage = await downscaleImage(targetImage, 720);
      }

      // 1. Extract MediaPipe 468-landmark face recognition & 4-zone pure skin hex code
      const clientMetrics = await analyzeSkinFromImageSrc(workingImage).catch(() => null);
      const liveHint = capturedLiveColorRef.current;

      // STRICT NO-FACE POLICY: If we cannot detect a face in the picture, fail immediately and show NO results.
      if (
        !clientMetrics ||
        !clientMetrics.faceDetected ||
        !clientMetrics.isReliable ||
        !clientMetrics.hexColor ||
        clientMetrics.skinTone === 'Unknown'
      ) {
        setIsAnalyzing(false);
        setErrorMessage(
          clientMetrics?.lightingNote
            ? `Fail to analysis: ${clientMetrics.lightingNote}`
            : 'Fail to analysis: Could not detect a face in this image. Please upload or capture a clear front-facing face picture.'
        );
        return;
      }

      const sanitizedClientMetrics = {
        skinTone: clientMetrics.skinTone,
        undertone: clientMetrics.undertone,
        confidence: clientMetrics.confidence,
        hexColor: clientMetrics.hexColor,
        ita: clientMetrics.ita,
        lab: clientMetrics.lab,
        lightingNote: clientMetrics.lightingNote,
        shadowAsymmetry: clientMetrics.shadowAsymmetry,
        faceDetected: true,
        totalSkinPixels: clientMetrics.totalSkinPixels,
        zones: clientMetrics.zones,
        liveCameraStabilizedTone: liveHint?.skinTone,
        liveCameraStabilizedUndertone: liveHint?.undertone,
        liveCameraHex: liveHint?.hexColor,
      };

      let mimeType = 'image/jpeg';
      if (workingImage.startsWith('data:image/png')) mimeType = 'image/png';
      else if (workingImage.startsWith('data:image/webp')) mimeType = 'image/webp';

      // 2. Verify extracted face hex & zones with AI Vision when quota allows, else use face-extracted hex analysis
      setAnalysisStep('Extracting facial hex code & calibrating skin tone and undertone...');
      let geminiResult: GeminiSkinResponse | null = null;
      try {
        const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 20000));
        const callPromise = analyzeSkinWithGemini({
          imageBase64: workingImage,
          mimeType,
          clientColorimetry: sanitizedClientMetrics,
          compositePatchBase64: clientMetrics.compositePatchDataUrl,
        });

        geminiResult = await Promise.race([callPromise, timeoutPromise]);
      } catch (backendErr: any) {
        if (backendErr?.quotaExceeded || backendErr?.status === 429) {
          setIsAnalyzing(false);
          setQuotaErrorCta(true);
          setErrorMessage(backendErr.message || 'Daily analysis quota exceeded. Upgrade your plan via bKash.');
          onRefreshPlanStatus?.();
          return;
        }
        console.warn('Backend skin analysis call notice, utilizing face hex colorimetry:', backendErr);
      }

      // 3. Determine final result from verified face hex code
      let finalResult: GeminiSkinResponse;

      if (geminiResult && geminiResult.skinTone && geminiResult.skinTone !== 'Unknown') {
        finalResult = {
          ...geminiResult,
          hexColor: geminiResult.hexColor || clientMetrics.hexColor,
          lab: clientMetrics.lab,
          ita: clientMetrics.ita,
          totalSkinPixels: clientMetrics.totalSkinPixels,
          zones: clientMetrics.zones,
          compositePatchDataUrl: clientMetrics.compositePatchDataUrl,
          annotatedFaceDataUrl: clientMetrics.annotatedFaceDataUrl,
        };
      } else {
        finalResult = {
          skinTone: clientMetrics.skinTone,
          undertone: clientMetrics.undertone,
          confidence: clientMetrics.confidence / 100,
          hexColor: clientMetrics.hexColor,
          explanation: `Extracted facial skin hex ${clientMetrics.hexColor} from ${clientMetrics.totalSkinPixels || 'multi-zone'} pure face pixels and classified via CIELAB L* (${clientMetrics.lab?.L ?? ''}) & closest undertone anchor as ${clientMetrics.skinTone} · ${clientMetrics.undertone} (${clientMetrics.lightingNote || 'normalized lighting'}).`,
          source: 'chromatic_colorimetry',
          lab: clientMetrics.lab,
          ita: clientMetrics.ita,
          totalSkinPixels: clientMetrics.totalSkinPixels,
          zones: clientMetrics.zones,
          compositePatchDataUrl: clientMetrics.compositePatchDataUrl,
          annotatedFaceDataUrl: clientMetrics.annotatedFaceDataUrl,
        };
      }

      setIsAnalyzing(false);
      onRefreshPlanStatus?.();
      onAnalyzeComplete(workingImage, finalResult);
    } catch (err: any) {
      console.warn('Skin analysis notice:', err);
      setIsAnalyzing(false);
      setErrorMessage('Fail to analysis: Unable to detect face or analyze this image. Please upload a clear front-facing face photo.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Page Title & Context */}
      <div className="text-center max-w-xl mx-auto">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A8585D] bg-[#FAD2E1]/60 px-3 py-1 rounded-full mb-3 border border-[#FAD2E1]">
          <Sparkles className="w-3.5 h-3.5 text-[#A8585D]" />
          <span>Complexion Shade Diagnostics</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif-display font-bold text-stone-900">
          Analyze Your Skin Tone
        </h1>
        <p className="text-sm text-stone-600 mt-2">
          Upload a clear natural-light selfie or take a live camera shot to accurately detect your skin tone depth and undertone.
        </p>
      </div>

      {/* Active Plan & Daily Quota Strip */}
      {planStatus && (
        <div className="bg-white rounded-2xl border border-[#FFE5D9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-stone-950">
              <Crown className="w-4 h-4 text-[#A8585D]" />
              <span>{planStatus.planName} Plan</span>
            </div>
            <span className="text-stone-300">·</span>
            <span className="text-stone-700 font-mono-nums">
              Analyses Left Today:{' '}
              <strong className={planStatus.remainingAnalyses === 0 && !planStatus.isAdmin ? 'text-rose-600' : 'text-stone-950'}>
                {planStatus.isAdmin ? 'Unlimited' : `${planStatus.remainingAnalyses}/${planStatus.dailyAnalysisLimit}`}
              </strong>
            </span>
            <span className="text-stone-300">·</span>
            <span className="text-stone-700 font-mono-nums">
              Live Camera Left:{' '}
              <strong className={planStatus.remainingLiveCamera === 0 && !planStatus.isAdmin ? 'text-rose-600' : 'text-stone-950'}>
                {planStatus.isAdmin ? 'Unlimited' : `${planStatus.remainingLiveCamera}/${planStatus.dailyLiveLimit}`}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plans')}
            className="text-xs font-semibold text-[#E2136E] hover:underline shrink-0 cursor-pointer"
          >
            {planStatus.planCode === 'elite' ? 'Manage Plan' : 'Upgrade Plan via bKash →'}
          </button>
        </div>
      )}

      {/* Non-Medical Disclaimer Banner */}
      <div className="p-3.5 bg-[#FFE5D9]/30 rounded-2xl border border-[#FFE5D9] text-xs text-stone-600 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#A8585D] shrink-0 mt-0.5" />
        <span className="leading-relaxed">
          <strong className="font-semibold text-stone-900">Cosmetic Aid Notice:</strong> This analysis is designed purely as a cosmetic makeup shade recommendation aid and does not provide medically accurate skin classification, dermatological diagnoses, or clinical evaluations.
        </span>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed font-medium">{errorMessage}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {quotaErrorCta && (
              <button
                type="button"
                onClick={() => onNavigate('plans')}
                className="px-3.5 py-1.5 bg-[#E2136E] hover:bg-[#c90f61] text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Upgrade Plan
              </button>
            )}
            <button
              onClick={() => {
                setErrorMessage(null);
                setQuotaErrorCta(false);
              }}
              className="text-stone-400 hover:text-stone-700 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Analysis Container */}
      <div className="bg-white rounded-3xl border border-[#FFE5D9] shadow-sm p-6 sm:p-10 space-y-8">
        
        {/* Live Webcam Stream Mode with Real-Time Facial HUD & Side Diagnostics */}
        {isCameraActive ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left: Live Viewfinder + Real-Time Mesh & Bounding Box Canvas */}
              <div className="lg:col-span-7 flex flex-col justify-center">
                <div
                  className={`relative w-full mx-auto rounded-2xl overflow-hidden border-2 transition-all duration-300 bg-slate-950 ${
                    scanStage === 'locked'
                      ? 'border-[#00D4FF] shadow-[0_0_24px_rgba(0,212,255,0.22)]'
                      : 'border-slate-700 shadow-md'
                  }`}
                  style={{ aspectRatio: String(videoAspectRatio) }}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (v.videoWidth > 0 && v.videoHeight > 0) {
                        setVideoAspectRatio(v.videoWidth / v.videoHeight);
                      }
                      v.play().catch(() => {});
                    }}
                    onCanPlay={(e) => {
                      if (e.currentTarget.videoWidth > 0) setIsCameraReady(true);
                    }}
                    onPlaying={() => setIsCameraReady(true)}
                    onLoadedData={() => setIsCameraReady(true)}
                    className="w-full h-full object-cover transform -scale-x-100"
                  />

                  {/* Real-time HUD Canvas (Dark Shade Scan -> Blue Mesh & Bounding Box Lock) */}
                  <canvas
                    ref={overlayCanvasRef}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />

                  {!isCameraReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/95 text-white gap-2 pointer-events-none">
                      <RefreshCw className="w-6 h-6 animate-spin text-[#FFB4A2]" />
                      <span className="text-xs font-medium text-[#FFE5D9]">Starting live camera...</span>
                    </div>
                  )}

                  {/* Top-Right Status Indicator */}
                  {isCameraReady && (
                    <div
                      className={`absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[11px] font-semibold tracking-wide flex items-center gap-1.5 backdrop-blur-xs border ${
                        scanStage === 'locked'
                          ? 'bg-emerald-600/90 border-emerald-400/70 text-white'
                          : 'bg-slate-900/85 border-slate-700 text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          scanStage === 'locked'
                            ? 'bg-emerald-300'
                            : 'bg-amber-400 animate-pulse'
                        }`}
                      />
                      <span>
                        {scanStage === 'locked'
                          ? 'ALL LINES LOCKED'
                          : scanStage === 'analyzing'
                          ? 'CALIBRATING'
                          : 'SCANNING'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Side Diagnostics Panel (Dark Shade Scanning -> Blue Locked Face Shape, Size & Colour) */}
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div
                  className={`h-full rounded-2xl border p-5 flex flex-col justify-between transition-all duration-300 ${
                    scanStage === 'locked'
                      ? 'bg-[#07192E] border-[#00D4FF]/60 text-white shadow-[0_8px_28px_rgba(2,132,199,0.18)]'
                      : 'bg-slate-900 border-slate-700 text-slate-100'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Panel Header */}
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2">
                        {scanStage === 'locked' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#00D4FF]" />
                        ) : (
                          <ScanFace className="w-4 h-4 text-slate-400 animate-pulse" />
                        )}
                        <span
                          className={`text-xs font-bold uppercase tracking-wider ${
                            scanStage === 'locked' ? 'text-[#00D4FF]' : 'text-slate-300'
                          }`}
                        >
                          {scanStage === 'locked'
                            ? 'Facial Analysis Complete'
                            : 'Live Facial Scanner'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">
                        {scanStage === 'locked' ? 'READY' : `${scanProgress}%`}
                      </span>
                    </div>

                    {scanStage === 'locked' && liveAnalysis && !alignmentError ? (
                      <div className="space-y-3 animate-fadeIn">
                        {/* 1. Face Shape + Studio 4-Line Telemetry */}
                        <div className="p-3.5 rounded-xl bg-white/5 border border-[#00D4FF]/25 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
                              <ScanFace className="w-3.5 h-3.5 text-[#00D4FF]" />
                              Face Shape
                            </span>
                            <span className="text-[11px] font-mono text-sky-200/85">
                              {liveAnalysis.shapeConfidence || 88}% match
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between">
                            <div className="text-lg font-bold text-white">
                              {liveAnalysis.faceShape || 'Oval'}
                            </div>
                            {liveAnalysis.shapeMetrics && (
                              <span className="text-[11px] font-mono text-slate-300">
                                Jaw {liveAnalysis.shapeMetrics.jawAngleDeg}° · Chin {liveAnalysis.shapeMetrics.chinAngleDeg}°
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            {liveAnalysis.shapeMetrics?.contourNote || SHAPE_DESCRIPTIONS[liveAnalysis.faceShape || 'Oval']}
                          </p>
                          {liveAnalysis.shapeMetrics && liveAnalysis.faceDimensions && (
                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-[10px]">
                              <div className="px-2 py-1 rounded-md bg-slate-900/70">
                                <div className="text-sky-300/80 uppercase">L : W</div>
                                <div className="font-mono text-white font-semibold">{liveAnalysis.faceDimensions.aspectRatio}:1</div>
                              </div>
                              <div className="px-2 py-1 rounded-md bg-slate-900/70">
                                <div className="text-cyan-300/80 uppercase">Fh : Jaw</div>
                                <div className="font-mono text-white font-semibold">{liveAnalysis.shapeMetrics.foreheadToJawRatio}×</div>
                              </div>
                              <div className="px-2 py-1 rounded-md bg-slate-900/70">
                                <div className="text-rose-300/80 uppercase">Fh : Cheek</div>
                                <div className="font-mono text-white font-semibold">{liveAnalysis.shapeMetrics.foreheadToCheekRatio}×</div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 2. Face Size */}
                        <div className="p-3.5 rounded-xl bg-white/5 border border-[#00D4FF]/25 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
                              <Ruler className="w-3.5 h-3.5 text-[#00D4FF]" />
                              Face Size
                            </span>
                            {liveAnalysis.faceDimensions && (
                              <span className="text-[11px] font-mono text-sky-200/85">
                                {liveAnalysis.faceDimensions.frameCoveragePct}% Frame
                              </span>
                            )}
                          </div>
                          <div className="text-base font-bold text-white">
                            {liveAnalysis.faceSize || 'Balanced Medium'}
                          </div>
                          {liveAnalysis.faceDimensions && (
                            <div className="text-[11px] text-slate-300">
                              Area: {liveAnalysis.faceDimensions.widthPx} × {liveAnalysis.faceDimensions.heightPx} px (Ratio {liveAnalysis.faceDimensions.aspectRatio}:1)
                            </div>
                          )}
                        </div>

                        {/* 3. Detected Colour */}
                        <div className="p-3.5 rounded-xl bg-white/5 border border-[#00D4FF]/25 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
                              <Palette className="w-3.5 h-3.5 text-[#00D4FF]" />
                              Detected Colour
                            </span>
                            <span className="text-[11px] font-mono text-sky-200/90">
                              {liveAnalysis.color?.hexColor || 'Sampling'}
                              {liveAnalysis.color?.ita !== undefined ? ` · ITA ${liveAnalysis.color.ita}°` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <div
                              className="w-11 h-11 rounded-xl border-2 border-white/80 shrink-0 shadow-sm"
                              style={{
                                backgroundColor: liveAnalysis.color?.hexColor || '#B98C6B',
                              }}
                            />
                            <div className="min-w-0">
                              <div className="text-base font-bold text-white truncate">
                                {liveAnalysis.color?.skinTone || 'Medium'}
                              </div>
                              <div className="text-xs text-sky-200">
                                {liveAnalysis.color?.undertone || 'Neutral'} Undertone
                              </div>
                              {liveAnalysis.color?.lightingNote && (
                                <div className="text-[10px] text-slate-300/90 truncate mt-0.5">
                                  {liveAnalysis.color.lightingNote}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Dark-Shade Scanning / Straight-Facing Alignment Error Panel */
                      <div className="py-4 space-y-4">
                        {alignmentError && (
                          <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-100 flex items-start gap-2.5 animate-fadeIn">
                            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                                Alignment Error
                              </div>
                              <p className="text-xs text-rose-100/95 leading-relaxed">
                                {alignmentError}
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <div className="text-sm font-semibold text-white">
                            {scanStage === 'analyzing'
                              ? 'Straight Face Detected — Measuring 4 Lines...'
                              : 'Look Straight at Camera to Scan'}
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {scanStage === 'analyzing'
                              ? 'Hold straight for a moment while 468 landmarks measure Forehead, Cheekbones, Jawline, and Vertical Axis.'
                              : 'This message clears automatically when your face points straight at the lens, triggering a fresh scan.'}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Straight-On Studio Calibration</span>
                            <span>{scanProgress}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-slate-500 via-sky-400 to-emerald-400 transition-all duration-150"
                              style={{ width: `${Math.max(8, scanProgress)}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center">
                          <div className="p-2 rounded-lg bg-slate-800/70">
                            <div className="text-[10px] text-slate-400 uppercase">Shape</div>
                            <div className="text-xs font-semibold text-slate-300 mt-0.5">
                              {alignmentError ? 'Waiting' : 'Scanning'}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-slate-800/70">
                            <div className="text-[10px] text-slate-400 uppercase">Size</div>
                            <div className="text-xs font-semibold text-slate-300 mt-0.5">Pending</div>
                          </div>
                          <div className="p-2 rounded-lg bg-slate-800/70">
                            <div className="text-[10px] text-slate-400 uppercase">Colour</div>
                            <div className="text-xs font-semibold text-slate-300 mt-0.5">Pending</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Capture, Re-scan & Cancel Controls */}
                  <div className="pt-4 mt-4 border-t border-white/10 flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={!isCameraReady}
                      onClick={() => capturePhoto(false)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md disabled:opacity-50 ${
                        scanStage === 'locked'
                          ? 'bg-gradient-to-r from-[#0284C7] to-[#00B4D8] hover:opacity-95'
                          : 'bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95'
                      }`}
                    >
                      <Camera className="w-4 h-4 text-white" />
                      <span>Capture Selfie</span>
                    </button>
                    {scanStage === 'locked' && (
                      <button
                        type="button"
                        onClick={resetLiveScanLock}
                        className="px-3.5 py-3 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-emerald-400/35 inline-flex items-center justify-center gap-1.5"
                        title="Re-calibrate face shape and landmarks"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Re-scan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-4 py-3 bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-white/15"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Dropzone & Preview Box */
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-2xl p-6 sm:p-10 text-center transition-all ${
              isDragging
                ? 'border-[#E5989B] bg-[#FAD2E1]/20'
                : 'border-[#FFE5D9] hover:border-[#E5989B] bg-[#FDF9F7]'
            }`}
          >
            {selectedImage ? (
              <div className="space-y-4">
                <div className="relative inline-block max-w-sm rounded-2xl overflow-hidden border border-[#FFE5D9] shadow-sm">
                  <img
                    src={selectedImage}
                    alt="Selected selfie for analysis"
                    referrerPolicy="no-referrer"
                    className="w-full h-72 object-cover object-center"
                  />

                  {/* Overlaid Scanning Reticle when analyzing */}
                  {isAnalyzing && (
                    <div className="absolute inset-0 bg-[#241B1D]/80 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center text-white space-y-4 animate-fadeIn">
                      <RefreshCw className="w-10 h-10 animate-spin text-[#FFB4A2]" />
                      <div className="space-y-1">
                        <div className="text-base font-serif-display font-semibold text-[#FFE5D9]">
                          Analyzing your skin...
                        </div>
                        <p className="text-xs text-[#FFE5D9]/90 max-w-xs leading-relaxed">
                          {analysisStep}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Remove / Change Image Button */}
                  {!isAnalyzing && (
                    <button
                      type="button"
                      onClick={() => setSelectedImage(null)}
                      className="absolute top-3 right-3 p-1.5 bg-[#241B1D]/80 hover:bg-[#241B1D] text-white rounded-full transition-colors cursor-pointer"
                      title="Remove Photo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#A8585D] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Choose a different photo
                  </button>
                  <span className="text-[#FFE5D9]">·</span>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={startCamera}
                    className="text-xs font-semibold text-[#A8585D] hover:underline cursor-pointer disabled:opacity-50 flex items-center gap-1"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Open Live Camera</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-8">
                <div className="w-14 h-14 bg-[#FAD2E1]/50 rounded-2xl mx-auto flex items-center justify-center text-[#A8585D] border border-[#FFE5D9]">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-stone-900">
                    Drag and drop your selfie photo here
                  </p>
                  <p className="text-xs text-stone-500">
                    Supports JPG, JPEG, PNG, or WebP up to 10MB
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload From Device</span>
                  </button>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-[#FFE5D9]/40 text-stone-800 text-xs font-semibold uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-[#FFE5D9]"
                  >
                    <Camera className="w-4 h-4 text-[#A8585D]" />
                    <span>Open Live Camera</span>
                  </button>
                </div>
              </div>
            )}

            {/* Hidden HTML File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/jpg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        )}

        {/* Reference Samples Selector */}
        {!isAnalyzing && !isCameraActive && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#A8585D]" />
                <span>Reference Complexion Portraits ({sampleUploadImages.length} Calibrated Tones)</span>
              </div>
              <span className="text-[11px] text-[#B5838D] hidden sm:inline">Click any portrait to analyze with AI</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {sampleUploadImages.map((img) => {
                const imgSrc = img.fallbackLocal || img.url;
                const isSelected = selectedImage === imgSrc;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      capturedLiveColorRef.current = null;
                      setSelectedImage(imgSrc);
                      setErrorMessage(null);
                    }}
                    className={`relative rounded-xl overflow-hidden border p-1.5 text-left transition-all cursor-pointer group ${
                      isSelected
                        ? 'border-[#E5989B] ring-2 ring-[#E5989B]/40 bg-[#FAD2E1]/20 shadow-sm'
                        : 'border-[#FFE5D9] hover:border-[#E5989B]/50 bg-white hover:shadow-xs'
                    }`}
                  >
                    <div className="relative aspect-4/3 rounded-lg overflow-hidden bg-[#FFE5D9]/30">
                      <img
                        src={imgSrc}
                        alt={img.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div
                        className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs"
                        style={{ backgroundColor: img.hex }}
                        title={`Calibrated Hex: ${img.hex}`}
                      />
                    </div>
                    <div className="mt-1.5 px-0.5">
                      <div className="text-[11px] font-semibold text-stone-900 truncate">
                        {img.label}
                      </div>
                      <div className="text-[10px] text-stone-500 font-medium flex items-center gap-1 mt-0.5">
                        <span className="px-1.5 py-0.2 rounded-full bg-[#FFE5D9]/60 text-stone-700">{img.tone}</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-[#FAD2E1]/50 text-[#A8585D]">{img.undertone}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Guidance Tips */}
        <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9] space-y-2 text-xs text-stone-600">
          <div className="font-semibold text-stone-900 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#A8585D]" />
            <span>Optimal Selfie Guidelines for Accurate Detection:</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-stone-600">
            <li>Face a soft, indirect natural daylight source (near a window without direct harsh sunlight).</li>
            <li>Ensure forehead, cheeks, and jawline are clearly visible without sunglasses or heavy filters.</li>
            <li>Keep hair pulled back from the jawline to provide clear neck contrast.</li>
            <li>Photos that are too dark, blurry, or heavily filtered will be flagged as <em>Unknown</em> with 0 confidence.</li>
          </ul>
        </div>

        {/* Primary Action Button */}
        <div className="pt-2">
          <button
            type="button"
            disabled={!selectedImage || isAnalyzing || isCameraActive}
            onClick={() => handleStartAnalysis()}
            className="w-full py-4 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 disabled:opacity-50 text-white rounded-2xl text-xs font-semibold uppercase tracking-wider transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>Analyzing your skin...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-white" />
                <span>Analyze Skin Tone</span>
              </>
            )}
          </button>
        </div>

      </div>

    </div>
  );
};
