import React, { useState } from 'react';
import { Plus, Trash2, CheckCircle2, AlertCircle, Palette, Image as ImageIcon, Link as LinkIcon, Camera, Sparkles } from 'lucide-react';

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
}

const SKIN_TONES = ['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep', 'Universal'];
const UNDERTONES = ['Warm', 'Cool', 'Neutral', 'Olive', 'Universal'];

export const ProductShadesManager: React.FC<ProductShadesManagerProps> = ({
  shades,
  onChange,
  defaultSkinTone,
  defaultUndertone,
}) => {
  const [activeTab, setActiveTab] = useState<number>(0);

  const handleAddShade = () => {
    const newShadeNum = shades.length + 1;
    const newShades: AdminShadeItem[] = [
      ...shades,
      {
        shadeName: `Shade ${newShadeNum}`,
        shadeNumber: `${100 + newShadeNum * 10}`,
        swatchHex: '#D2A078',
        swatchImageUrl: '',
        skinTone: defaultSkinTone || null,
        undertone: defaultUndertone || null,
        imageUrl: '',
        purchaseLink: '',
        isVerified: false,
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

    // Auto-verify if admin selects both tone and undertone
    if (field === 'skinTone' || field === 'undertone') {
      const otherField = field === 'skinTone' ? 'undertone' : 'skinTone';
      if (value && shade[otherField]) {
        shade.isVerified = true;
      }
    }

    updated[index] = shade;
    onChange(updated);
  };

  const current = shades[activeTab] || shades[0];

  return (
    <div className="space-y-4 pt-3 border-t border-stone-200">
      <div className="flex items-center justify-between">
        <div>
          <label className="font-bold text-stone-900 text-xs flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-amber-700" />
            <span>Product Shades & Swatches ({shades.length})</span>
          </label>
          <p className="text-[11px] text-stone-500 mt-0.5">
            Admin Governance: Configure exact shade names, HEX color swatches, and assign which skin tones & undertones are compatible.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddShade}
          className="px-2.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Shade</span>
        </button>
      </div>

      {/* Shade Pills / Selector */}
      <div className="flex flex-wrap gap-1.5 p-2 bg-stone-50 rounded-2xl border border-stone-200/80 max-h-40 overflow-y-auto">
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
                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: s.swatchHex || '#CCCCCC' }}
              />
              <span className="truncate max-w-[110px]">{s.shadeName || `Shade ${idx + 1}`}</span>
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
        <div className="p-4 bg-stone-50/70 rounded-2xl border border-stone-200 space-y-3.5 animate-fadeIn">
          {/* Header & Status Indicator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-stone-200/70 gap-2">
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
                  <span>Admin Approved ({current.skinTone} / {current.undertone})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  <AlertCircle className="w-3 h-3" />
                  <span>Compatibility Unassigned</span>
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
                  className="text-stone-400 hover:text-red-600 text-xs flex items-center gap-1 cursor-pointer p-1"
                  title="Remove this shade"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Remove</span>
                </button>
              )}
            </div>
          </div>

          {/* Guide Banner for Admin */}
          {(!current.skinTone || !current.undertone) && (
            <div className="p-2.5 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Admin Assignment Required:</strong> Select the compatible skin tone and undertone below. Shoppers will only see this product when their skin matches the settings you choose here.
              </div>
            </div>
          )}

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
                Colour HEX (Manual Code or Picker)
              </label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="color"
                  value={current.swatchHex && /^#[0-9A-Fa-f]{6}$/.test(current.swatchHex) ? current.swatchHex : '#D2A078'}
                  onChange={(e) => handleUpdateField(activeTab, 'swatchHex', e.target.value)}
                  className="w-9 h-8 p-0.5 rounded-lg border border-stone-300 cursor-pointer bg-white shrink-0"
                />
                <input
                  type="text"
                  value={current.swatchHex || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'swatchHex', e.target.value)}
                  placeholder="#D2A078"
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

          {/* Independent Compatibility Settings for THIS shade */}
          <div className="p-3 bg-white rounded-xl border border-stone-200/90 shadow-2xs space-y-2">
            <div className="text-[11px] font-bold text-stone-900 uppercase tracking-wider">
              Admin Shade Compatibility Settings
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-stone-700 block">
                  Compatible Skin Tone *
                </label>
                <select
                  value={current.skinTone || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'skinTone', e.target.value || null)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                >
                  <option value="">-- Select Compatible Skin Tone --</option>
                  {SKIN_TONES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-stone-700 block">
                  Compatible Undertone *
                </label>
                <select
                  value={current.undertone || ''}
                  onChange={(e) => handleUpdateField(activeTab, 'undertone', e.target.value || null)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                >
                  <option value="">-- Select Compatible Undertone --</option>
                  {UNDERTONES.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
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
    </div>
  );
};
