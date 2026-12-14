import { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Sprout,
  ShoppingCart,
  User,
  LogOut,
  Menu,
  X,
  Package,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const CATEGORY_LINKS = [
  { label: 'Fresh Vegetables', slug: 'fresh-vegetables' },
  { label: 'Wheat & Grains', slug: 'wheat-and-grains' },
  { label: 'Pulses & Dals', slug: 'pulses-and-dals' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { totalItemsCount, openMiniCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isStaff = user?.role === 'admin' || user?.role === 'warehouse_manager';
  const isCustomer = user && !isStaff;

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate(isStaff ? '/login' : '/');
  };

  const navLinkClass = ({ isActive }) =>
    `px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-emerald-900 text-white'
        : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
    }`;

  const categoryTarget = (slug) =>
    user ? `/shop?category=${slug}` : `/login?redirect=${encodeURIComponent(`/shop?category=${slug}`)}`;

  const isCategoryActive = (slug) =>
    location.pathname === '/shop' && new URLSearchParams(location.search).get('category') === slug;

  const isAdminPortal = isStaff || location.pathname.startsWith('/admin');

  if (isAdminPortal) {
    return (
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8 gap-4">
          <div className="flex items-center gap-3">
            <Link to="/admin/dashboard" className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900 text-white shadow-sm">
                <Sprout className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-lg font-extrabold tracking-tight text-emerald-950">
                  Farm to Home
                </span>
                <span className="block text-[11px] font-medium text-emerald-700 -mt-1">
                  Admin Portal
                </span>
              </div>
            </Link>
            <span className="hidden sm:inline-flex items-center rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-900">
              Admin Portal
            </span>
          </div>

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8 gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900 text-white shadow-sm">
            <Sprout className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-lg font-extrabold tracking-tight text-emerald-950">
              Farm to Home
            </span>
            <span className="block text-[11px] font-medium text-emerald-700 -mt-1">
              Direct Farmer Harvest
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          {!isStaff && (
            <>
              {CATEGORY_LINKS.map((cat) => (
                <Link
                  key={cat.slug}
                  to={categoryTarget(cat.slug)}
                  className={`px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isCategoryActive(cat.slug)
                      ? 'bg-emerald-900 text-white'
                      : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                  }`}
                >
                  {cat.label}
                </Link>
              ))}
              <NavLink
                to={user ? '/shop' : '/login?redirect=/shop'}
                className={({ isActive }) =>
                  `px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive && !new URLSearchParams(location.search).get('category')
                      ? 'bg-emerald-900 text-white'
                      : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                  }`
                }
              >
                Marketplace
              </NavLink>
            </>
          )}
          {isCustomer && (
            <NavLink to="/orders" className={navLinkClass}>
              My Orders
            </NavLink>
          )}
        </nav>

        {/* Right Actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {!isStaff && (
            user ? (
              <button
                type="button"
                onClick={openMiniCart}
                className="relative inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:border-emerald-700 hover:text-emerald-900 transition"
              >
                <ShoppingCart className="h-4 w-4 text-emerald-800" aria-hidden="true" />
                <span>Cart</span>
                {totalItemsCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-bold text-white">
                    {totalItemsCount}
                  </span>
                )}
              </button>
            ) : (
              <Link
                to="/login?redirect=/cart"
                className="relative inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:border-emerald-700 hover:text-emerald-900 transition"
              >
                <ShoppingCart className="h-4 w-4 text-emerald-800" aria-hidden="true" />
                <span>Cart</span>
              </Link>
            )
          )}

          {user ? (
            <div className="flex items-center gap-2">
              {isCustomer && (
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200 transition"
                >
                  <User className="h-4 w-4 text-emerald-800" aria-hidden="true" />
                  <span className="max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 transition"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 transition"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex lg:hidden items-center gap-2">
          {!isStaff && (
            user ? (
              <button
                type="button"
                onClick={openMiniCart}
                aria-label="Shopping Cart"
                className="relative rounded-lg border border-slate-200 p-2 text-slate-800"
              >
                <ShoppingCart className="h-5 w-5" />
                {totalItemsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-[11px] font-bold text-white">
                    {totalItemsCount}
                  </span>
                )}
              </button>
            ) : (
              <Link
                to="/login?redirect=/cart"
                aria-label="Shopping Cart"
                className="relative rounded-lg border border-slate-200 p-2 text-slate-800"
              >
                <ShoppingCart className="h-5 w-5" />
              </Link>
            )
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="rounded-lg border border-slate-200 p-2 text-slate-700"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-1.5">
          <Link to="/" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-800 hover:bg-emerald-50">
            Home
          </Link>
          {!isStaff && (
            <>
              {CATEGORY_LINKS.map((cat) => (
                <Link
                  key={cat.slug}
                  to={categoryTarget(cat.slug)}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-800 hover:bg-emerald-50"
                >
                  {cat.label}
                </Link>
              ))}
              <Link to={user ? '/shop' : '/login?redirect=/shop'} onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-800 hover:bg-emerald-50">
                Marketplace
              </Link>
            </>
          )}
          {isCustomer && (
            <Link to="/orders" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-800 hover:bg-emerald-50">
              <Package className="h-4 w-4" /> My Orders
            </Link>
          )}
          <div className="pt-2 border-t border-slate-100">
            {user ? (
              <div className="flex items-center justify-between">
                <Link to={isCustomer ? '/profile' : '/admin/dashboard'} onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-slate-800">
                  {user.name}
                </Link>
                <button type="button" onClick={handleLogout} className="rounded-lg bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-700">
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1 text-center rounded-xl border border-emerald-900 py-2 text-sm font-semibold text-emerald-900">
                  Login
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1 text-center rounded-xl bg-emerald-900 py-2 text-sm font-semibold text-white">
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
