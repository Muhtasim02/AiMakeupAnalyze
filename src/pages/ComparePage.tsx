import React from 'react';
import { Scale, X, Plus, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Product } from '../types';
import { ProductImage } from '../components/ProductImage';

interface ComparePageProps {
  products: Product[];
  compareIds: string[];
  onRemoveFromCompare: (id: string) => void;
  onSelectProduct: (id: string) => void;
  onNavigate: (page: string) => void;
  onAddCompareId: (id: string) => void;
}

export const ComparePage: React.FC<ComparePageProps> = ({
  products,
  compareIds,
  onRemoveFromCompare,
  onSelectProduct,
  onNavigate,
  onAddCompareId,
}) => {
  const compareProducts = products.filter((p) => compareIds.includes(p.id));
  const availableToAdd = products.filter((p) => !compareIds.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-6 border-b border-[#FFE5D9] gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A8585D] bg-[#FAD2E1]/50 px-2.5 py-1 rounded-full border border-[#FAD2E1] mb-2">
            <Scale className="w-3.5 h-3.5 text-[#A8585D]" />
            <span>Side-by-Side Formula Analysis</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif-display font-bold text-stone-900">
            Compare Makeup Products
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Evaluate brand formulations, shades, undertones, and pricing simultaneously.
          </p>
        </div>

        <div className="text-xs text-stone-500 font-mono-nums">
          <strong className="text-stone-900 font-semibold">{compareProducts.length}</strong> / 3 products selected
        </div>
      </div>

      {compareProducts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#FFE5D9] p-16 text-center space-y-4 max-w-lg mx-auto shadow-sm">
          <div className="w-14 h-14 rounded-full bg-[#FAD2E1]/40 text-[#A8585D] flex items-center justify-center mx-auto border border-[#FFE5D9]">
            <Scale className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-serif-display font-bold text-stone-900">
            No products to compare
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
            Click the balance/compare icon on any product cards to view 2 to 3 products side-by-side.
          </p>
          <button
            onClick={() => onNavigate('products')}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 rounded-xl transition-all shadow-md cursor-pointer"
          >
            <span>Browse Products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* Responsive Comparison Table / Grid */}
          <div className="bg-white rounded-3xl border border-[#FFE5D9] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#FFE5D9] bg-[#FFE5D9]/25">
                    <th className="p-4 sm:p-6 text-xs font-semibold uppercase tracking-wider text-[#B5838D] w-44">
                      Specification
                    </th>
                    {compareProducts.map((product) => (
                      <th key={product.id} className="p-4 sm:p-6 min-w-[240px] align-top">
                        <div className="space-y-3">
                          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#FFE5D9]/20 border border-[#FFE5D9]">
                            <ProductImage
                              src={product.image || product.imageUrl}
                              alt={product.name}
                              category={product.category}
                              shadeHex={product.shadeHex}
                              shadeName={product.shade}
                              isVerified={product.isVerified ?? Boolean(product.barcode || product.sourceUrl)}
                              className="w-full h-full object-cover"
                            />
                            <button
                              onClick={() => onRemoveFromCompare(product.id)}
                              className="absolute top-2 right-2 p-1.5 bg-[#241B1D]/80 hover:bg-[#241B1D] text-white rounded-full transition-colors cursor-pointer z-10"
                              title="Remove from comparison"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div>
                            <div className="text-xs text-[#B5838D] uppercase font-semibold tracking-wider">{product.brand}</div>
                            <div
                              onClick={() => onSelectProduct(product.id)}
                              className="text-sm font-semibold text-stone-900 hover:text-[#A8585D] cursor-pointer line-clamp-2 mt-0.5 transition-colors"
                            >
                              {product.name}
                            </div>
                          </div>
                        </div>
                      </th>
                    ))}
                    {compareProducts.length < 3 && (
                      <th className="p-4 sm:p-6 min-w-[200px] align-middle text-center bg-[#FFE5D9]/15 border-l border-dashed border-[#FFE5D9]">
                        <div className="space-y-3">
                          <div className="w-12 h-12 rounded-2xl border border-dashed border-[#E5989B] mx-auto flex items-center justify-center text-[#B5838D] bg-white">
                            <Plus className="w-5 h-5" />
                          </div>
                          <div className="text-xs text-[#B5838D] font-medium">
                            Add 3rd product to compare
                          </div>
                        </div>
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#FFE5D9]/60 text-xs">
                  
                  {/* Match Score */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Match Score
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6">
                        <span className="inline-flex items-center gap-1.5 font-bold font-mono-nums text-sm text-[#A8585D] bg-[#FAD2E1]/50 px-2.5 py-1 rounded-lg border border-[#FAD2E1]">
                          {p.matchPercentage}% Compatible
                        </span>
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Brand */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Brand
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6 font-medium text-stone-800">
                        {p.brand}
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Category */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Category
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6 text-stone-700">
                        {p.category}
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Price */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Price
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6 font-mono-nums font-bold text-stone-900 text-sm">
                        {p.currency}{p.price.toLocaleString()}
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Shade & Swatch */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Shade
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-full border border-black/15 shadow-2xs shrink-0"
                            style={{ backgroundColor: p.shadeHex }}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-stone-800">{p.shade}</span>
                        </div>
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Skin Tone */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Skin Tone
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6 text-stone-700">
                        {p.skinTone}
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Undertone */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Undertone
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6 text-stone-700">
                        {p.undertone}
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Availability */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Availability
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6">
                        <span className={`font-medium ${
                          p.availability === 'In Stock'
                            ? 'text-emerald-700'
                            : p.availability === 'Low Stock'
                            ? 'text-amber-700'
                            : 'text-stone-400'
                        }`}>
                          {p.availability} ({p.country})
                        </span>
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Coverage & Finish */}
                  <tr className="hover:bg-[#FAD2E1]/15 transition-colors">
                    <td className="p-4 sm:p-6 font-semibold text-stone-900 bg-[#FFE5D9]/20">
                      Coverage / Finish
                    </td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6 text-stone-600">
                        {p.coverage} Coverage · {p.finish} Finish
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                  {/* Action Row */}
                  <tr>
                    <td className="p-4 sm:p-6 bg-[#FFE5D9]/20" />
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-6">
                        <button
                          onClick={() => onSelectProduct(p.id)}
                          className="w-full py-2.5 px-4 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer text-center shadow-xs"
                        >
                          View Full Details
                        </button>
                      </td>
                    ))}
                    {compareProducts.length < 3 && <td className="bg-[#FFE5D9]/10" />}
                  </tr>

                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Add Section if fewer than 3 */}
          {compareProducts.length < 3 && availableToAdd.length > 0 && (
            <div className="bg-[#FFE5D9]/30 rounded-3xl p-6 border border-[#FFE5D9] space-y-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A8585D]">
                Quick Add More Products to Comparison
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {availableToAdd.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onAddCompareId(item.id)}
                    className="p-3 bg-white rounded-2xl border border-[#FFE5D9] hover:border-[#E5989B] hover:shadow-xs transition-all cursor-pointer flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <img src={item.image} alt={item.name} className="w-10 h-10 object-cover rounded-xl border border-[#FFE5D9]" />
                      <div className="overflow-hidden">
                        <div className="text-xs font-semibold text-stone-900 truncate group-hover:text-[#A8585D] transition-colors">{item.name}</div>
                        <div className="text-[11px] text-[#B5838D] font-mono-nums">৳{item.price.toLocaleString()}</div>
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-[#B5838D] group-hover:text-[#A8585D] shrink-0 ml-2" />
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
};
