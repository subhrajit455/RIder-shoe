import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  RotateCcw,
  ShieldCheck,
  PackageCheck,
  Clock,
  Sparkles,
  Send,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { useToast } from '@younora/shared-ui';

export function ReturnPolicyPage() {
  const [searchParams] = useSearchParams();
  const prefillOrderNo = searchParams.get('orderNo') || '';

  const { customer } = useCustomerAuth();
  const toast = useToast();

  const [returnPhone, setReturnPhone] = useState('+91 98765 43210');
  const [formData, setFormData] = useState({
    orderNo: prefillOrderNo,
    name: customer?.name || '',
    email: customer?.email || '',
    phone: customer?.phone || '',
    reason: 'SIZE_EXCHANGE',
    message: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (typeof storefrontService?.getSettings === 'function') {
      try {
        const resPromise = storefrontService.getSettings();
        if (resPromise?.then) {
          resPromise
            .then((res) => {
              const s = res?.data || res || {};
              const p = s?.store?.returnPhone || s?.returns?.returnPhone || s?.store?.phone;
              if (p) setReturnPhone(p);
            })
            .catch(() => {});
        }
      } catch {
        // Ignore settings fetch failure
      }
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setError('Please provide your name, contact email, and specific return or exchange notes.');
      return;
    }

    try {
      setIsSubmitting(true);
      const subject = `Return / Exchange Request — ${formData.orderNo ? `Order #${formData.orderNo}` : 'Concierge Enquiry'} [${formData.reason}]`;
      const fullMessage = `Order No: ${formData.orderNo || 'N/A'}\nReason Category: ${formData.reason}\n\nClient Message:\n${formData.message.trim()}`;

      await storefrontService.submitEnquiry({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || undefined,
        subject,
        message: fullMessage,
      });

      setIsSuccess(true);
      toast.success('Your concierge return request has been lodged');
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to submit request';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-12 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Hero */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-white border border-[#D4AF37]/50 flex items-center justify-center text-[#9A6700] shadow-xs">
            <RotateCcw className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-mono tracking-widest uppercase text-[#9A6700] font-bold block mb-1">
            Younora Quality Promise
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#001244]">
            Concierge Returns & Exchanges
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-3 leading-relaxed">
            Every Younora couture silhouette is tailored from pure certified handloom silks. If your garment does not exceed your expectations, our luxury concierge ensures an effortless return or size exchange.
          </p>
        </div>

        {/* 3 Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white p-6 rounded-lg border border-[#E2E6EE] shadow-xs flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-[#FAF7F2] text-[#001244] flex items-center justify-center mb-3">
              <Clock className="w-5 h-5 text-[#9A6700]" />
            </div>
            <h3 className="font-serif font-bold text-sm text-[#001244]">
              7-Day Inspection Window
            </h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Initiate your return or bespoke alteration within 7 calendar days of confirmed delivery dispatch.
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg border border-[#E2E6EE] shadow-xs flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-[#FAF7F2] text-[#001244] flex items-center justify-center mb-3">
              <ShieldCheck className="w-5 h-5 text-[#9A6700]" />
            </div>
            <h3 className="font-serif font-bold text-sm text-[#001244]">
              Security Tag & Condition
            </h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Garments must remain unaltered, unworn, in original luxury muslin dust bags with the unbroken security tag.
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg border border-[#E2E6EE] shadow-xs flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-[#FAF7F2] text-[#001244] flex items-center justify-center mb-3">
              <PackageCheck className="w-5 h-5 text-[#9A6700]" />
            </div>
            <h3 className="font-serif font-bold text-sm text-[#001244]">
              Complimentary Doorstep Pickup
            </h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Once approved by our concierge, Bigship couriers will inspect and collect the parcel directly from your home.
            </p>
          </div>
        </div>

        {/* Direct Phone Concierge Box (§6.7 / §7.8) */}
        <div className="bg-[#FAF7F2] rounded-xl border border-[#D4AF37]/40 shadow-xs p-6 mb-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-white border border-[#D4AF37] flex items-center justify-center text-[#9A6700] shrink-0 shadow-xs">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-base font-bold text-[#001244]">
                Call Us to Initiate Return / Exchange
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Speak directly with a concierge specialist for instant return approvals and reverse pickup scheduling.
              </p>
            </div>
          </div>
          <a
            href={`tel:${returnPhone.replace(/\s+/g, '')}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#001244] text-[#FFE7A8] hover:bg-[#001a5e] text-xs font-semibold font-mono shadow-xs transition-colors shrink-0"
          >
            <span>Call {returnPhone}</span>
          </a>
        </div>

        {/* Return Concierge Form Desk */}
        <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-sm p-8 sm:p-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9A6700] to-[#D4AF37]" />

          <div className="max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-[#FAF7F2] text-[#9A6700] border border-[#D4AF37]/30 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                White-Glove Service
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#001244]">
                Contact Us to Return or Exchange
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Submit your order details below and our concierge team will respond within 24 operational business hours.
              </p>
            </div>

            {isSuccess ? (
              <div className="text-center py-8 space-y-4 bg-[#FAF7F2]/60 rounded-lg p-6 border border-[#E2E6EE]">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="font-serif text-lg font-bold text-[#001244]">
                  Concierge Request Received
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                  Thank you. Your request regarding <span className="font-mono font-semibold text-slate-800">{formData.orderNo || 'your purchase'}</span> has been assigned to a senior concierge specialist. We will contact you via email and SMS with return instructions.
                </p>
                <div className="pt-4 flex items-center justify-center gap-4">
                  <Link
                    to="/account/orders"
                    className="px-5 py-2.5 rounded bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors"
                  >
                    View My Orders
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSuccess(false);
                      setFormData({
                        orderNo: '',
                        name: customer?.name || '',
                        email: customer?.email || '',
                        phone: customer?.phone || '',
                        reason: 'SIZE_EXCHANGE',
                        message: '',
                      });
                    }}
                    className="px-4 py-2.5 rounded border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 font-medium"
                  >
                    Submit Another Request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="p-3 rounded bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="ret-order-no"
                      className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                    >
                      Order Number (e.g. YNR-2611-00001)
                    </label>
                    <input
                      id="ret-order-no"
                      type="text"
                      value={formData.orderNo}
                      onChange={(e) => setFormData({ ...formData, orderNo: e.target.value })}
                      placeholder="YNR-XXXX-XXXXX"
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ret-reason"
                      className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                    >
                      Nature of Request *
                    </label>
                    <select
                      id="ret-reason"
                      value={formData.reason}
                      onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                    >
                      <option value="SIZE_EXCHANGE">Size or Fitting Exchange</option>
                      <option value="COLOR_STYLE">Color or Silhouette Change</option>
                      <option value="DEFECT_DAMAGE">Transit Damage or Weave Flaw</option>
                      <option value="NOT_AS_DESCRIBED">Discrepancy with Order</option>
                      <option value="OTHER">Other Concierge Inquiry</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="ret-name"
                      className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                    >
                      Client Name *
                    </label>
                    <input
                      id="ret-name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Pooja Sen"
                      className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ret-email"
                      className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                    >
                      Email Address *
                    </label>
                    <input
                      id="ret-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="pooja.sen@atelier.in"
                      className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ret-phone"
                      className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                    >
                      Contact Phone
                    </label>
                    <input
                      id="ret-phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="9876543210"
                      className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ret-message"
                    className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                  >
                    Specific Notes / Measurements *
                  </label>
                  <textarea
                    id="ret-message"
                    rows={4}
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Please specify which garment needs alteration, desired sizing, or any weave queries..."
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-6 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs sm:text-sm font-semibold uppercase tracking-wider transition-colors shadow-xs flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span>Transmitting Request...</span>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-[#D4AF37]" />
                        <span>Submit Concierge Return Request</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                Immediate assistance: concierge@younora.com
              </span>
              <span className="font-mono">+91 91234 56789</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ReturnPolicyPage;

