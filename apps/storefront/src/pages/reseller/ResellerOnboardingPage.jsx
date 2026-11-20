import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Building,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function ResellerOnboardingPage() {
  const { customer, refreshProfile } = useCustomerAuth();
  const toast = useToast();

  const [formData, setFormData] = useState({
    businessName: customer?.resellerBusinessName || customer?.name || '',
    senderName: customer?.senderName || customer?.resellerBusinessName || customer?.name || '',
    pan: '',
    payoutMethod: 'BANK', // 'BANK' | 'UPI'
    bankName: '',
    accountNumber: '',
    ifsc: '',
    accountHolder: customer?.name || '',
    upiId: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resellerStatus, setResellerStatus] = useState(customer?.resellerStatus || 'NONE');

  useEffect(() => {
    async function loadReseller() {
      try {
        const res = await storefrontService.getResellerProfile();
        const data = res?.data || res;
        if (data) {
          setResellerStatus(data.status || data.resellerStatus || 'NONE');
          if (data.businessName) {
            setFormData((prev) => ({
              ...prev,
              businessName: data.businessName,
              senderName: data.senderName || data.businessName,
            }));
          }
        }
      } catch {
        // Not yet active
      }
    }
    loadReseller();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInstantActivation = async () => {
    try {
      setIsSubmitting(true);
      await storefrontService.activateReseller({
        senderName: formData.senderName.trim() || formData.businessName.trim() || undefined,
      });
      await refreshProfile();
      setResellerStatus('APPROVED');
      toast.success('Your Reseller Partner status has been instantly activated');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Activation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyWithBank = async (e) => {
    e.preventDefault();

    if (!formData.businessName.trim()) {
      toast.error('Business name is required');
      return;
    }

    if (formData.payoutMethod === 'BANK') {
      if (!formData.bankName.trim() || !formData.accountNumber.trim() || !formData.ifsc.trim()) {
        toast.error('Complete bank name, account number, and IFSC code');
        return;
      }
    } else {
      if (!formData.upiId.trim() || !formData.upiId.includes('@')) {
        toast.error('Please enter a valid UPI handle (e.g. name@okhdfcbank)');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const payoutDetails = {
        method: formData.payoutMethod,
        pan: formData.pan.trim().toUpperCase() || undefined,
        accountHolder: formData.accountHolder.trim(),
        ...(formData.payoutMethod === 'BANK'
          ? {
              bankName: formData.bankName.trim(),
              accountNumber: formData.accountNumber.trim(),
              ifsc: formData.ifsc.trim().toUpperCase(),
            }
          : {
              upiId: formData.upiId.trim(),
            }),
      };

      await storefrontService.applyReseller({
        businessName: formData.businessName.trim(),
        payoutDetails,
      });

      // Also trigger instant activation if eligible
      try {
        await storefrontService.activateReseller({
          senderName: formData.senderName.trim() || formData.businessName.trim(),
        });
      } catch {
        // Fallback to application status
      }

      await refreshProfile();
      setResellerStatus('APPROVED');
      toast.success('Reseller onboarding details saved and verified');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to submit onboarding');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-8">
      {/* Status Card */}
      <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-2xs p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-bold text-[#001244] flex items-center gap-2">
              <Briefcase className="w-4 h-4 sm:w-5 sm:h-5 text-[#9A6700]" />
              <span>Reseller Verification & Payout Settings</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Configure your store branding and banking credentials to receive commission payouts.
            </p>
          </div>

          <div>
            {resellerStatus === 'APPROVED' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                VERIFIED & ACTIVE
              </span>
            ) : resellerStatus === 'PENDING' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-amber-100 text-amber-800">
                <Clock className="w-4 h-4 text-amber-600" />
                APPLICATION IN REVIEW
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-slate-100 text-slate-700">
                <AlertCircle className="w-4 h-4 text-slate-500" />
                NOT ACTIVATED
              </span>
            )}
          </div>
        </div>

        {/* 1-Click Instant Activation Banner (if not approved yet) */}
        {resellerStatus !== 'APPROVED' && (
          <div className="my-6 p-4 rounded-lg bg-[#FAF7F2] border border-[#D4AF37]/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Sparkles className="w-6 h-6 text-[#9A6700] shrink-0" />
              <div>
                <h3 className="text-xs font-bold text-[#001244]">
                  Instant 1-Click Reseller Activation
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Activate your reseller partner privileges right now to start sharing catalogs and earning margins immediately.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleInstantActivation}
              disabled={isSubmitting}
              className="px-5 py-2 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50 whitespace-nowrap shadow-xs"
            >
              {isSubmitting ? 'Activating...' : 'Instant Activation'}
            </button>
          </div>
        )}

        {/* Form for Business & Payout Setup */}
        <form onSubmit={handleApplyWithBank} className="space-y-6 max-w-2xl mt-4">
          {/* Section 1: Business Branding */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              1. Boutique & Sender Identity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="onb-biz-name"
                  className="block text-xs font-semibold text-slate-700 uppercase mb-1"
                >
                  Business / Boutique Name *
                </label>
                <input
                  id="onb-biz-name"
                  name="businessName"
                  type="text"
                  required
                  value={formData.businessName}
                  onChange={handleChange}
                  placeholder="Devina Haute Couture"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Printed as the primary business header on client invoices.
                </p>
              </div>

              <div>
                <label
                  htmlFor="onb-sender-name"
                  className="block text-xs font-semibold text-slate-700 uppercase mb-1"
                >
                  Sender Name on Shipping Label
                </label>
                <input
                  id="onb-sender-name"
                  name="senderName"
                  type="text"
                  value={formData.senderName}
                  onChange={handleChange}
                  placeholder="Devina Roy"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Replaces "Younora" on the dispatch package outer label.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Tax PAN */}
          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              2. Tax & Compliance
            </h3>
            <div className="max-w-xs">
              <label
                htmlFor="onb-pan"
                className="block text-xs font-semibold text-slate-700 uppercase mb-1"
              >
                PAN Number (Optional)
              </label>
              <input
                id="onb-pan"
                name="pan"
                type="text"
                maxLength={10}
                value={formData.pan}
                onChange={handleChange}
                placeholder="ABCDE1234F"
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Required for Section 194-O TDS compliance on payouts exceeding ₹50,000.
              </p>
            </div>
          </div>

          {/* Section 3: Payout Destination */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                3. Payout Destination (Bank or UPI)
              </h3>
              <div className="flex items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="payoutMethod"
                    value="BANK"
                    checked={formData.payoutMethod === 'BANK'}
                    onChange={() => setFormData({ ...formData, payoutMethod: 'BANK' })}
                    className="text-[#001244] focus:ring-[#001244]"
                  />
                  <span>Bank Account</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="payoutMethod"
                    value="UPI"
                    checked={formData.payoutMethod === 'UPI'}
                    onChange={() => setFormData({ ...formData, payoutMethod: 'UPI' })}
                    className="text-[#001244] focus:ring-[#001244]"
                  />
                  <span>UPI ID</span>
                </label>
              </div>
            </div>

            {formData.payoutMethod === 'BANK' ? (
              <div className="space-y-3 bg-slate-50 p-4 rounded border border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="onb-bank-name"
                      className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                    >
                      Bank Name *
                    </label>
                    <input
                      id="onb-bank-name"
                      name="bankName"
                      type="text"
                      required
                      value={formData.bankName}
                      onChange={handleChange}
                      placeholder="HDFC Bank"
                      className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244] bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onb-holder"
                      className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                    >
                      Account Holder Name *
                    </label>
                    <input
                      id="onb-holder"
                      name="accountHolder"
                      type="text"
                      required
                      value={formData.accountHolder}
                      onChange={handleChange}
                      placeholder="Devina Roy"
                      className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244] bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="onb-acc-no"
                      className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                    >
                      Account Number *
                    </label>
                    <input
                      id="onb-acc-no"
                      name="accountNumber"
                      type="text"
                      required
                      value={formData.accountNumber}
                      onChange={handleChange}
                      placeholder="50100234567890"
                      className="w-full px-3 py-1.5 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244] bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onb-ifsc"
                      className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                    >
                      IFSC Code *
                    </label>
                    <input
                      id="onb-ifsc"
                      name="ifsc"
                      type="text"
                      required
                      maxLength={11}
                      value={formData.ifsc}
                      onChange={handleChange}
                      placeholder="HDFC0001234"
                      className="w-full px-3 py-1.5 text-xs font-mono uppercase rounded border border-slate-300 focus:outline-none focus:border-[#001244] bg-white"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 p-4 rounded border border-slate-200">
                <label
                  htmlFor="onb-upi"
                  className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                >
                  UPI Handle *
                </label>
                <input
                  id="onb-upi"
                  name="upiId"
                  type="text"
                  required
                  value={formData.upiId}
                  onChange={handleChange}
                  placeholder="devina@okhdfcbank"
                  className="w-full sm:w-80 px-3 py-1.5 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244] bg-white"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Instant payouts directly to GPay, PhonePe, Paytm, or BHIM.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="py-3 px-6 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-xs flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Submitting Details...</span>
              ) : (
                <>
                  <span>Save Reseller Credentials</span>
                  <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ResellerOnboardingPage;
