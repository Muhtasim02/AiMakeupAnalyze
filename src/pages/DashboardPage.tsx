import React, { useState, useEffect } from 'react';
import {
  User,
  Sparkles,
  Camera,
  Heart,
  Scale,
  ArrowRight,
  ShieldCheck,
  Clock,
  MapPin,
  Wallet,
  Mail,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShoppingBag,
  Package,
} from 'lucide-react';
import { Product, SkinAnalysisResult, UserProfile } from '../types';
import { ProductCard } from '../components/ProductCard';
import { fetchOrders } from '../services/api';

interface DashboardPageProps {
  user: UserProfile;
  recentAnalysis: SkinAnalysisResult;
  recommendedProducts: Product[];
  favoriteIds: string[];
  compareIds: string[];
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onSelectProduct: (id: string) => void;
  onNavigate: (page: string) => void;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  recentAnalysis,
  recommendedProducts,
  favoriteIds,
  compareIds,
  onToggleFavorite,
  onToggleCompare,
  onSelectProduct,
  onNavigate,
  onUpdateUser,
}) => {
  // Orders from Supabase database
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);
  const isEmailVerified = (user as any).isEmailVerified ?? (user as any).is_email_verified ?? true;
  const is2FAEnabled = (user as any).twoFactorEnabled ?? (user as any).two_factor_enabled ?? false;

  useEffect(() => {
    let mounted = true;
    async function loadOrders() {
      setOrdersLoading(true);
      try {
        const data = await fetchOrders();
        if (mounted) setOrders(data || []);
      } catch (err) {
        console.warn('Orders fetch:', err);
      } finally {
        if (mounted) setOrdersLoading(false);
      }
    }
    loadOrders();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      
      {/* 1. User Header & Primary Metrics */}
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#FFE5D9] shadow-sm space-y-8">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[#FFE5D9]">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] text-white flex items-center justify-center text-xl font-serif-display font-bold shadow-md">
              {user.name.split(' ').map((n) => n[0]).join('')}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B5838D] uppercase tracking-wider">
                <span>Personal Profile</span>
                <span aria-hidden="true">·</span>
                <span className={isEmailVerified ? "text-emerald-700 font-bold" : "text-amber-700 font-bold"}>
                  {isEmailVerified ? 'Email Verified' : 'Unverified Email'}
                </span>
                {is2FAEnabled && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#A8585D] font-bold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      2FA Active
                    </span>
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-stone-900 mt-0.5">
                Welcome, {user.name}
              </h1>
              <div className="text-xs text-stone-500 mt-1 flex items-center gap-2">
                <span>{user.email}</span>
                {user.role === 'admin' && (
                  <span className="px-2 py-0.5 bg-[#FAD2E1] text-[#A8585D] rounded-md text-[10px] font-bold uppercase">
                    Admin
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#E5989B] to-[#C97A7E] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
            <button
              onClick={() => onNavigate('analyze-selfie')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#FFB4A2]" />
              <span>New Analysis</span>
            </button>
            <button
              onClick={() => onNavigate('favorites')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#FFE5D9]/40 border border-[#FFE5D9] text-stone-800 text-xs font-semibold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-[#E5989B]" />
              <span>Favorites ({favoriteIds.length})</span>
            </button>
          </div>
        </div>

        {/* User Configuration Display Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9] space-y-1">
            <div className="text-xs uppercase tracking-wider text-[#B5838D]">Skin Tone</div>
            <div className="text-xl font-serif-display font-bold text-stone-900">{user.skinTone}</div>
            <div className="text-[11px] text-stone-500">Melanin Depth Classification</div>
          </div>

          <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9] space-y-1">
            <div className="text-xs uppercase tracking-wider text-[#B5838D]">Undertone</div>
            <div className="text-xl font-serif-display font-bold text-stone-900">{user.undertone}</div>
            <div className="text-[11px] text-stone-500">Color Spectrum Harmony</div>
          </div>

          <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9] space-y-1">
            <div className="text-xs uppercase tracking-wider text-[#B5838D]">Contact & Phone</div>
            <div className="text-sm font-semibold text-stone-900 truncate">
              {user.phoneNumber || 'Not configured'}
            </div>
            <div className="text-[11px] text-stone-500 truncate">
              {user.address ? user.address.slice(0, 24) + '...' : 'Saved in public.profiles'}
            </div>
          </div>

          <div className="p-4 bg-[#FDF9F7] rounded-2xl border border-[#FFE5D9] space-y-1">
            <div className="text-xs uppercase tracking-wider text-[#B5838D]">Country / Hub</div>
            <div className="text-xl font-serif-display font-bold text-stone-900">{user.country}</div>
            <div className="text-[11px] text-stone-500">Official Local Outlets</div>
          </div>
        </div>

      </div>

      {/* ---------------------------------------------------- */}
      {/* 2. MY ORDERS & PURCHASES */}
      {/* ---------------------------------------------------- */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#FFE5D9] shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8585D] uppercase tracking-wider bg-[#FAD2E1]/60 px-2.5 py-1 rounded-full mb-1 border border-[#FAD2E1]">
              <ShoppingBag className="w-3.5 h-3.5 text-[#A8585D]" />
              <span>Orders & Activity</span>
            </div>
            <h3 className="text-2xl font-serif-display font-bold text-stone-900">
              My Orders & Purchases
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              Real-time records from your placed orders.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8585D] hover:underline cursor-pointer"
          >
            <span>Browse Products Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {ordersLoading ? (
          <div className="py-8 text-center text-stone-500 space-y-2">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#E5989B]" />
            <p className="text-xs">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 rounded-2xl border border-[#FFE5D9] bg-[#FDF9F7] text-center space-y-3">
            <Package className="w-8 h-8 text-[#B5838D] mx-auto" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-stone-900">No Orders Placed Yet</h4>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Visit any product's View page to select your shade, place a direct order, or leave a verified customer review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-4 py-2 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer inline-flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Explore Beauty Catalog</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order: any) => (
              <div
                key={order.orderId || order.order_id || `${order.product_name}-${order.created_at}`}
                className="p-4 sm:p-5 rounded-2xl border border-[#FFE5D9] bg-white hover:border-[#E5989B]/50 transition-all shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs sm:text-sm text-stone-900">
                      {order.productName || order.product_name}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      {order.status || 'Confirmed'}
                    </span>
                  </div>
                  <div className="text-xs text-stone-500">
                    Shade: <strong className="text-stone-800">{order.shadeName || order.shade_name || 'Selected Shade'}</strong> · Qty: {order.quantity || 1}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Recipient: {order.customerName || order.customer_name} ({order.customerPhone || order.customer_phone}) · {order.deliveryAddress || order.delivery_address}
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="text-sm font-bold font-mono-nums text-stone-900">
                    {order.currency || '৳'}{Number(order.totalPrice || order.total_price || 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-400 font-mono">
                    Ref: #{order.orderId || order.order_id} · {order.paymentMethod || order.payment_method || 'COD'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Recent Analysis Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#FFE5D9] shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#B5838D] mb-1">
              Dermal Diagnostic Record
            </h2>
            <h3 className="text-2xl font-serif-display font-bold text-stone-900">
              Recent Skin Analysis
            </h3>
          </div>
          <div className="inline-flex items-center gap-2 text-xs text-stone-500 bg-[#FDF9F7] px-3 py-1.5 rounded-lg border border-[#FFE5D9]">
            <Clock className="w-3.5 h-3.5" />
            <span>Captured {user.lastAnalysisDate || 'Recently'}</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#FDF9F7] border border-[#FFE5D9] grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-3 flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-xl border border-black/15 shadow-sm shrink-0"
              style={{ backgroundColor: recentAnalysis.hexColor }}
              aria-hidden="true"
            />
            <div>
              <div className="text-sm font-semibold text-stone-900">{recentAnalysis.shadeFamily}</div>
              <div className="text-xs font-mono-nums text-stone-500">Hex: {recentAnalysis.hexColor}</div>
            </div>
          </div>

          <div className="md:col-span-6 text-xs text-stone-600 leading-relaxed">
            {recentAnalysis.notes}
          </div>

          <div className="md:col-span-3 flex flex-col items-end justify-center space-y-2">
            <div className="text-right">
              <span className="text-[11px] uppercase tracking-wider text-[#B5838D]">Confidence</span>
              <div className="text-xl font-bold font-mono-nums text-[#A8585D]">
                {recentAnalysis.confidence}% Accurate
              </div>
            </div>
            <button
              onClick={() => onNavigate('analysis-result')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#A8585D] hover:underline transition-colors cursor-pointer"
            >
              <span>View Full Report</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Recommended Products for You */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#B5838D] mb-1">
              Top Complexion Matches
            </h2>
            <h3 className="text-2xl font-serif-display font-bold text-stone-900">
              Recommended for Your Profile
            </h3>
          </div>
          <button
            onClick={() => onNavigate('recommendations')}
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#A8585D] hover:underline transition-colors cursor-pointer"
          >
            <span>View All Recommendations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendedProducts.slice(0, 3).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isFavorite={favoriteIds.includes(product.id)}
              isInCompare={compareIds.includes(product.id)}
              onToggleFavorite={onToggleFavorite}
              onToggleCompare={onToggleCompare}
              onSelectProduct={onSelectProduct}
            />
          ))}
        </div>
      </div>

    </div>
  );
};

