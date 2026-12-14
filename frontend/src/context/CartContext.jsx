import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState('');
  const [quote, setQuote] = useState(null);

  const openMiniCart = () => setMiniCartOpen(true);
  const closeMiniCart = () => setMiniCartOpen(false);

  // Load customer-specific cart from MySQL when user logs in; clear when logged out
  useEffect(() => {
    if (!user) {
      setItems([]);
      setQuote(null);
      setSelectedCoupon('');
      setMiniCartOpen(false);
      return;
    }
    const cacheKey = `fth_cart_${user.id}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) setItems(JSON.parse(cached));
    } catch {
      // ignore cache parse errors
    }

    api
      .get('/cart')
      .then((serverItems) => {
        setItems(serverItems);
        localStorage.setItem(cacheKey, JSON.stringify(serverItems));
      })
      .catch(() => {});
  }, [user?.id]);

  // Keep backend quote synced for MiniCartDrawer totals and eligible coupons
  useEffect(() => {
    const isStaff = user?.role === 'admin' || user?.role === 'warehouse_manager';
    if (!user || isStaff || items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    api
      .post('/orders/quote', {
        items: items.map((i) => ({ product_id: i.product_id, quantity_kg: i.quantity_kg })),
        city: 'Lucknow',
        delivery_option: 'Standard Delivery (Demo)',
        coupon_code: selectedCoupon || null,
      })
      .then((q) => {
        if (!cancelled) setQuote(q);
      })
      .catch(() => {
        if (!cancelled && selectedCoupon && selectedCoupon !== 'NONE') {
          setSelectedCoupon('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [items, user, selectedCoupon]);

  const syncCache = (nextItems) => {
    if (user?.id) {
      localStorage.setItem(`fth_cart_${user.id}`, JSON.stringify(nextItems));
    }
  };

  const addItem = async (product, quantityKg = 1) => {
    const qty = Math.max(1, Number(quantityKg) || 1);
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      const next = existing
        ? prev.map((i) =>
            i.product_id === product.id
              ? { ...i, quantity_kg: Number((i.quantity_kg + qty).toFixed(2)) }
              : i
          )
        : [
            ...prev,
            {
              product_id: product.id,
              name: product.name,
              unit: product.unit || 'kg',
              selling_price: product.selling_price,
              image_url: product.image_url,
              total_available_stock: product.total_available_stock,
              quantity_kg: qty,
            },
          ];
      syncCache(next);
      return next;
    });
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setMiniCartOpen(true);
    }

    if (user) {
      try {
        const serverItems = await api.post('/cart/items', { product_id: product.id, quantity_kg: qty });
        setItems(serverItems);
        syncCache(serverItems);
      } catch {
        // fallback already in state
      }
    }
  };

  const updateQuantity = async (productId, quantityKg) => {
    const qty = Number(quantityKg);
    if (qty <= 0) {
      return removeItem(productId);
    }
    setItems((prev) => {
      const next = prev.map((i) => (i.product_id === productId ? { ...i, quantity_kg: qty } : i));
      syncCache(next);
      return next;
    });

    if (user) {
      try {
        const serverItems = await api.put(`/cart/items/${productId}`, { quantity_kg: qty });
        setItems(serverItems);
        syncCache(serverItems);
      } catch {}
    }
  };

  const removeItem = async (productId) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.product_id === productId);
      syncCache(next);
      return next;
    });

    if (user) {
      try {
        const serverItems = await api.delete(`/cart/items/${productId}`);
        setItems(serverItems);
        syncCache(serverItems);
      } catch {}
    }
  };

  const clearCart = async () => {
    setItems([]);
    syncCache([]);
    if (user) {
      try {
        await api.delete('/cart');
      } catch {}
    }
  };

  const totalItemsCount = items.length;
  const totalWeightKg = items.reduce((sum, i) => sum + Number(i.quantity_kg || 0), 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalItemsCount,
        totalWeightKg,
        miniCartOpen,
        setMiniCartOpen,
        openMiniCart,
        closeMiniCart,
        selectedCoupon,
        setSelectedCoupon,
        quote,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
