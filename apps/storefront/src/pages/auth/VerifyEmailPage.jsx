import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, MailCheck, ArrowRight } from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function verify() {
      if (!token) {
        setStatus('error');
        setErrorMessage('Verification token missing. Please use the link provided in your email.');
        return;
      }

      try {
        await storefrontService.customerVerifyEmail({ token });
        if (isMounted) {
          setStatus('success');
        }
      } catch (err) {
        if (isMounted) {
          setStatus('error');
          setErrorMessage(
            err?.response?.data?.message ||
              err?.message ||
              'Verification link has expired or is invalid.'
          );
        }
      }
    }

    verify();

    return () => {
      isMounted = false;
    };
  }, [token]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8 bg-[#FAF7F2]">
      <div className="max-w-md w-full bg-white rounded-lg shadow-sm border border-[#E2E6EE] p-8 sm:p-10 relative overflow-hidden text-center">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9A6700] to-[#D4AF37]" />

        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700]">
          <MailCheck className="w-6 h-6" />
        </div>

        <span className="text-[10px] font-mono tracking-widest uppercase text-[#9A6700] font-bold block mb-1">
          Identity Verification
        </span>
        <h1 className="font-serif text-2xl font-bold text-[#001244] mb-3">
          Email Verification
        </h1>

        {status === 'verifying' && (
          <div className="py-8 space-y-3">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto" />
            <p className="text-xs text-slate-500">
              Verifying your credentials with Younora security vault...
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="py-6 space-y-4">
            <div className="w-10 h-10 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-sm font-semibold text-[#001244]">
              Email Verified Successfully
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your email address has been confirmed. You now have full access to high-jewelry reservations, order tracking, and bespoke services.
            </p>
            <div className="pt-4">
              <Link
                to="/account"
                className="inline-flex items-center gap-2 py-2.5 px-6 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <span>Go to My Account</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
              </Link>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="py-6 space-y-4">
            <div className="w-10 h-10 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
              <XCircle className="w-6 h-6" />
            </div>
            <h2 className="text-sm font-semibold text-rose-800">
              Verification Failed
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {errorMessage}
            </p>
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 py-2.5 px-5 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                <span>Sign In to Account</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default VerifyEmailPage;

