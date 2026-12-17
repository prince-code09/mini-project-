import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Sprout,
  Truck,
  PhoneCall,
  Warehouse,
  ShoppingBasket,
  Lock,
} from 'lucide-react';
import { api, resolveImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton, useDelayedLoading } from '../components/Skeleton';
import { useSeo } from '../hooks/useSeo';

export default function HomePage() {
  useSeo({
    title: 'Farm to Home — Fresh Vegetables, Wheat & Grains, Pulses & Dals',
    description:
      'Shop farm-fresh vegetables, wheat, rice, and pulses sourced directly from local farmers.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Farm to Home',
      url: typeof window !== 'undefined' ? window.location.origin : '',
      description: 'Direct-from-farmer agricultural marketplace.',
    },
  });

  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  useEffect(() => {
    const reqs = [api.getCached('/categories')];
    if (user) {
      reqs.push(api.getCached('/products?available_only=true'));
    }
    Promise.all(reqs)
      .then(([cats, prods]) => {
        setCategories(cats);
        if (prods) setProducts(prods);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const vegetables = products.filter((p) => p.category_name === 'Fresh Vegetables').slice(0, 8);
  const grains = products.filter((p) => p.category_name === 'Wheat & Grains').slice(0, 4);
  const pulses = products.filter((p) => p.category_name === 'Pulses & Dals').slice(0, 4);

  return (
    <div>
      {/* Hero Banner */}
      <section className="bg-emerald-950 text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-800/80 px-3.5 py-1 text-xs font-semibold text-emerald-100 border border-emerald-700">
              <Sprout className="h-3.5 w-3.5 text-emerald-300" />
              Direct from Lucknow & Barabanki Farms
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl leading-tight">
              Farm-Fresh Harvest, Delivered Straight to Your Home
            </h1>
            <p className="text-base text-emerald-100/90 max-w-xl leading-relaxed">
              Fresh seasonal vegetables, cleaned wheat and rice, and raw pulses sourced directly from local farmers.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              {user ? (
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-emerald-950 shadow-lg hover:bg-emerald-400 transition"
                >
                  Open Marketplace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-emerald-950 shadow-lg hover:bg-emerald-400 transition"
                  >
                    Customer Login to Shop
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 bg-emerald-900/60 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-emerald-800 shadow-2xl aspect-[16/10] bg-emerald-900">
              <img
                src="/images/hero-farm.jpg"
                alt="Freshly harvested vegetables, greens, and golden wheat grains from Indian farms"
                width="1280"
                height="800"
                loading="eager"
                fetchPriority="high"
                decoding="sync"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Authenticated Customer Category Sections */}
      {user ? (
        <div className="space-y-12 py-10">
          {/* Section 1: Fresh Vegetables */}
          <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-2 mb-5 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Fresh Vegetables</h2>
                <p className="text-sm text-slate-600 mt-0.5">Seasonal farm vegetables sorted by grade.</p>
              </div>
              <Link to="/shop?category=fresh-vegetables" className="text-sm font-bold text-emerald-800 hover:underline inline-flex items-center gap-1">
                View All Vegetables <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {showSkeleton ? (
              <ProductGridSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
                {vegetables.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )}
          </section>

          {/* Section 2: Wheat & Grains */}
          <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-2 mb-5 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Wheat & Grains</h2>
                <p className="text-sm text-slate-600 mt-0.5">Cleaned whole wheat and long-grain rice.</p>
              </div>
              <Link to="/shop?category=wheat-and-grains" className="text-sm font-bold text-emerald-800 hover:underline inline-flex items-center gap-1">
                View All Grains <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
              {grains.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>

          {/* Section 3: Pulses & Dals */}
          <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-2 mb-5 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Pulses & Dals</h2>
                <p className="text-sm text-slate-600 mt-0.5">Raw split and whole pulses including Moong, Chana, Toor, Masoor, and Urad Dal.</p>
              </div>
              <Link to="/shop?category=pulses-and-dals" className="text-sm font-bold text-emerald-800 hover:underline inline-flex items-center gap-1">
                View All Pulses <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
              {pulses.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        </div>
      ) : (
        /* Guest Preview: Category Cards Only (No prices, no Add to Cart) */
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Browse by Category</h2>
              <p className="text-sm text-slate-600 mt-1">
                Sign in with your customer account to view live prices and place orders.
              </p>
            </div>
            <Link to="/login?redirect=/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:underline">
              <Lock className="h-4 w-4" /> Sign in to view catalogue
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/login?redirect=${encodeURIComponent(`/shop?category=${cat.slug}`)}`}
                className="group flex items-center gap-4 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md hover:border-emerald-300"
              >
                <img
                  src={resolveImageUrl(cat.image_url || '/images/products/tomato.jpg')}
                  alt={cat.name}
                  width="80"
                  height="80"
                  loading="lazy"
                  className="h-20 w-20 rounded-lg object-cover shrink-0 bg-slate-100"
                />
                <div className="flex-1">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-800">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{cat.description}</p>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    Login to View Products <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Why Choose Farm to Home */}
      <section className="bg-white border-y border-slate-200 mt-6">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Why Choose Farm to Home
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Direct farmer procurement, quality grading, and transparent pricing.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: PhoneCall, title: 'Direct Procurement', desc: 'Sourced directly from local farmers at fair Grade A and Grade B rates.' },
              { icon: Warehouse, title: 'Quality Grading', desc: 'Produce is sorted and graded before being stocked for customer orders.' },
              { icon: ShoppingBasket, title: 'Quantity Coupons', desc: 'Eligible discount coupons apply automatically on 20 kg, 30 kg, and 50 kg orders.' },
              { icon: Truck, title: 'Flexible Checkout', desc: 'Choose Standard Delivery or Warehouse Pickup at checkout.' },
            ].map((step) => (
              <div key={step.title} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-900 text-white mb-3">
                  <step.icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">{step.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
