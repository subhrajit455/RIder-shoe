import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Sparkles, User, Mail, Phone, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { useCart, getPendingAction, clearPendingAction } from '../../context/CartContext';
import { useToast } from '@younora/shared-ui';

export function RegisterPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useCustomerAuth();
  const { addToCart, toggleWishlist } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const redirectPath =
    location.state?.from?.pathname ||
    searchParams.get('redirect') ||
    '/account';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setError('Name must be at least 2 characters');
      return;
    }
    if (!formData.email.trim()) {
      setError('Please provide a valid email address');
      return;
    }
    if (formData.phone && !/^[6-9]\d{9}$/.test(formData.phone.trim())) {
      setError('Please provide a valid 10-digit Indian mobile number');
      return;
    }
    if (!formData.password || formData.password.length < 8) {
      setError('Password must be at least 8 characters in length');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (!agreeTerms) {
      setError('Please accept the Younora terms and luxury commerce policies');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      };
      if (formData.phone.trim()) {
        payload.phone = formData.phone.trim();
      }

      await register(payload);
      toast.success('Your Younora Atelier account has been created');

      // Automatically execute pending cart or wishlist action initiated before registration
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
      const msg = err?.response?.data?.message || err?.message || 'Registration failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8 bg-[#FAF7F2]">
      <div className="max-w-lg w-full bg-white rounded-lg shadow-sm border border-[#E2E6EE] p-8 sm:p-10 relative overflow-hidden">
        {/* Luxury Gold Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9A6700] to-[#D4AF37]" />

        <div className="text-center mb-8">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700]">
            <Sparkles className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-mono tracking-widest uppercase text-[#9A6700] font-bold block mb-1">
            Bespoke Membership
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
            Create Atelier Account
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            Join the Younora collective for order tracking, verified batch lineage, and curated luxury Indian couture.
          </p>
        </div>

        {searchParams.get('redirect') === '/checkout' && (
          <div className="mb-6 p-3.5 rounded-md bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#9A6700] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold block text-[#001244]">Create Account to Complete Checkout</span>
              <span className="text-slate-600">Register your bespoke patron account to place your order. All garments in your bag are preserved.</span>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Full Name *
            </label>
            <div className="relative">
              <input
                id="reg-name"
                name="name"
                type="text"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder="Devina Roy"
                className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
              />
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Email Address *
            </label>
            <div className="relative">
              <input
                id="reg-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="devina.roy@luxury.in"
                className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-phone"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Mobile Number (Optional)
            </label>
            <div className="relative">
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                maxLength={10}
                value={formData.phone}
                onChange={handleChange}
                placeholder="9876543210"
                className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
              />
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              For instant SMS delivery tracking and concierge updates
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Password *
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Min 8 chars"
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

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Confirm Password *
              </label>
              <div className="relative">
                <input
                  id="reg-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Repeat password"
                  className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-600">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#001244] focus:ring-[#001244]"
              />
              <span>
                I agree to the{' '}
                <Link to="/pages/terms" className="text-[#001244] font-medium underline">
                  Terms of Service
                </Link>{' '}
                and acknowledge the{' '}
                <Link to="/pages/privacy-policy" className="text-[#001244] font-medium underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-4 py-3 px-4 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span>Creating Atelier Profile...</span>
            ) : (
              <>
                <span>Complete Registration</span>
                <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-600">
            Already registered?{' '}
            <Link
              to={redirectPath && redirectPath !== '/account' ? `/login?redirect=${encodeURIComponent(redirectPath)}` : '/login'}
              className="font-semibold text-[#001244] hover:text-[#9A6700] underline"
            >
              Sign In Instead
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;

