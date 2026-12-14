import { useEffect, useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  AlertCircle,
  TrendingUp,
  Save,
  Search,
  RefreshCw,
  MapPin,
  ArrowUpDown,
  Tag,
} from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const COMMON_COMMODITIES = [
  'Tomato', 'Potato', 'Onion', 'Cauliflower', 'Cabbage',
  'Brinjal', 'Lady Finger', 'Green Peas', 'Wheat', 'Rice',
  'Bengal Gram(Gram)(Whole)', 'Lentil (Masur)(Whole)', 'Arhar (Tur/Red Gram)(Whole)',
];

const INDIAN_STATES = [
  '', 'Uttar Pradesh', 'Maharashtra', 'Madhya Pradesh', 'Punjab',
  'Haryana', 'Rajasthan', 'Gujarat', 'Karnataka', 'Tamil Nadu', 'Bihar', 'West Bengal',
];

export function AdminDiscounts() {
  const [rules, setRules] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({
    name: '',
    coupon_code: '',
    min_quantity_kg: 20,
    discount_type: 'percent',
    discount_percent: 5,
    product_id: '',
    applicable_role: 'all',
    valid_until: '',
  });
  const { addToast } = useToast();

  const load = () => {
    Promise.all([api.get('/discounts'), api.get('/products')]).then(([d, p]) => {
      setRules(d);
      setProducts(p);
    });
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/discounts', {
        name: form.name,
        coupon_code: form.coupon_code || null,
        min_quantity_kg: Number(form.min_quantity_kg),
        discount_type: form.discount_type,
        discount_percent: Number(form.discount_percent),
        product_id: form.product_id ? Number(form.product_id) : null,
        applicable_role: form.applicable_role,
        valid_until: form.valid_until || null,
      });
      setForm({
        name: '',
        coupon_code: '',
        min_quantity_kg: 20,
        discount_type: 'percent',
        discount_percent: 5,
        product_id: '',
        applicable_role: 'all',
        valid_until: '',
      });
      addToast('Coupon & bulk discount rule added');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const toggleRule = async (r) => {
    await api.put(`/discounts/${r.id}`, { is_active: !r.is_active });
    addToast(`Coupon "${r.coupon_code || r.name}" ${!r.is_active ? 'enabled' : 'disabled'}`);
    load();
  };

  const deleteRule = async (id) => {
    await api.delete(`/discounts/${id}`);
    addToast('Rule deleted');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Coupons & Bulk Discounts</h1>
        <p className="text-xs text-slate-600">
          Configure quantity-based coupons (percentage or fixed ₹) validated on the backend without stacking.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rule Name</label>
            <input required placeholder="e.g. 30kg Wholesale Saver" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Coupon Code</label>
            <input required placeholder="e.g. BULK30" value={form.coupon_code} onChange={(e) => setForm({ ...form, coupon_code: e.target.value.toUpperCase() })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono uppercase" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Min Quantity (kg)</label>
            <input type="number" required min="1" value={form.min_quantity_kg} onChange={(e) => setForm({ ...form, min_quantity_kg: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Discount Type & Value</label>
            <div className="flex gap-1.5">
              <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className="rounded-xl border border-slate-300 px-2 py-2 text-xs">
                <option value="percent">% Off</option>
                <option value="fixed">₹ Fixed</option>
              </select>
              <input type="number" required min="1" step="0.5" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Eligible Product</label>
            <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              <option value="">All Products</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Applicable Role</label>
            <select value={form.applicable_role} onChange={(e) => setForm({ ...form, applicable_role: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              <option value="all">All Customers & B2B</option>
              <option value="customer">B2C Customers Only</option>
              <option value="b2b_shop">B2B Shops Only</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Valid Until (Optional)</label>
            <input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800">
            <Plus className="h-4 w-4" /> Create Coupon
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {rules.map((r) => (
          <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 px-2.5 py-0.5 text-xs font-mono font-bold text-white">
                  <Tag className="h-3 w-3" /> {r.coupon_code || `BULK${r.min_quantity_kg}`}
                </span>
                <h3 className="font-bold text-slate-900">{r.name}</h3>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Min {r.min_quantity_kg} kg →{' '}
                <strong>
                  {r.discount_type === 'fixed' ? `₹${r.discount_percent} Flat Off` : `${r.discount_percent}% Off`}
                </strong>{' '}
                • Role: {r.applicable_role} • Scope: {r.product_name}
                {r.valid_until ? ` • Expires: ${r.valid_until}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleRule(r)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${r.is_active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}
              >
                {r.is_active ? 'Enabled' : 'Disabled'}
              </button>
              <button type="button" onClick={() => deleteRule(r.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" aria-label="Delete rule">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminMandiRates() {
  const [unit, setUnit] = useState('kg'); // 'kg' | 'quintal' - local conversion, zero API refetch!
  const [commodity, setCommodity] = useState('Tomato');
  const [stateFilter, setStateFilter] = useState('Uttar Pradesh');
  const [districtFilter, setDistrictFilter] = useState('');
  const [mandiFilter, setMandiFilter] = useState('');
  const [sortBy, setSortBy] = useState('modal_asc');

  const [mandisList, setMandisList] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Fetch dependent mandis when state changes
  useEffect(() => {
    setDistrictFilter('');
    setMandiFilter('');
    const params = new URLSearchParams();
    if (stateFilter) params.set('state', stateFilter);
    api.get(`/mandi/mandis?${params.toString()}`).then((res) => {
      setMandisList(res.mandis || []);
    }).catch(() => setMandisList([]));
  }, [stateFilter]);

  const districts = useMemo(() => {
    const set = new Set();
    mandisList.forEach((m) => {
      if (m.district?.name) set.add(m.district.name);
    });
    return Array.from(set).sort();
  }, [mandisList]);

  const filteredMandis = useMemo(() => {
    return mandisList
      .filter((m) => !districtFilter || m.district?.name === districtFilter)
      .map((m) => m.name)
      .sort();
  }, [mandisList, districtFilter]);

  const fetchRates = (useSample = false) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (commodity.trim()) params.set('commodity', commodity.trim());
    if (stateFilter) params.set('state', stateFilter);
    if (districtFilter) params.set('district', districtFilter);
    if (mandiFilter.trim()) params.set('mandi', mandiFilter.trim());
    params.set('limit', '30');
    if (useSample) params.set('use_sample_fallback', 'true');

    api
      .get(`/mandi/rates?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  };

  const fetchHistory = () => {
    if (!commodity.trim()) return;
    setHistoryLoading(true);
    const params = new URLSearchParams({ commodity: commodity.trim(), days: '30' });
    if (stateFilter) params.set('state', stateFilter);
    if (districtFilter) params.set('district', districtFilter);
    api
      .get(`/mandi/trends?${params.toString()}`)
      .then(setHistoryData)
      .finally(() => setHistoryLoading(false));
  };

  useEffect(() => {
    fetchRates();
    fetchHistory();
  }, []);

  const sortedRecords = useMemo(() => {
    const recs = [...(data?.records || [])];
    if (sortBy === 'modal_asc') recs.sort((a, b) => a.modal_price_quintal - b.modal_price_quintal);
    else if (sortBy === 'modal_desc') recs.sort((a, b) => b.modal_price_quintal - a.modal_price_quintal);
    else if (sortBy === 'mandi') recs.sort((a, b) => a.mandi_name.localeCompare(b.mandi_name));
    else if (sortBy === 'date') recs.sort((a, b) => b.price_date.localeCompare(a.price_date));
    return recs;
  }, [data, sortBy]);

  const minModal = useMemo(() => {
    if (!sortedRecords.length) return null;
    return Math.min(...sortedRecords.map((r) => r.modal_price_quintal));
  }, [sortedRecords]);

  const maxModal = useMemo(() => {
    if (!sortedRecords.length) return null;
    return Math.max(...sortedRecords.map((r) => r.modal_price_quintal));
  }, [sortedRecords]);

  const fmtPrice = (rec, fieldBase) => {
    const val = unit === 'kg' ? rec[`${fieldBase}_kg`] : rec[`${fieldBase}_quintal`];
    if (val === null || val === undefined) return '—';
    return `₹${Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 })}/${unit}`;
  };

  const chartPoints = useMemo(() => {
    return (historyData?.points || []).map((pt) => ({
      date: pt.price_date,
      mandi: pt.mandi_name,
      modal: unit === 'kg' ? pt.modal_price_kg : pt.modal_price_quintal,
      min: unit === 'kg' ? pt.min_price_kg : pt.min_price_quintal,
      max: unit === 'kg' ? pt.max_price_kg : pt.max_price_quintal,
    }));
  }, [historyData, unit]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-emerald-800" /> Mandi Price Intelligence
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Live MandiBhavAajKa APMC wholesale benchmarks. Admin manually approves all website selling prices.
          </p>
        </div>

        {/* Unit Selector: kg vs quintal (local conversion, zero extra API calls) */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm" role="group" aria-label="Display unit selector">
          <button
            type="button"
            onClick={() => setUnit('kg')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${unit === 'kg' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Kilogram (₹/kg)
          </button>
          <button
            type="button"
            onClick={() => setUnit('quintal')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${unit === 'quintal' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Quintal (₹/quintal)
          </button>
        </div>
      </div>

      {/* API Status Banner */}
      {data && (
        <div className={`rounded-2xl border p-4 text-xs flex flex-wrap items-center justify-between gap-2 ${
          data.is_live
            ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
            : 'border-amber-200 bg-amber-50 text-amber-950'
        }`}>
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {data.is_live
                  ? `Connected: Live MandiBhavAajKa API (${data.cached ? 'Cached' : 'Fresh Fetch'})`
                  : data.is_sample
                  ? 'SAMPLE DATA (Fallback) — Not Live Market Data'
                  : `API Notice: ${data.error || 'Not Live'}`}
              </p>
              <p className="mt-0.5">
                {data.retrieved_at && `Retrieved: ${new Date(data.retrieved_at).toLocaleString()} • `}
                Free Tier Quota: {data.config?.free_plan_limits?.daily_used_session || 0}/100 session requests (1 req/sec throttled).
              </p>
            </div>
          </div>
          {!data.is_live && (
            <button
              type="button"
              onClick={() => fetchRates(true)}
              className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-bold text-white"
            >
              Load Sample Fallback
            </button>
          )}
        </div>
      )}

      {/* Search & Dependent Location Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchRates();
          fetchHistory();
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Commodity (English / Hindi)</label>
            <input
              list="common-commodities"
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
              placeholder="e.g. Tomato, Wheat, टमाटर"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <datalist id="common-commodities">
              {COMMON_COMMODITIES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">State</label>
            <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              <option value="">All States</option>
              {INDIAN_STATES.filter(Boolean).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">District ({districts.length})</label>
            <select value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
              <option value="">All Districts</option>
              {districts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mandi / APMC</label>
            <input
              list="mandi-options"
              value={mandiFilter}
              onChange={(e) => setMandiFilter(e.target.value)}
              placeholder="Search mandi..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <datalist id="mandi-options">
              {filteredMandis.map((m) => <option key={m} value={m} />)}
            </datalist>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Search Rates
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
            <span className="text-slate-600 font-medium">Sort by:</span>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold">
              <option value="modal_asc">Lowest Modal Price</option>
              <option value="modal_desc">Highest Modal Price</option>
              <option value="mandi">Mandi Name (A-Z)</option>
              <option value="date">Latest Market Date</option>
            </select>
          </div>
          <span className="text-slate-500">
            Showing {sortedRecords.length} records in <strong>₹/{unit}</strong> (1 quintal = 100 kg)
          </span>
        </div>
      </form>

      {/* Results Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Fetching mandi rates...</div>
        ) : sortedRecords.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No mandi records returned for "{commodity}" with the selected location filters. Try clearing District/Mandi or selecting another State.
          </div>
        ) : (
          <div className="fth-table-wrapper">
            <table className="text-left text-xs">
              <thead className="bg-slate-50 font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Commodity</th>
                  <th className="px-4 py-3">Location (State → District → Mandi)</th>
                  <th className="px-4 py-3">Min</th>
                  <th className="px-4 py-3">Modal (₹/{unit})</th>
                  <th className="px-4 py-3">Max</th>
                  <th className="px-4 py-3">Website Price</th>
                  <th className="px-4 py-3">Market Date & Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedRecords.map((r, idx) => {
                  const isLowest = minModal !== null && r.modal_price_quintal === minModal && sortedRecords.length > 1;
                  const isHighest = maxModal !== null && r.modal_price_quintal === maxModal && sortedRecords.length > 1 && maxModal !== minModal;
                  const equivUnit = unit === 'kg' ? `₹${r.modal_price_quintal.toLocaleString('en-IN')}/quintal` : `₹${r.modal_price_kg}/kg`;

                  return (
                    <tr key={r.id || idx} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {r.commodity} {r.hindi_name ? `(${r.hindi_name})` : ''}
                        </p>
                        {r.variety && <p className="text-[11px] text-slate-500">Variety: {r.variety} • Grade: {r.grade || 'FAQ'}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800 flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          {r.mandi_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {r.state} → {r.district}{r.city ? ` → ${r.city}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">{fmtPrice(r, 'min_price')}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-emerald-950">{fmtPrice(r, 'modal_price')}</span>
                          {isLowest && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">Lowest</span>}
                          {isHighest && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">Highest</span>}
                        </div>
                        <span className="text-[10px] text-slate-400">Eq: {equivUnit}</span>
                      </td>
                      <td className="px-4 py-3">{fmtPrice(r, 'max_price')}</td>
                      <td className="px-4 py-3 font-bold text-sky-900">
                        {fmtPrice(r, 'website_selling_price')}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500">
                        <p className="font-semibold text-slate-700">{r.price_date}</p>
                        <p>{r.is_sample ? 'SAMPLE DATA' : r.source}</p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 30-Day Historical Trend Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Historical Price Trend — {commodity} (Last 30 Days, Free Tier Max)
            </h2>
            <p className="text-[11px] text-slate-500">
              Displays live historical aggregates when available from `/prices/history` (in ₹/{unit}).
            </p>
          </div>
        </div>

        {historyLoading ? (
          <div className="h-56 rounded-xl bg-slate-100 animate-pulse" />
        ) : chartPoints.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
            No historical records returned by MandiBhavAajKa for "{commodity}" in the last 30 days ({historyData?.meta?.from} to {historyData?.meta?.to}).
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="modal" name={`Modal (₹/${unit})`} stroke="#14532d" strokeWidth={2.5} />
                <Line type="monotone" dataKey="min" name={`Min (₹/${unit})`} stroke="#16a34a" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="max" name={`Max (₹/${unit})`} stroke="#d97706" strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPricingManagement() {
  const [products, setProducts] = useState([]);
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/products').then(setProducts);
  }, []);

  const updateRow = (id, field, value) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const handleSaveAll = async () => {
    try {
      await api.put(
        '/pricing/products',
        products.map((p) => ({
          product_id: p.id,
          selling_price: Number(p.selling_price),
          farmer_purchase_price: Number(p.farmer_purchase_price),
          grade_a_price: Number(p.grade_a_price),
          grade_b_price: Number(p.grade_b_price),
          is_available: p.is_available,
        }))
      );
      addToast('Pricing updated across all products');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Pricing Management</h1>
          <p className="text-xs text-slate-600">Control farmer purchase prices, Grade A/B rates, and customer selling prices independently of mandi rates.</p>
        </div>
        <button type="button" onClick={handleSaveAll} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800">
          <Save className="h-4 w-4" /> Save All Prices
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="fth-table-wrapper">
          <table className="text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Sample Benchmark</th>
                <th className="px-4 py-3">Farmer Base (₹)</th>
                <th className="px-4 py-3">Grade A (₹)</th>
                <th className="px-4 py-3">Grade B (₹)</th>
                <th className="px-4 py-3">Selling Price (₹)</th>
                <th className="px-4 py-3">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-bold text-slate-900">{p.name}</td>
                  <td className="px-4 py-2.5 text-slate-500">₹{p.mandi_benchmark_price}</td>
                  <td className="px-4 py-2.5"><input type="number" step="0.5" value={p.farmer_purchase_price} onChange={(e) => updateRow(p.id, 'farmer_purchase_price', e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1" /></td>
                  <td className="px-4 py-2.5"><input type="number" step="0.5" value={p.grade_a_price} onChange={(e) => updateRow(p.id, 'grade_a_price', e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1" /></td>
                  <td className="px-4 py-2.5"><input type="number" step="0.5" value={p.grade_b_price} onChange={(e) => updateRow(p.id, 'grade_b_price', e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-1" /></td>
                  <td className="px-4 py-2.5"><input type="number" step="0.5" value={p.selling_price} onChange={(e) => updateRow(p.id, 'selling_price', e.target.value)} className="w-20 rounded-lg border border-emerald-500 font-bold px-2 py-1" /></td>
                  <td className="px-4 py-2.5"><input type="checkbox" checked={p.is_available} onChange={(e) => updateRow(p.id, 'is_available', e.target.checked)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminSettings() {
  const [settings, setSettings] = useState({
    min_order_amount: '150',
    default_delivery_charge: '30',
    free_delivery_threshold: '500',
  });
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/pricing/settings').then((res) => {
      setSettings({
        min_order_amount: res.min_order_amount?.value || '150',
        default_delivery_charge: res.default_delivery_charge?.value || '30',
        free_delivery_threshold: res.free_delivery_threshold?.value || '500',
      });
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await Promise.all([
        api.put('/pricing/settings', { key: 'min_order_amount', value: String(settings.min_order_amount) }),
        api.put('/pricing/settings', { key: 'default_delivery_charge', value: String(settings.default_delivery_charge) }),
        api.put('/pricing/settings', { key: 'free_delivery_threshold', value: String(settings.free_delivery_threshold) }),
      ]);
      addToast('Platform settings saved');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="text-2xl font-extrabold text-slate-900">Platform Settings</h1>
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Customer Order Amount (₹)</label>
          <input type="number" value={settings.min_order_amount} onChange={(e) => setSettings({ ...settings, min_order_amount: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Standard Delivery Charge (₹)</label>
          <input type="number" value={settings.default_delivery_charge} onChange={(e) => setSettings({ ...settings, default_delivery_charge: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Free Delivery Threshold (₹)</label>
          <input type="number" value={settings.free_delivery_threshold} onChange={(e) => setSettings({ ...settings, free_delivery_threshold: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-bold text-white">Save Settings</button>
      </form>
    </div>
  );
}
