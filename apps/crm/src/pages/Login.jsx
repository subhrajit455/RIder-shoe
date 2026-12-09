import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button, Input } from '@younora/shared-ui';
import { Mail, Lock, AlertCircle, AlertTriangle, ArrowRight, Eye, EyeOff } from 'lucide-react';

export function Login() {
  const [searchParams] = useSearchParams();
  const isExpired = searchParams.get('expired') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      const from = location.state?.from?.pathname;
      const destination = from && from !== '/login' ? from : '/';
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, isLoading, location.state, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both your administrator email and password.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      await login(email.trim(), password);
      const from = location.state?.from?.pathname;
      const destination = from && from !== '/login' ? from : '/';
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please verify your email and password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemoSuperAdmin = () => {
    if (!import.meta.env.DEV) return;
    setEmail(import.meta.env.VITE_DEV_ADMIN_EMAIL || 'admin@younora.com');
    setPassword(import.meta.env.VITE_DEV_ADMIN_PASSWORD || 'SuperAdmin@123456');
    setError('');
  };

  const fillDemoStaff = () => {
    if (!import.meta.env.DEV) return;
    setEmail(import.meta.env.VITE_DEV_STAFF_EMAIL || 'ops@younora.com');
    setPassword(import.meta.env.VITE_DEV_STAFF_PASSWORD || 'DemoPass@123');
    setError('');
  };

  return (
    <div className="min-h-screen bg-ynr-navy-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-ynr-navy-800/50 rounded-full blur-3xl pointer-events-none" />

      {/* Login Card */}
      <div className="w-full max-w-md bg-white rounded-sm border border-slate-200/80 shadow-2xl p-8 relative z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Emblem */}
        <div className="flex flex-col items-center text-center mb-8">
          <img
            src="/logo.png"
            alt="Rider Shoe and Fashion Logo"
            className="h-20 w-20 object-contain drop-shadow-md mb-3"
          />
          <h1 className="text-2xl   font-bold text-ynr-navy-900 tracking-wide">
            RIDER SHOE & FASHION
          </h1>
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-ynr-gold-600 mt-0.5">
            Store Administration
          </p>
        </div>

        {/* Session Expired Notice */}
        {isExpired ? (
          <div className="mb-6 p-3 rounded-sm bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-semibold">Session Expired</p>
              <p className="text-amber-700 mt-0.5">Your security session has expired. Please sign in again.</p>
            </div>
          </div>
        ) : null}

        {/* Error Alert */}
        {error ? (
          <div className="mb-6 p-3 rounded-sm bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <p>{error}</p>
          </div>
        ) : null}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Staff Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@younora.com"
            leftIcon={Mail}
            disabled={isSubmitting}
            required
            autoComplete="email"
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={Lock}
              disabled={isSubmitting}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-[34px] text-slate-400 hover:text-[#001244] focus:outline-none"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <Button
            type="submit"
            variant="dark"
            size="lg"
            className="w-full mt-2"
            isLoading={isSubmitting}
            rightIcon={ArrowRight}
          >
            Sign In to CRM
          </Button>
        </form>

        {/* Quick Demo Login Preset Helper (Development Only) */}
        {import.meta.env.DEV && (
          <div className="mt-8 pt-4 border-t border-slate-100 flex flex-col items-center gap-1.5">
            <p className="text-[11px] text-slate-400 mb-1">Development Access Presets</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={fillDemoSuperAdmin}
                className="text-xs text-[#001244] font-medium hover:text-[#D4AF37] transition-colors underline underline-offset-2"
              >
                Super Admin
              </button>
              <span className="text-slate-300">&bull;</span>
              <button
                type="button"
                onClick={fillDemoStaff}
                className="text-xs text-[#001244] font-medium hover:text-[#D4AF37] transition-colors underline underline-offset-2"
              >
                Operations Staff
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <p className="mt-8 text-xs text-slate-400 text-center font-mono">
        Secured with rotating JWT refresh cookies &bull; IST Timezone
      </p>
    </div>
  );
}

