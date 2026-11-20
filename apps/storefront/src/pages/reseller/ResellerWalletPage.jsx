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
    <div className="space-y-4 sm:space-y-8">
      {/* Financial Balances Grid (2x2 on Mobile, 4 Columns on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* 1. Available */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Available
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-emerald-50 text-emerald-600 shrink-0">
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-emerald-700 truncate">
              {formatPaise(balances.availableBalance)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Cleared post 7-day inspection
          </p>
        </div>

        {/* 2. Pending */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                7-Day Hold
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-amber-50 text-amber-600 shrink-0">
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-amber-700 truncate">
              {formatPaise(balances.pendingBalance)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Pending return inspection
          </p>
        </div>

        {/* 3. Total Earned */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Lifetime
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-indigo-50 text-indigo-600 shrink-0">
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-[#001244] truncate">
              {formatPaise(balances.totalEarned)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Total commissions accumulated
          </p>
        </div>

        {/* 4. Withdrawn */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Settled
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-purple-50 text-purple-600 shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-slate-800 truncate">
              {formatPaise(balances.totalWithdrawn)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Disbursed payouts to bank/UPI
          </p>
        </div>
      </div>

      {/* Primary Action Card: Request Withdrawal */}
      <div className="bg-white rounded-xl border border-[#E2E6EE] p-4 sm:p-6 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-serif text-sm sm:text-base font-bold text-[#001244] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#9A6700]" />
            <span>Withdraw Reseller Earnings</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
            Disburse your cleared commissions directly to your registered bank account or UPI ID. Minimum ₹500.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPayoutModal(true)}
          disabled={balances.availableBalance < 50000}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs whitespace-nowrap"
        >
          <ArrowUpRight className="w-4 h-4 text-[#D4AF37]" />
          <span>Request Payout</span>
        </button>
      </div>

      {/* Main Ledger & Payout History Desk */}
      <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-2xs overflow-hidden">
        {/* Desk Tabs */}
        <div className="p-3.5 sm:p-6 pb-0 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('LEDGER')}
              className={`pb-3 px-1 sm:px-2 text-[11px] sm:text-xs font-semibold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap ${
                activeTab === 'LEDGER'
                  ? 'border-[#001244] text-[#001244] font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Wallet Ledger ({transactions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PAYOUTS')}
              className={`pb-3 px-1 sm:px-2 text-[11px] sm:text-xs font-semibold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap ${
                activeTab === 'PAYOUTS'
                  ? 'border-[#001244] text-[#001244] font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Payout Withdrawals ({payouts.length})
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 sm:py-20 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Loading financial ledger...
          </div>
        ) : activeTab === 'LEDGER' ? (
          /* Ledger Table & Cards */
          transactions.length === 0 ? (
            <div className="text-center py-12 sm:py-16 text-xs text-slate-500 px-4">
              No transactions recorded in wallet ledger yet.
            </div>
          ) : (
            <>
              {/* Mobile Cards View for Transactions */}
              <div className="divide-y divide-slate-100 md:hidden">
                {transactions.map((tx, idx) => {
                  const isCredit = tx.type === 'CREDIT' || tx.amount > 0;
                  const dateStr = tx.createdAt
                    ? new Date(tx.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Recent';

                  return (
                    <div key={idx} className="p-3.5 space-y-2 bg-white">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            isCredit
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {tx.type || (isCredit ? 'CREDIT' : 'DEBIT')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{dateStr}</span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-xs text-slate-800 font-medium leading-snug">
                          {tx.description || 'Margin settlement'}
                          {tx.referenceNo && (
                            <span className="block text-[10px] font-mono text-slate-400 mt-0.5">
                              Ref: {tx.referenceNo}
                            </span>
                          )}
                        </div>
                        <div
                          className={`font-mono font-bold text-sm shrink-0 ${
                            isCredit ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isCredit ? '+' : '-'}{formatPaise(Math.abs(tx.amount || 0))}
                        </div>
                      </div>

                      <div className="flex items-center justify-end text-[10px] text-slate-400 pt-1 border-t border-slate-50 font-mono">
                        Running Balance: <span className="font-semibold text-slate-700 ml-1">{formatPaise(tx.runningBalance ?? 0)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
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
            </>
          )
        ) : (
          /* Payouts Desk */
          payouts.length === 0 ? (
            <div className="text-center py-12 sm:py-16 text-xs text-slate-500 px-4">
              No payout requests lodged yet.
            </div>
          ) : (
            <>
              {/* Mobile Card View for Payouts */}
              <div className="divide-y divide-slate-100 md:hidden">
                {payouts.map((po, idx) => {
                  const dateStr = po.createdAt
                    ? new Date(po.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—';

                  return (
                    <div key={idx} className="p-3.5 space-y-2 bg-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-[#001244]">
                          {po.payoutNo || `PO-${idx + 1}`}
                        </span>
                        {getPayoutStatusBadge(po.status)}
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] text-slate-500 font-mono">{dateStr}</span>
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {formatPaise(po.amount || 0)}
                        </span>
                      </div>

                      {(po.processedAt || po.notes) && (
                        <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-50 space-y-0.5">
                          {po.processedAt && (
                            <div>
                              Settled:{' '}
                              <span className="text-slate-600 font-medium">
                                {new Date(po.processedAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                })}
                              </span>
                            </div>
                          )}
                          {po.notes && <div>Notes: {po.notes}</div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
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
            </>
          )
        )}
      </div>

      {/* Payout Withdrawal Request Modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-xl max-w-md w-full p-4 sm:p-6 relative animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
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

