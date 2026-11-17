import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ShoppingBag,
  Heart,
  ShieldCheck,
  Menu,
  ChevronDown,
  ArrowRight,
  Sparkles,
  Phone,
  User,
  Bell,
  Briefcase,
} from 'lucide-react';
import { useCart, getWishlistItemProductId } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { storefrontService } from '../../services/storefront.service';
import { MobileNav } from './MobileNav';

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const { cart, productCount: cartProductCount, wishlist, wishlistCount: contextWishlistCount } = useCart();
  const { customer, isAuthenticated, isReseller, logout } = useCustomerAuth();

  // Distinct number of products in cart (Rule: badge shows number of products, not quantity)
  const productCount =
    cartProductCount ??
    (Array.isArray(cart) ? new Set(cart.map((i) => i.productId || i.id || i.sku)).size : 0);

  // Distinct number of garments in wishlist
  const wishlistCount =
    contextWishlistCount ??
    (Array.isArray(wishlist)
      ? new Set(wishlist.map((p) => getWishlistItemProductId(p)).filter(Boolean)).size
      : 0);

  const [menu, setMenu] = useState([]);
  const [activeMegaMenu, setActiveMegaMenu] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef(null);

  // Fetch Store Menu
  useEffect(() => {
    async function loadMenu() {
      try {
        const res = await storefrontService.getStoreMenu();
        const data = Array.isArray(res) ? res : res?.data || [];
        setMenu(data);
      } catch {
        // Fallback static taxonomy
        setMenu([
          {
            _id: 'wmn',
            name: 'Women',
            slug: 'women',
            categories: [
              { _id: 'anarkali', name: 'Anarkali Suits', slug: 'anarkali-suits' },
              { _id: 'lehenga', name: 'Bridal Lehengas', slug: 'bridal-lehengas' },
              { _id: 'sarees', name: 'Banarasi Sarees', slug: 'banarasi-sarees' },
            ],
          },
          {
            _id: 'men',
            name: 'Men',
            slug: 'men',
            categories: [
              { _id: 'sherwani', name: 'Royal Sherwanis', slug: 'royal-sherwanis' },
              { _id: 'kurta', name: 'Silk Kurta Sets', slug: 'silk-kurta-sets' },
            ],
          },
          {
            _id: 'bridal',
            name: 'Bridal Couture',
            slug: 'bridal-couture',
            categories: [
              { _id: 'trousseau', name: 'Wedding Trousseau', slug: 'wedding-trousseau' },
              { _id: 'dupatta', name: 'Artisanal Dupattas', slug: 'artisanal-dupattas' },
            ],
          },
        ]);
      }
    }
    loadMenu();
  }, []);

  // Fetch Unread Notifications
  const loadNotificationsCount = useCallback(async () => {
    if (isAuthenticated && typeof storefrontService?.getUnreadNotificationsCount === 'function') {
      try {
        const res = await storefrontService.getUnreadNotificationsCount();
        const count =
          typeof res === 'number'
            ? res
            : res?.unreadCount ??
              res?.count ??
              res?.data?.unreadCount ??
              res?.data?.count ??
              0;
        setUnreadNotifications(Number(count) || 0);
      } catch (err) {
        setUnreadNotifications(0);
        if (err?.response?.status === 401 || err?.statusCode === 401 || err?.message?.includes('401')) {
          logout?.();
        }
      }
    } else {
      setUnreadNotifications(0);
    }
  }, [isAuthenticated, logout]);

  // Sync notifications on mount, auth change, and whenever route/location changes
  useEffect(() => {
    loadNotificationsCount();
  }, [loadNotificationsCount, location.pathname]);

  // Listen for real-time notification updates across the app (e.g. when marked as read)
  useEffect(() => {
    const handleNotificationUpdate = (e) => {
      if (typeof e?.detail?.unreadCount === 'number') {
        setUnreadNotifications(e.detail.unreadCount);
      } else {
        loadNotificationsCount();
      }
    };

    window.addEventListener('ynr:notifications_updated', handleNotificationUpdate);
    return () => {
      window.removeEventListener('ynr:notifications_updated', handleNotificationUpdate);
    };
  }, [loadNotificationsCount]);

  // Autocomplete debounce
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await storefrontService.suggestSearch(searchQuery.trim());
        const raw = res?.data || res || {};
        const list = Array.isArray(raw?.products)
          ? raw.products
          : Array.isArray(raw?.suggestions)
          ? raw.suggestions
          : Array.isArray(raw)
          ? raw
          : [];
        setSuggestions(list);
      } catch {
        setSuggestions([]);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside search
  useEffect(() => {
    function handleClickOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-[#E7DCC8] shadow-xs">
        {/* Top Luxury Announcement Bar */}
        <div className="bg-[#1A100B] text-[#F8F1E4] text-[11px] py-1.5 px-4 font-mono tracking-wider flex items-center justify-between border-b border-[#D9A441]/30">
          <div className="hidden sm:flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#D9A441]" />
            <span>Complimentary Insured Pan-India Dispatch on Orders Above ₹5,000</span>
          </div>
          <div className="mx-auto sm:mx-0 flex items-center gap-4 text-[10px]">
            <span className="text-[#FFE7A8]">100% Certified Handloom Silks</span>
            <span className="hidden md:inline-block text-slate-400">&bull;</span>
            <span className="hidden md:flex items-center gap-1 text-slate-300">
              <Phone className="w-3 h-3 text-[#D9A441]" />
              Concierge: +91 91234 56789
            </span>
          </div>
        </div>

        {/* Main Header Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Left: Mobile Nav Toggle & Desktop Mega Nav Links */}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              className="lg:hidden p-2 text-[#1A100B] hover:text-[#B07D2A] focus:outline-none"
              aria-label="Open mobile navigation"
            >
              <Menu className="w-6 h-6" />
            </button>

            {/* Brand Logo */}
            <Link to="/" className="flex items-center gap-3 shrink-0">
              <img
                src="/logo.png"
                alt="Younora"
                className="h-11 w-11 object-contain rounded-full shadow-sm ring-1 ring-[#D9A441]/60"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div>
                <span className="font-serif font-bold text-xl tracking-[0.25em] text-[#1A100B] block leading-none">
                  YOUNORA
                </span>
                <span className="text-[9px] uppercase tracking-[0.25em] text-[#B07D2A] font-semibold block mt-1">
                  Haute Couture
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Mega Menu Nav (Matching Luxora Modern Clean Sans-Serif) */}
          <nav className="hidden lg:flex items-center gap-7 h-full">
            <Link
              to="/"
              className="text-sm font-medium text-slate-800 hover:text-[#B33924] py-2 transition-colors"
            >
              Home
            </Link>
            <Link
              to="/products"
              className="text-sm font-medium text-slate-800 hover:text-[#B33924] py-2 transition-colors"
            >
              Shop
            </Link>
            {menu.map((audience, idx) => (
              <div
                key={audience._id || idx}
                className="h-full flex items-center"
                onMouseEnter={() => setActiveMegaMenu(audience)}
                onMouseLeave={() => setActiveMegaMenu(null)}
              >
                <Link
                  to={`/products?audience=${audience.slug || audience._id}`}
                  className="text-sm font-medium text-slate-800 hover:text-[#B33924] py-2 flex items-center gap-1 transition-colors"
                >
                  <span>{audience.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#B33924]" />
                </Link>

                {/* Mega Menu Dropdown */}
                {activeMegaMenu && activeMegaMenu._id === audience._id && (
                  <div className="absolute top-full left-0 w-full bg-white border-b border-[#E7DCC8] shadow-2xl py-8 px-12 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="max-w-7xl mx-auto grid grid-cols-4 gap-8">
                      {/* Category Columns */}
                      <div className="col-span-3 grid grid-cols-3 gap-6">
                        {(audience.categories || []).map((cat) => (
                          <div key={cat._id || cat.slug} className="space-y-2">
                            <Link
                              to={`/products?category=${cat.slug || cat._id}`}
                              className="font-serif font-bold text-sm text-[#1A100B] hover:text-[#B07D2A] block border-b border-slate-100 pb-1"
                            >
                              {cat.name}
                            </Link>
                            {Array.isArray(cat.subcategories) && (
                              <ul className="space-y-1 text-xs text-slate-600">
                                {cat.subcategories.map((sub) => (
                                  <li key={sub._id || sub.slug}>
                                    <Link
                                      to={`/products?subcategory=${sub.slug || sub._id}`}
                                      className="hover:text-[#1A100B] hover:translate-x-1 inline-block transition-transform py-0.5"
                                    >
                                      {sub.name}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Editorial Highlight Spotlight */}
                      <div className="col-span-1 bg-[#F8F1E4] p-5 rounded-sm border border-[#E7DCC8] flex flex-col justify-between">
                        <div>
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#B07D2A] block mb-1">
                            Atelier Spotlight
                          </span>
                          <h4 className="font-serif font-bold text-base text-[#1A100B] leading-snug">
                            The Royal Chanderi & Banarasi Silk Edit
                          </h4>
                          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                            Bespoke bridal silhouettes crafted with hand-spun metallic Zari threads and pure raw silks.
                          </p>
                        </div>
                        <Link
                          to="/products"
                          className="mt-4 text-xs font-serif font-bold text-[#1A100B] hover:text-[#B07D2A] flex items-center gap-1.5"
                        >
                          <span>Discover Collection</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            <Link
              to="/products"
              className="font-serif text-xs uppercase tracking-widest font-bold text-[#1A100B] hover:text-[#B07D2A] py-2 transition-colors"
            >
              All Garments
            </Link>
          </nav>

          {/* Right: Search, Batch Lookup, Wishlist, Cart */}
          <div className="flex items-center gap-3">
            {/* Search Input Box */}
            <div className="relative" ref={searchRef}>
              <form onSubmit={handleSearchSubmit} className="relative hidden md:block w-48 lg:w-64">
                <input
                  type="text"
                  placeholder="Search silhouettes, silks, zari..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  onFocus={() => setIsSearchOpen(true)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#D9A441] focus:outline-none transition-all placeholder:text-slate-400"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
              </form>

              {/* Autocomplete Dropdown */}
              {isSearchOpen && suggestions.length > 0 && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E7DCC8] shadow-xl rounded-sm z-50 overflow-hidden py-2 animate-in fade-in duration-150">
                  <span className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 block border-b border-slate-100">
                    Suggested Silhouettes
                  </span>
                  <div className="max-h-60 overflow-y-auto">
                    {suggestions.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          const query = typeof item === 'string' ? item : item.title || item.name;
                          setSearchQuery(query);
                          setIsSearchOpen(false);
                          if (item.slug) {
                            navigate(`/products/${item.slug}`);
                          } else {
                            navigate(`/products?search=${encodeURIComponent(query)}`);
                          }
                        }}
                        className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-[#F8F1E4] hover:text-[#1A100B] flex items-center justify-between transition-colors gap-2"
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          {item.image && (
                            <img
                              src={item.image}
                              alt=""
                              className="w-7 h-7 rounded-md object-cover shrink-0"
                            />
                          )}
                          <span className="truncate">
                            {typeof item === 'string' ? item : item.title || item.name}
                          </span>
                        </div>
                        <ArrowRight className="w-3 h-3 text-slate-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Wishlist Button */}
            <Link
              to="/wishlist"
              className="p-2 text-slate-600 hover:text-[#1A100B] hover:bg-[#F8F1E4] rounded-full transition-colors relative"
              aria-label="Wishlist"
              title="Saved Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-bold text-white bg-[#1A100B] rounded-full">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* Notification Bell (Authenticated Customers) */}
            {isAuthenticated && (
              <Link
                to="/account/notifications"
                className="p-2 text-slate-600 hover:text-[#1A100B] hover:bg-[#F8F1E4] rounded-full transition-colors relative"
                aria-label="Notifications"
                title="Atelier Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-bold text-[#1A100B] bg-[#D9A441] rounded-full">
                    {unreadNotifications}
                  </span>
                )}
              </Link>
            )}

            {/* Customer Account / Login Button */}
            <Link
              to={isAuthenticated ? '/account' : '/login'}
              className="p-2 text-slate-600 hover:text-[#1A100B] hover:bg-[#F8F1E4] rounded-full transition-colors relative"
              aria-label="Atelier Account"
              title={isAuthenticated ? `Atelier Account (${customer?.name || 'Client'})` : 'Sign In to Atelier'}
            >
              <User className="w-5 h-5" />
              {isReseller && (
                <span
                  className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-[#D9A441] border-2 border-white ring-1 ring-[#1A100B]/20"
                  title="Verified Reseller"
                />
              )}
            </Link>

            {/* Cart Button */}
            <Link
              to="/cart"
              className="p-2 text-slate-600 hover:text-[#1A100B] hover:bg-[#F8F1E4] rounded-full transition-colors relative"
              aria-label="Bag"
              title="Shopping Bag"
            >
              <ShoppingBag className="w-5 h-5" />
              {productCount > 0 && (
                <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-bold text-[#1A100B] bg-[#D9A441] rounded-full shadow-xs">
                  {productCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation */}
      <MobileNav
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
        menu={menu}
      />
    </>
  );
}

