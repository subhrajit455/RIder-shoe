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
      const price =
        v.pricing?.sellingPrice ??
        v.sellingPrice ??
        p.pricing?.sellingPrice ??
        p.sellingPrice ??
        p.priceRange?.minSelling ??
        0;

      const resolvedImage =
        v.image ||
        (typeof v.images?.[0] === 'string' ? v.images[0] : v.images?.[0]?.url) ||
        (v.color &&
          p.colors?.find(
            (c) =>
              (typeof c === 'object' ? c.name : c) ===
              (typeof v.color === 'object' ? v.color.name : v.color)
          )?.images?.[0]?.url) ||
        p.colors?.[0]?.images?.[0]?.url ||
        p.media?.images?.[0]?.url ||
        (typeof p.images?.[0] === 'string' ? p.images[0] : p.images?.[0]?.url) ||
        p.primaryImage ||
        '/placeholder-garment.jpg';

      const resolvedColor =
        (typeof v.color === 'object' ? v.color?.name : v.color) ||
        (typeof p.colors?.[0] === 'object' ? p.colors[0]?.name : p.colors?.[0]) ||
        'Standard';

      const resolvedSize = v.size || p.sizes?.[0] || 'M';

      itemToAdd = {
        productId: p._id || p.id,
        variantId: v._id || v.id || v.sku || p.sku || p._id || p.id,
        sku: v.sku || p.sku || (v._id ? String(v._id) : `YNR-${Date.now()}`),
        name: p.title || p.name,
        slug: p.slug,
        image: resolvedImage,
        color: resolvedColor,
        size: resolvedSize,
        pricePaise: price,
        qty: typeof qty === 'number' ? qty : 1,
      };
    } else {
      itemToAdd = {
        ...productOrItem,
        variantId:
          productOrItem.variantId ||
          productOrItem.variant?._id ||
          productOrItem.sku ||
          productOrItem.productId ||
          productOrItem._id,
        qty: productOrItem.qty || 1,
        pricePaise: productOrItem.pricePaise || productOrItem.price || 0,
        color: productOrItem.color || 'Standard',
        size: productOrItem.size || 'M',
        image: productOrItem.image || '/placeholder-garment.jpg',
      };
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex((i) => i.sku === itemToAdd.sku);
      if (existingIndex > -1) {
        const updated = [...prev];
        const current = updated[existingIndex];
        const newQty = (current.qty || 1) + itemToAdd.qty;
        const validPrice =
          current.pricePaise && current.pricePaise > 0
            ? current.pricePaise
            : itemToAdd.pricePaise || 0;
        const validImage =
          current.image && current.image !== '/placeholder-garment.jpg'
            ? current.image
            : itemToAdd.image;
        const validColor =
          current.color && current.color !== 'Standard'
            ? current.color
            : itemToAdd.color;

        updated[existingIndex] = {
          ...current,
          pricePaise: validPrice,
          image: validImage,
          color: validColor,
          qty: newQty,
          lineTotalPaise: newQty * validPrice,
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
    if (!productId) return;

    const firstColor = product.colors?.[0];
    const resolvedImage =
      product.primaryImage ||
      product.image ||
      (typeof firstColor?.images?.[0] === 'string' ? firstColor.images[0] : firstColor?.images?.[0]?.url) ||
      (typeof product.media?.images?.[0] === 'string' ? product.media.images[0] : product.media?.images?.[0]?.url) ||
      (typeof product.images?.[0] === 'string' ? product.images[0] : product.images?.[0]?.url) ||
      '/placeholder-garment.jpg';

    const resolvedPrice =
      product.variants?.[0]?.pricing?.sellingPrice ??
      product.variants?.[0]?.sellingPrice ??
      product.pricing?.sellingPrice ??
      product.sellingPrice ??
      product.priceRange?.minSelling ??
      product.priceRange?.min ??
      product.price ??
      0;

    const normalizedProduct = {
      ...product,
      primaryImage: resolvedImage,
      sellingPrice: resolvedPrice,
      price: resolvedPrice,
    };

    setWishlist((prev) => {
      const exists = prev.some((p) => (p._id || p.id) === productId);
      if (exists) {
        return prev.filter((p) => (p._id || p.id) !== productId);
      }
      return [...prev, normalizedProduct];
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
