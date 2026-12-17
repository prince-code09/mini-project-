import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ShoppingBag, Warehouse, Tag, CheckCircle2 } from 'lucide-react';
import { api, resolveImageUrl } from '../api/client';
import { useCartActions } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { ProductDetailSkeleton, useDelayedLoading } from '../components/Skeleton';
import { useSeo } from '../hooks/useSeo';

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [rules, setRules] = useState([]);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading && !product);
  const { addItem } = useCartActions();
  const { addToast } = useToast();

  useSeo({
    title: product ? `${product.name} (₹${product.selling_price}/${product.unit}) — Farm to Home` : 'Product Details — Farm to Home',
    description: product
      ? `${product.description || product.name} Available at ₹${product.selling_price}/${product.unit} with automatic bulk discounts.`
      : 'View fresh agricultural product details on Farm to Home.',
    canonicalPath: product ? `/product/${product.id}/${product.slug}` : `/product/${id}`,
    ogType: 'product',
    ogImage: product?.image_url || '/images/hero-farm.jpg',
    jsonLd: product
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.description,
          category: product.category_name,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: product.selling_price,
            availability: product.is_available && product.total_available_stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          },
        }
      : null,
  });

  useEffect(() => {
    let cancelled = false;
    if (!product) setLoading(true);
    Promise.all([
      api.getCached(`/products/${id}`),
      api.getCached('/discounts?active_only=true'),
    ])
      .then(([p, d]) => {
        if (cancelled) return;
        setProduct(p);
        setRules(d.filter((r) => !r.product_id || r.product_id === p.id));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading && !product) {
    return showSkeleton ? <ProductDetailSkeleton /> : <div className="min-h-[60vh]" />;
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <p className="text-xl font-bold">Product not found</p>
        <Link to="/shop" className="mt-4 inline-block text-emerald-800 font-semibold">
          ← Back to Marketplace
        </Link>
      </div>
    );
  }

  const applicableRule = rules
    .filter((r) => qty >= r.min_quantity_kg)
    .sort((a, b) => b.discount_percent - a.discount_percent)[0];

  const discPct = applicableRule ? applicableRule.discount_percent : 0;
  const gross = qty * product.selling_price;
  const finalPrice = gross * (1 - discPct / 100);
  const inStock = product.is_available && product.total_available_stock > 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:underline mb-6"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Marketplace
      </Link>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="aspect-square overflow-hidden rounded-2xl bg-slate-100">
          <img
            src={resolveImageUrl(product.image_url)}
            alt={product.name}
            width="600"
            height="600"
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-between space-y-6">
          <div>
            <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              {product.category_name}
            </span>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">{product.name}</h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">{product.description}</p>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-emerald-950">
                ₹{product.selling_price}
              </span>
              <span className="text-sm text-slate-500">per {product.unit}</span>
              {product.mandi_benchmark_price > 0 && (
                <span className="text-xs text-slate-400">
                  (Sample Mandi Benchmark: ₹{product.mandi_benchmark_price}/{product.unit})
                </span>
              )}
            </div>

            {/* Bulk Discount Slabs */}
            {rules.length > 0 && (
              <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5 mb-2">
                  <Tag className="h-3.5 w-3.5" /> Automatic Bulk Quantity Discounts
                </p>
                <div className="flex flex-wrap gap-2">
                  {rules.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setQty(r.min_quantity_kg)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
                        qty >= r.min_quantity_kg
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {r.min_quantity_kg} {product.unit}+ → {r.discount_percent}% Off
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stock Availability (Warehouse IDs kept internal) */}
            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Available Stock: {product.total_available_stock} {product.unit}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div className="flex items-center justify-between">
              <label htmlFor="detail-qty" className="text-sm font-semibold text-slate-700">
                Quantity ({product.unit})
              </label>
              <input
                id="detail-qty"
                type="number"
                min="1"
                max={Math.max(1, product.total_available_stock)}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-center font-bold text-slate-900"
              />
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Estimated Line Total:</span>
              <div className="text-right">
                {discPct > 0 && (
                  <span className="mr-2 text-xs line-through text-slate-400">
                    ₹{gross.toFixed(2)}
                  </span>
                )}
                <span className="text-xl font-extrabold text-emerald-900">
                  ₹{finalPrice.toFixed(2)}
                </span>
                {discPct > 0 && (
                  <span className="block text-xs font-semibold text-emerald-700">
                    Includes {discPct}% bulk discount!
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => {
                addItem(product, qty);
                addToast(`Added ${qty} ${product.unit} of ${product.name} to cart`);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 transition"
            >
              <ShoppingBag className="h-4 w-4" />
              {inStock ? 'Add to Cart' : 'Currently Out of Stock'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
