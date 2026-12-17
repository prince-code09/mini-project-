import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, ArrowRightLeft } from 'lucide-react';
import { api, resolveImageUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/Modal';

export function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const { addToast } = useToast();

  const emptyForm = {
    category_id: '',
    name: '',
    description: '',
    image_url: '/images/products/tomato.jpg',
    unit: 'kg',
    selling_price: 30,
    mandi_benchmark_price: 25,
    farmer_purchase_price: 20,
    is_available: true,
    is_featured: false,
    initial_stock: 50,
    warehouse_id: '',
  };
  const [form, setForm] = useState(emptyForm);

  const load = () => {
    Promise.all([api.get('/products'), api.get('/categories?include_inactive=true'), api.get('/warehouses')]).then(
      ([p, c, w]) => {
        setProducts(p);
        setCategories(c);
        setWarehouses(w);
      }
    );
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setPreviewUrl('');
    setForm({
      ...emptyForm,
      category_id: categories[0]?.id || '',
      warehouse_id: warehouses[0]?.id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setPreviewUrl('');
    setForm({
      category_id: p.category_id,
      name: p.name,
      description: p.description || '',
      image_url: p.image_url,
      unit: p.unit,
      selling_price: p.selling_price,
      mandi_benchmark_price: p.mandi_benchmark_price,
      farmer_purchase_price: p.farmer_purchase_price,
      is_available: p.is_available,
      is_featured: p.is_featured,
      initial_stock: p.total_available_stock,
      warehouse_id: p.primary_warehouse_id || warehouses[0]?.id || '',
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);
    setUploadingImage(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/products/upload-image', fd);
      setForm((f) => ({ ...f, image_url: res.image_url }));
      setPreviewUrl('');
      addToast('Image uploaded');
    } catch (err) {
      setPreviewUrl('');
      addToast(err.message, 'error');
    } finally {
      URL.revokeObjectURL(localPreview);
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        category_id: Number(form.category_id),
        selling_price: Number(form.selling_price),
        mandi_benchmark_price: Number(form.mandi_benchmark_price),
        farmer_purchase_price: Number(form.farmer_purchase_price),
        initial_stock: Number(form.initial_stock),
        warehouse_id: form.warehouse_id ? Number(form.warehouse_id) : null,
      };
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        addToast('Product updated');
      } else {
        await api.post('/products', payload);
        addToast('Product created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete product "${name}"?`)) return;
    try {
      await api.delete(`/products/${id}`);
      addToast('Product deleted');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Products</h1>
          <p className="text-xs text-slate-600">Changes persist in MySQL and reflect immediately in the storefront.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="fth-table-wrapper">
          <table className="text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Selling Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900 flex items-center gap-3">
                    <img src={resolveImageUrl(p.image_url)} alt={p.name} className="h-10 w-10 rounded-lg object-cover bg-slate-100" />
                    <div>
                      <p>{p.name}</p>
                      {p.is_featured && <span className="text-[10px] font-bold text-emerald-700">Featured</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.category_name}</td>
                  <td className="px-4 py-3 font-bold text-emerald-900">₹{p.selling_price}/{p.unit}</td>
                  <td className="px-4 py-3">{p.total_available_stock} {p.unit}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${p.is_available ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'}`}>
                      {p.is_available ? 'Available' : 'Hidden'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button type="button" onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" aria-label={`Edit ${p.name}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(p.id, p.name)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" aria-label={`Delete ${p.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.name}` : 'Add New Product'} maxWidth="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹)</label>
              <input type="number" step="0.5" required value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mandi Benchmark (₹)</label>
              <input type="number" step="0.5" value={form.mandi_benchmark_price} onChange={(e) => setForm({ ...form, mandi_benchmark_price: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Farmer Rate (₹)</label>
              <input type="number" step="0.5" value={form.farmer_purchase_price} onChange={(e) => setForm({ ...form, farmer_purchase_price: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          {!editing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Stock (kg)</label>
                <input type="number" min="0" value={form.initial_stock} onChange={(e) => setForm({ ...form, initial_stock: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse</label>
                <select value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Image URL or Upload</label>
            <div className="flex items-center gap-3">
              <img
                src={resolveImageUrl(previewUrl || form.image_url)}
                alt="Product preview"
                className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-slate-100 object-cover"
              />
              <div className="flex flex-1 gap-2">
                <input required value={form.image_url} onChange={(e) => { setPreviewUrl(''); setForm({ ...form, image_url: e.target.value }); }} className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-slate-100">
                  <Upload className="h-4 w-4" /> {uploadingImage ? 'Uploading...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} />
              Available in Storefront
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              Featured Product
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="submit" disabled={uploadingImage} className="rounded-xl bg-emerald-900 px-5 py-2 text-sm font-bold text-white disabled:opacity-60">
              {uploadingImage ? 'Uploading Image...' : 'Save Product'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const { addToast } = useToast();

  const load = () => api.get('/categories?include_inactive=true').then(setCategories);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/categories', { name, description });
      setName('');
      setDescription('');
      addToast('Category created');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Categories</h1>
      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold mb-1">Category Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="flex-[2] min-w-[240px]">
          <label className="block text-xs font-semibold mb-1">Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-emerald-900 px-5 py-2 text-sm font-bold text-white">Add Category</button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {categories.map((c) => (
          <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex justify-between items-center">
            <div>
              <h3 className="font-bold text-slate-900">{c.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{c.description}</p>
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">{c.slug}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminWarehouses() {
  const [warehouses, setWarehouses] = useState([]);
  const [form, setForm] = useState({ name: '', code: '', city: 'Lucknow', address: '', pincode: '' });
  const { addToast } = useToast();

  const load = () => api.get('/warehouses').then(setWarehouses);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/warehouses', form);
      setForm({ name: '', code: '', city: 'Lucknow', address: '', pincode: '' });
      addToast('Warehouse created');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Warehouses</h1>
      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <input required placeholder="Warehouse Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="Code (e.g. LKO-EAST)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required placeholder="Address & Pincode" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value, pincode: '226010' })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-emerald-900 px-4 py-2 text-sm font-bold text-white">Add Hub</button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {warehouses.map((w) => (
          <div key={w.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">{w.name}</h3>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{w.code}</span>
            </div>
            <p className="text-sm text-slate-600 mt-1">{w.address}</p>
            <p className="text-xs text-slate-500 mt-1">{w.city}, {w.state} - {w.pincode}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminInventory() {
  const [inventory, setInventory] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [adjust, setAdjust] = useState({ product_id: '', warehouse_id: '', adjustment: 20 });
  const [transfer, setTransfer] = useState({ product_id: '', from_warehouse_id: '', to_warehouse_id: '', quantity: 10, notes: '' });
  const { addToast } = useToast();

  const load = () => {
    Promise.all([
      api.get('/inventory'),
      api.get('/inventory/transfers'),
      api.get('/products'),
      api.get('/warehouses'),
    ]).then(([inv, tr, pr, wh]) => {
      setInventory(inv);
      setTransfers(tr);
      setProducts(pr);
      setWarehouses(wh);
      if (pr[0] && wh[0]) {
        setAdjust((a) => ({ ...a, product_id: a.product_id || pr[0].id, warehouse_id: a.warehouse_id || wh[0].id }));
        setTransfer((t) => ({
          ...t,
          product_id: t.product_id || pr[0].id,
          from_warehouse_id: t.from_warehouse_id || wh[0]?.id,
          to_warehouse_id: t.to_warehouse_id || wh[1]?.id || wh[0]?.id,
        }));
      }
    });
  };

  useEffect(() => { load(); }, []);

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/adjust', {
        product_id: Number(adjust.product_id),
        warehouse_id: Number(adjust.warehouse_id),
        adjustment: Number(adjust.adjustment),
      });
      addToast('Inventory adjusted');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/transfers', {
        product_id: Number(transfer.product_id),
        from_warehouse_id: Number(transfer.from_warehouse_id),
        to_warehouse_id: Number(transfer.to_warehouse_id),
        quantity: Number(transfer.quantity),
        notes: transfer.notes,
      });
      addToast('Stock transferred between warehouses');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Inventory & Stock Transfers</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleAdjust} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Quick Stock Adjustment</h2>
          <div className="grid grid-cols-3 gap-2">
            <select value={adjust.product_id} onChange={(e) => setAdjust({ ...adjust, product_id: e.target.value })} className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={adjust.warehouse_id} onChange={(e) => setAdjust({ ...adjust, warehouse_id: e.target.value })} className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}
            </select>
            <input type="number" step="1" value={adjust.adjustment} onChange={(e) => setAdjust({ ...adjust, adjustment: e.target.value })} className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white">Apply Adjustment</button>
        </form>

        <form onSubmit={handleTransfer} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <ArrowRightLeft className="h-4 w-4 text-emerald-700" /> Inter-Warehouse Stock Transfer
          </h2>
          <div className="grid grid-cols-4 gap-2">
            <select value={transfer.product_id} onChange={(e) => setTransfer({ ...transfer, product_id: e.target.value })} className="rounded-xl border border-slate-300 px-2 py-2 text-xs">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={transfer.from_warehouse_id} onChange={(e) => setTransfer({ ...transfer, from_warehouse_id: e.target.value })} className="rounded-xl border border-slate-300 px-2 py-2 text-xs">
              {warehouses.map((w) => <option key={w.id} value={w.id}>From: {w.code}</option>)}
            </select>
            <select value={transfer.to_warehouse_id} onChange={(e) => setTransfer({ ...transfer, to_warehouse_id: e.target.value })} className="rounded-xl border border-slate-300 px-2 py-2 text-xs">
              {warehouses.map((w) => <option key={w.id} value={w.id}>To: {w.code}</option>)}
            </select>
            <input type="number" min="1" value={transfer.quantity} onChange={(e) => setTransfer({ ...transfer, quantity: e.target.value })} className="rounded-xl border border-slate-300 px-2 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">Transfer Stock</button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="fth-table-wrapper">
          <table className="text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Sold</th>
                <th className="px-4 py-3">Reserved</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{row.product_name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{row.warehouse_name} ({row.warehouse_code})</td>
                  <td className="px-4 py-2.5">{row.stock_received} {row.unit}</td>
                  <td className="px-4 py-2.5">{row.stock_sold} {row.unit}</td>
                  <td className="px-4 py-2.5 text-amber-700 font-semibold">{row.stock_reserved} {row.unit}</td>
                  <td className="px-4 py-2.5 font-bold text-emerald-900">{row.available_stock} {row.unit}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2.5 py-0.5 font-bold ${row.status === 'Out of Stock' ? 'bg-red-100 text-red-800' : row.status === 'Low Stock' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {transfers.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Recent Inter-Warehouse Transfers</h2>
          <div className="space-y-2 text-xs">
            {transfers.slice(0, 5).map((t) => (
              <div key={t.id} className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                <span><strong>{t.product_name}</strong> ({t.quantity} kg): {t.from_warehouse_name} → {t.to_warehouse_name}</span>
                <span className="text-slate-500">{new Date(t.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
