import { useEffect, useState } from 'react';
import { User, MapPin, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    shop_name: user?.shop_name || '',
    gst_number: user?.gst_number || '',
  });
  const [addresses, setAddresses] = useState([]);
  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    full_name: user?.name || '',
    phone: user?.phone || '',
    address_line: '',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226010',
    is_default: true,
  });

  const loadAddresses = () => api.get('/users/addresses').then(setAddresses).catch(() => {});

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.patch('/users/me', profile);
      await refreshUser();
      addToast('Profile updated');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/addresses', newAddr);
      addToast('Address saved');
      setNewAddr({ ...newAddr, address_line: '' });
      loadAddresses();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteAddress = async (id) => {
    await api.delete(`/users/addresses/${id}`);
    addToast('Address removed');
    loadAddresses();
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <h1 className="text-3xl font-extrabold text-slate-900">Account & Addresses</h1>

      <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <User className="h-5 w-5 text-emerald-700" /> Profile Details ({user?.role})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              required
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {user?.role === 'b2b_shop' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
                <input
                  value={profile.shop_name}
                  onChange={(e) => setProfile({ ...profile, shop_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GST Number</label>
                <input
                  value={profile.gst_number}
                  onChange={(e) => setProfile({ ...profile, gst_number: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}
        </div>
        <button type="submit" className="rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
          Save Profile
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <MapPin className="h-5 w-5 text-emerald-700" /> Saved Delivery Addresses
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex justify-between items-start">
              <div className="text-sm">
                <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900 mb-1">
                  {a.label} {a.is_default && '• Default'}
                </span>
                <p className="font-bold text-slate-900">{a.full_name}</p>
                <p className="text-slate-600">{a.address_line}</p>
                <p className="text-slate-600">{a.city}, {a.state} - {a.pincode}</p>
                <p className="text-xs text-slate-500 mt-1">Phone: {a.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteAddress(a.id)}
                aria-label="Delete address"
                className="text-slate-400 hover:text-red-600 p-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddAddress} className="border-t border-slate-100 pt-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Plus className="h-4 w-4" /> Add New Address
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              placeholder="Label (Home / Shop)"
              required
              value={newAddr.label}
              onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Recipient Name"
              required
              value={newAddr.full_name}
              onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Phone"
              required
              value={newAddr.phone}
              onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              placeholder="Full Street Address"
              required
              value={newAddr.address_line}
              onChange={(e) => setNewAddr({ ...newAddr, address_line: e.target.value })}
              className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Pincode"
              required
              value={newAddr.pincode}
              onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900">
            Save Address
          </button>
        </form>
      </div>
    </div>
  );
}
