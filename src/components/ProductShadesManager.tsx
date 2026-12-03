import React, { useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Palette,
  Image as ImageIcon,
  Link as LinkIcon,
  Camera,
  Sparkles,
  X,
  FileText,
  Check,
  HelpCircle,
} from 'lucide-react';
import { getSwatchHex } from '../utils/productUtils';

export interface AdminShadeItem {
  variantId?: number;
  shadeName: string;
  shadeNumber?: string;
  swatchHex?: string;
  swatchImageUrl?: string;
  skinTone?: string | null;
  undertone?: string | null;
  imageUrl?: string;
  purchaseLink?: string;
  isVerified: boolean;
}

interface ProductShadesManagerProps {
  shades: AdminShadeItem[];
  onChange: (shades: AdminShadeItem[]) => void;
  defaultSkinTone?: string;
  defaultUndertone?: string;
  defaultImageUrl?: string;
}

const SKIN_TONES = ['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep'];
const UNDERTONES = ['Warm', 'Cool', 'Neutral', 'Olive'];

/**
 * Parses user input / ChatGPT generated text into structured AdminShadeItem list
 */
export function parseBulkShadesText(text: string, defaultImageUrl?: string): AdminShadeItem[] {
  if (!text || !text.trim()) return [];

  const trimmed = text.trim();

  // 1. JSON Array Support
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item: any, idx: number) => {
            const sName = String(item.shadeName || item.name || item.title || `Shade ${idx + 1}`).trim();
            const sTone = item.skinTone || item.tones || item.skinTones || 'Universal';
            const sUnder = item.undertone || item.undertones || 'Universal';
            const sHex = item.swatchHex || item.hex || item.hexColor || getSwatchHex(Array.isArray(sTone) ? sTone[0] : sTone, Array.isArray(sUnder) ? sUnder[0] : sUnder, sName);
            const numMatch = sName.match(/\b\d{1,4}[A-Za-z]?\b/);

            return {
              shadeName: sName,
              shadeNumber: item.shadeNumber || item.code || (numMatch ? numMatch[0] : undefined),
              swatchHex: sHex,
              swatchImageUrl: item.swatchImageUrl || '',
              skinTone: Array.isArray(sTone) ? sTone.join(', ') : String(sTone),
              undertone: Array.isArray(sUnder) ? sUnder.join(', ') : String(sUnder),
              imageUrl: item.imageUrl || defaultImageUrl || '',
              purchaseLink: item.purchaseLink || '',
              isVerified: true,
            };
          })
          .filter((s) => s.shadeName.length > 0);
      }
    } catch {
      // fallback to line by line parser
    }
  }

  // 2. Line by line parser for CSV, TSV, Markdown lists, ChatGPT bullet points
  const lines = trimmed.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
  const results: AdminShadeItem[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];

    // Strip Markdown / List bullets
    let cleanLine = rawLine.replace(/^[-*•\d+.)\s]+/, '').trim();
    if (!cleanLine) continue;

    // Extract Hex code if present
    const hexMatch = cleanLine.match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/);
    const swatchHex = hexMatch ? hexMatch[0].toUpperCase() : undefined;

    // Detect matched skin tones
    const lowerLine = cleanLine.toLowerCase();
    const matchedTones: string[] = [];

    if (lowerLine.includes('universal') && (lowerLine.includes('tone') || lowerLine.includes('all'))) {
      matchedTones.push('Universal');
    } else {
      if (lowerLine.includes('very fair')) matchedTones.push('Very Fair');
      else if (lowerLine.includes('fair') && !lowerLine.includes('very fair')) matchedTones.push('Fair');
      if (lowerLine.includes('light') && !lowerLine.includes('very fair')) matchedTones.push('Light');
      if (lowerLine.includes('medium')) matchedTones.push('Medium');
      if (lowerLine.includes('tan')) matchedTones.push('Tan');
      if (lowerLine.includes('deep')) matchedTones.push('Deep');
    }

    // Detect matched undertones
    const matchedUndertones: string[] = [];
    if (lowerLine.includes('universal') && (lowerLine.includes('under') || lowerLine.includes('any'))) {
      matchedUndertones.push('Universal');
    } else {
      if (lowerLine.includes('warm')) matchedUndertones.push('Warm');
      if (lowerLine.includes('cool')) matchedUndertones.push('Cool');
      if (lowerLine.includes('neutral')) matchedUndertones.push('Neutral');
      if (lowerLine.includes('olive')) matchedUndertones.push('Olive');
    }

    // Derive shade name by stripping labels, hex, and tone keywords
    let shadeNamePart = cleanLine;
    if (swatchHex) {
      shadeNamePart = shadeNamePart.replace(swatchHex, '');
    }

    // Strip common ChatGPT labels
    shadeNamePart = shadeNamePart
      .replace(/hex\s*(?:code|color)?\s*[:=-]?/gi, '')
      .replace(/skin\s*tone[s]?\s*[:=-]?/gi, '')
      .replace(/undertone[s]?\s*[:=-]?/gi, '')
      .replace(/shade\s*[:=-]?/gi, '');

    // If line is delimited by pipes, commas, or tabs, extract first segment as name
    const segments = shadeNamePart.split(/[|,;\t]/).map((s) => s.trim()).filter(Boolean);
    let shadeName = '';
    if (segments.length >= 2 && !segments[0].toLowerCase().includes('tone')) {
      shadeName = segments[0];
    } else {
      // Remove keywords from line
      shadeName = shadeNamePart
        .replace(/\b(very fair|fair|light|medium|tan|deep|universal|warm|cool|neutral|olive)\b/gi, '')
        .replace(/[:=|-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    if (!shadeName || shadeName.length < 2) {
      shadeName = `Shade ${i + 1}`;
    }

    // Extract shade code (e.g. 115, 220, 4N, 01)
    const numMatch = shadeName.match(/\b\d{1,4}[A-Za-z]?\b/);
    const shadeNumber = numMatch ? numMatch[0] : undefined;

    const finalTones = matchedTones.length > 0 ? matchedTones.join(', ') : 'Universal';
    const finalUndertones = matchedUndertones.length > 0 ? matchedUndertones.join(', ') : 'Universal';
    const finalHex = swatchHex || getSwatchHex(matchedTones[0] || 'Medium', matchedUndertones[0] || 'Warm', shadeName);

    results.push({
      shadeName: shadeName.replace(/\s+/g, ' ').trim(),
      shadeNumber,
      swatchHex: finalHex,
      swatchImageUrl: '',
      skinTone: finalTones,
      undertone: finalUndertones,
      imageUrl: defaultImageUrl || '',
      purchaseLink: '',
      isVerified: true,
    });
  }

  return results;
}

export const ProductShadesManager: React.FC<ProductShadesManagerProps> = ({
  shades,
  onChange,
  defaultSkinTone,
  defaultUndertone,
  defaultImageUrl,
}) => {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkMode, setBulkMode] = useState<'replace' | 'append'>('replace');

  const current = shades[activeTab] || shades[0];

  const handleAddShade = () => {
    const newShadeNum = shades.length + 1;
    const newShades: AdminShadeItem[] = [
      ...shades,
      {
        shadeName: `Shade ${newShadeNum}`,
        shadeNumber: `${100 + newShadeNum * 10}`,
        swatchHex: '#DEAC86',
        swatchImageUrl: '',
        skinTone: defaultSkinTone || 'Medium',
        undertone: defaultUndertone || 'Warm',
        imageUrl: defaultImageUrl || '',
        purchaseLink: '',
        isVerified: true,
      },
    ];
    onChange(newShades);
    setActiveTab(newShades.length - 1);
  };

  const handleRemoveShade = (index: number) => {
    if (shades.length <= 1) {
      return;
    }
    const updated = shades.filter((_, i) => i !== index);
    onChange(updated);
    setActiveTab(Math.max(0, index - 1));
  };

  const handleUpdateField = (index: number, field: keyof AdminShadeItem, value: any) => {
    const updated = [...shades];
    const shade = {
      ...updated[index],
      [field]: value,
    };

    if (field === 'skinTone' || field === 'undertone') {
      const otherField = field === 'skinTone' ? 'undertone' : 'skinTone';
      if (value && shade[otherField]) {
        shade.isVerified = true;
      }
    }

    updated[index] = shade;
    onChange(updated);
  };

  // Multi-Tone Toggle Helpers
  const currentTonesList = useMemo(() => {
    if (!current?.skinTone) return [];
    if (current.skinTone.toLowerCase().includes('universal')) return ['Universal'];
    return current.skinTone.split(',').map((t) => t.trim()).filter(Boolean);
  }, [current?.skinTone]);

  const currentUndertonesList = useMemo(() => {
    if (!current?.undertone) return [];
    if (current.undertone.toLowerCase().includes('universal')) return ['Universal'];
    return current.undertone.split(',').map((u) => u.trim()).filter(Boolean);
  }, [current?.undertone]);

  const toggleSkinTone = (tone: string) => {
    if (tone === 'Universal') {
      const isAlreadyUniversal = currentTonesList.includes('Universal');
      handleUpdateField(activeTab, 'skinTone', isAlreadyUniversal ? null : 'Universal');
      return;
    }

    let nextList: string[];
    if (currentTonesList.includes('Universal')) {
      nextList = [tone];
    } else if (currentTonesList.includes(tone)) {
      nextList = currentTonesList.filter((t) => t !== tone);
    } else {
      nextList = [...currentTonesList, tone];
    }

    if (nextList.length === SKIN_TONES.length) {
      handleUpdateField(activeTab, 'skinTone', 'Universal');
    } else {
      handleUpdateField(activeTab, 'skinTone', nextList.length > 0 ? nextList.join(', ') : null);
    }
  };

  const toggleUndertone = (undertone: string) => {
    if (undertone === 'Universal') {
      const isAlreadyUniversal = currentUndertonesList.includes('Universal');
      handleUpdateField(activeTab, 'undertone', isAlreadyUniversal ? null : 'Universal');
      return;
    }

    let nextList: string[];
    if (currentUndertonesList.includes('Universal')) {
      nextList = [undertone];
    } else if (currentUndertonesList.includes(undertone)) {
      nextList = currentUndertonesList.filter((u) => u !== undertone);
    } else {
      nextList = [...currentUndertonesList, undertone];
    }

    if (nextList.length === UNDERTONES.length) {
      handleUpdateField(activeTab, 'undertone', 'Universal');
    } else {
      handleUpdateField(activeTab, 'undertone', nextList.length > 0 ? nextList.join(', ') : null);
    }
  };

  // Bulk Shade Import Preview
  const parsedBulkShades = useMemo(() => {
    return parseBulkShadesText(bulkText, defaultImageUrl);
  }, [bulkText, defaultImageUrl]);

  const handleApplyBulkShades = () => {
    if (parsedBulkShades.length === 0) return;

    if (bulkMode === 'replace') {
      onChange(parsedBulkShades);
    } else {
      onChange([...shades, ...parsedBulkShades]);
    }
    setActiveTab(0);
    setIsBulkModalOpen(false);
    setBulkText('');
  };

  const insertExampleText = () => {
    const sample = `115 Ivory, #F3D0C3, Very Fair, Cool
120 Classic Ivory, #EBBCA3, Fair, Neutral
128 Warm Nude, #E4B38E, Fair, Light, Warm
220 Natural Beige, #C5885C, Light, Medium, Warm, Neutral
230 Natural Buff, #BF8256, Medium, Neutral
310 Sun Beige, #B47548, Medium, Tan, Warm
330 Toffee, #A66B3F, Tan, Warm, Olive
360 Mocha, #522A1A, Deep, Cool, Neutral`;
    setBulkText(sample);
  };

  return (
    <div className="space-y-4 pt-3 border-t border-stone-200">
      {/* Header with Title and ChatGPT Bulk Importer Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <label className="font-bold text-stone-900 text-xs flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-amber-700" />
            <span>Product Shades & Swatches ({shades.length})</span>
          </label>
          <p className="text-[11px] text-stone-500 mt-0.5">
            Admin Governance: Configure exact shade names, HEX color swatches, and select multiple compatible skin tones & undertones.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setIsBulkModalOpen(true)}
            className="px-3 py-1.5 bg-gradient-to-r from-amber-700 to-amber-900 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer hover:from-amber-800 hover:to-amber-950 transition-all"
            title="Import or paste multiple shades generated from ChatGPT, CSV, or text"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            <span>Import Shades (ChatGPT / Text)</span>
          </button>

          <button
            type="button"
            onClick={handleAddShade}
            className="px-2.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Single Shade</span>
          </button>
        </div>
      </div>

      {/* Shade Pills / Selector */}
      <div className="flex flex-wrap gap-1.5 p-2 bg-stone-50 rounded-2xl border border-stone-200/80 max-h-44 overflow-y-auto">
        {shades.map((s, idx) => {
          const isSelected = idx === activeTab;
          const isConfigured = Boolean(s.skinTone && s.undertone && s.isVerified);
          return (
            <button
              key={`${idx}-${s.shadeName}`}
              type="button"
              onClick={() => setActiveTab(idx)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 transition-all cursor-pointer border ${
                isSelected
                  ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 shadow-2xs"
                style={{ backgroundColor: s.swatchHex || '#CCCCCC' }}
              />
              <span className="truncate max-w-[120px]">{s.shadeName || `Shade ${idx + 1}`}</span>
              {isConfigured ? (
                <span
                  title={`Configured: ${s.skinTone} • ${s.undertone}`}
                  className={`w-2 h-2 rounded-full ${isSelected ? 'bg-emerald-400' : 'bg-emerald-600'}`}
                />
              ) : (
                <span
                  title="Compatibility pending admin assignment"
                  className={`w-2 h-2 rounded-full ${isSelected ? 'bg-amber-300' : 'bg-amber-500'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Shade Form Editor */}
      {current && (
        <div className="p-4 bg-stone-50/70 rounded-2xl border border-stone-200 space-y-4 animate-fadeIn">
          {/* Header & Status Indicator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2.5 border-b border-stone-200/70 gap-2">
            <div className="flex items-center gap-2">
              <span
                className="w-5 h-5 rounded-full border border-black/20 shadow-xs shrink-0"
                style={{ backgroundColor: current.swatchHex || '#CCCCCC' }}
              />
              <span className="text-xs font-bold text-stone-900">
                Shade #{activeTab + 1}: {current.shadeName || 'Unnamed'}
              </span>
              {current.skinTone && current.undertone && current.isVerified ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Approved ({current.skinTone} / {current.undertone})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  <AlertCircle className="w-3 h-3" />
                  <span>Assign Compatibility</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-stone-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(current.isVerified)}
                  onChange={(e) => handleUpdateField(activeTab, 'isVerified', e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>Mark Verified</span>
              </label>

              {shades.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveShade(activeTab)}
                  className="text-stone-400 hover:text-red-600 text-xs flex items-center gap-1 cursor-pointer p-1 transition-colors"
                  title="Remove this shade"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Remove</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block">Shade Name *</label>
              <input
                type="text"
                required
                value={current.shadeName}
                onChange={(e) => handleUpdateField(activeTab, 'shadeName', e.target.value)}
                placeholder="e.g. 220 Natural Beige"
                className="w-full mt-1 border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-stone-700 block">Shade Code / Number</label>
              <input
                type="text"
                value={current.shadeNumber || ''}
                onChange={(e) => handleUpdateField(activeTab, 'shadeNumber', e.target.value)}
                placeholder="e.g. 220 or 4N"
                className="w-full mt-1 border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
              />
            </div>
          </div>

          {/* Color Picker & Manual HEX Input */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block">
                Colour HEX (Swatch Picker or Manual Code)
              </label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="color"
                  value={current.swatchHex && /^#[0-9A-Fa-f]{6}$/.test(current.swatchHex) ? current.swatchHex : '#DEAC86'}
                  onChange={(e) => handleUpdateField(activeTab, 'swatchHex', e.target.value)}
                  className="w-9 h-8 p-0.5 rounded-lg border border-stone-300 cursor-pointer bg-white shrink-0"
                />
                <input
                  type="text"
                  value={current.swatchHex || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'swatchHex', e.target.value)}
                  placeholder="#DEAC86"
                  className="flex-1 border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs bg-white font-mono text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-stone-700 block">
                Swatch Image URL (Optional)
              </label>
              <div className="relative mt-1">
                <ImageIcon className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2 pointer-events-none" />
                <input
                  type="url"
                  value={current.swatchImageUrl || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'swatchImageUrl', e.target.value)}
                  placeholder="https://.../swatch.jpg"
                  className="w-full pl-8 pr-2.5 py-1.5 border border-stone-300 rounded-xl text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
              </div>
            </div>
          </div>

          {/* Independent MULTI-TONE & MULTI-UNDERTONE Compatibility Settings */}
          <div className="p-3.5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                <span>Multi-Tone & Multi-Undertone Compatibility</span>
              </span>
              <span className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 font-semibold px-2 py-0.5 rounded-full">
                Multi-Select Supported
              </span>
            </div>

            {/* Compatible Skin Tones Multi-Select */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-stone-700">
                  Compatible Skin Tone(s) *
                </label>
                <span className="text-[10px] text-stone-500 font-medium">
                  {currentTonesList.length > 0 ? `${currentTonesList.length} tone(s) selected: ${currentTonesList.join(', ')}` : 'None selected'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleSkinTone('Universal')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                    currentTonesList.includes('Universal')
                      ? 'bg-amber-800 text-white border-amber-800 shadow-2xs'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                  }`}
                >
                  ✨ Universal (All Complexions)
                </button>
                {SKIN_TONES.map((t) => {
                  const isSelected = currentTonesList.includes(t) && !currentTonesList.includes('Universal');
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleSkinTone(t)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all border cursor-pointer ${
                        isSelected
                          ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 inline mr-1" />}
                      <span>{t}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compatible Undertones Multi-Select */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-stone-700">
                  Compatible Undertone(s) *
                </label>
                <span className="text-[10px] text-stone-500 font-medium">
                  {currentUndertonesList.length > 0 ? `${currentUndertonesList.length} undertone(s) selected: ${currentUndertonesList.join(', ')}` : 'None selected'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleUndertone('Universal')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                    currentUndertonesList.includes('Universal')
                      ? 'bg-amber-800 text-white border-amber-800 shadow-2xs'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                  }`}
                >
                  ✨ Universal / Any Undertone
                </button>
                {UNDERTONES.map((u) => {
                  const isSelected = currentUndertonesList.includes(u) && !currentUndertonesList.includes('Universal');
                  return (
                    <button
                      key={u}
                      type="button"
                      onClick={() => toggleUndertone(u)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all border cursor-pointer ${
                        isSelected
                          ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 inline mr-1" />}
                      <span>{u}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Shade-specific URL & Image */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block">
                Shade-Specific Purchase Link (If available)
              </label>
              <div className="relative mt-1">
                <LinkIcon className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2 pointer-events-none" />
                <input
                  type="url"
                  value={current.purchaseLink || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'purchaseLink', e.target.value)}
                  placeholder="https://retailer.com/shade-220 (optional)"
                  className="w-full pl-8 pr-2.5 py-1.5 border border-stone-300 rounded-xl text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-stone-700 block">
                Shade Product Photo URL (Optional)
              </label>
              <div className="relative mt-1">
                <Camera className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2 pointer-events-none" />
                <input
                  type="url"
                  value={current.imageUrl || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'imageUrl', e.target.value)}
                  placeholder="https://.../shade-bottle.jpg (optional)"
                  className="w-full pl-8 pr-2.5 py-1.5 border border-stone-300 rounded-xl text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CHATGPT / BULK TEXT SHADE IMPORTER */}
      {/* ========================================================================= */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 border border-stone-200 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-stone-950">
                    ChatGPT / Text Shade Importer
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Paste shades from ChatGPT, CSV, or spreadsheet to connect multiple shades with tone & undertone
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Instruction banner */}
            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-2xl text-[11px] text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-700" />
                <span>Supported Formats:</span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-stone-600">
                <li>
                  <strong>CSV / TSV / Comma:</strong> <code className="bg-white px-1 py-0.5 rounded border border-amber-200 font-mono text-[10px]">115 Ivory, #F3D0C3, Very Fair, Cool</code>
                </li>
                <li>
                  <strong>Multi-tone / Multi-undertone:</strong> <code className="bg-white px-1 py-0.5 rounded border border-amber-200 font-mono text-[10px]">220 Natural Beige, #C5885C, Light, Medium, Warm, Neutral</code>
                </li>
                <li>
                  <strong>ChatGPT Bullet Points:</strong> <code className="bg-white px-1 py-0.5 rounded border border-amber-200 font-mono text-[10px]">- 330 Toffee | #A66B3F | Tan | Warm</code> or JSON arrays.
                </li>
              </ul>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={insertExampleText}
                  className="text-amber-800 hover:underline font-bold text-[11px] cursor-pointer"
                >
                  ⚡ Try Example 8-Shade Format
                </button>
              </div>
            </div>

            {/* Textarea */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-stone-700">
                  Paste Shades Text Here:
                </label>
                <span className="text-[10px] text-stone-400">
                  {parsedBulkShades.length} valid shade(s) detected
                </span>
              </div>
              <textarea
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={`115 Ivory, #F3D0C3, Very Fair, Cool\n120 Classic Ivory, #EBBCA3, Fair, Neutral\n220 Natural Beige, #C5885C, Light, Medium, Warm, Neutral\n330 Toffee, #A66B3F, Tan, Warm\n360 Mocha, #522A1A, Deep, Cool`}
                className="w-full border border-stone-300 rounded-xl p-3 text-xs font-mono bg-stone-50 text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-700 focus:bg-white"
              />
            </div>

            {/* Import Mode Radio */}
            <div className="flex items-center gap-4 text-xs text-stone-700">
              <span className="font-semibold text-[11px]">Mode:</span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="bulkMode"
                  checked={bulkMode === 'replace'}
                  onChange={() => setBulkMode('replace')}
                  className="text-amber-800 focus:ring-amber-700"
                />
                <span>Replace existing shades ({shades.length})</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="bulkMode"
                  checked={bulkMode === 'append'}
                  onChange={() => setBulkMode('append')}
                  className="text-amber-800 focus:ring-amber-700"
                />
                <span>Append to existing shades</span>
              </label>
            </div>

            {/* Live Parsed Preview Table */}
            {parsedBulkShades.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-stone-900">
                  Parsed Live Preview ({parsedBulkShades.length} shades):
                </div>
                <div className="border border-stone-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-xs text-stone-700">
                    <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Swatch</th>
                        <th className="py-2 px-3">Shade Name</th>
                        <th className="py-2 px-3">HEX</th>
                        <th className="py-2 px-3">Compatible Skin Tone(s)</th>
                        <th className="py-2 px-3">Compatible Undertone(s)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {parsedBulkShades.map((s, idx) => (
                        <tr key={idx} className="hover:bg-stone-50/60">
                          <td className="py-1.5 px-3">
                            <span
                              className="w-4 h-4 rounded-full border border-black/20 block"
                              style={{ backgroundColor: s.swatchHex }}
                            />
                          </td>
                          <td className="py-1.5 px-3 font-semibold text-stone-900">{s.shadeName}</td>
                          <td className="py-1.5 px-3 font-mono text-[11px]">{s.swatchHex}</td>
                          <td className="py-1.5 px-3">
                            <span className="px-1.5 py-0.5 rounded bg-stone-100 text-[10px] text-stone-800">
                              {s.skinTone}
                            </span>
                          </td>
                          <td className="py-1.5 px-3">
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-[10px] text-amber-800 border border-amber-200">
                              {s.undertone}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl text-xs font-medium hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyBulkShades}
                disabled={parsedBulkShades.length === 0}
                className="px-5 py-2 bg-stone-950 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 disabled:opacity-40 cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Check className="w-3.5 h-3.5 text-amber-300" />
                <span>Connect & Apply {parsedBulkShades.length} Shade(s)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
