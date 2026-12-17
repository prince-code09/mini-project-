import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Fuse from 'fuse.js';
import { Search, SlidersHorizontal, Tag } from 'lucide-react';
import { api } from '../api/client';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton, useDelayedLoading } from '../components/Skeleton';
import { useSeo } from '../hooks/useSeo';

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [discountRules, setDiscountRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || '');
  }, [searchParams]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);
  useSeo({
    title: activeCategoryObj
      ? `${activeCategoryObj.name} — Marketplace | Farm to Home`
      : 'Marketplace — Fresh Vegetables, Wheat & Pulses | Farm to Home',
    description: 'Browse Fresh Vegetables, Wheat & Grains, and Pulses & Dals with bulk quantity coupons.',
    noindex: true,
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 120);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    Promise.all([
      api.getCached('/categories'),
      api.getCached('/discounts?active_only=true'),
      api.getCached('/products?available_only=true'),
    ])
      .then(([cats, rules, prods]) => {
        setCategories(cats);
        setDiscountRules(rules);
        setAllProducts(prods);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categoryFiltered = useMemo(() => {
    if (!selectedCategory || !activeCategoryObj) return allProducts;
    return allProducts.filter((p) => p.category_id === activeCategoryObj.id);
  }, [allProducts, selectedCategory, activeCategoryObj]);

  const fuse = useMemo(
    () =>
      new Fuse(categoryFiltered, {
        keys: [
          { name: 'name', weight: 0.75 },
          { name: 'category_name', weight: 0.25 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
        minMatchCharLength: 2,
      }),
    [categoryFiltered]
  );

  const products = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let filtered = categoryFiltered;
    if (q.length === 1) {
      filtered = categoryFiltered.filter((p) => p.name.toLowerCase().includes(q));
    } else if (q.length >= 2) {
      filtered = fuse.search(q).map((r) => r.item);
    }

    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => a.selling_price - b.selling_price);
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort((a, b) => b.selling_price - a.selling_price);
    }
    if (sortBy === 'name') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return filtered;
  }, [categoryFiltered, fuse, debouncedSearch, sortBy]);

  const handleCategoryChange = (slug) => {
    setSelectedCategory(slug);
    if (slug) setSearchParams({ category: slug });
    else setSearchParams({});
  };

  const showGrouped = !selectedCategory && !debouncedSearch.trim() && sortBy === 'featured';
  const groupedSections = [
    { name: 'Fresh Vegetables', items: products.filter((p) => p.category_name === 'Fresh Vegetables') },
    { name: 'Wheat & Grains', items: products.filter((p) => p.category_name === 'Wheat & Grains') },
    { name: 'Pulses & Dals', items: products.filter((p) => p.category_name === 'Pulses & Dals') },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Marketplace</h1>
          <p className="text-sm text-slate-600 mt-1">
            Fresh Vegetables, Wheat & Grains, and Pulses & Dals.
          </p>
        </div>

        {discountRules.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {discountRules.slice(0, 3).map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-900"
              >
                <Tag className="h-3 w-3 text-emerald-700" />
                {r.coupon_code}: {r.min_quantity_kg}kg+ ({r.discount_percent}% Off)
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Filters Bar */}
      <search className="mb-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tomatoes, wheat, rice, toor dal..."
              aria-label="Search products"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCategoryChange('')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                selectedCategory === '' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCategoryChange(c.slug)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  selectedCategory === c.slug ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
            >
              <option value="featured">Grouped / Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>
      </search>

      {showSkeleton ? (
        <ProductGridSkeleton count={8} />
      ) : loading && products.length === 0 ? null : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-lg font-bold text-slate-800">No products found</p>
          <p className="text-sm text-slate-500 mt-1">Try clearing your search or selecting another category.</p>
        </div>
      ) : showGrouped ? (
        <div className="space-y-12">
          {groupedSections.map(
            (sec) =>
              sec.items.length > 0 && (
                <section key={sec.name}>
                  <h2 className="text-xl font-extrabold text-slate-900 mb-4 pb-2 border-b border-slate-200">
                    {sec.name} ({sec.items.length})
                  </h2>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
                    {sec.items.map((p) => <ProductCard key={p.id} product={p} />)}
                  </div>
                </section>
              )
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
