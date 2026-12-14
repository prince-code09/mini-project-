import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const CartActionsContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState('');
  const [quote, setQuote] = useState(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const userRef = useRef(user);
  userRef.current = user;
  const mutationSeqRef = useRef(0);
  const qtyTimersRef = useRef({});

  const openMiniCart = useCallback(() => setMiniCartOpen(true), []);
  const closeMiniCart = useCallback(() => setMiniCartOpen(false), []);

  const syncCache = useCallback((nextItems, userId = userRef.current?.id) => {
    if (userId) {
      try {
        localStorage.setItem(`fth_cart_${userId}`, JSON.stringify(nextItems));
      } catch {
        // ignore quota errors
      }
    }
  }, []);

  // Load customer-specific cart from MySQL/TiDB when user logs in; clear when logged out
  useEffect(() => {
    Object.values(qtyTimersRef.current).forEach(clearTimeout);
    qtyTimersRef.current = {};

    if (!user) {
      mutationSeqRef.current += 1;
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

    const loadSeq = mutationSeqRef.current;
    api
      .get('/cart')
      .then((serverItems) => {
        if (mutationSeqRef.current === loadSeq) {
          setItems(serverItems);
          syncCache(serverItems, user.id);
        }
      })
      .catch(() => {});
  }, [user?.id, syncCache]);

  // Debounced backend quote sync for MiniCartDrawer / MobileBottomCartBar
  useEffect(() => {
    const isStaff = user?.role === 'admin' || user?.role === 'warehouse_manager';
    if (!user || isStaff || items.length === 0) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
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
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [items, user, selectedCoupon]);

  const addItem = useCallback(
    async (product, quantityKg = 1) => {
      const qty = Math.max(1, Number(quantityKg) || 1);
      if (qtyTimersRef.current[product.id]) {
        clearTimeout(qtyTimersRef.current[product.id]);
        delete qtyTimersRef.current[product.id];
      }

      const prevItems = itemsRef.current;
      const existing = prevItems.find((i) => i.product_id === product.id);
      const next = existing
        ? prevItems.map((i) =>
            i.product_id === product.id
              ? { ...i, quantity_kg: Number((i.quantity_kg + qty).toFixed(2)) }
              : i
          )
        : [
            ...prevItems,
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

      mutationSeqRef.current += 1;
      const seq = mutationSeqRef.current;
      setItems(next);
      syncCache(next);

      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setMiniCartOpen(true);
      }

      if (userRef.current) {
        try {
          const serverItems = await api.post('/cart/items', {
            product_id: product.id,
            quantity_kg: qty,
          });
          if (mutationSeqRef.current === seq) {
            setItems(serverItems);
            syncCache(serverItems);
          }
        } catch {
          if (mutationSeqRef.current === seq) {
            setItems(prevItems);
            syncCache(prevItems);
          }
        }
      }
    },
    [syncCache]
  );

  const removeItem = useCallback(
    async (productId) => {
      if (qtyTimersRef.current[productId]) {
        clearTimeout(qtyTimersRef.current[productId]);
        delete qtyTimersRef.current[productId];
      }

      const prevItems = itemsRef.current;
      const next = prevItems.filter((i) => i.product_id !== productId);
      mutationSeqRef.current += 1;
      const seq = mutationSeqRef.current;
      setItems(next);
      syncCache(next);

      if (userRef.current) {
        try {
          const serverItems = await api.delete(`/cart/items/${productId}`);
          if (mutationSeqRef.current === seq) {
            setItems(serverItems);
            syncCache(serverItems);
          }
        } catch {
          if (mutationSeqRef.current === seq) {
            setItems(prevItems);
            syncCache(prevItems);
          }
        }
      }
    },
    [syncCache]
  );

  const updateQuantity = useCallback(
    async (productId, quantityKg) => {
      const qty = Number(quantityKg);
      if (qty <= 0) {
        return removeItem(productId);
      }

      const prevItems = itemsRef.current;
      const next = prevItems.map((i) =>
        i.product_id === productId ? { ...i, quantity_kg: qty } : i
      );
      mutationSeqRef.current += 1;
      const seq = mutationSeqRef.current;
      setItems(next);
      syncCache(next);

      if (userRef.current) {
        if (qtyTimersRef.current[productId]) {
          clearTimeout(qtyTimersRef.current[productId]);
        }
        qtyTimersRef.current[productId] = setTimeout(async () => {
          delete qtyTimersRef.current[productId];
          try {
            const serverItems = await api.put(`/cart/items/${productId}`, { quantity_kg: qty });
            if (mutationSeqRef.current === seq) {
              setItems(serverItems);
              syncCache(serverItems);
            }
          } catch {
            if (mutationSeqRef.current === seq) {
              setItems(prevItems);
              syncCache(prevItems);
            }
          }
        }, 220);
      }
    },
    [removeItem, syncCache]
  );

  const clearCart = useCallback(async () => {
    Object.values(qtyTimersRef.current).forEach(clearTimeout);
    qtyTimersRef.current = {};
    mutationSeqRef.current += 1;
    setItems([]);
    syncCache([]);
    if (userRef.current) {
      try {
        await api.delete('/cart');
      } catch {}
    }
  }, [syncCache]);

  const totalItemsCount = items.length;
  const totalWeightKg = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.quantity_kg || 0), 0),
    [items]
  );

  const actionsValue = useMemo(
    () => ({
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      setMiniCartOpen,
      openMiniCart,
      closeMiniCart,
      setSelectedCoupon,
    }),
    [addItem, updateQuantity, removeItem, clearCart, openMiniCart, closeMiniCart]
  );

  const value = useMemo(
    () => ({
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
    }),
    [
      items,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      totalItemsCount,
      totalWeightKg,
      miniCartOpen,
      openMiniCart,
      closeMiniCart,
      selectedCoupon,
      quote,
    ]
  );

  return (
    <CartActionsContext.Provider value={actionsValue}>
      <CartContext.Provider value={value}>{children}</CartContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}

export function useCartActions() {
  return useContext(CartActionsContext);
}
