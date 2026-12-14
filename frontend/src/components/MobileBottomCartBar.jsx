import { Link, useLocation } from 'react-router-dom';
import { ShoppingCart, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function MobileBottomCartBar() {
  const { items, totalItemsCount, quote } = useCart();
  const { user } = useAuth();
  const location = useLocation();

  const isStaff = user?.role === 'admin' || user?.role === 'warehouse_manager';
  const hidden =
    !user ||
    isStaff ||
    items.length === 0 ||
    location.pathname.startsWith('/admin') ||
    location.pathname === '/cart' ||
    location.pathname === '/login' ||
    location.pathname === '/signup' ||
    location.pathname === '/register';

  if (hidden) return null;

  const fallbackSubtotal = items.reduce(
    (sum, i) => sum + Number(i.selling_price || 0) * Number(i.quantity_kg || 0),
    0
  );
  const quoteMatches =
    Boolean(quote) && Math.abs(Number(quote.subtotal || 0) - fallbackSubtotal) < 0.01;
  const displayAmount = quoteMatches
    ? Math.max(0, Number(quote.subtotal || 0) - Number(quote.discount_amount || 0))
    : fallbackSubtotal;
  const formattedAmount = Number.isInteger(displayAmount)
    ? displayAmount
    : displayAmount.toFixed(2);

  return (
    <div
      className="fixed left-3 right-3 z-40 lg:hidden transition-all duration-200"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <Link
        to="/cart"
        aria-label="View Cart"
        className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-900 px-4 py-3 text-white shadow-lg shadow-emerald-950/25 ring-1 ring-emerald-700/40 active:scale-[0.99] transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-800">
            <ShoppingCart className="h-4 w-4 text-white" aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-bold tracking-tight">
            {totalItemsCount} {totalItemsCount === 1 ? 'Item' : 'Items'} | ₹{formattedAmount}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-extrabold text-emerald-50">
          View Cart <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </Link>
    </div>
  );
}
