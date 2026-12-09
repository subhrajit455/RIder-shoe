import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, ChevronDown, Phone, User, LogOut, ChevronRight } from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

export function MobileNav({ isOpen, onClose, menu = [] }) {
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const { customer, isAuthenticated, logout } = useCustomerAuth();

  useEffect(() => {
    let timer;
    let raf1;
    let raf2;

    if (isOpen) {
      setShouldRender(true);
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      setIsVisible(false);
      timer = setTimeout(() => {
        setShouldRender(false);
      }, 300);
    }

    return () => {
      if (timer) clearTimeout(timer);
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!shouldRender) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shouldRender, onClose]);

  if (!shouldRender) return null;

  const toggleExpand = (idx) => {
    setExpandedIndex(expandedIndex === idx ? null : idx);
  };

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation menu">
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-[#001244]/55 backdrop-blur-xs transition-opacity duration-300 ease-out ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`ynr-mobile-drawer fixed inset-y-0 left-0 w-[82%] max-w-sm bg-white shadow-2xl border-r border-[#EDE8DF] flex flex-col will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header (Matches YOUNORA #001244 Safe Area & Brand Palette) */}
        <div className="h-16 px-5 bg-[#001244] text-white flex items-center justify-between border-b border-[#D4AF37]/30 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo-circle.png"
              alt="Rider Shoe and Fashion"
              className="w-9 h-9 rounded-full object-contain border border-[#D4AF37]/60 bg-white p-0.5 shrink-0"
              onError={(e) => {
                e.target.onerror = null;
                e.target.style.display = 'none';
              }}
            />
            <div>
              <span className="font-bold text-base tracking-[0.18em] block leading-none text-white">
                RIDER
              </span>
              <span className="text-[9px] uppercase tracking-[0.22em] text-[#FFE7A8] font-semibold block mt-1">
               SHOE & FASHION
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Categories */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
          {menu.map((audience, idx) => {
            const isExpanded = expandedIndex === idx;
            const categories = audience.categories || [];

            return (
              <div key={audience._id || idx} className="border-b border-[#EDE8DF]/80 pb-1.5">
                <button
                  type="button"
                  onClick={() => toggleExpand(idx)}
                  className="w-full flex items-center justify-between py-2.5 px-1 text-sm font-bold text-[#001244] uppercase tracking-wider hover:text-[#B27D31] transition-colors cursor-pointer"
                >
                  <span>{audience.name}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180 text-[#B27D31]' : ''
                    }`}
                  />
                </button>

                {isExpanded && categories.length > 0 && (
                  <div className="pl-3.5 py-2 space-y-2 bg-[#FAF7F2] border border-[#EDE8DF]/70 rounded-lg p-3 mt-1 mb-1.5">
                    {categories.map((cat) => (
                      <div key={cat._id || cat.slug} className="space-y-1">
                        <Link
                          to={`/products?category=${cat.slug || cat._id}`}
                          onClick={onClose}
                          className="font-semibold text-xs text-[#001244] hover:text-[#B27D31] block py-1 transition-colors"
                        >
                          {cat.name}
                        </Link>
                        {Array.isArray(cat.subcategories) && cat.subcategories.length > 0 && (
                          <div className="pl-2.5 border-l border-[#D4AF37]/40 space-y-1">
                            {cat.subcategories.map((sub) => (
                              <Link
                                key={sub._id || sub.slug}
                                to={`/products?subcategory=${sub.slug || sub._id}`}
                                onClick={onClose}
                                className="text-[11px] text-slate-600 hover:text-[#001244] block py-0.5 transition-colors"
                              >
                                {sub.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-4 space-y-1.5 text-xs">
            <Link
              to="/products"
              onClick={onClose}
              className="flex items-center justify-between py-2.5 px-3 rounded-lg bg-[#FAF7F2] border border-[#EDE8DF] text-[#001244] font-semibold hover:border-[#D4AF37]/60 hover:text-[#B27D31] transition-colors"
            >
              <span>Explore All Garments</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#B27D31]" />
            </Link>

            <div className="pt-1 space-y-0.5">
              <Link
                to="/pages/about-us"
                onClick={onClose}
                className="block py-2 px-3 rounded-lg text-slate-600 hover:bg-[#FAF7F2] hover:text-[#001244] transition-colors"
              >
                Atelier Heritage &amp; Craftsmanship
              </Link>

              <Link
                to="/pages/shipping-returns"
                onClick={onClose}
                className="block py-2 px-3 rounded-lg text-slate-600 hover:bg-[#FAF7F2] hover:text-[#001244] transition-colors"
              >
                Complimentary Shipping &amp; Returns
              </Link>
            </div>

            <div className="pt-3 mt-3 border-t border-[#EDE8DF] space-y-1">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/account"
                    onClick={onClose}
                    className="flex items-center gap-2.5 py-2.5 px-3 rounded-lg text-[#001244] font-semibold hover:bg-[#FAF7F2] hover:text-[#B27D31] transition-colors"
                  >
                    <User className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span className="truncate">My Account ({customer?.name || 'Client'})</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 py-2.5 px-3 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={onClose}
                  className="flex items-center gap-2.5 py-2.5 px-3 rounded-lg bg-[#001244] text-white font-semibold hover:bg-[#001b66] transition-colors"
                >
                  <User className="w-4 h-4 text-[#FFE7A8] shrink-0" />
                  <span>Sign In / Register</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FAF7F2] border-t border-[#EDE8DF] text-xs text-slate-600 space-y-1.5 shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#001244]">
            <Phone className="w-3.5 h-3.5 text-[#B27D31] shrink-0" />
            <span>Concierge Hotline: +91 83273 23942</span>
          </div>
          <p className="text-[10px] text-slate-400">
            GSTIN: 07AAAAA0000A1Z5 &bull; State Code: 19 (West Bengal)
          </p>
        </div>
      </div>
    </div>
  );
}
