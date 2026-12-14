import { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, AreaChart, Area, Legend,
} from 'recharts';
import { Lightbulb } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#14532d', '#16a34a', '#0284c7', '#d97706', '#dc2626', '#7c3aed'];

export function AdminReports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/reports').then(setReport).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="h-96 rounded-2xl bg-slate-200 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Analysis & Reports</h1>
        <p className="text-xs text-slate-600">Charts and business insights derived directly from MySQL order, inventory, and procurement records.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Sales */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Daily Sales (Last 7 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={report.daily_sales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="sales" name="Sales (₹)" stroke="#14532d" fill="#bbf7d0" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Status Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Order Status Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={report.order_status_distribution} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={85} label>
                  {report.order_status_distribution.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product-wise Sales */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Top Products by Revenue (₹)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.product_wise_sales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" name="Revenue (₹)" fill="#166534" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Warehouse Stock */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Warehouse-wise Stock (kg)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.warehouse_stock}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="warehouse" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="available_kg" name="Available (kg)" fill="#16a34a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="reserved_kg" name="Reserved (kg)" fill="#d97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Procurement Quantity */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Procurement Quantity by Product (kg)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.procurement_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="product" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="quantity_kg" name="Procured (kg)" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Status Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Order Status Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={report.order_status_distribution} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={85} label>
                  {report.order_status_distribution.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Written Business Insights */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 space-y-3">
        <h2 className="text-base font-extrabold text-emerald-950 flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-emerald-700" /> Automated Business Insights
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-emerald-950">
          {report.insights.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [form, setForm] = useState({
    name: '',
    login_id: '',
    email: '',
    password: '',
    phone: '',
    assigned_warehouse_id: '',
  });
  const { addToast } = useToast();

  const load = () => {
    Promise.all([api.get('/users'), api.get('/warehouses')]).then(([u, w]) => {
      setUsers(u);
      setWarehouses(w);
      if (w[0]) {
        setForm((f) => ({ ...f, assigned_warehouse_id: f.assigned_warehouse_id || String(w[0].id) }));
      }
    });
  };
  useEffect(() => { load(); }, []);

  const handleCreateManager = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/warehouse-managers', {
        ...form,
        assigned_warehouse_id: Number(form.assigned_warehouse_id),
      });
      setForm({
        name: '',
        login_id: '',
        email: '',
        password: '',
        phone: '',
        assigned_warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
      });
      addToast('Warehouse Manager account created');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const toggleStatus = async (u) => {
    try {
      await api.patch(`/users/${u.id}/status`, { is_active: !u.is_active });
      addToast(`User ${u.name} ${!u.is_active ? 'activated' : 'deactivated'}`);
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">User Management</h1>
        <p className="text-xs text-slate-600">
          Super Admin creates Warehouse Manager accounts here. Warehouse Managers sign in at /admin/login.
        </p>
      </div>

      <form onSubmit={handleCreateManager} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Create Warehouse Manager Account</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Manager Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input required placeholder="Login ID (e.g. WH-KNP-003)" value={form.login_id} onChange={(e) => setForm({ ...form, login_id: e.target.value.toUpperCase() })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase" />
          <input required type="email" placeholder="Staff Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required type="password" minLength={6} placeholder="Password (min 6 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <select required value={form.assigned_warehouse_id} onChange={(e) => setForm({ ...form, assigned_warehouse_id: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
          </select>
          <button type="submit" className="rounded-lg bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800">
            Create Manager
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="fth-table-wrapper">
          <table className="text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email / Login ID</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Assigned Warehouse</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{u.name}</td>
                  <td className="px-4 py-3">
                    <p>{u.email}</p>
                    {u.login_id && <span className="font-mono text-[11px] font-bold text-emerald-800">{u.login_id}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold">{u.role}</span>
                  </td>
                  <td className="px-4 py-3">{u.assigned_warehouse_name || 'All (Global)'}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 font-bold ${u.is_active ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100"
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
