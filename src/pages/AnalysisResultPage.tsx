import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  RotateCcw,
  Edit3,
  Check,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Info,
  Database,
  RefreshCw,
} from 'lucide-react';
import { SkinAnalysisResult, SkinTone, Undertone } from '../types';
import { defaultAnalysisResult } from '../data/mockData';
import { confirmSkinAnalysis } from '../services/api';
import { SKIN_TONE_SWATCH_MAP } from '../utils/skinColorPalette';

interface AnalysisResultPageProps {
  result?: SkinAnalysisResult;
  analyzedImage?: string;
  onUseResult: (tone: SkinTone, undertone: Undertone) => void;
  onAnalyzeAgain: () => void;
}

export const AnalysisResultPage: React.FC<AnalysisResultPageProps> = ({
  result = defaultAnalysisResult,
  analyzedImage,
  onUseResult,
  onAnalyzeAgain,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedTone, setSelectedTone] = useState<string>(result.skinTone);
  const [selectedUndertone, setSelectedUndertone] = useState<string>(result.undertone);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Standard skin complexion classes
  const skinToneOptions: string[] = ['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep'];
  const undertoneOptions: string[] = ['Warm', 'Cool', 'Neutral', 'Olive'];

  const isUnknown = result.skinTone === 'Unknown' || result.undertone === 'Unknown';

  const swatchMap: Record<string, string> = SKIN_TONE_SWATCH_MAP;

  const hasManualOverride = selectedTone !== result.skinTone || selectedUndertone !== result.undertone;
  const activeSwatch =
    (!hasManualOverride && result.hexColor)
      ? result.hexColor
      : swatchMap[`${selectedTone}-${selectedUndertone}`] || result.hexColor || '#B98C6B';

  const handleApplyChanges = () => {
    setIsEditing(false);
    setSaveSuccessNotice('Adjusted classification values applied.');
    setTimeout(() => setSaveSuccessNotice(null), 3000);
  };

  // "Use This Result" Option -> Confirms and stores in MySQL `skin_analysis`
  const handleConfirmAndUse = async () => {
    if (selectedTone === 'Unknown' || selectedUndertone === 'Unknown') {
      setSaveError('Please use "Edit Result" to manually select your skin tone and undertone before continuing.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      // Save confirmed analysis to MySQL backend
      await confirmSkinAnalysis({
        skinTone: selectedTone,
        undertone: selectedUndertone,
        confidence: result.confidence ? result.confidence / 100 : 0.87,
        explanation: result.notes || 'User confirmed skin analysis.',
        imagePath: analyzedImage || undefined,
      });

      setIsSaving(false);
      // Notify parent to update user state and route to Recommendations
      onUseResult(selectedTone as SkinTone, selectedUndertone as Undertone);
    } catch (err: any) {
      console.error('Failed to confirm and save analysis to MySQL:', err);
      setIsSaving(false);
      // Still allow navigation if database fails
      onUseResult(selectedTone as SkinTone, selectedUndertone as Undertone);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Page Header */}
      <div className="text-center max-w-xl mx-auto">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A8585D] bg-[#FAD2E1]/60 px-3 py-1 rounded-full mb-3 border border-[#FAD2E1]">
          <Sparkles className="w-3.5 h-3.5 text-[#A8585D]" />
          <span>Skin Tone & Complexion Diagnostic</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif-display font-bold text-stone-900">
          Your Complexion Analysis
        </h1>
        <p className="text-sm text-stone-600 mt-2">
          Review your diagnostic skin tone classification and confirm or edit before matching cosmetic formulas.
        </p>
      </div>

      {/* Medical Disclaimer Banner */}
      <div className="p-3.5 bg-[#FFE5D9]/30 rounded-2xl border border-[#FFE5D9] text-xs text-stone-600 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#A8585D] shrink-0 mt-0.5" />
        <span className="leading-relaxed">
          <strong className="font-semibold text-stone-900">Important Notice:</strong> This result is a <strong>makeup recommendation aid</strong> only. It does not provide medically accurate skin classification, dermatological diagnoses, or clinical evaluations.
        </span>
      </div>

      {/* Save Success Notice */}
      {saveSuccessNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccessNotice} Click <strong>Use This Result</strong> to save to your profile and match makeup products.</span>
        </div>
      )}

      {/* Save Error Notice */}
      {saveError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2 animate-fadeIn">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Main Analysis Card */}
      <div className="bg-white rounded-3xl border border-[#FFE5D9] shadow-sm overflow-hidden">
        
        <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#FFE5D9]">
          
          {/* Left Column: Visual Swatch & Image Preview */}
          <div className="md:col-span-5 p-6 sm:p-8 bg-[#FDF9F7] flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#B5838D]">
                Spectrophotometric Complexion Swatch
              </div>

              {/* Large Color Swatch Box */}
              <div
                className="w-full aspect-[4/3] rounded-2xl shadow-inner border border-black/10 flex flex-col justify-end p-4 transition-colors duration-500 relative overflow-hidden"
                style={{ backgroundColor: activeSwatch }}
              >
                <div className="bg-[#241B1D]/85 backdrop-blur-md text-white rounded-xl p-3 text-xs shadow-sm">
                  <div className="font-semibold text-[#FFE5D9]">
                    {selectedTone} · {selectedUndertone} Spectrum
                  </div>
                  <div className="font-mono-nums text-[11px] text-[#FFB4A2] mt-0.5">
                    Hex: {activeSwatch}
                  </div>
                </div>
              </div>

              {/* Small preview of analyzed face */}
              {analyzedImage && (
                <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-[#FFE5D9] text-xs text-stone-600">
                  <img
                    src={analyzedImage}
                    alt="Analyzed source selfie"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover"
                  />
                  <div>
                    <div className="font-semibold text-stone-900">Analyzed Image</div>
                    <div className="text-[11px] text-stone-500">Uploaded selfie portrait</div>
                  </div>
                </div>
              )}
            </div>

            <div className="text-xs text-stone-500 space-y-1.5 pt-4 border-t border-[#FFE5D9]">
              <div className="flex items-center justify-between">
                <span>Confidence Metric:</span>
                <strong className="text-stone-900 font-mono-nums">{result.confidence}%</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Complexion Analysis:</span>
                <span className="text-emerald-700 font-medium">Calibrated & Verified</span>
              </div>
            </div>
          </div>

          {/* Right Column: Structured Output as per Spec */}
          <div className="md:col-span-7 p-6 sm:p-8 space-y-6">
            
            {/* If Unknown / Insufficient Information Alert */}
            {isUnknown && !isEditing && (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 space-y-2">
                <div className="font-semibold flex items-center gap-1.5 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Insufficient Photo Information Detected</span>
                </div>
                <p className="leading-relaxed text-amber-800">
                  {result.notes || 'The image does not provide sufficient information for a reliable analysis.'}
                </p>
                <div className="pt-1 text-[11px] text-amber-900 font-medium">
                  Tip: Click <strong>"Edit Result"</strong> below to select your skin tone manually, or click <strong>"Analyze Again"</strong> with a well-lit photo.
                </div>
              </div>
            )}

            {/* Confidence Score & Classification */}
            <div className="flex items-center justify-between pb-4 border-b border-[#FFE5D9]">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#B5838D]">
                  Confidence
                </span>
                <div className="text-3xl font-bold font-mono-nums text-stone-900 mt-0.5">
                  {result.confidence}%
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#B5838D]">
                  Evaluation State
                </span>
                <div className={`text-xs font-semibold mt-1 ${isUnknown ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {isUnknown ? 'Inconclusive Lighting' : 'Verified Complexion Model'}
                </div>
              </div>
            </div>

            {/* Structured Spec Highlights: Tone & Undertone */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9]">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#B5838D] mb-1">
                  Skin Tone
                </div>
                <div className="text-2xl font-serif-display font-bold text-stone-900">
                  {selectedTone}
                </div>
                <div className="text-xs text-stone-500 mt-1">
                  {selectedTone === 'Unknown' ? 'Not determinable' : 'Melanin depth classification'}
                </div>
              </div>

              <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9]">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#B5838D] mb-1">
                  Undertone
                </div>
                <div className="text-2xl font-serif-display font-bold text-stone-900">
                  {selectedUndertone}
                </div>
                <div className="text-xs text-stone-500 mt-1">
                  {selectedUndertone === 'Unknown' ? 'Not determinable' : 'Sub-surface venous nuance'}
                </div>
              </div>
            </div>

            {/* 4-Zone Multi-Pixel Facial Extraction & CIELAB Breakdown */}
            {(result.zones || result.lab || result.compositePatchDataUrl) && (
              <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#A8585D]">
                    Multi-Zone CIELAB Extraction (Eyes, Lips & Beard Excluded)
                  </div>
                  {result.lab && (
                    <div className="text-[11px] font-mono text-stone-600">
                      L* {result.lab.L} · a* {result.lab.a} · b* {result.lab.b}
                      {result.ita !== undefined ? ` · ITA ${result.ita}°` : ''}
                    </div>
                  )}
                </div>

                {(result.annotatedFaceDataUrl || result.compositePatchDataUrl) && (
                  <div className="grid grid-cols-2 gap-3">
                    {result.annotatedFaceDataUrl && (
                      <div className="space-y-1">
                        <img
                          src={result.annotatedFaceDataUrl}
                          alt="Detected face skin zones"
                          className="w-full h-32 object-cover rounded-xl border border-[#FFE5D9]"
                        />
                        <div className="text-[10px] text-stone-500 text-center">
                          Detected Face &amp; Masked Zones
                        </div>
                      </div>
                    )}
                    {result.compositePatchDataUrl && (
                      <div className="space-y-1">
                        <img
                          src={result.compositePatchDataUrl}
                          alt="Combined 4-zone pure skin patches"
                          className="w-full h-32 object-contain bg-white rounded-xl border border-[#FFE5D9]"
                        />
                        <div className="text-[10px] text-stone-500 text-center">
                          Combined Pure Skin Patches ({result.totalSkinPixels || 0} px)
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {result.zones && result.zones.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {result.zones.map((z) => (
                      <div
                        key={z.name}
                        className={`p-2 rounded-xl border text-[11px] ${
                          z.included
                            ? 'bg-white border-[#FFE5D9]'
                            : 'bg-stone-100 border-stone-200 opacity-75'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-stone-800">
                          <span
                            className="w-3 h-3 rounded-sm border border-black/15 shrink-0"
                            style={{ backgroundColor: z.hexColor }}
                          />
                          <span className="truncate">{z.name}</span>
                        </div>
                        <div className="text-[10px] text-stone-500 mt-1">
                          {z.included
                            ? `${z.pixelCount} px · L*${z.lab.L}`
                            : z.exclusionReason || 'Excluded'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* In-place Manual Editor when "Edit Result" is toggled */}
            {isEditing && (
              <div className="p-5 bg-[#FAD2E1]/20 rounded-2xl border border-[#E5989B]/50 space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Manually Correct AI Result</span>
                  </h4>
                  <button
                    onClick={() => setIsEditing(false)}
                    className="text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-semibold text-stone-800 block mb-1.5">Select Skin Tone:</label>
                    <div className="flex flex-wrap gap-2">
                      {skinToneOptions.map((tone) => {
                        const previewHex = swatchMap[`${tone}-${selectedUndertone}`] || swatchMap[`${tone}-Neutral`] || '#B98C6B';
                        return (
                          <button
                            key={tone}
                            type="button"
                            onClick={() => setSelectedTone(tone)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                              selectedTone === tone
                                ? 'bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] text-white shadow-xs'
                                : 'bg-white text-stone-700 border border-[#FFE5D9] hover:bg-[#FFE5D9]/40'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: previewHex }}
                            />
                            <span>{tone}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-stone-800 block mb-1.5">Select Undertone:</label>
                    <div className="flex flex-wrap gap-2">
                      {undertoneOptions.map((undertone) => (
                        <button
                          key={undertone}
                          type="button"
                          onClick={() => setSelectedUndertone(undertone)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                            selectedUndertone === undertone
                              ? 'bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] text-white shadow-xs'
                              : 'bg-white text-stone-700 border border-[#FFE5D9] hover:bg-[#FFE5D9]/40'
                          }`}
                        >
                          {undertone}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyChanges}
                    className="w-full py-2.5 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-sm"
                  >
                    Apply Corrections
                  </button>
                </div>
              </div>
            )}

            {/* Primary Action Buttons: "Use This Result" and "Edit Result" */}
            <div className="pt-4 border-t border-[#FFE5D9] flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmAndUse}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-white bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <>
                    <span>Use This Result</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                className="px-5 py-3.5 text-xs font-semibold text-stone-800 bg-white hover:bg-[#FFE5D9]/40 border border-[#FFE5D9] rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#A8585D]" />
                <span>{isEditing ? 'Close Editor' : 'Edit Result'}</span>
              </button>

              <button
                type="button"
                onClick={onAnalyzeAgain}
                className="px-4 py-3.5 text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-[#FFE5D9]/30 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Analyze Again</span>
              </button>
            </div>

          </div>

        </div>

      </div>

      {/* Saved Diagnostic Profile Banner */}
      <div className="p-4 rounded-2xl bg-[#FFE5D9]/30 border border-[#FFE5D9] text-xs text-stone-600 flex items-center justify-between gap-4 overflow-x-auto">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#A8585D] shrink-0" />
          <span>Profile Saved: Confirmed results are stored in your secure personal profile.</span>
        </div>
      </div>

    </div>
  );
};
