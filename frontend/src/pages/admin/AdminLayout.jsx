import { Suspense, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import ErrorBoundary from '../../components/ErrorBoundary';
import {
  LayoutDashboard,
  Users,
  PhoneCall,
  Package,
  FolderTree,
  Warehouse,
  Boxes,
  ShoppingCart,
  Percent,
  Truck,
  TrendingUp,
  BadgeIndianRupee,
  CreditCard,
  BarChart3,
  UserCog,
  Settings,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSeo } from '../../hooks/useSeo';

const SIDEBAR_ITEMS = [
  { to: '/admin/dashboard', end: true, label: 'Dashboard', icon: LayoutDashboard, manager: true },
  { to: '/admin/farmers', label: 'Farmers', icon: Users, manager: false },
  { to: '/admin/procurement', label: 'Procurement', icon: PhoneCall, manager: true },
  { to: '/admin/products', label: 'Products', icon: Package, manager: false },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree, manager: false },
  { to: '/admin/warehouses', label: 'Warehouses', icon: Warehouse, manager: false },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes, manager: true },
  { to: '/admin/customer-orders', label: 'Orders', icon: ShoppingCart, manager: true },
  { to: '/admin/discounts', label: 'Coupons & Discounts', icon: Percent, manager: false },
  { to: '/admin/delivery', label: 'Delivery Settings', icon: Truck, manager: false },
  { to: '/admin/mandi', label: 'Mandi Price Intelligence', icon: TrendingUp, manager: false },
  { to: '/admin/pricing', label: 'Pricing Management', icon: BadgeIndianRupee, manager: false },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard, manager: false },
  { to: '/admin/reports', label: 'Analysis & Reports', icon: BarChart3, manager: true },
  { to: '/admin/users', label: 'User Management', icon: UserCog, manager: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, manager: false },
];

export default function AdminLayout() {
  useSeo({
    title: 'Admin Portal — Farm to Home',
    description: 'Farm to Home operations dashboard.',
    noindex: true,
  });

  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isManager = user?.role === 'warehouse_manager';
  const items = isManager ? SIDEBAR_ITEMS.filter((i) => i.manager) : SIDEBAR_ITEMS;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Mobile/Tablet Admin Drawer Toggle */}
      <div className="lg:hidden mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
          Admin Portal Menu
        </span>
        <button
          type="button"
          onClick={() => setDrawerOpen(!drawerOpen)}
          aria-expanded={drawerOpen}
          aria-label="Toggle admin menu"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
        >
          {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          {drawerOpen ? 'Close' : 'Menu'}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <aside className={`${drawerOpen ? 'block' : 'hidden'} lg:block lg:w-64 shrink-0`}>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-20 space-y-2">
            <div className="px-3 py-2 border-b border-slate-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Admin Portal
              </p>
            </div>
            <nav aria-label="Admin Sidebar" className="grid grid-cols-1 gap-1">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-emerald-900 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <ErrorBoundary>
            <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
