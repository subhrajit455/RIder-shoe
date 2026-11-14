import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, KeyRound, CheckCircle2 } from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please provide your registered email address');
      return;
    }

    try {
      setIsSubmitting(true);
      await storefrontService.customerForgotPassword({ email: email.trim().toLowerCase() });
      setIsSubmitted(true);
      toast.success('Password reset link dispatched');
    } catch {
      // Rule 9: Prevent email enumeration - show success even on error
      setIsSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8 bg-[#FAF7F2]">
      <div className="max-w-md w-full bg-white rounded-lg shadow-sm border border-[#E2E6EE] p-8 sm:p-10 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9A6700] to-[#D4AF37]" />

        <div className="text-center mb-8">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700]">
            <KeyRound className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-mono tracking-widest uppercase text-[#9A6700] font-bold block mb-1">
            Account Recovery
          </span>
          <h1 className="font-serif text-2xl font-bold text-[#001244]">
            Forgot Password
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            Enter your registered email address and our luxury concierge will send you instructions to securely reset your credentials.
          </p>
        </div>

        {isSubmitted ? (
          <div className="text-center py-4 space-y-4">
            <div className="w-10 h-10 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-[#001244]">
              Instructions Dispatched
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              If an Atelier account exists for <span className="font-semibold text-slate-800">{email}</span>, a secure password recovery link has been dispatched to your inbox.
            </p>
            <div className="pt-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#001244] hover:text-[#9A6700]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Sign In</span>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div
                role="alert"
                className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="forgot-email"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@haute-couture.in"
                  className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244] transition-colors"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase transition-colors shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? 'Transmitting...' : 'Send Recovery Instructions'}
            </button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#001244]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default ForgotPasswordPage;

