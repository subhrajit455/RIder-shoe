import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Compass, Heart, ShoppingBag, User } from 'lucide-react';
import { useCart, getWishlistItemProductId } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

export function MobileBottomNav() {
  const location = useLocation();
  const { cart, productCount: cartProductCount, wishlist, wishlistCount: contextWishlistCount } = useCart();
  const { isAuthenticated } = useCustomerAuth();

  // Hide bottom tray on Product Detail Pages (where sticky Buy Now bar is active) and on Checkout
  const isPdp = location.pathname.startsWith('/products/') && location.pathname !== '/products';
  const isCheckout = location.pathname.startsWith('/checkout');
  if (isPdp || isCheckout) {
    return null;
  }

  // Cart item count (distinct products)
  const productCount =
    cartProductCount ??
    (Array.isArray(cart) ? new Set(cart.map((i) => i.productId || i.id || i.sku)).size : 0);

  // Wishlist item count (distinct garments)
  const wishlistCount =
    contextWishlistCount ??
    (Array.isArray(wishlist)
      ? new Set(wishlist.map((p) => getWishlistItemProductId(p)).filter(Boolean)).size
      : 0);

  const navItems = [
    {
      label: 'Home',
      to: '/',
      icon: Home,
      isActive: location.pathname === '/',
    },
    {
      label: 'Shop',
      to: '/products',
      icon: Compass,
      isActive:
        location.pathname === '/products' ||
        location.pathname.startsWith('/category/'),
    },

    {
      label: 'Wishlist',
      to: '/wishlist',
      icon: Heart,
      badge: wishlistCount > 0 ? wishlistCount : null,
      isActive: location.pathname === '/wishlist',
    },
    {
      label: 'Bag',
      to: '/cart',
      icon: ShoppingBag,
      badge: productCount > 0 ? productCount : null,
      isActive: location.pathname === '/cart',
    },
    {
      label: 'Account',
      to: isAuthenticated ? '/account' : '/login',
      icon: User,
      isActive: location.pathname.startsWith('/account') || location.pathname === '/login',
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="ynr-mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EDE8DF] shadow-[0_-4px_25px_rgba(0,0,0,0.06)] px-2 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive;
          return (
            <Link
              key={item.label}
              to={item.to}
              className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-colors relative group ${active ? 'text-[#001244]' : 'text-slate-400 hover:text-slate-700'
                }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform duration-200 ${active ? 'stroke-[2.25] scale-105 text-[#B27D31]' : 'stroke-[1.75]'
                    }`}
                />
                {item.badge != null && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 bg-[#E84E1B] text-white text-[9px] font-bold rounded-full flex items-center justify-center shadow-2xs leading-none">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] mt-1 font-sans transition-all leading-none ${active ? 'font-bold text-[#001244]' : 'font-medium text-slate-500'
                  }`}
              >
                {item.label}
              </span>
              {active && (
                <span className="w-1 h-1 rounded-full bg-[#B27D31] mt-1" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default MobileBottomNav;
