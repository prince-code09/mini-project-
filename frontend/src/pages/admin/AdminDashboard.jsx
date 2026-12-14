import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Package,
  Boxes,
  Clock,
  Store,
  Tractor,
  AlertTriangle,
  ArrowRight,
  Warehouse,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function AdminDashboard() {
  const { user } = useAuth();
  const isManager = user?.role === 'warehouse_manager';

  const [warehouses, setWarehouses] = useState([]);
  const [selectedWh, setSelectedWh] = useState(
    isManager && user?.assigned_warehouse_id ? String(user.assigned_warehouse_id) : ''
  );
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/warehouses').then(setWarehouses).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const q = selectedWh ? `?warehouse_id=${selectedWh}` : '';
    api
      .get(`/analytics/dashboard${q}`)
      .then(setStats)
      .finally(() => setLoading(false));
  }, [selectedWh]);

  const cards = [
    { label: 'Total Sales (Verified)', value: `₹${(stats?.total_sales || 0).toLocaleString()}`, icon: IndianRupee, color: 'bg-emerald-900 text-white' },
    { label: 'Total Orders', value: stats?.total_orders || 0, icon: ShoppingBag, color: 'bg-emerald-100 text-emerald-900' },
    { label: 'Available Stock', value: `${stats?.available_stock || 0} kg`, icon: Boxes, color: 'bg-teal-100 text-teal-900' },
    { label: 'Low Stock Alerts', value: stats?.low_stock_count || 0, icon: AlertTriangle, color: 'bg-red-100 text-red-800' },
    { label: 'Pending Orders', value: stats?.pending_orders || 0, icon: Clock, color: 'bg-amber-100 text-amber-900' },
    { label: 'Procurement Qty', value: `${stats?.procurement_quantity || 0} kg`, icon: Tractor, color: 'bg-lime-100 text-lime-900' },
    { label: 'Catalogue Products', value: stats?.total_products || 0, icon: Package, color: 'bg-sky-100 text-sky-900' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-600">
            Unified operations overview across inventory, procurement, orders, and analytics.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <Warehouse className="h-4 w-4 text-emerald-800" />
          {isManager ? (
            <span className="text-xs font-bold text-slate-800">
              {user.assigned_warehouse_name || `Warehouse #${user.assigned_warehouse_id}`}
            </span>
          ) : (
            <select
              value={selectedWh}
              onChange={(e) => setSelectedWh(e.target.value)}
              aria-label="Select warehouse scope"
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => <div key={i} className="h-24 rounded-xl bg-slate-200 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">{c.value}</p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${c.color}`}>
                <c.icon className="h-5 w-5" />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Warehouse Inventory', desc: 'Inspect stock levels, low-stock alerts, and adjustments.', to: '/admin/inventory', show: true },
          { title: 'Mandi Price Intelligence', desc: 'Compare live MandiBhavAajKa APMC rates in ₹/kg & ₹/quintal.', to: '/admin/mandi', show: !isManager },
          { title: 'Analysis & Reports', desc: 'View sales charts, B2B vs B2C contribution, and insights.', to: '/admin/reports', show: true },
        ]
          .filter((q) => q.show)
          .map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-emerald-300 transition flex flex-col justify-between"
            >
              <div>
                <h2 className="font-bold text-slate-900 text-sm">{q.title}</h2>
                <p className="text-xs text-slate-600 mt-1">{q.desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                Open Module <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
      </div>
    </div>
  );
}
