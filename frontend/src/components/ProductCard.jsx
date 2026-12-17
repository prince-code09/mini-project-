import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Plus, Minus, Tag } from 'lucide-react';
import { useCartActions } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { resolveImageUrl } from '../api/client';

const ProductCard = memo(function ProductCard({ product }) {
  const { addItem } = useCartActions();
  const { addToast } = useToast();
  const [qty, setQty] = useState(1);

  const inStock = product.is_available && product.total_available_stock > 0;
  const isLowStock = inStock && product.total_available_stock <= 25;

  const handleAdd = () => {
    if (!inStock) return;
    addItem(product, qty);
    addToast(`${qty} ${product.unit} ${product.name} added to cart`);
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md hover:border-emerald-300">
      <Link to={`/product/${product.id}/${product.slug}`} className="relative aspect-square overflow-hidden bg-slate-100">
        <img
          src={resolveImageUrl(product.image_url)}
          alt={`${product.name} — ${product.category_name}`}
          width="400"
          height="400"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {!inStock ? (
            <span className="rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white">
              Out of Stock
            </span>
          ) : isLowStock ? (
            <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white">
              Low Stock
            </span>
          ) : null}
        </div>
        {qty >= 20 && (
          <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white shadow">
            <Tag className="h-3 w-3" />
            {qty >= 50 ? '12% Off' : qty >= 30 ? '8% Off' : '5% Off'}
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-2.5 lg:p-4">
        <div className="flex items-start justify-between gap-1.5 lg:gap-2">
          <div className="min-w-0">
            <p className="text-[10px] lg:text-[11px] font-semibold uppercase tracking-wide text-emerald-700 truncate">
              {product.category_name}
            </p>
            <Link
              to={`/product/${product.id}/${product.slug}`}
              className="mt-0.5 block text-sm lg:text-base font-bold text-slate-900 hover:text-emerald-800 line-clamp-1"
            >
              {product.name}
            </Link>
          </div>
          <div className="text-right shrink-0">
            <span className="text-base lg:text-lg font-extrabold text-emerald-950">
              ₹{product.selling_price}
            </span>
            <span className="block text-[10px] lg:text-[11px] text-slate-500">per {product.unit}</span>
          </div>
        </div>

        <div className="mt-2 lg:mt-3 flex flex-wrap items-center justify-between gap-1 text-[11px] lg:text-xs text-slate-500">
          <span>Stock: {product.total_available_stock} {product.unit}</span>
          <span className="text-emerald-700 font-medium">20kg+ Coupon</span>
        </div>

        <div className="mt-2.5 lg:mt-3 flex flex-col lg:flex-row items-stretch lg:items-center gap-2 pt-2.5 lg:pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between lg:justify-start rounded-lg border border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="p-2 text-slate-600 hover:text-emerald-900"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="number"
              min="1"
              max={Math.max(1, product.total_available_stock)}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              aria-label={`Quantity in ${product.unit}`}
              className="w-10 lg:w-12 bg-transparent text-center text-xs lg:text-sm font-semibold text-slate-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              aria-label="Increase quantity"
              className="p-2 text-slate-600 hover:text-emerald-900"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={handleAdd}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-900 px-3 py-2 text-xs lg:text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>{inStock ? 'Add' : 'Sold Out'}</span>
          </button>
        </div>
      </div>
    </div>
  );
});

export default ProductCard;
