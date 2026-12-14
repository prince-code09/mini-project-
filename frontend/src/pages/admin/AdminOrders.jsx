import { useEffect, useState } from 'react';
import { Search, Truck, Save, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const ORDER_STATUSES = [
  'Pending Payment',
  'Confirmed',
  'Processing',
  'Cancelled',
];

const DELIVERY_STATUSES = [
  'Delivery Pending',
  'Delivery Requested',
  'Warehouse Pickup Requested',
];

export function AdminOrdersList({ orderType = '', title = 'Orders' }) {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { addToast } = useToast();

  const load = () => {
    const params = new URLSearchParams();
    if (orderType) params.set('order_type', orderType);
    if (statusFilter) params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());

    api.get(`/orders?${params.toString()}`).then(setOrders);
  };

  useEffect(() => { load(); }, [orderType, statusFilter, search]);

  const handleStatusChange = async (orderId, status) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      addToast(`Order status updated to ${status}`);
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeliveryStatusChange = async (orderId, delivery_status) => {
    try {
      await api.patch(`/delivery/orders/${orderId}/status`, { delivery_status });
      addToast('Delivery status updated');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order # or customer..."
              className="rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by order status"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="space-y-4">
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No orders match your filter.
          </div>
        ) : (
          orders.map((o) => {
            const addr = o.delivery_address || {};
            return (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{o.order_number}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${o.payment_status === 'Succeeded' ? 'bg-emerald-100 text-emerald-900' : o.payment_status === 'Failed' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>
                        Payment: {o.payment_status === 'Pending' ? 'Verification Pending' : o.payment_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {o.customer_name} • {o.customer_email} • Warehouse: {o.warehouse_name}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-emerald-950 mr-2">
                      ₹{o.total_amount.toFixed(2)}
                    </span>
                    <select
                      value={o.status}
                      onChange={(e) => handleStatusChange(o.id, e.target.value)}
                      aria-label={`Status for ${o.order_number}`}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {o.items.map((it) => (
                    <span key={it.id} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1">
                      {it.product_name} × {it.quantity_kg}kg (₹{it.line_total.toFixed(0)})
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-2 text-slate-700">
                    <Truck className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span>
                      <strong>{o.delivery_option.replace(' (Demo)', '')}</strong> (Charge: ₹{o.delivery_charge}) • Address: {addr.address_line}, {addr.city} {addr.pincode}
                    </span>
                  </div>
                  <select
                    value={DELIVERY_STATUSES.includes(o.delivery_status) ? o.delivery_status : 'Delivery Pending'}
                    onChange={(e) => handleDeliveryStatusChange(o.id, e.target.value)}
                    aria-label="Delivery status"
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                  >
                    {DELIVERY_STATUSES.map((ds) => <option key={ds} value={ds}>{ds}</option>)}
                  </select>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function AdminDeliverySettings() {
  const [form, setForm] = useState({
    default_delivery_charge: 30,
    free_delivery_threshold: 500,
    delivery_enabled: true,
    estimated_delivery_note: '',
  });
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/delivery/settings').then((res) => {
      setForm({
        default_delivery_charge: res.default_delivery_charge,
        free_delivery_threshold: res.free_delivery_threshold,
        delivery_enabled: res.delivery_enabled,
        estimated_delivery_note: res.estimated_delivery_note,
      });
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.put('/delivery/settings', {
        default_delivery_charge: Number(form.default_delivery_charge),
        free_delivery_threshold: Number(form.free_delivery_threshold),
        delivery_enabled: form.delivery_enabled,
        estimated_delivery_note: form.estimated_delivery_note,
      });
      addToast('Delivery settings saved');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Delivery Settings</h1>
        <p className="text-xs text-slate-600 mt-1">
          Configure checkout delivery charges, free delivery thresholds, and view customer delivery preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 max-w-xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Standard Delivery Charge (₹)</label>
            <input type="number" min="0" value={form.default_delivery_charge} onChange={(e) => setForm({ ...form, default_delivery_charge: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Free Delivery Threshold (₹)</label>
            <input type="number" min="0" value={form.free_delivery_threshold} onChange={(e) => setForm({ ...form, free_delivery_threshold: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Window Note</label>
          <input value={form.estimated_delivery_note} onChange={(e) => setForm({ ...form, estimated_delivery_note: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={form.delivery_enabled} onChange={(e) => setForm({ ...form, delivery_enabled: e.target.checked })} />
          Enable Delivery Option at Checkout
        </label>
        <div>
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-bold text-white">
            <Save className="h-4 w-4" /> Save Delivery Settings
          </button>
        </div>
      </form>

      <AdminOrdersList orderType="" title="Order Delivery Preferences" />
    </div>
  );
}

export function AdminPayments() {
  const [payments, setPayments] = useState([]);
  const { addToast } = useToast();

  const load = () => api.get('/payments').then(setPayments);
  useEffect(() => { load(); }, []);

  const handleVerify = async (paymentId, action) => {
    try {
      await api.post(`/payments/${paymentId}/verify`, { action });
      addToast(action === 'approve' ? 'Payment verified and order confirmed' : 'Payment rejected');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Payments & Verification</h1>
        <p className="text-xs text-slate-600">
          Review customer payment submissions and manually verify pending transactions before confirming orders.
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="fth-table-wrapper">
          <table className="text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Transaction Ref</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">{p.transaction_ref}</td>
                  <td className="px-4 py-3 font-semibold">{p.order_number}</td>
                  <td className="px-4 py-3">{p.customer_name}</td>
                  <td className="px-4 py-3">{p.payment_method.replace(' (Demo)', '')}</td>
                  <td className="px-4 py-3 font-bold text-emerald-900">₹{p.amount.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 font-bold ${p.status === 'Succeeded' ? 'bg-emerald-100 text-emerald-900' : p.status === 'Pending' ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-800'}`}>
                      {p.status === 'Pending' ? 'Verification Pending' : p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{new Date(p.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    {p.status === 'Pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleVerify(p.id, 'approve')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(p.id, 'reject')}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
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
