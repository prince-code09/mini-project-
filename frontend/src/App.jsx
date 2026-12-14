import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import MiniCartDrawer from './components/MiniCartDrawer';
import MobileBottomCartBar from './components/MobileBottomCartBar';

import HomePage from './pages/HomePage';

const ShopPage = lazy(() => import('./pages/ShopPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const CartCheckoutPage = lazy(() => import('./pages/CartCheckoutPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminProducts = lazy(() => import('./pages/admin/AdminCatalog').then((m) => ({ default: m.AdminProducts })));
const AdminCategories = lazy(() => import('./pages/admin/AdminCatalog').then((m) => ({ default: m.AdminCategories })));
const AdminWarehouses = lazy(() => import('./pages/admin/AdminCatalog').then((m) => ({ default: m.AdminWarehouses })));
const AdminInventory = lazy(() => import('./pages/admin/AdminCatalog').then((m) => ({ default: m.AdminInventory })));
const AdminFarmers = lazy(() => import('./pages/admin/AdminProcurement').then((m) => ({ default: m.AdminFarmers })));
const AdminProcurement = lazy(() => import('./pages/admin/AdminProcurement').then((m) => ({ default: m.AdminProcurement })));
const AdminOrdersList = lazy(() => import('./pages/admin/AdminOrders').then((m) => ({ default: m.AdminOrdersList })));
const AdminDeliverySettings = lazy(() => import('./pages/admin/AdminOrders').then((m) => ({ default: m.AdminDeliverySettings })));
const AdminPayments = lazy(() => import('./pages/admin/AdminOrders').then((m) => ({ default: m.AdminPayments })));
const AdminDiscounts = lazy(() => import('./pages/admin/AdminPricingMandi').then((m) => ({ default: m.AdminDiscounts })));
const AdminMandiRates = lazy(() => import('./pages/admin/AdminPricingMandi').then((m) => ({ default: m.AdminMandiRates })));
const AdminPricingManagement = lazy(() => import('./pages/admin/AdminPricingMandi').then((m) => ({ default: m.AdminPricingManagement })));
const AdminSettings = lazy(() => import('./pages/admin/AdminPricingMandi').then((m) => ({ default: m.AdminSettings })));
const AdminReports = lazy(() => import('./pages/admin/AdminReportsUsers').then((m) => ({ default: m.AdminReports })));
const AdminUsers = lazy(() => import('./pages/admin/AdminReportsUsers').then((m) => ({ default: m.AdminUsers })));

function PageLoader() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
    </div>
  );
}

const STAFF_ROLES = ['admin', 'warehouse_manager'];
const CUSTOMER_ROLES = ['customer', 'b2b_shop'];

function CustomerHomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (STAFF_ROLES.includes(user.role)) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <HomePage />;
}

function GuestOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) {
    return <Navigate to={STAFF_ROLES.includes(user.role) ? '/admin/dashboard' : '/'} replace />;
  }
  return children;
}

function ProtectedRoute({ roles, loginPath = '/login', children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`${loginPath}?redirect=${redirect}`} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    if (STAFF_ROLES.includes(user.role)) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-red-700">Access Denied (403)</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your role ({user.role}) does not have permission to view this portal.
        </p>
      </div>
    );
  }
  return children;
}

function AppShell() {
  const { user } = useAuth();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <div className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<CustomerHomeRoute />} />
            <Route path="/login" element={<GuestOnlyRoute><LoginPage /></GuestOnlyRoute>} />
            <Route path="/signup" element={<GuestOnlyRoute><RegisterPage /></GuestOnlyRoute>} />
            <Route path="/register" element={<GuestOnlyRoute><RegisterPage /></GuestOnlyRoute>} />
            <Route path="/admin/login" element={<Navigate to="/login" replace />} />

            {/* Customer Protected Routes (Login required before viewing products/prices/cart) */}
            <Route path="/shop" element={<ProtectedRoute roles={CUSTOMER_ROLES}><ShopPage /></ProtectedRoute>} />
            <Route path="/product/:id" element={<ProtectedRoute roles={CUSTOMER_ROLES}><ProductDetailPage /></ProtectedRoute>} />
            <Route path="/product/:id/:slug" element={<ProtectedRoute roles={CUSTOMER_ROLES}><ProductDetailPage /></ProtectedRoute>} />
            <Route path="/cart" element={<ProtectedRoute roles={CUSTOMER_ROLES}><CartCheckoutPage /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute roles={CUSTOMER_ROLES}><OrdersPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute roles={CUSTOMER_ROLES}><ProfilePage /></ProtectedRoute>} />

            {/* Single Admin Portal */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['admin', 'warehouse_manager']} loginPath="/login">
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="farmers" element={<AdminFarmers />} />
              <Route path="procurement" element={<AdminProcurement />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="warehouses" element={<AdminWarehouses />} />
              <Route path="inventory" element={<AdminInventory />} />
              <Route path="customer-orders" element={<AdminOrdersList orderType="" title="Orders" />} />
              <Route path="discounts" element={<AdminDiscounts />} />
              <Route path="delivery" element={<AdminDeliverySettings />} />
              <Route path="mandi" element={<AdminMandiRates />} />
              <Route path="pricing" element={<AdminPricingManagement />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>
      {!isAdminRoute && user && <Footer />}
      {!isAdminRoute && user && <MiniCartDrawer />}
      {!isAdminRoute && user && <MobileBottomCartBar />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
