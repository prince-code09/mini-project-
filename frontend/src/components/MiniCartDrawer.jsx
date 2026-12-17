import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Tag,
  ArrowRight,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { resolveImageUrl } from '../api/client';

export default function MiniCartDrawer() {
  const {
    items,
    updateQuantity,
    removeItem,
    totalItemsCount,
    totalWeightKg,
    miniCartOpen,
    closeMiniCart,
    selectedCoupon,
    setSelectedCoupon,
    quote,
  } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const openScrollYRef = useRef(0);
  const readyForScrollCloseRef = useRef(false);

  const isStaff = user?.role === 'admin' || user?.role === 'warehouse_manager';
  const isHiddenRoute =
    !user ||
    isStaff ||
    location.pathname.startsWith('/admin') ||
    location.pathname === '/cart';

  // Close drawer on Escape key
  useEffect(() => {
    if (!miniCartOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeMiniCart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [miniCartOpen, closeMiniCart]);

  // Auto-close smoothly when customer scrolls the page downward
  useEffect(() => {
    if (!miniCartOpen) {
      readyForScrollCloseRef.current = false;
      return;
    }
    openScrollYRef.current = window.scrollY;
    const timer = setTimeout(() => {
      readyForScrollCloseRef.current = true;
    }, 150);

    const onScroll = () => {
      if (!readyForScrollCloseRef.current) return;
      if (window.scrollY > openScrollYRef.current + 25) {
        closeMiniCart();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [miniCartOpen, closeMiniCart]);

  if (isHiddenRoute) return null;

  const fallbackSubtotal = items.reduce(
    (sum, i) => sum + Number(i.selling_price || 0) * Number(i.quantity_kg || 0),
    0
  );
  const quoteMatchesCart =
    Boolean(quote) && Math.abs(Number(quote.subtotal || 0) - fallbackSubtotal) < 0.01;
  const subtotal = fallbackSubtotal;
  const discountAmount = quoteMatchesCart ? Number(quote.discount_amount || 0) : 0;
  const deliveryCharge = quoteMatchesCart
    ? Number(quote.delivery_charge || 0)
    : subtotal >= 500 || subtotal === 0
    ? 0
    : 30;
  const finalPayable = quoteMatchesCart
    ? Number(quote.total_amount || 0)
    : Math.max(0, subtotal - discountAmount + deliveryCharge);

  const eligibleCoupons = quote?.eligible_coupons || [];

  const handleGoToCart = (checkoutDirect = false) => {
    closeMiniCart();
    navigate(checkoutDirect ? '/cart?checkout=1' : '/cart');
  };

  return (
    <div
      className={`fixed inset-0 z-50 transition-opacity duration-300 ${
        miniCartOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!miniCartOpen}
    >
      {/* Subtle Backdrop Overlay */}
      <div
        onClick={closeMiniCart}
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-[1px]"
      />

      {/* Mobile Compact Bottom-Sheet (<768px) / Tablet & Desktop Right-Side Drawer (768px+) */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your Cart"
        className={`absolute bottom-0 left-0 right-0 flex max-h-[52vh] w-full flex-col rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-out md:top-0 md:bottom-auto md:left-auto md:right-0 md:h-full md:max-h-none md:max-w-[420px] md:rounded-none md:border-t-0 md:border-l md:translate-y-0 ${
          miniCartOpen
            ? 'translate-y-0 md:translate-x-0'
            : 'translate-y-full md:translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 md:px-5 md:py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
              <ShoppingBag className="h-4 w-4 md:h-5 md:w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-extrabold text-slate-900">Your Cart</h2>
              <p className="text-[11px] md:text-xs text-slate-500">
                {totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'} · {totalWeightKg} kg
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeMiniCart}
            aria-label="Close cart drawer"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 md:px-5 md:py-4 space-y-2.5 md:space-y-3">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-6 md:py-14">
              <div className="flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-2.5 md:mb-3">
                <ShoppingBag className="h-6 w-6 md:h-7 md:w-7" />
              </div>
              <p className="text-sm font-bold text-slate-800">Your cart is empty</p>
              <p className="text-xs text-slate-500 mt-1 max-w-[220px]">
                Add fresh vegetables, grains, or pulses from the marketplace to get started.
              </p>
              <Link
                to="/shop"
                onClick={closeMiniCart}
                className="mt-3 md:mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition"
              >
                Browse Marketplace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const lineTotal = Number(item.selling_price || 0) * Number(item.quantity_kg || 0);
              return (
                <div
                  key={item.product_id}
                  className="flex gap-2.5 md:gap-3 rounded-xl border border-slate-200 bg-white p-2.5 md:p-3 shadow-2xs"
                >
                  <img
                    src={resolveImageUrl(item.image_url)}
                    alt={item.name}
                    className="h-12 w-12 md:h-16 md:w-16 shrink-0 rounded-lg object-cover bg-slate-100"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${item.product_id}`}
                        onClick={closeMiniCart}
                        className="text-sm font-bold text-slate-900 hover:text-emerald-800 truncate"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.product_id)}
                        aria-label={`Remove ${item.name}`}
                        className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">
                      ₹{item.selling_price} / {item.unit || 'kg'}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product_id, Number(item.quantity_kg) - 1)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="p-1.5 text-slate-600 hover:text-emerald-900"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[2.25rem] text-center text-xs font-bold text-slate-900">
                          {item.quantity_kg} {item.unit || 'kg'}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product_id, Number(item.quantity_kg) + 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          className="p-1.5 text-slate-600 hover:text-emerald-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-extrabold text-emerald-950">
                        ₹{lineTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Eligible Coupons Inside Drawer */}
          {items.length > 0 && eligibleCoupons.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Tag className="h-3.5 w-3.5" /> Eligible Coupons
                </span>
                {quote?.applied_coupon && (
                  <button
                    type="button"
                    onClick={() => setSelectedCoupon('NONE')}
                    className="text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {eligibleCoupons.map((c) => {
                  const isApplied = quote?.applied_coupon?.coupon_code === c.coupon_code;
                  return (
                    <button
                      key={c.id ?? c.coupon_code}
                      type="button"
                      onClick={() => setSelectedCoupon(isApplied ? 'NONE' : c.coupon_code)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition ${
                        isApplied
                          ? 'bg-emerald-900 text-white border-emerald-900'
                          : 'bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                      }`}
                    >
                      {c.coupon_code} ({c.discount_type === 'fixed' ? `₹${c.discount_value}` : `${c.discount_value}%`} off)
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Summary & Actions Footer */}
        {items.length > 0 && (
          <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-3.5 py-2.5 md:px-5 md:py-4 space-y-2 md:space-y-3">
            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Product Subtotal</span>
                <span className="font-semibold text-slate-900">₹{subtotal.toFixed(2)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Coupon Discount
                    {quote?.applied_coupon?.coupon_code ? ` (${quote.applied_coupon.coupon_code})` : ''}
                  </span>
                  <span className="font-bold">-₹{discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charges</span>
                <span className="font-semibold text-slate-900">
                  {deliveryCharge === 0 ? 'Free' : `₹${deliveryCharge.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm sm:text-base font-extrabold text-emerald-950">
                <span>Final Payable</span>
                <span>₹{finalPayable.toFixed(2)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleGoToCart(false)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100 transition"
              >
                View Full Cart
              </button>
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => handleGoToCart(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-900 px-3 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50 transition"
              >
                <span>Proceed to Checkout</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
