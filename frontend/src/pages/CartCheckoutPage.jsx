import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  QrCode,
  Landmark,
  Truck,
  Info,
  Tag,
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSeo } from '../hooks/useSeo';
import Modal from '../components/Modal';

const PAYMENT_METHODS = [
  { id: 'UPI QR (Demo)', label: 'UPI QR Payment', icon: QrCode },
  { id: 'Debit Card (Demo)', label: 'Debit Card', icon: CreditCard },
  { id: 'Credit Card (Demo)', label: 'Credit Card', icon: CreditCard },
  { id: 'Net Banking (Demo)', label: 'Net Banking', icon: Landmark },
];

const SAMPLE_BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Punjab National Bank',
];

export default function CartCheckoutPage() {
  useSeo({
    title: 'Cart & Demo Checkout — Farm to Home',
    description: 'Review cart items, automatic bulk discounts, delivery preferences, and simulated payment.',
    noindex: true,
  });

  const { items, updateQuantity, removeItem, clearCart, selectedCoupon, setSelectedCoupon } = useCart();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [deliveryOption, setDeliveryOption] = useState('Standard Delivery (Demo)');
  const [deliverySettings, setDeliverySettings] = useState(null);
  const [couponInput, setCouponInput] = useState('');

  const [address, setAddress] = useState({
    full_name: user?.name || '',
    phone: user?.phone || '',
    address_line: '',
    landmark: '',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226010',
  });

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState('UPI QR (Demo)');
  const [qrAvailable, setQrAvailable] = useState(true);
  const [demoCard, setDemoCard] = useState({ name: 'Demo User', number: '4111 1111 1111 1111', expiry: '12/28', cvv: '123' });
  const [selectedBank, setSelectedBank] = useState(SAMPLE_BANKS[0]);
  const [processing, setProcessing] = useState(false);
  const [paymentResult, setPaymentResult] = useState(null);

  useEffect(() => {
    api.get('/delivery/settings').then(setDeliverySettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (searchParams.get('checkout') === '1' && items.length > 0) {
      const el = document.getElementById('checkout-form');
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [searchParams, items.length]);

  useEffect(() => {
    if (user) {
      setAddress((prev) => ({
        ...prev,
        full_name: prev.full_name || user.name || '',
        phone: prev.phone || user.phone || '',
      }));
      api
        .get('/users/addresses')
        .then((addrs) => {
          setSavedAddresses(addrs);
          const def = addrs.find((a) => a.is_default) || addrs[0];
          if (def) {
            setAddress({
              full_name: def.full_name,
              phone: def.phone,
              address_line: def.address_line,
              landmark: def.landmark || '',
              city: def.city,
              state: def.state,
              pincode: def.pincode,
            });
          }
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }
    if (!user) {
      const sub = items.reduce((s, i) => s + i.selling_price * i.quantity_kg, 0);
      const disc = items.reduce((s, i) => {
        const g = i.selling_price * i.quantity_kg;
        const pct = i.quantity_kg >= 50 ? 12 : i.quantity_kg >= 30 ? 8 : i.quantity_kg >= 20 ? 5 : 0;
        return s + (g * pct) / 100;
      }, 0);
      const net = sub - disc;
      const del = deliveryOption === 'Warehouse Pickup' ? 0 : net >= 500 ? 0 : 30;
      setQuote({
        subtotal: sub,
        discount_amount: disc,
        net_subtotal: net,
        delivery_charge: del,
        min_order_amount: 150,
        meets_minimum: net >= 150,
        total_amount: net + del,
        items: items.map((i) => {
          const g = i.selling_price * i.quantity_kg;
          const pct = i.quantity_kg >= 50 ? 12 : i.quantity_kg >= 30 ? 8 : i.quantity_kg >= 20 ? 5 : 0;
          return {
            ...i,
            unit_price: i.selling_price,
            discount_percent: pct,
            discount_amount: (g * pct) / 100,
            line_total: g - (g * pct) / 100,
          };
        }),
      });
      return;
    }

    setQuoteError('');
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .post('/orders/quote', {
          items: items.map((i) => ({ product_id: i.product_id, quantity_kg: i.quantity_kg })),
          city: address.city,
          delivery_option: deliveryOption,
          coupon_code: selectedCoupon || null,
        })
        .then((q) => {
          if (!cancelled) setQuote(q);
        })
        .catch((err) => {
          if (!cancelled) {
            setQuoteError(err.message);
            if (selectedCoupon && selectedCoupon !== 'NONE') {
              setSelectedCoupon('');
            }
          }
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [items, user, address.city, deliveryOption, selectedCoupon]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Please sign in to place an order', 'info');
      navigate('/login');
      return;
    }
    setProcessing(true);
    try {
      const order = await api.post('/orders', {
        items: items.map((i) => ({ product_id: i.product_id, quantity_kg: i.quantity_kg })),
        delivery_address: address,
        delivery_option: deliveryOption,
        coupon_code: selectedCoupon || null,
      });
      setCreatedOrder(order);
      setPaymentResult(null);
      setQrAvailable(true);
      setPaymentModalOpen(true);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmitPayment = async () => {
    if (!createdOrder) return;
    setProcessing(true);
    try {
      const res = await api.post('/payments/submit', {
        order_id: createdOrder.id,
        outcome: 'pending',
        payment_method: selectedMethod,
      });
      setPaymentResult(res);
      clearCart();
      addToast('Payment submitted. Verification Pending.');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  if (items.length === 0 && !paymentModalOpen) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800 mb-4">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Your Cart is Empty</h1>
        <p className="mt-2 text-sm text-slate-600">
          Add fresh vegetables, grains, or pulses from our marketplace. Orders of 20 kg+ automatically unlock bulk discounts!
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-800 transition"
        >
          Browse Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-slate-900 mb-6">Shopping Cart & Checkout</h1>

      {quoteError && (
        <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {quoteError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Cart Items, Delivery Option & Address */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Cart Items ({items.length})</h2>
            <div className="divide-y divide-slate-100">
              {(quote?.items || items).map((item) => {
                const cartItem = items.find((i) => i.product_id === item.product_id) || item;
                return (
                  <div key={item.product_id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={cartItem.image_url}
                        alt={cartItem.name || item.product_name}
                        width="64"
                        height="64"
                        className="h-16 w-16 rounded-xl object-cover bg-slate-100"
                      />
                      <div>
                        <h3 className="font-bold text-slate-900">{item.product_name || cartItem.name}</h3>
                        <p className="text-xs text-slate-500">
                          ₹{item.unit_price || cartItem.selling_price} / {cartItem.unit || 'kg'}
                        </p>
                        {item.discount_percent > 0 && (
                          <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                            {item.discount_percent}% Bulk Discount Applied (-₹{item.discount_amount.toFixed(2)})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product_id, cartItem.quantity_kg - 1)}
                          aria-label="Decrease quantity"
                          className="p-2 text-slate-600 hover:text-emerald-900"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={cartItem.quantity_kg}
                          onChange={(e) => updateQuantity(item.product_id, Number(e.target.value) || 1)}
                          aria-label="Quantity in kg"
                          className="w-14 bg-transparent text-center text-sm font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product_id, cartItem.quantity_kg + 1)}
                          aria-label="Increase quantity"
                          className="p-2 text-slate-600 hover:text-emerald-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right min-w-[80px]">
                        <p className="font-bold text-slate-900">
                          ₹{(item.line_total ?? cartItem.selling_price * cartItem.quantity_kg).toFixed(2)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.product_id)}
                        aria-label="Remove item"
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Delivery Option */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-5 w-5 text-emerald-700" /> Delivery Option
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'Standard Delivery (Demo)',
                  title: 'Standard Delivery',
                  desc: 'Doorstep delivery option (charges calculated below).',
                },
                {
                  id: 'Warehouse Pickup',
                  title: 'Warehouse Pickup (₹0)',
                  desc: 'Self-collect from nearest Lucknow hub (Gomti Nagar / Alambagh).',
                },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`rounded-xl border p-4 cursor-pointer transition ${
                    deliveryOption === opt.id
                      ? 'border-emerald-800 bg-emerald-50/70'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="delivery_option"
                      value={opt.id}
                      checked={deliveryOption === opt.id}
                      onChange={(e) => setDeliveryOption(e.target.value)}
                    />
                    <span className="text-sm font-bold text-slate-900">{opt.title}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{opt.desc}</p>
                </label>
              ))}
            </div>
          </div>

          {/* Delivery Address Form */}
          <form id="checkout-form" onSubmit={handleCheckout} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-emerald-700" /> Delivery Address
              </h2>
              {savedAddresses.length > 0 && (
                <select
                  aria-label="Select saved address"
                  onChange={(e) => {
                    const found = savedAddresses.find((a) => String(a.id) === e.target.value);
                    if (found) {
                      setAddress({
                        full_name: found.full_name,
                        phone: found.phone,
                        address_line: found.address_line,
                        landmark: found.landmark || '',
                        city: found.city,
                        state: found.state,
                        pincode: found.pincode,
                      });
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="">Saved Addresses</option>
                  {savedAddresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label} — {a.address_line}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="addr-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipient Name
                </label>
                <input
                  id="addr-name"
                  required
                  autoComplete="name"
                  value={address.full_name}
                  onChange={(e) => setAddress({ ...address, full_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="addr-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone
                </label>
                <input
                  id="addr-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  value={address.phone}
                  onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="addr-line" className="block text-xs font-semibold text-slate-700 mb-1">
                Street Address / House / Shop No.
              </label>
              <input
                id="addr-line"
                required
                autoComplete="street-address"
                value={address.address_line}
                onChange={(e) => setAddress({ ...address, address_line: e.target.value })}
                placeholder="e.g. 4/112 Vibhuti Khand, Gomti Nagar"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="addr-city" className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input id="addr-city" required value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor="addr-state" className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                <input id="addr-state" required value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor="addr-pin" className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
                <input id="addr-pin" required inputMode="numeric" autoComplete="postal-code" value={address.pincode} onChange={(e) => setAddress({ ...address, pincode: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
          </form>
        </div>

        {/* Right: Coupon Section & Order Summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Eligible Coupons & Bulk Discount Section */}
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Tag className="h-4 w-4 text-emerald-700" /> Coupons & Bulk Discounts
            </h2>

            {user ? (
              <>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code (e.g. BULK30)"
                    aria-label="Coupon code"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!couponInput.trim()) return;
                      setSelectedCoupon(couponInput.trim().toUpperCase());
                    }}
                    className="rounded-xl bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    Apply
                  </button>
                </div>

                {quote?.applied_coupon && (
                  <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs">
                    <span className="font-bold text-emerald-900">
                      Applied: {quote.applied_coupon.coupon_code} (-₹{quote.discount_amount.toFixed(2)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCoupon('NONE');
                        setCouponInput('');
                        addToast('Coupon removed', 'info');
                      }}
                      className="font-bold text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {quote?.eligible_coupons?.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Eligible Coupons for your cart quantities:
                    </p>
                    <div className="space-y-1.5">
                      {quote.eligible_coupons.map((c) => {
                        const isApplied = quote.applied_coupon?.coupon_code === c.coupon_code;
                        return (
                          <div
                            key={c.id}
                            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-mono font-bold text-emerald-900">{c.coupon_code}</span>
                              <span className="text-slate-600 ml-2">
                                {c.discount_type === 'fixed' ? `₹${c.discount_value} Off` : `${c.discount_value}% Off`} (Min {c.min_quantity_kg} kg)
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={isApplied}
                              onClick={() => {
                                setSelectedCoupon(c.coupon_code);
                                setCouponInput(c.coupon_code);
                                addToast(`Applied coupon ${c.coupon_code}`);
                              }}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                isApplied
                                  ? 'bg-emerald-200 text-emerald-950 cursor-default'
                                  : 'bg-emerald-900 text-white hover:bg-emerald-800'
                              }`}
                            >
                              {isApplied ? 'Applied' : 'Apply'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Increase any product quantity to 20 kg, 30 kg, or 50 kg to unlock eligible bulk coupons (5%–12% off).
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500">
                Sign in to apply and validate eligible bulk coupons at checkout.
              </p>
            )}
          </div>

          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>

            {quote && (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Product Subtotal</span>
                  <span className="font-semibold text-slate-900">₹{quote.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Automatic Bulk Discount</span>
                  <span className="font-semibold">- ₹{quote.discount_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Charges ({deliveryOption === 'Warehouse Pickup' ? 'Pickup' : 'Standard'})</span>
                  <span className="font-semibold text-slate-900">
                    {quote.delivery_charge === 0 ? 'FREE' : `₹${quote.delivery_charge.toFixed(2)}`}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-extrabold text-slate-900">
                  <span>Final Payable Amount</span>
                  <span className="text-emerald-900">₹{quote.total_amount.toFixed(2)}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              form="checkout-form"
              disabled={processing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 transition"
            >
              <CreditCard className="h-4 w-4" />
              {processing ? 'Creating Order...' : 'Proceed to Payment'}
            </button>
            <p className="text-[11px] text-center font-medium text-slate-500">
              Payment will be marked as Verification Pending until reviewed by Admin.
            </p>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      <Modal
        open={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false);
          if (paymentResult) navigate('/orders');
        }}
        title="Payment Checkout"
        maxWidth="max-w-xl"
      >
        {createdOrder && (
          <div className="space-y-5">
            <div className="rounded-xl bg-emerald-950 text-white p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Order Payment
                </p>
                <p className="font-bold text-sm">Order: {createdOrder.order_number}</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-emerald-200 block">Payable Amount</span>
                <span className="text-2xl font-extrabold">₹{createdOrder.total_amount.toFixed(2)}</span>
              </div>
            </div>

            {!paymentResult ? (
              <>
                {/* 4 Payment Methods */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMethod(m.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                        selectedMethod === m.id
                          ? 'border-emerald-800 bg-emerald-50 text-emerald-950'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <m.icon className="h-4 w-4" />
                      <span className="text-center leading-tight">{m.label}</span>
                    </button>
                  ))}
                </div>

                {/* Method Specific Panel */}
                {selectedMethod === 'UPI QR (Demo)' && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                      Scan UPI QR to Pay
                    </p>
                    <div className="mx-auto flex h-60 w-60 items-center justify-center rounded-2xl border border-slate-200 bg-white overflow-hidden">
                      {qrAvailable ? (
                        <img
                          src="/images/qr/upi-qr.png"
                          alt="Farm to Home UPI QR Code"
                          onError={() => setQrAvailable(false)}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <div className="p-4 text-center space-y-2">
                          <QrCode className="h-10 w-10 text-slate-400 mx-auto" />
                          <p className="text-xs font-semibold text-slate-700">
                            Place your QR image at <code>public/images/qr/upi-qr.png</code>
                          </p>
                        </div>
                      )}
                    </div>
                    <p className="text-base font-extrabold text-slate-900">
                      Payable: ₹{createdOrder.total_amount.toFixed(2)}
                    </p>
                    <p className="text-xs text-slate-600">
                      Scan the QR code with any UPI app and click &ldquo;I Have Paid&rdquo; below to submit for verification.
                    </p>
                  </div>
                )}

                {(selectedMethod === 'Debit Card (Demo)' || selectedMethod === 'Credit Card (Demo)') && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <p className="text-xs font-bold text-slate-800">{selectedMethod.replace(' (Demo)', '')} Details</p>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Cardholder Name</label>
                      <input value={demoCard.name} onChange={(e) => setDemoCard({ ...demoCard, name: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Card Number</label>
                      <input value={demoCard.number} onChange={(e) => setDemoCard({ ...demoCard, number: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Expiry (MM/YY)</label>
                        <input value={demoCard.expiry} onChange={(e) => setDemoCard({ ...demoCard, expiry: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">CVV</label>
                        <input type="password" maxLength={4} value={demoCard.cvv} onChange={(e) => setDemoCard({ ...demoCard, cvv: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                      </div>
                    </div>
                  </div>
                )}

                {selectedMethod === 'Net Banking (Demo)' && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <p className="text-xs font-bold text-slate-800">Select Your Bank</p>
                    <select
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium"
                    >
                      {SAMPLE_BANKS.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleSubmitPayment}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 py-3 px-4 text-sm font-bold text-white hover:bg-emerald-800 transition"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {processing ? 'Submitting...' : selectedMethod === 'UPI QR (Demo)' ? 'I Have Paid' : `Submit Payment (₹${createdOrder.total_amount.toFixed(2)})`}
                </button>
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <p className="font-bold flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-700" />
                    Payment Verification Pending
                  </p>
                  <p className="text-xs mt-1 font-mono">Reference: {paymentResult.payment.transaction_ref}</p>
                  <p className="mt-1 text-xs">
                    Your payment submission has been recorded. An administrator will verify the transaction and confirm your order.
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentModalOpen(false);
                      navigate('/orders');
                    }}
                    className="rounded-xl bg-emerald-900 px-5 py-2 text-sm font-bold text-white"
                  >
                    View Order History
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
