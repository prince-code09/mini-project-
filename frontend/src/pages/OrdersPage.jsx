import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, CheckCircle2, XCircle, Truck, CreditCard, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { OrderListSkeleton, useDelayedLoading } from '../components/Skeleton';
import { useSeo } from '../hooks/useSeo';

function getOrderStatusDisplay(order) {
  if (order.status === 'Cancelled') return { label: 'Cancelled', cls: 'bg-red-100 text-red-800' };
  if (order.status === 'Delivered') return { label: 'Delivered', cls: 'bg-emerald-100 text-emerald-900' };
  if (order.status === 'Out for Delivery') return { label: 'Out for Delivery', cls: 'bg-sky-100 text-sky-900' };
  if (order.status === 'Processing') return { label: 'Processing', cls: 'bg-indigo-100 text-indigo-900' };
  if (order.status === 'Confirmed' && order.payment_status === 'Succeeded') {
    return { label: 'Payment Confirmed', cls: 'bg-emerald-100 text-emerald-900' };
  }
  if (order.payment_status === 'Pending' && order.payments?.length > 0) {
    return { label: 'Pending Verification', cls: 'bg-amber-100 text-amber-900' };
  }
  return { label: order.status || 'Pending Payment', cls: 'bg-amber-100 text-amber-900' };
}

export default function OrdersPage() {
  useSeo({
    title: 'My Orders — Farm to Home',
    description: 'View your Farm to Home order history and payment records.',
    noindex: true,
  });

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const { addToast } = useToast();

  const loadOrders = () => {
    setLoading(true);
    api
      .get('/orders/my')
      .then(setOrders)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleCancel = async (orderId) => {
    if (!confirm('Cancel this order and release reserved stock?')) return;
    try {
      await api.post(`/orders/${orderId}/cancel`, {});
      addToast('Order cancelled');
      loadOrders();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleRemoveFromHistory = async (orderId) => {
    if (!confirm('Remove this order from your visible order history?')) return;
    try {
      await api.delete(`/orders/${orderId}/history`);
      addToast('Order removed from your history');
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-slate-900 mb-2">My Orders</h1>
      <p className="text-sm text-slate-600 mb-6">
        Review your order history, applied discounts, and payment status.
      </p>

      {loading ? (
        showSkeleton ? <OrderListSkeleton count={2} /> : <div className="min-h-[30vh]" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <Package className="mx-auto h-10 w-10 text-slate-400" />
          <p className="text-lg font-bold text-slate-800">You haven&apos;t placed any orders yet.</p>
          <p className="text-sm text-slate-500">Explore fresh vegetables, grains, and pulses to place your first order.</p>
          <Link
            to="/shop"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 transition"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const latestPayment = order.payments?.[order.payments.length - 1];
            const statusInfo = getOrderStatusDisplay(order);
            const canCancel = !['Delivered', 'Cancelled'].includes(order.status);
            const canRemoveHistory = ['Delivered', 'Cancelled'].includes(order.status);

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">{order.order_number}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusInfo.cls}`}>
                        {statusInfo.label}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        Payment: {order.payment_status === 'Pending' ? 'Pending Verification' : order.payment_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Placed on {new Date(order.created_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-extrabold text-emerald-950">
                      ₹{order.total_amount.toFixed(2)}
                    </p>
                    {order.discount_amount > 0 && (
                      <p className="text-xs text-emerald-700 font-semibold">
                        Saved ₹{order.discount_amount.toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2"
                    >
                      <span>
                        <strong>{item.product_name}</strong> × {item.quantity_kg} kg
                        {item.discount_percent > 0 && (
                          <span className="ml-1.5 text-xs text-emerald-700 font-semibold">
                            (-{item.discount_percent}%)
                          </span>
                        )}
                      </span>
                      <span className="font-semibold">₹{item.line_total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-slate-700">
                    <Truck className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span>
                      <strong>{order.delivery_option.replace(' (Demo)', '')}</strong>
                    </span>
                  </div>
                  {latestPayment && (
                    <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-slate-700">
                      <CreditCard className="h-4 w-4 text-emerald-700 shrink-0" />
                      <span>
                        {latestPayment.payment_method.replace(' (Demo)', '')} • Ref: <code className="font-mono">{latestPayment.transaction_ref}</code>
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => handleCancel(order.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel Order
                    </button>
                  )}
                  {canRemoveHistory && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFromHistory(order.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove from History
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
