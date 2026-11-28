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
  X,
} from 'lucide-react';
import { useCart, getWishlistItemProductId } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { storefrontService } from '../../services/storefront.service';
import { MobileNav } from './MobileNav';

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = React.useMemo(() => {
    if (typeof window !== 'undefined' && window.URLSearchParams) {
      return new window.URLSearchParams(location.search);
    }
    return new Map();
  }, [location.search]);
  const sortParam = searchParams.get('sort');

  const isNewArrivalsActive =
    location.pathname === '/new-arrivals' ||
    (location.pathname === '/products' &&
      (sortParam === 'newest' || sortParam === 'new' || searchParams.get('filter') === 'new-arrivals')) ||
    location.hash === '#new-arrivals';

  const isBestSellersActive =
    location.pathname === '/best-sellers' ||
    (location.pathname === '/products' &&
      (sortParam === 'bestsellers' || sortParam === 'bestseller' || searchParams.get('filter') === 'bestsellers')) ||
    location.hash === '#best-sellers';

  const isShopActive =
    (location.pathname === '/products' || location.pathname.startsWith('/category/')) &&
    !isNewArrivalsActive &&
    !isBestSellersActive;

  const isHomeActive = location.pathname === '/' && !location.hash;

  const getNavLinkClass = (isActive) =>
    `text-xs py-1.5 whitespace-nowrap transition-colors relative ${
      isActive
        ? 'font-semibold text-slate-900 after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[2px] after:bg-[#E84E1B]'
        : 'font-medium text-slate-600 hover:text-slate-900'
    }`;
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
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const mobileSearchContainerRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  // Smart Header Scroll State (Hide on scroll down, Show on scroll up)
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollY = useRef(0);

  // Focus mobile search input when opened
  useEffect(() => {
    if (isMobileSearchOpen) {
      setTimeout(() => {
        mobileSearchInputRef.current?.focus();
      }, 50);
    }
  }, [isMobileSearchOpen]);

  // Close mobile search and ensure header is visible on route change
  useEffect(() => {
    setIsHeaderVisible(true);
    setIsMobileSearchOpen(false);
  }, [location.pathname]);

  // Scroll listener for smart hide on scroll-down and show on scroll-up
  useEffect(() => {
    const handleScroll = () => {
      if (isMobileNavOpen) {
        setIsHeaderVisible(true);
        return;
      }

      const currentScrollY = window.scrollY;

      // Track if page is scrolled past top threshold
      setIsScrolled(currentScrollY > 20);

      // Always show when near top or rubber-banded at top
      if (currentScrollY <= 60) {
        setIsHeaderVisible(true);
        lastScrollY.current = currentScrollY <= 0 ? 0 : currentScrollY;
        return;
      }

      const scrollDelta = currentScrollY - lastScrollY.current;

      // Small jitter threshold to avoid flicker
      if (Math.abs(scrollDelta) < 8) {
        return;
      }

      if (scrollDelta > 0) {
        // Scrolling down -> hide navbar (scrolls up out of view)
        setIsHeaderVisible(false);
        setActiveMegaMenu(null);
        setIsSearchOpen(false);
        setIsMobileSearchOpen(false);
      } else {
        // Scrolling up (pulling down) -> show navbar
        setIsHeaderVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isMobileNavOpen]);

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
      const inDesktop = searchRef.current && searchRef.current.contains(e.target);
      const inMobile = mobileSearchContainerRef.current && mobileSearchContainerRef.current.contains(e.target);
      if (!inDesktop && !inMobile) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = (item) => {
    const query = typeof item === 'string' ? item : item.title || item.name;
    setSearchQuery(query);
    setIsSearchOpen(false);
    setIsMobileSearchOpen(false);
    if (item.slug) {
      navigate(`/products/${item.slug}`);
    } else {
      navigate(`/products?search=${encodeURIComponent(query)}`);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      setIsMobileSearchOpen(false);
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      <header
        className={`ynr-site-header sticky top-0 z-40 relative bg-white border-b border-slate-200/80 transition-transform duration-300 ease-in-out ${
          isHeaderVisible
            ? `translate-y-0 ${isScrolled ? 'shadow-sm' : ''}`
            : '-translate-y-full shadow-none pointer-events-none'
        }`}
      >
        {/* Top Luxury Announcement Bar (compact) */}
        {/* <div className="bg-[#1A100B] text-[#F8F1E4] text-[10px] py-1 px-4 font-mono tracking-wider flex items-center justify-between">
          <div className="hidden sm:flex items-center gap-2">
            <Sparkles className="w-3 h-3 text-[#D9A441]" />
            <span>Complimentary Insured Pan-India Dispatch on Orders Above ₹5,000</span>
          </div>
          <div className="mx-auto sm:mx-0 flex items-center gap-4 text-[10px]">
            <span className="text-[#FFE7A8]">100% Certified Handloom Silks</span>
            <span className="hidden md:inline-block text-slate-400">&bull;</span>
            <span className="hidden md:flex items-center gap-1 text-slate-300">
              <Phone className="w-3 h-3 text-[#D9A441]" />
              Concierge: +91 83273 23942
            </span>
          </div>
        </div> */}

        {/* Main Header Bar (Matching Reference Image Navbar) */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-6 xl:px-12 py-2.5 sm:py-3.5 h-16 sm:h-20 flex items-center justify-between gap-3 sm:gap-4 xl:gap-6">
          {/* Left: Mobile Nav Toggle & Brand Logo */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              className="lg:hidden p-1.5 -ml-1 text-slate-900 hover:text-[#E84E1B] focus:outline-none"
              aria-label="Open mobile navigation"
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <img
                src="/logo.png"
                alt="Younora"
                className="h-9 w-9 sm:h-10 sm:w-10 xl:h-12 xl:w-12 object-contain rounded-full shadow-2xs ring-1 ring-slate-200"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div>
                <span className="font-sans font-extrabold text-base sm:text-lg xl:text-xl tracking-tight text-slate-900 block leading-none">
                  YOUNORA
                </span>
                <span className="text-[7px] sm:text-[8px] uppercase tracking-[0.18em] text-slate-400 font-semibold block mt-0.5">
                  Haute Couture
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Clean Horizontal Nav Links (Matching Reference Image) */}
          <nav className="hidden lg:flex items-center lg:gap-3.5 xl:gap-7 h-full min-w-0">
            <Link
              to="/"
              className={getNavLinkClass(isHomeActive)}
            >
              Home
            </Link>
            <Link
              to="/products"
              className={getNavLinkClass(isShopActive)}
            >
              Shop
            </Link>
            <Link
              to="/products?sort=newest"
              className={getNavLinkClass(isNewArrivalsActive)}
            >
              New Arrivals
            </Link>
            <Link
              to="/products?sort=bestsellers"
              className={getNavLinkClass(isBestSellersActive)}
            >
              Best Sellers
            </Link>

            {/* Categories Dropdown with Mega Menu */}
            <div
              className="h-full flex items-center relative"
              onMouseEnter={() => setActiveMegaMenu('categories')}
              onMouseLeave={() => setActiveMegaMenu(null)}
            >
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 py-1.5 flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>Categories</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {activeMegaMenu === 'categories' && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 w-[680px] bg-white border border-slate-200 shadow-2xl rounded-2xl p-6 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="grid grid-cols-3 gap-6">
                    {menu.map((audience, idx) => (
                      <div key={audience._id || idx} className="space-y-2.5">
                        <Link
                          to={`/products?audience=${audience.slug || audience._id}`}
                          onClick={() => setActiveMegaMenu(null)}
                          className="font-sans font-bold text-xs uppercase tracking-wider text-[#E84E1B] hover:underline block border-b border-slate-100 pb-1.5"
                        >
                          {audience.name}
                        </Link>
                        <ul className="space-y-1.5">
                          {(audience.categories || []).map((cat) => (
                            <li key={cat._id || cat.slug}>
                              <Link
                                to={`/products?category=${cat.slug || cat._id}`}
                                onClick={() => setActiveMegaMenu(null)}
                                className="text-xs font-medium text-slate-700 hover:text-[#E84E1B] flex items-center gap-2 py-0.5 transition-colors"
                              >
                                {(cat.image?.url || (typeof cat.image === 'string' && cat.image)) && (
                                  <img
                                    src={cat.image?.url || cat.image}
                                    alt={cat.name}
                                    className="w-5 h-5 rounded object-cover shrink-0"
                                  />
                                )}
                                <span>{cat.name}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/pages/about"
              className={getNavLinkClass(location.pathname === '/pages/about' || location.pathname === '/pages/about-us')}
            >
              About
            </Link>
            <Link
              to="/contact"
              className={getNavLinkClass(location.pathname === '/contact' || location.pathname === '/pages/contact')}
            >
              Contact
            </Link>
          </nav>

          {/* Right: Search, Wishlist, Account, Cart (Matching Reference Image) */}
          <div className="flex items-center gap-1 sm:gap-2 lg:gap-1.5 xl:gap-3 shrink-0">
            {/* Search Input Box */}
            <div className="relative hidden md:block" ref={searchRef}>
              <form onSubmit={handleSearchSubmit} className="relative w-44 lg:w-40 xl:w-56">
                <input
                  type="text"
                  placeholder="Search silhouettes, silks, zari..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  onFocus={() => setIsSearchOpen(true)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-slate-400 focus:outline-none transition-all placeholder:text-slate-400"
                />
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2 pointer-events-none" />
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
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-[#F8F1E4] hover:text-[#1A100B] flex items-center justify-between transition-colors gap-2 cursor-pointer"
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

            {/* Mobile Search Toggle Button (Only on Mobile) */}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
              className="md:hidden p-2 text-slate-700 hover:text-slate-900 rounded-full transition-colors focus:outline-none"
              aria-label="Toggle search"
              title="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Wishlist Button (Hidden on Mobile, shown on Desktop) */}
            <Link
              to="/wishlist"
              className="hidden md:flex p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors relative"
              aria-label="Wishlist"
              title="Saved Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-bold text-white bg-[#E84E1B] rounded-full shadow-xs">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* Notification Bell (Authenticated Customers - Hidden on Mobile, shown on Desktop) */}
            {isAuthenticated && (
              <Link
                to="/account/notifications"
                className="hidden md:flex p-2 text-slate-600 hover:text-[#1A100B] hover:bg-[#F8F1E4] rounded-full transition-colors relative"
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

            {/* Customer Account / Login Button (Hidden on Mobile, shown on Desktop) */}
            <Link
              to={isAuthenticated ? '/account' : '/login'}
              className="hidden md:flex p-2 text-slate-600 hover:text-[#1A100B] hover:bg-[#F8F1E4] rounded-full transition-colors relative"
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
              className="p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors relative"
              aria-label="Bag"
              title="Shopping Bag"
            >
              <ShoppingBag className="w-5 h-5" />
              {productCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-bold text-white bg-[#E84E1B] rounded-full shadow-xs">
                  {productCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile Floating Long Search Option (Floats above page without pushing content down) */}
        {isMobileSearchOpen && (
          <div
            ref={mobileSearchContainerRef}
            className="md:hidden absolute top-full inset-x-0 z-50 bg-[#FAF7F2] border-b border-[#EDE8DF] shadow-[0_16px_36px_rgba(0,0,0,0.14)] px-3.5 py-2.5 animate-in slide-in-from-top-1 duration-150"
          >
            <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  ref={mobileSearchInputRef}
                  type="text"
                  placeholder="Search silhouettes, silks, zari, lehengas..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  className="w-full pl-9 pr-8 py-2 text-xs bg-white rounded-full border border-[#D4AF37]/50 shadow-xs focus:outline-none focus:border-[#001244] placeholder:text-slate-400 text-[#001244]"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen(false)}
                className="text-xs font-bold text-[#001244] hover:text-[#B27D31] px-2 py-1 shrink-0"
              >
                Cancel
              </button>
            </form>

            {/* Mobile Autocomplete Suggestions Dropdown */}
            {isSearchOpen && suggestions.length > 0 && (
              <div className="mt-2 bg-white border border-[#EDE8DF] shadow-2xl rounded-xl overflow-hidden py-1.5 animate-in fade-in duration-150 max-h-72 overflow-y-auto">
                <span className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 block border-b border-slate-100">
                  Suggested Silhouettes
                </span>
                <div>
                  {suggestions.map((item, i) => (
                    <button
                      key={i}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectSuggestion(item)}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-[#F8F1E4] hover:text-[#1A100B] flex items-center justify-between transition-colors gap-2 cursor-pointer"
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
        )}
      </header>

      {/* Mobile Floating Search Backdrop (dims background and closes search on tap) */}
      {isMobileSearchOpen && (
        <div
          className="md:hidden fixed inset-0 z-30 bg-black/25 backdrop-blur-2xs animate-in fade-in duration-150"
          onClick={() => setIsMobileSearchOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer Navigation */}
      <MobileNav
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
        menu={menu}
      />
    </>
  );
}

