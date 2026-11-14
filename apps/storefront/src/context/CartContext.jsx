import React, { createContext, useContext, useState, useEffect } from 'react';
import { formatPaise } from '@younora/shared-ui';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'ynr_store_cart';
const WISHLIST_STORAGE_KEY = 'ynr_store_wishlist';

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [activeBatchLookup, setActiveBatchLookup] = useState('');

  // Sync cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Storage error fallback
    }
  }, [cart]);

  // Sync wishlist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Storage error fallback
    }
  }, [wishlist]);

  const addToCart = (productOrItem, variant = null, qty = 1) => {
    let itemToAdd;
    if (variant || productOrItem.variants || productOrItem.title) {
      const p = productOrItem;
      const v = variant || p.variants?.[0] || {};
      const price = v.pricing?.sellingPrice || p.pricing?.sellingPrice || p.sellingPrice || 0;
      itemToAdd = {
        productId: p._id || p.id,
        variantId: v._id || v.id,
        sku: v.sku || p.sku || `YNR-${Date.now()}`,
        name: p.title || p.name,
        slug: p.slug,
        image: v.image || p.media?.images?.[0]?.url || p.images?.[0] || '/placeholder-garment.jpg',
        color: typeof v.color === 'object' ? v.color?.name : v.color || 'Artisan',
        size: v.size || 'M',
        pricePaise: price,
        qty: typeof qty === 'number' ? qty : 1,
      };
    } else {
      itemToAdd = {
        ...productOrItem,
        qty: productOrItem.qty || 1,
        pricePaise: productOrItem.pricePaise || productOrItem.price || 0,
      };
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex((i) => i.sku === itemToAdd.sku);
      if (existingIndex > -1) {
        const updated = [...prev];
        const newQty = (updated[existingIndex].qty || 1) + itemToAdd.qty;
        updated[existingIndex] = {
          ...updated[existingIndex],
          qty: newQty,
          lineTotalPaise: newQty * updated[existingIndex].pricePaise,
        };
        return updated;
      }
      return [
        ...prev,
        {
          ...itemToAdd,
          lineTotalPaise: itemToAdd.qty * itemToAdd.pricePaise,
        },
      ];
    });
    setIsCartOpen(true);
  };

  const updateQty = (sku, qty) => {
    if (qty <= 0) {
      removeFromCart(sku);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.sku === sku
          ? {
              ...item,
              qty,
              lineTotalPaise: qty * item.pricePaise,
            }
          : item
      )
    );
  };

  const removeFromCart = (sku) => {
    setCart((prev) => prev.filter((item) => item.sku !== sku));
  };

  const clearCart = () => {
    setCart([]);
  };

  const toggleWishlist = (product) => {
    const productId = product._id || product.id;
    setWishlist((prev) => {
      const exists = prev.some((p) => (p._id || p.id) === productId);
      if (exists) {
        return prev.filter((p) => (p._id || p.id) !== productId);
      }
      return [...prev, product];
    });
  };

  const isInWishlist = (productId) => {
    return wishlist.some((p) => (p._id || p.id) === productId);
  };

  const openBatchModal = (batchNo = '') => {
    setActiveBatchLookup(batchNo);
    setIsBatchModalOpen(true);
  };

  const totalCount = cart.reduce((sum, item) => sum + (item.qty || 1), 0);
  const subtotalPaise = cart.reduce((sum, item) => sum + (item.lineTotalPaise || item.pricePaise * item.qty), 0);
  const formattedSubtotal = formatPaise(subtotalPaise);

  return (
    <CartContext.Provider
      value={{
        cart,
        items: cart,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        totalCount,
        subtotal: subtotalPaise,
        subtotalPaise,
        formattedSubtotal,
        isCartOpen,
        setIsCartOpen,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
        wishlist,
        toggleWishlist,
        isInWishlist,
        isBatchModalOpen,
        setIsBatchModalOpen,
        activeBatchLookup,
        setActiveBatchLookup,
        openBatchModal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
