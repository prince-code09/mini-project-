import { Link } from 'react-router-dom';
import { Sprout, Phone, Mail, MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-emerald-950 text-emerald-100 mt-16">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Sprout className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-lg font-bold text-white">Farm to Home</span>
            </div>
            <p className="text-sm text-emerald-200/80 leading-relaxed">
              Fresh vegetables, wheat, grains, and pulses sourced directly from local farmers and delivered straight to your home.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-3">
              Categories
            </h3>
            <ul className="space-y-2 text-sm text-emerald-200/80">
              <li><Link to="/shop" className="hover:text-white transition">Marketplace</Link></li>
              <li><Link to="/shop?category=fresh-vegetables" className="hover:text-white transition">Fresh Vegetables</Link></li>
              <li><Link to="/shop?category=wheat-and-grains" className="hover:text-white transition">Wheat & Grains</Link></li>
              <li><Link to="/shop?category=pulses-and-dals" className="hover:text-white transition">Pulses & Dals</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-3">
              Customer Account
            </h3>
            <ul className="space-y-2 text-sm text-emerald-200/80">
              <li><Link to="/login" className="hover:text-white transition">Customer Login</Link></li>
              <li><Link to="/register" className="hover:text-white transition">Create Account</Link></li>
              <li><Link to="/orders" className="hover:text-white transition">My Orders</Link></li>
              <li><Link to="/profile" className="hover:text-white transition">Profile & Addresses</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-3">
              Contact
            </h3>
            <ul className="space-y-2.5 text-sm text-emerald-200/80">
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Lucknow, Uttar Pradesh</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>+91 98765 43210</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>support@farmtohome.in</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-emerald-900 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-300/70">
          <p>© {new Date().getFullYear()} Farm to Home — Fresh Agricultural Marketplace.</p>
          <p>Fresh Vegetables • Wheat & Grains • Pulses & Dals</p>
        </div>
      </div>
    </footer>
  );
}
