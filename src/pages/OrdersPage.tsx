import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Package,
  Trash2,
  ExternalLink,
  Eye,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Truck,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  MapPin,
  Phone,
  User,
  X,
  Filter,
} from 'lucide-react';
import { fetchOrders, deleteOrder } from '../services/api';
import { UserProfile } from '../types';

interface OrdersPageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
  onSelectProduct: (productId: string) => void;
  currentUser?: UserProfile;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({
  onNavigate,
  onSelectProduct,
  currentUser,
}) => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Confirmed' | 'Delivered'>('All');

  // Deletion modal state
  const [orderToDelete, setOrderToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error('Failed to load orders:', err);
      setError(err.message || 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  // Handle Order Deletion
  const handleConfirmDelete = async () => {
    if (!orderToDelete) return;
    const targetId = orderToDelete.orderId || orderToDelete.order_id;
    setIsDeleting(true);
    try {
      await deleteOrder(targetId);
      setOrders((prev) => prev.filter((o) => (o.orderId || o.order_id) !== targetId));
      setActionMessage({
        type: 'success',
        text: `Order #${targetId} was successfully cancelled.`,
      });
      setOrderToDelete(null);
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err: any) {
      console.error('Failed to delete order:', err);
      setActionMessage({
        type: 'error',
        text: err.message || `Failed to delete order #${targetId}.`,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter and Search logic
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const pName = (order.productName || order.product_name || '').toLowerCase();
      const cName = (order.customerName || order.customer_name || '').toLowerCase();
      const sName = (order.shadeName || order.shade_name || '').toLowerCase();
      const orderIdStr = String(order.orderId || order.order_id || '');
      const query = searchQuery.toLowerCase().trim();

      const matchesSearch =
        !query ||
        pName.includes(query) ||
        cName.includes(query) ||
        sName.includes(query) ||
        orderIdStr.includes(query);

      const status = order.status || 'Confirmed';
      const matchesStatus =
        statusFilter === 'All' || status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchQuery, statusFilter]);

  // Summary Metrics
  const totalOrdersCount = orders.length;
  const totalAmountSpent = orders.reduce((acc, curr) => acc + Number(curr.totalPrice || curr.total_price || 0), 0);
  const currencySymbol = orders[0]?.currency || '৳';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fadeIn">
      
      {/* ---------------------------------------------------- */}
      {/* TOP HEADER & TITLE */}
      {/* ---------------------------------------------------- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#FFE5D9] pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8585D] uppercase tracking-wider bg-[#FAD2E1]/50 px-3 py-1 rounded-full mb-1.5 border border-[#FAD2E1]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5989B]" />
            <span>Order History & Tracking</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-stone-950 tracking-tight">
            Order Checkout & Management
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Review your placed purchases, track delivery states, or manage your orders.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="px-3.5 py-2 bg-white hover:bg-[#FFE5D9]/30 border border-[#FFE5D9] text-stone-800 text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E5989B] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="px-4 py-2 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-2 active:scale-[0.99]"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#FFE5D9]" />
            <span>New Order / Catalog</span>
          </button>
        </div>
      </div>

      {/* Action Toast Banner */}
      {actionMessage && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center gap-2.5 animate-fadeIn ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <div className="flex-1 font-medium">{actionMessage.text}</div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-stone-400 hover:text-stone-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* SUMMARY STATS TILES */}
      {/* ---------------------------------------------------- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-[#FFE5D9] shadow-2xs space-y-1">
          <div className="text-xs uppercase tracking-wider text-stone-500 font-semibold flex items-center justify-between">
            <span>Total Orders</span>
            <Package className="w-4 h-4 text-[#E5989B]" />
          </div>
          <div className="text-2xl font-serif-display font-bold font-mono-nums text-stone-950">
            {totalOrdersCount}
          </div>
          <div className="text-[11px] text-stone-500">Live records in database</div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#FFE5D9] shadow-2xs space-y-1">
          <div className="text-xs uppercase tracking-wider text-stone-500 font-semibold flex items-center justify-between">
            <span>Total Spent</span>
            <CreditCard className="w-4 h-4 text-[#A8585D]" />
          </div>
          <div className="text-2xl font-serif-display font-bold font-mono-nums text-[#A8585D]">
            {currencySymbol}{totalAmountSpent.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500">Cash on Delivery & Cards</div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#FFE5D9] shadow-2xs space-y-1">
          <div className="text-xs uppercase tracking-wider text-stone-500 font-semibold flex items-center justify-between">
            <span>Active Shipments</span>
            <Truck className="w-4 h-4 text-[#C97A7E]" />
          </div>
          <div className="text-2xl font-serif-display font-bold font-mono-nums text-stone-950">
            {orders.filter((o) => (o.status || 'Confirmed') === 'Confirmed').length}
          </div>
          <div className="text-[11px] text-stone-500">In dispatch transit</div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#FFE5D9] shadow-2xs space-y-1">
          <div className="text-xs uppercase tracking-wider text-stone-500 font-semibold flex items-center justify-between">
            <span>Payment Method</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-base font-bold text-stone-900 truncate">
            Cash on Delivery
          </div>
          <div className="text-[11px] text-emerald-700 font-medium">Standard Checkout</div>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* SEARCH AND FILTER BAR */}
      {/* ---------------------------------------------------- */}
      <div className="bg-white p-4 rounded-2xl border border-[#FFE5D9] shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product, shade, or order #..."
            className="w-full text-xs bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl pl-9 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
          />
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {(['All', 'Confirmed', 'Delivered'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === tab
                  ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white shadow-xs font-bold'
                  : 'bg-white text-stone-600 hover:bg-[#FFE5D9]/30 border border-[#FFE5D9]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* ORDERS LIST */}
      {/* ---------------------------------------------------- */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-stone-500" />
          <p className="text-xs text-stone-600 font-medium">
            Loading your orders...
          </p>
        </div>
      ) : error ? (
        <div className="p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-2">
          <AlertCircle className="w-7 h-7 text-rose-600 mx-auto" />
          <h3 className="text-sm font-bold text-rose-900">Orders Unavailable</h3>
          <p className="text-xs text-rose-700">{error}</p>
          <button
            onClick={loadOrders}
            className="mt-2 px-4 py-1.5 bg-rose-700 text-white text-xs font-semibold rounded-lg"
          >
            Retry
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 bg-stone-100 text-stone-400 rounded-full mx-auto flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif-display text-lg font-bold text-stone-900">
              {searchQuery ? 'No Orders Matching Your Search' : 'No Placed Orders Found'}
            </h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
              {searchQuery
                ? 'Try searching with a different term or clearing your filters.'
                : 'You have not placed any orders yet. Visit any cosmetic item from our catalog, select your skin-matched shade, and place your order directly!'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="px-6 py-2.5 bg-[#A33E5D] hover:bg-[#882b46] text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer inline-flex items-center gap-2"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Browse Products Catalog</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const orderId = order.orderId || order.order_id;
            const pId = order.productId || order.product_id;
            const pName = order.productName || order.product_name || 'Beauty Product';
            const sName = order.shadeName || order.shade_name || 'Selected Shade';
            const qty = order.quantity || 1;
            const price = Number(order.totalPrice || order.total_price || 0);
            const curr = order.currency || '৳';
            const status = order.status || 'Confirmed';
            const cName = order.customerName || order.customer_name || 'Customer';
            const cPhone = order.customerPhone || order.customer_phone || '';
            const address = order.deliveryAddress || order.delivery_address || '';
            const payment = order.paymentMethod || order.payment_method || 'Cash on Delivery';
            const orderDate = order.createdAt || order.created_at;

            return (
              <div
                key={orderId}
                className="bg-white rounded-2xl border border-stone-200/90 shadow-xs hover:border-stone-300 transition-all p-5 sm:p-6 space-y-4"
              >
                {/* Header row: Order ID, Status, Timestamp */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold bg-stone-100 text-stone-900 px-2.5 py-1 rounded-lg border border-stone-200">
                      #ORD-{orderId}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {status}
                    </span>
                    <span className="text-[11px] text-stone-500 font-medium">
                      Payment: <strong>{payment}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-stone-400">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {orderDate ? new Date(orderDate).toLocaleString() : 'Recently placed'}
                    </span>
                  </div>
                </div>

                {/* Content grid: Product details + Delivery info */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  
                  {/* Left: Product & Shade info */}
                  <div className="md:col-span-6 space-y-1.5">
                    <h4 className="text-sm sm:text-base font-bold text-stone-950 font-serif-display">
                      {pName}
                    </h4>
                    
                    <div className="flex items-center gap-2 text-xs text-stone-600">
                      <span className="bg-[#FAF6F0] px-2.5 py-1 rounded-lg border border-stone-200 font-medium">
                        Shade: <strong>{sName}</strong>
                      </span>
                      <span className="bg-stone-50 px-2 py-1 rounded-lg border border-stone-200">
                        Qty: <strong>{qty}</strong>
                      </span>
                    </div>

                    <div className="text-xs text-stone-500 pt-0.5">
                      Formula ID: <code className="font-mono text-stone-700">#PRD-{pId}</code>
                    </div>
                  </div>

                  {/* Center: Recipient & Address */}
                  <div className="md:col-span-3 text-xs space-y-1 text-stone-600 bg-stone-50/70 p-3 rounded-xl border border-stone-200/70">
                    <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-stone-500" />
                      <span>{cName}</span>
                    </div>
                    {cPhone && (
                      <div className="text-stone-500 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-stone-400" />
                        <span>{cPhone}</span>
                      </div>
                    )}
                    <div className="text-stone-500 flex items-start gap-1.5 pt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                      <span className="truncate">{address}</span>
                    </div>
                  </div>

                  {/* Right: Price & Action Buttons */}
                  <div className="md:col-span-3 flex flex-row md:flex-col items-center md:items-end justify-between gap-3">
                    <div className="text-right">
                      <div className="text-[11px] text-stone-400">Total Price</div>
                      <div className="text-lg sm:text-xl font-bold font-mono-nums text-stone-950">
                        {curr}{price.toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* View Product Button */}
                      <button
                        type="button"
                        onClick={() => onSelectProduct(`prod_${pId}`)}
                        title="View Product Details"
                        className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5 text-stone-600" />
                        <span>View</span>
                      </button>

                      {/* Delete / Cancel Order Button */}
                      <button
                        type="button"
                        onClick={() => setOrderToDelete(order)}
                        title="Delete order from database"
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-xl border border-rose-200 transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* DELETE CONFIRMATION MODAL */}
      {/* ---------------------------------------------------- */}
      {orderToDelete && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-stone-200 animate-fadeIn">
            
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-rose-700">
                <Trash2 className="w-5 h-5 text-rose-600" />
                <h3 className="font-serif-display font-bold text-base text-stone-950">
                  Delete Placed Order
                </h3>
              </div>
              <button
                onClick={() => setOrderToDelete(null)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-stone-600">
              <p>
                Are you sure you want to permanently cancel and delete order{' '}
                <strong className="text-stone-950">#ORD-{orderToDelete.orderId || orderToDelete.order_id}</strong> from your order history?
              </p>
              
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1">
                <div><strong>Product:</strong> {orderToDelete.productName || orderToDelete.product_name}</div>
                <div><strong>Shade:</strong> {orderToDelete.shadeName || orderToDelete.shade_name}</div>
                <div><strong>Total:</strong> {orderToDelete.currency || '৳'}{Number(orderToDelete.totalPrice || orderToDelete.total_price || 0).toLocaleString()}</div>
                <div><strong>Recipient:</strong> {orderToDelete.customerName || orderToDelete.customer_name}</div>
              </div>

              <p className="text-[11px] text-stone-500 italic">
                * This will remove the record directly from the remote PostgreSQL database.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* QUICK ORDER / CHECKOUT PROMPT BANNER */}
      {/* ---------------------------------------------------- */}
      <div className="bg-gradient-to-r from-stone-900 to-stone-950 text-white p-6 sm:p-8 rounded-3xl shadow-md flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Looking for More Matches?</span>
          </div>
          <h3 className="font-serif-display text-xl sm:text-2xl font-bold">
            Explore AI-Calibrated Complexion Products
          </h3>
          <p className="text-xs text-stone-300 max-w-lg leading-relaxed">
            Our recommendation engine matches your exact skin tone depth and undertone spectrum with verified retail shades available in Bangladesh.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="px-6 py-3 bg-[#A33E5D] hover:bg-[#882b46] text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer shrink-0 flex items-center gap-2"
        >
          <span>Browse Full Catalog</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

    </div>
  );
};
