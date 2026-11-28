import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ChevronDown, Phone, Sparkles, User, LogOut } from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

export function MobileNav({ isOpen, onClose, menu = [] }) {
  const [expandedIndex, setExpandedIndex] = useState(null);
  const { customer, isAuthenticated, logout } = useCustomerAuth();

  if (!isOpen) return null;

  const toggleExpand = (idx) => {
    setExpandedIndex(expandedIndex === idx ? null : idx);
  };

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#1A100B]/70 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="ynr-mobile-drawer fixed inset-y-0 left-0 w-4/5 max-w-sm bg-white shadow-2xl flex flex-col animate-in slide-in-from-left duration-300">
        {/* Header */}
        <div className="h-16 px-5 bg-[#1A100B] text-white flex items-center justify-between border-b border-[#D9A441]/30">
          <div>
            <span className="  font-bold text-base tracking-widest block leading-none">
              YOUNORA
            </span>
            <span className="text-[9px] uppercase tracking-[0.2em] text-[#FFE7A8] font-semibold block mt-0.5">
              LUXURY FASHION
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white rounded"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Categories */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {menu.map((audience, idx) => {
            const isExpanded = expandedIndex === idx;
            const categories = audience.categories || [];

            return (
              <div key={audience._id || idx} className="border-b border-slate-100 pb-2">
                <button
                  type="button"
                  onClick={() => toggleExpand(idx)}
                  className="w-full flex items-center justify-between py-2 text-sm   font-bold text-[#1A100B] uppercase tracking-wide hover:text-[#B07D2A]"
                >
                  <span>{audience.name}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-[#D9A441]' : ''
                      }`}
                  />
                </button>

                {isExpanded && categories.length > 0 && (
                  <div className="pl-3 py-1 space-y-2 bg-[#F8F1E4] rounded-sm p-3 mt-1">
                    {categories.map((cat) => (
                      <div key={cat._id || cat.slug} className="space-y-1">
                        <Link
                          to={`/products?category=${cat.slug || cat._id}`}
                          onClick={onClose}
                          className="font-medium text-xs text-[#1A100B] hover:text-[#B07D2A] block py-1  "
                        >
                          {cat.name}
                        </Link>
                        {Array.isArray(cat.subcategories) && cat.subcategories.length > 0 && (
                          <div className="pl-2 space-y-1">
                            {cat.subcategories.map((sub) => (
                              <Link
                                key={sub._id || sub.slug}
                                to={`/products?subcategory=${sub.slug || sub._id}`}
                                onClick={onClose}
                                className="text-[11px] text-slate-600 hover:text-[#1A100B] block py-0.5"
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

          <div className="pt-4 space-y-2 text-xs">
            <Link
              to="/products"
              onClick={onClose}
              className="flex items-center gap-2 py-2 text-[#1A100B] font-semibold hover:text-[#B07D2A]"
            >
              {/* <Sparkles className="w-4 h-4 text-[#D9A441]" /> */}
              <span>Explore All Garments</span>
            </Link>

            <Link
              to="/pages/about-us"
              onClick={onClose}
              className="block py-2 text-slate-600 hover:text-[#1A100B]"
            >
              Atelier Heritage & Craftsmanship
            </Link>

            <Link
              to="/pages/shipping-returns"
              onClick={onClose}
              className="block py-2 text-slate-600 hover:text-[#1A100B]"
            >
              Complimentary Shipping & Returns
            </Link>

            <div className="pt-3 my-1 border-t border-slate-100">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/account"
                    onClick={onClose}
                    className="flex items-center gap-2 py-2 text-[#001244] font-semibold hover:text-[#B07D2A]"
                  >
                    <User className="w-4 h-4 text-[#D4AF37]" />
                    <span>My Account ({customer?.name || 'Client'})</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      onClose();
                    }}
                    className="w-full flex items-center gap-2 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={onClose}
                  className="flex items-center gap-2 py-2 text-[#001244] font-semibold hover:text-[#B07D2A]"
                >
                  <User className="w-4 h-4 text-[#D4AF37]" />
                  <span>Sign In / Register</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F8F1E4] border-t border-slate-200 text-xs text-slate-600 space-y-2">
          <div className="flex items-center gap-2 text-[11px]">
            <Phone className="w-3.5 h-3.5 text-[#B07D2A]" />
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
