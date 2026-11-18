import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AlertCircle, RefreshCw, ShoppingBag, ArrowLeft, Phone } from 'lucide-react';
import { Button } from '@younora/shared-ui';

export function OrderFailedPage() {
  const [searchParams] = useSearchParams();
  const orderNo = searchParams.get('orderNo') || '';
  const reason = searchParams.get('reason') || 'The transaction was cancelled or declined by the issuing bank / UPI gateway.';

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] py-16 flex items-center justify-center">
      <div className="max-w-md mx-auto px-4 text-center">
        <div className="w-20 h-20 rounded-full bg-rose-50 border-2 border-rose-300 flex items-center justify-center mx-auto mb-6 shadow-xs">
          <AlertCircle className="w-10 h-10 text-[#C2273D]" />
        </div>

        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#C2273D] block mb-1">
          Payment Incomplete
        </span>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
          Unable to Complete Order
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
          {reason}
        </p>

        {orderNo && (
          <div className="mt-4 p-2 bg-white rounded border border-slate-200 font-mono text-xs text-slate-600 inline-block">
            Reference Order: <span className="font-bold text-[#001244]">{orderNo}</span>
          </div>
        )}

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link to="/checkout" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] text-xs font-bold uppercase tracking-wider px-6 py-3 rounded-xs shadow-md flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4" />
              <span>Retry Payment</span>
            </Button>
          </Link>
          <Link to="/cart" className="w-full sm:w-auto">
            <button
              type="button"
              className="w-full sm:w-auto px-6 py-3 bg-white border border-slate-300 hover:border-[#D4AF37] text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xs flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4 text-[#9A6700]" />
              <span>View Shopping Bag</span>
            </button>
          </Link>
        </div>

        {/* Concierge Assistance */}
        <div className="mt-12 pt-6 border-t border-[#E2E6EE] text-xs text-slate-500">
          <p className="font-medium text-[#001244] mb-1">Need help completing your luxury purchase?</p>
          <div className="flex items-center justify-center gap-4 text-[11px] text-[#9A6700] font-semibold mt-2">
            <span className="flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> +91 91234 56789
            </span>
            <span>&bull;</span>
            <a href="mailto:concierge@younora.com" className="underline">
              concierge@younora.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderFailedPage;

