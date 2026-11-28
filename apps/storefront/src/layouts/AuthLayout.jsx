import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ErrorBoundary } from '../components/common/ErrorBoundary';

export function AuthLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#EEF2F6] text-[#001244] selection:bg-[#F25A24] selection:text-white">
      {/* 4. Minimal Distraction-Free Header */}
      <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/70 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src="/logo.png"
              alt="Younora"
              className="h-9 w-9 object-contain rounded-full shadow-2xs ring-1 ring-slate-200 group-hover:scale-105 transition-transform"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <div>
              <span className="font-sans font-extrabold text-base tracking-tight text-slate-900 block leading-tight">
                YOUNORA
              </span>
              <span className="text-[7.5px] uppercase tracking-[0.2em] text-[#F25A24] font-bold block mt-0.5">
                LUXURY FASHION
              </span>
            </div>
          </Link>

          {/* Back to Shopping Link */}
          <Link
            to="/products"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#F25A24] py-1.5 px-3.5 sm:px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-all shadow-2xs group"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:-translate-x-0.5 group-hover:text-[#F25A24] transition-transform" />
            <span>Back to Shopping</span>
          </Link>
        </div>
      </header>

      {/* Main Authentication Content Viewport (Centered Card Container) */}
      <main className="flex-1 flex items-center justify-center py-8 sm:py-12 lg:py-16 px-4 sm:px-6">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* 4. Minimal Distraction-Free Footer */}
      <footer className="w-full bg-white/70 border-t border-slate-200/70 py-5 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <p className="text-[11px] text-slate-500">
            &copy; 2026 YOUNORA Haute Couture. All rights reserved.
          </p>

          <div className="flex items-center gap-5 text-[11px] font-medium text-slate-600">
            <Link
              to="/pages/privacy-policy"
              className="hover:text-[#F25A24] transition-colors"
            >
              Privacy Policy
            </Link>
            <span className="text-slate-300">&bull;</span>
            <Link
              to="/pages/terms"
              className="hover:text-[#F25A24] transition-colors"
            >
              Terms & Conditions
            </Link>
            <span className="text-slate-300">&bull;</span>
            <Link
              to="/contact"
              className="hover:text-[#F25A24] transition-colors"
            >
              Customer Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default AuthLayout;
