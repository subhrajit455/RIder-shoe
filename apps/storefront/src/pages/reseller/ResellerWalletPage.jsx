import React, { useState, useEffect } from 'react';
import {
  Wallet,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  FileText,
  X,
  Loader2,
  DollarSign,
  ShieldCheck,
} from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { formatPaise, useToast } from '@younora/shared-ui';

export function ResellerWalletPage() {
  const [wallet, setWallet] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('LEDGER'); // 'LEDGER' | 'PAYOUTS'

  // Payout Request Modal
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmountRupees, setPayoutAmountRupees] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [isSubmittingPayout, setIsSubmittingPayout] = useState(false);

  const toast = useToast();

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [walletRes, payoutsRes] = await Promise.all([
        Promise.resolve(storefrontService.getResellerWallet?.()).catch(() => null),
        Promise.resolve(storefrontService.getResellerPayouts?.()).catch(() => null),
      ]);

      if (walletRes) {
        setWallet(walletRes?.data || walletRes);
      }
      if (payoutsRes) {
        const pList = payoutsRes?.data || payoutsRes?.payouts || payoutsRes || [];
        setPayouts(Array.isArray(pList) ? pList : []);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const balances = wallet?.balances || {
    availableBalance: 0,
    pendingBalance: 0,
    totalEarned: 0,
    totalWithdrawn: 0,
  };

  const transactions = wallet?.transactions || [];

  const handlePayoutSubmit = async (e) => {
    e.preventDefault();
    const rupees = parseFloat(payoutAmountRupees);
    if (!rupees || isNaN(rupees) || rupees < 500) {
      toast.error('Minimum withdrawal request is ₹500 (50,000 paise)');
      return;
    }

    const paise = Math.round(rupees * 100);
    if (paise > balances.availableBalance) {
      toast.error('Withdrawal amount cannot exceed your available balance');
      return;
    }

    try {
      setIsSubmittingPayout(true);
      await storefrontService.requestResellerPayout({
        amount: paise,
        notes: payoutNotes.trim() || undefined,
      });

      toast.success('Payout withdrawal request submitted successfully');
      setShowPayoutModal(false);
      setPayoutAmountRupees('');
      setPayoutNotes('');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to submit payout request');
    } finally {
      setIsSubmittingPayout(false);
    }
  };

  const getPayoutStatusBadge = (status) => {
    switch (status) {
      case 'PROCESSED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            PROCESSED
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 text-blue-800">
            <Clock className="w-3 h-3" />
            APPROVED
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-800">
            <AlertCircle className="w-3 h-3" />
            REJECTED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-800">
            <Clock className="w-3 h-3" />
            REQUESTED
          </span>
        );
    }
  };

  return (
    <div className="space-y-8">
      {/* Financial Balances Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Available */}
        <div className="bg-white rounded-lg border border-[#E2E6EE] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold">
              Available For Withdrawal
            </span>
            <div className="p-2 rounded-full bg-emerald-50 text-emerald-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono font-bold text-2xl text-emerald-700">
            {formatPaise(balances.availableBalance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Cleared post 7-day inspection window
          </p>
        </div>

        {/* 2. Pending */}
        <div className="bg-white rounded-lg border border-[#E2E6EE] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold">
              In 7-Day Hold Period
            </span>
            <div className="p-2 rounded-full bg-amber-50 text-amber-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono font-bold text-2xl text-amber-700">
            {formatPaise(balances.pendingBalance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Pending customer delivery & return window
          </p>
        </div>

        {/* 3. Total Earned */}
        <div className="bg-white rounded-lg border border-[#E2E6EE] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold">
              Lifetime Margins
            </span>
            <div className="p-2 rounded-full bg-indigo-50 text-indigo-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono font-bold text-2xl text-[#001244]">
            {formatPaise(balances.totalEarned)}
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Total commission accumulated
          </p>
        </div>

        {/* 4. Withdrawn */}
        <div className="bg-white rounded-lg border border-[#E2E6EE] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold">
              Settled to Bank/UPI
            </span>
            <div className="p-2 rounded-full bg-purple-50 text-purple-600">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono font-bold text-2xl text-slate-800">
            {formatPaise(balances.totalWithdrawn)}
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Successfully disbursed payouts
          </p>
        </div>
      </div>

      {/* Primary Action Card: Request Withdrawal */}
      <div className="bg-white rounded-lg border border-[#E2E6EE] p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-bold text-[#001244] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#9A6700]" />
            <span>Withdraw Reseller Earnings</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Disburse your cleared commissions directly to your registered bank account or UPI ID. Minimum ₹500.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPayoutModal(true)}
          disabled={balances.availableBalance < 50000}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
        >
          <ArrowUpRight className="w-4 h-4 text-[#D4AF37]" />
          <span>Request Payout</span>
        </button>
      </div>

      {/* Main Ledger & Payout History Desk */}
      <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xs overflow-hidden">
        {/* Desk Tabs */}
        <div className="p-4 sm:p-6 pb-0 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('LEDGER')}
              className={`pb-3 px-2 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all ${
                activeTab === 'LEDGER'
                  ? 'border-[#001244] text-[#001244]'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Wallet Ledger ({transactions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PAYOUTS')}
              className={`pb-3 px-2 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all ${
                activeTab === 'PAYOUTS'
                  ? 'border-[#001244] text-[#001244]'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Payout Withdrawals ({payouts.length})
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Loading financial ledger...
          </div>
        ) : activeTab === 'LEDGER' ? (
          /* Ledger Table */
          transactions.length === 0 ? (
            <div className="text-center py-16 text-xs text-slate-500">
              No transactions recorded in wallet ledger yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Transaction Type</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx, idx) => {
                    const isCredit = tx.type === 'CREDIT' || tx.amount > 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 text-slate-500 font-mono">
                          {tx.createdAt
                            ? new Date(tx.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Recent'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              isCredit
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {tx.type || (isCredit ? 'CREDIT' : 'DEBIT')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {tx.description || 'Margin settlement'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {tx.referenceNo || tx.orderNo || '—'}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono font-bold text-right ${
                            isCredit ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isCredit ? '+' : '-'}{formatPaise(Math.abs(tx.amount || 0))}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-right text-slate-800">
                          {formatPaise(tx.runningBalance ?? 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          /* Payouts Table */
          payouts.length === 0 ? (
            <div className="text-center py-16 text-xs text-slate-500">
              No payout requests lodged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Request No</th>
                    <th className="py-3 px-4">Date Requested</th>
                    <th className="py-3 px-4">Withdrawal Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Settled Date</th>
                    <th className="py-3 px-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payouts.map((po, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                        {po.payoutNo || `PO-${idx + 1}`}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {po.createdAt
                          ? new Date(po.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {formatPaise(po.amount || 0)}
                      </td>
                      <td className="py-3 px-4">{getPayoutStatusBadge(po.status)}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {po.processedAt
                          ? new Date(po.processedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{po.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {/* Payout Withdrawal Request Modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xl max-w-md w-full p-6 relative animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="font-serif text-base font-bold text-[#001244] flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#9A6700]" />
                Request Payout Withdrawal
              </h3>
              <button
                type="button"
                onClick={() => setShowPayoutModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePayoutSubmit} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs">
                <span className="text-slate-500 block">Available Withdrawable Balance:</span>
                <span className="font-mono font-bold text-base text-emerald-700">
                  {formatPaise(balances.availableBalance)}
                </span>
              </div>

              <div>
                <label
                  htmlFor="payout-amount"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Withdrawal Amount (in INR ₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    id="payout-amount"
                    type="number"
                    min="500"
                    step="1"
                    required
                    value={payoutAmountRupees}
                    onChange={(e) => setPayoutAmountRupees(e.target.value)}
                    placeholder="500"
                    className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Minimum withdrawal: ₹500 (50,000 paise).
                </p>
              </div>

              <div>
                <label
                  htmlFor="payout-notes"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Notes (Optional)
                </label>
                <input
                  id="payout-notes"
                  type="text"
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                  placeholder="Monthly festive commission withdrawal"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPayoutModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPayout}
                  className="px-5 py-2 text-xs font-semibold rounded bg-[#001244] text-white hover:bg-[#001b66] transition-colors disabled:opacity-50"
                >
                  {isSubmittingPayout ? 'Submitting...' : 'Confirm Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ResellerWalletPage;

