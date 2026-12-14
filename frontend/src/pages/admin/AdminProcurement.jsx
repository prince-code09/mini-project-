import { useEffect, useState } from 'react';
import { Plus, PhoneCall } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export function AdminFarmers() {
  const [farmers, setFarmers] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', village: '', district: 'Lucknow', primary_crops: '' });
  const { addToast } = useToast();

  const load = () => api.get('/farmers').then(setFarmers);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/farmers', form);
      setForm({ name: '', phone: '', village: '', district: 'Lucknow', primary_crops: '' });
      addToast('Farmer added');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Farmers Directory</h1>
        <p className="text-xs text-slate-600">Procurement is coordinated via phone calls and logged here by Admin.</p>
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
        <input required placeholder="Farmer Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="Village" value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input placeholder="Primary Crops" value={form.primary_crops} onChange={(e) => setForm({ ...form, primary_crops: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-900 px-4 py-2 text-sm font-bold text-white">
          <Plus className="h-4 w-4" /> Add Farmer
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {farmers.map((f) => (
          <div key={f.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex justify-between items-start">
            <div>
              <h3 className="font-bold text-slate-900">{f.name}</h3>
              <p className="text-xs text-slate-600 mt-0.5">{f.village}, {f.district}, {f.state}</p>
              <p className="text-xs text-emerald-800 font-semibold mt-1">Crops: {f.primary_crops || 'Mixed'}</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900">
              <PhoneCall className="h-3.5 w-3.5" /> {f.phone}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminProcurement() {
  const [procurements, setProcurements] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const { addToast } = useToast();

  const [form, setForm] = useState({
    farmer_id: '',
    warehouse_id: '',
    transport_mode: 'Farmer Self-Delivery',
    pickup_charge: 0,
    payment_status: 'Pending',
    product_id: '',
    quantity_offered: 100,
    agreed_price: 22,
    grade_a_qty: 70,
    grade_a_rate: 23,
    grade_b_qty: 25,
    grade_b_rate: 18,
    rejected_qty: 5,
    quality_notes: '',
  });

  const load = () => {
    Promise.all([
      api.get('/procurements'),
      api.get('/farmers'),
      api.get('/warehouses'),
      api.get('/products'),
    ]).then(([pr, fa, wh, pd]) => {
      setProcurements(pr);
      setFarmers(fa);
      setWarehouses(wh);
      setProducts(pd);
      setForm((f) => ({
        ...f,
        farmer_id: f.farmer_id || fa[0]?.id || '',
        warehouse_id: f.warehouse_id || wh[0]?.id || '',
        product_id: f.product_id || pd[0]?.id || '',
      }));
    });
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurements', {
        farmer_id: Number(form.farmer_id),
        warehouse_id: Number(form.warehouse_id),
        transport_mode: form.transport_mode,
        pickup_charge: Number(form.pickup_charge),
        payment_status: form.payment_status,
        status: 'Received',
        items: [{
          product_id: Number(form.product_id),
          quantity_offered: Number(form.quantity_offered),
          agreed_price: Number(form.agreed_price),
          received_quantity: Number(form.grade_a_qty) + Number(form.grade_b_qty) + Number(form.rejected_qty),
          grade_a_qty: Number(form.grade_a_qty),
          grade_a_rate: Number(form.grade_a_rate),
          grade_b_qty: Number(form.grade_b_qty),
          grade_b_rate: Number(form.grade_b_rate),
          rejected_qty: Number(form.rejected_qty),
          quality_notes: form.quality_notes,
        }],
      });
      addToast('Procurement recorded & accepted stock added to warehouse');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handlePaymentUpdate = async (id, payment_status) => {
    await api.patch(`/procurements/${id}`, { payment_status });
    addToast(`Payment status updated to ${payment_status}`);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Farmer Procurement & Quality Grading</h1>
        <p className="text-xs text-slate-600">Record phone-coordinated procurements with Grade A, Grade B, and Rejected quantities.</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Log New Procurement</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Farmer</label>
            <select value={form.farmer_id} onChange={(e) => setForm({ ...form, farmer_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              {farmers.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.village})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Warehouse</label>
            <select value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Product</label>
            <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Transport Mode</label>
            <select value={form.transport_mode} onChange={(e) => setForm({ ...form, transport_mode: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              <option>Farmer Self-Delivery</option>
              <option>Company Pickup</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Offered (kg)</label>
            <input type="number" value={form.quantity_offered} onChange={(e) => setForm({ ...form, quantity_offered: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Grade A (kg)</label>
            <input type="number" value={form.grade_a_qty} onChange={(e) => setForm({ ...form, grade_a_qty: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Grade A Rate (₹)</label>
            <input type="number" step="0.5" value={form.grade_a_rate} onChange={(e) => setForm({ ...form, grade_a_rate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Grade B (kg)</label>
            <input type="number" value={form.grade_b_qty} onChange={(e) => setForm({ ...form, grade_b_qty: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Grade B Rate (₹)</label>
            <input type="number" step="0.5" value={form.grade_b_rate} onChange={(e) => setForm({ ...form, grade_b_rate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Rejected (kg)</label>
            <input type="number" value={form.rejected_qty} onChange={(e) => setForm({ ...form, rejected_qty: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-center justify-between">
          <input placeholder="Quality notes..." value={form.quality_notes} onChange={(e) => setForm({ ...form, quality_notes: e.target.value })} className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <button type="submit" className="rounded-xl bg-emerald-900 px-5 py-2 text-xs font-bold text-white">Save Procurement & Add Stock</button>
        </div>
      </form>

      <div className="space-y-3">
        {procurements.map((rec) => (
          <div key={rec.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="font-bold text-slate-900">{rec.farmer_name} ({rec.farmer_village})</h3>
                <p className="text-xs text-slate-500">{rec.procurement_date} • {rec.warehouse_name} • {rec.transport_mode}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-base font-extrabold text-emerald-900">Payable: ₹{rec.total_payable.toFixed(2)}</span>
                <select
                  value={rec.payment_status}
                  onChange={(e) => handlePaymentUpdate(rec.id, e.target.value)}
                  aria-label="Farmer payment status"
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                >
                  <option>Pending</option>
                  <option>Partially Paid</option>
                  <option>Paid</option>
                </select>
              </div>
            </div>
            {rec.items.map((it) => (
              <div key={it.id} className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{it.product_name}</strong>: Grade A {it.grade_a_qty}kg (₹{it.grade_a_rate}) + Grade B {it.grade_b_qty}kg (₹{it.grade_b_rate}) | Rejected: {it.rejected_qty}kg
                </span>
                <span className="font-bold">₹{it.payable_amount.toFixed(2)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
