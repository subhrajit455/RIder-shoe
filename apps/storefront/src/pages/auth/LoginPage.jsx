import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Crown, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { useCart, getPendingAction, clearPendingAction } from '../../context/CartContext';
import { useToast } from '@younora/shared-ui';

export function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useCustomerAuth();
  const { addToCart, toggleWishlist } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const redirectPath =
    location.state?.from?.pathname ||
    searchParams.get('redirect') ||
    '/account';

  const pendingAction = getPendingAction();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError('Please enter your mobile number or email address and password');
      return;
    }

    try {
      setIsSubmitting(true);
      const user = await login(identifier.trim(), password);
      if (user?.mustChangePassword) {
        toast.info('Temporary password detected. Please update your password in Profile.');
      } else {
        toast.success('Welcome back to Younora Atelier');
      }

      // Automatically execute pending cart or wishlist action initiated before login
      const pending = getPendingAction();
      let targetPath = redirectPath;
      if (pending) {
        if (pending.type === 'add_to_cart' && pending.product) {
          await addToCart(pending.product, pending.variant, pending.qty || 1);
          const garmentTitle = pending.product.name || pending.product.title || 'selected garment';
          toast.success(`Added ${garmentTitle} to your atelier bag`);
        } else if (pending.type === 'wishlist' && pending.product) {
          await toggleWishlist(pending.product);
          const garmentTitle = pending.product.name || pending.product.title || 'selected garment';
          toast.success(`Saved ${garmentTitle} to your wishlist`);
        }
        if (pending.redirectTo) {
          targetPath = pending.redirectTo;
        }
        clearPendingAction();
      }

      navigate(targetPath, { replace: true });
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Invalid login credentials';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8 bg-[#FAF7F2]">
      <div className="max-w-md w-full bg-white rounded-lg shadow-sm border border-[#E2E6EE] p-8 sm:p-10 relative overflow-hidden">
        {/* Subtle Luxury Gold Accent Top Border */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9A6700] to-[#D4AF37]" />

        <div className="text-center mb-8">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700]">
            <Crown className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-mono tracking-widest uppercase text-[#9A6700] font-bold block mb-1">
            Younora Client Privilege
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
            Sign In to Atelier
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            Access your curated bespoke orders, verified reviews, saved silks, and reseller earnings.
          </p>
        </div>

        {searchParams.get('redirect') === '/checkout' && (
          <div className="mb-6 p-3.5 rounded-md bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <Crown className="w-4 h-4 text-[#9A6700] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold block text-[#001244]">Sign in to Complete Checkout</span>
              <span className="text-slate-600">Please authenticate your account to place your couture order. All items in your bag are preserved.</span>
            </div>
          </div>
        )}

        {pendingAction?.type === 'add_to_cart' && (
          <div className="mb-6 p-3.5 rounded-md bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <Crown className="w-4 h-4 text-[#9A6700] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold block text-[#001244]">Sign In to Add to Bag</span>
              <span className="text-slate-600">
                Sign in to automatically save <strong>{pendingAction.product?.name || pendingAction.product?.title || 'your selected garment'}</strong> into your shopping bag.
              </span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="customer-identifier"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Mobile Number or Email
            </label>
            <div className="relative">
              <input
                id="customer-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="client@haute-couture.in"
                className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="customer-password"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-[11px] font-medium text-[#9A6700] hover:underline"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="customer-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>Enter Atelier</span>
                <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-600">
            Don't have an Atelier account yet?{' '}
            <Link
              to={redirectPath && redirectPath !== '/account' ? `/register?redirect=${encodeURIComponent(redirectPath)}` : '/register'}
              className="font-semibold text-[#001244] hover:text-[#9A6700] underline"
            >
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
