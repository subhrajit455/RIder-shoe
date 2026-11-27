import React, { useState, useEffect } from 'react';
import {
  Wallet,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  X,
  Loader2,
  ShieldCheck,
  Landmark,
  Smartphone,
  Edit3,
} from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { formatPaise, useToast } from '@younora/shared-ui';

const BANK_ACC_REGEX = /^\d{9,18}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/;

export function ResellerWalletPage() {
  const [wallet, setWallet] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [profile, setProfile] = useState(null);
  const [resellerSettings, setResellerSettings] = useState({ minPayout: 50000, holdDays: 10 });
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('LEDGER'); // 'LEDGER' | 'PAYOUTS'

  // Payout Details Modal
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [bankForm, setBankForm] = useState({
    accountHolderName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifsc: '',
    bankName: '',
    upiId: '',
  });
  const [isSavingDetails, setIsSavingDetails] = useState(false);

  // Payout Request Modal
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmountRupees, setPayoutAmountRupees] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('BANK');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [isSubmittingPayout, setIsSubmittingPayout] = useState(false);

  const toast = useToast();

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [walletRes, payoutsRes, profileRes, settingsRes] = await Promise.all([
        Promise.resolve(storefrontService.getResellerWallet?.()).catch(() => null),
        Promise.resolve(storefrontService.getResellerPayouts?.()).catch(() => null),
        Promise.resolve(storefrontService.getResellerProfile?.()).catch(() => null),
        Promise.resolve(storefrontService.getResellerSettings?.()).catch(() => null),
      ]);

      if (walletRes) {
        setWallet(walletRes?.data || walletRes);
      }
      if (payoutsRes) {
        const pList = payoutsRes?.data || payoutsRes?.payouts || payoutsRes || [];
        setPayouts(Array.isArray(pList) ? pList : []);
      }
      if (profileRes) {
        const prof = profileRes?.data || profileRes;
        setProfile(prof);
      }
      if (settingsRes) {
        const s = settingsRes?.data || settingsRes;
        if (s && typeof s === 'object') {
          setResellerSettings({
            minPayout: s.minPayout ?? 50000,
            holdDays: s.holdDays ?? 10,
          });
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const rawBalances = wallet?.balances || {};
  const balances = {
    pendingBalance: rawBalances.pendingBalance ?? 0,
    availableBalance: rawBalances.availableBalance ?? 0,
    withdrawableBalance: rawBalances.withdrawableBalance ?? rawBalances.availableBalance ?? 0,
    reservedBalance: rawBalances.reservedBalance ?? rawBalances.requestedPayoutsBalance ?? 0,
    lifetimeEarnings: rawBalances.lifetimeEarnings ?? rawBalances.totalEarned ?? 0,
    totalPaidOut: rawBalances.totalPaidOut ?? rawBalances.totalWithdrawn ?? 0,
  };

  const transactions = wallet?.transactions || [];
  const minPayoutPaise = resellerSettings.minPayout || 50000;
  const minPayoutRupees = Math.ceil(minPayoutPaise / 100);

  const savedDetails = profile?.payoutDetails || {};
  const hasBankDetails = Boolean(
    profile?.hasBankDetails ?? (savedDetails.accountNumber && (savedDetails.ifsc || savedDetails.ifscCode))
  );
  const hasUpiDetails = Boolean(profile?.hasUpiDetails ?? savedDetails.upiId);
  const hasPayoutDetails = hasBankDetails || hasUpiDetails;
  const isMissingPayoutDetails = profile !== null && !hasPayoutDetails;

  const openDetailsModal = () => {
    setBankForm({
      accountHolderName: savedDetails.accountHolderName || '',
      accountNumber: '',
      confirmAccountNumber: '',
      ifsc: savedDetails.ifsc || savedDetails.ifscCode || '',
      bankName: savedDetails.bankName || '',
      upiId: '',
    });
    setShowDetailsModal(true);
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    const holder = bankForm.accountHolderName.trim();
    const acc = bankForm.accountNumber.replace(/\s+/g, '');
    const confirmAcc = bankForm.confirmAccountNumber.replace(/\s+/g, '');
    const ifsc = bankForm.ifsc.trim().toUpperCase();
    const bankName = bankForm.bankName.trim();
    const upiId = bankForm.upiId.trim();

    const payloadPayoutDetails = {};
    const tryingBank = Boolean(acc || confirmAcc || (ifsc && ifsc !== (savedDetails.ifsc || savedDetails.ifscCode || '')) || (holder && holder !== (savedDetails.accountHolderName || '')));
    if (acc || confirmAcc) {
      if (!holder || holder.length < 2) {
        toast.error('Please enter the bank account holder name.');
        return;
      }
      if (!BANK_ACC_REGEX.test(acc)) {
        toast.error('Bank account number must be 9 to 18 digits.');
        return;
      }
      if (acc !== confirmAcc) {
        toast.error('Account number and confirm account number do not match.');
        return;
      }
      if (!IFSC_REGEX.test(ifsc)) {
        toast.error('Please enter a valid 11-character IFSC code (e.g. HDFC0001234).');
        return;
      }
      payloadPayoutDetails.accountHolderName = holder;
      payloadPayoutDetails.accountNumber = acc;
      payloadPayoutDetails.confirmAccountNumber = confirmAcc;
      payloadPayoutDetails.ifsc = ifsc;
      if (bankName) payloadPayoutDetails.bankName = bankName;
    } else if (tryingBank && hasBankDetails) {
      toast.error('To update bank details, please re-enter and confirm your account number.');
      return;
    }

    if (upiId) {
      if (!UPI_REGEX.test(upiId)) {
        toast.error('Please enter a valid UPI ID (e.g. name@okhdfcbank).');
        return;
      }
      payloadPayoutDetails.upiId = upiId;
    }

    if (Object.keys(payloadPayoutDetails).length === 0) {
      toast.error('Please enter Bank Account details, a UPI ID, or both.');
      return;
    }

    try {
      setIsSavingDetails(true);
      await storefrontService.updateResellerProfile({ payoutDetails: payloadPayoutDetails });
      toast.success('Payout details saved securely.');
      setShowDetailsModal(false);
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to save payout details.');
    } finally {
      setIsSavingDetails(false);
    }
  };

  const openPayoutModal = () => {
    setPayoutMethod(hasBankDetails ? 'BANK' : 'UPI');
    setPayoutAmountRupees('');
    setPayoutNotes('');
    setConfirmStep(false);
    setShowPayoutModal(true);
  };

  const handlePayoutSubmit = async (e) => {
    e.preventDefault();
    const rupees = parseFloat(payoutAmountRupees);
    if (!rupees || Number.isNaN(rupees) || rupees < minPayoutRupees) {
      toast.error(`Minimum withdrawal request is ${formatPaise(minPayoutPaise)}.`);
      return;
    }

    const paise = Math.round(rupees * 100);
    if (paise > balances.withdrawableBalance) {
      toast.error('Withdrawal amount cannot exceed your withdrawable balance.');
      return;
    }

    try {
      setIsSubmittingPayout(true);
      const res = await storefrontService.requestResellerPayout({
        amount: paise,
        ...(hasPayoutDetails ? { payoutMethod } : {}),
        notes: payoutNotes.trim() || undefined,
      });
      const created = res?.data || res;
      toast.success(
        created?.payoutNo
          ? `Withdrawal request ${created.payoutNo} submitted successfully.`
          : 'Payout withdrawal request submitted successfully.'
      );
      setShowPayoutModal(false);
      setConfirmStep(false);
      setPayoutAmountRupees('');
      setPayoutNotes('');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to submit payout request.');
    } finally {
      setIsSubmittingPayout(false);
    }
  };

  const getPayoutStatusBadge = (status) => {
    switch (status) {
      case 'PAID':
      case 'PROCESSED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            PAID
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 text-blue-800">
            <Clock className="w-3 h-3" />
            PROCESSING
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
            PENDING
          </span>
        );
    }
  };

  const canRequestPayout = !isMissingPayoutDetails && balances.withdrawableBalance >= minPayoutPaise;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Wallet Summary (5 Authoritative Backend Balances) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Pending Earnings
              </span>
              <div className="p-1.5 rounded-full bg-amber-50 text-amber-600 shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="font-mono font-bold text-base sm:text-xl text-amber-700 truncate">
              {formatPaise(balances.pendingBalance)}
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-1">
            {resellerSettings.holdDays}-day return hold
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Available Balance
              </span>
              <div className="p-1.5 rounded-full bg-blue-50 text-blue-600 shrink-0">
                <Wallet className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="font-mono font-bold text-base sm:text-xl text-[#001244] truncate">
              {formatPaise(balances.availableBalance)}
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-1">
            Cleared after return period
          </p>
        </div>

        <div className="bg-white rounded-xl border border-emerald-200 p-3 sm:p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-emerald-700 font-bold truncate">
                Withdrawable
              </span>
              <div className="p-1.5 rounded-full bg-emerald-50 text-emerald-600 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="font-mono font-bold text-base sm:text-xl text-emerald-700 truncate">
              {formatPaise(balances.withdrawableBalance)}
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-1">
            {balances.reservedBalance > 0
              ? `Reserved: ${formatPaise(balances.reservedBalance)}`
              : 'Ready to withdraw'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Total Earnings
              </span>
              <div className="p-1.5 rounded-full bg-indigo-50 text-indigo-600 shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="font-mono font-bold text-base sm:text-xl text-[#001244] truncate">
              {formatPaise(balances.lifetimeEarnings)}
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-1">
            Cumulative commissions
          </p>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Total Paid Out
              </span>
              <div className="p-1.5 rounded-full bg-purple-50 text-purple-600 shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="font-mono font-bold text-base sm:text-xl text-slate-800 truncate">
              {formatPaise(balances.totalPaidOut)}
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-1">
            Disbursed to bank / UPI
          </p>
        </div>
      </div>

      {/* Payout Details & Withdrawal Action Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Payout Details Management Card */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E6EE] p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#001244] flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#9A6700]" />
                <span>Payout Destination Details</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Add a Bank Account, UPI ID, or both. No PAN or KYC upload required.
              </p>
            </div>
            <button
              type="button"
              onClick={openDetailsModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#001244]/20 text-xs font-semibold text-[#001244] hover:bg-[#FAF7F2] transition-colors shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{hasPayoutDetails ? 'Edit' : 'Add Details'}</span>
            </button>
          </div>

          {!hasPayoutDetails ? (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                No payout method saved yet. Add your Bank Account or UPI ID to enable withdrawals.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {hasBankDetails && (
                <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E2E6EE] space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-[#001244] text-[11px] uppercase tracking-wider">
                    <Landmark className="w-3.5 h-3.5 text-[#9A6700]" />
                    <span>Bank Transfer</span>
                  </div>
                  <div className="font-semibold text-slate-800">{savedDetails.accountHolderName}</div>
                  <div className="font-mono text-slate-600">A/C: {savedDetails.accountNumber}</div>
                  <div className="font-mono text-slate-500 text-[11px]">
                    IFSC: {savedDetails.ifsc || savedDetails.ifscCode}
                    {savedDetails.bankName ? ` • ${savedDetails.bankName}` : ''}
                  </div>
                </div>
              )}
              {hasUpiDetails && (
                <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E2E6EE] space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-[#001244] text-[11px] uppercase tracking-wider">
                    <Smartphone className="w-3.5 h-3.5 text-[#9A6700]" />
                    <span>UPI Transfer</span>
                  </div>
                  <div className="font-mono font-semibold text-slate-800 mt-1">{savedDetails.upiId}</div>
                  <div className="text-[11px] text-slate-500">Masked for security</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Request Withdrawal Card */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E6EE] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#001244] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#9A6700]" />
              <span>Request Withdrawal</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-relaxed">
              Withdraw cleared earnings directly to your saved bank account or UPI ID. Minimum withdrawal:{' '}
              <strong className="text-slate-700">{formatPaise(minPayoutPaise)}</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={openPayoutModal}
            disabled={!canRequestPayout}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] border border-[#D4AF37]/40 text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
          >
            <ArrowUpRight className="w-4 h-4 text-[#D4AF37]" />
            <span>
              {isMissingPayoutDetails
                ? 'Add Payout Details First'
                : balances.withdrawableBalance < minPayoutPaise
                ? `Min ${formatPaise(minPayoutPaise)} Required`
                : 'Request Payout'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Ledger & Payout History Desk */}
      <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-2xs overflow-hidden">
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
              Withdrawal History ({payouts.length})
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 sm:py-20 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Loading financial ledger...
          </div>
        ) : activeTab === 'LEDGER' ? (
          transactions.length === 0 ? (
            <div className="text-center py-12 sm:py-16 text-xs text-slate-500 px-4">
              No transactions recorded in wallet ledger yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Note</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx, idx) => {
                    const isCredit =
                      tx.type === 'EARNING' || tx.type === 'ADJUSTMENT_CREDIT' || tx.type === 'CREDIT';
                    const ref = tx.order?.orderNo || tx.payoutRequest?.payoutNo || tx.referenceNo || '—';
                    return (
                      <tr key={tx._id || idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 text-slate-500 font-mono whitespace-nowrap">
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
                              isCredit ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{tx.note || tx.description || '—'}</td>
                        <td className="py-3 px-4 font-mono text-slate-500">{ref}</td>
                        <td className="py-3 px-4 font-mono text-[10px] text-slate-600">{tx.status}</td>
                        <td
                          className={`py-3 px-4 font-mono font-bold text-right ${
                            isCredit ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatPaise(Math.abs(tx.amount || 0))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : payouts.length === 0 ? (
          <div className="text-center py-12 sm:py-16 text-xs text-slate-500 px-4">
            No payout requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Payout #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">UTR / Mode</th>
                  <th className="py-3 px-4">Admin Comment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.map((po, idx) => (
                  <tr key={po._id || idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                      {po.payoutNo || `PO-${idx + 1}`}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {po.createdAt
                        ? new Date(po.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{po.payoutMethod || 'BANK'}</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {formatPaise(po.amount || 0)}
                    </td>
                    <td className="py-3 px-4">{getPayoutStatusBadge(po.status)}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {po.utr ? `${po.utr}${po.paymentMode ? ` (${po.paymentMode})` : ''}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{po.adminNote || po.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payout Details Modal */}
      {showDetailsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-xl max-w-md w-full p-4 sm:p-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#001244] flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#9A6700]" />
                Save Bank / UPI Payout Details
              </h3>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDetails} className="space-y-3.5 text-xs">
              <p className="text-slate-500">
                Enter your Bank Account, UPI ID, or both. Existing details stay unchanged if left blank.
              </p>

              <div className="space-y-2.5 p-3 rounded-lg bg-[#FAF7F2] border border-[#E2E6EE]">
                <div className="font-bold text-[#001244] uppercase tracking-wider text-[10px]">
                  Bank Transfer (Optional if UPI provided)
                </div>
                <input
                  type="text"
                  placeholder="Account Holder Name"
                  value={bankForm.accountHolderName}
                  onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                />
                <input
                  type="text"
                  placeholder={hasBankDetails ? `Account Number (Saved: ${savedDetails.accountNumber})` : 'Bank Account Number (9–18 digits)'}
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                />
                <input
                  type="text"
                  placeholder="Confirm Account Number"
                  value={bankForm.confirmAccountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, confirmAccountNumber: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="IFSC Code"
                    value={bankForm.ifsc}
                    onChange={(e) => setBankForm({ ...bankForm, ifsc: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 font-mono uppercase rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                  />
                  <input
                    type="text"
                    placeholder="Bank Name (Optional)"
                    value={bankForm.bankName}
                    onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                  />
                </div>
              </div>

              <div className="space-y-2 p-3 rounded-lg bg-[#FAF7F2] border border-[#E2E6EE]">
                <div className="font-bold text-[#001244] uppercase tracking-wider text-[10px]">
                  UPI ID (Optional if Bank provided)
                </div>
                <input
                  type="text"
                  placeholder={hasUpiDetails ? `UPI ID (Saved: ${savedDetails.upiId})` : 'e.g. name@okhdfcbank'}
                  value={bankForm.upiId}
                  onChange={(e) => setBankForm({ ...bankForm, upiId: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingDetails}
                  className="px-5 py-2 text-xs font-semibold rounded bg-[#001244] text-[#FFE7A8] hover:bg-[#001A5E] transition-colors disabled:opacity-50"
                >
                  {isSavingDetails ? 'Saving...' : 'Save Payout Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payout Withdrawal Request Modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-xl max-w-md w-full p-4 sm:p-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#001244] flex items-center gap-2">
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

            <form onSubmit={handlePayoutSubmit} className="space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded border border-slate-200 flex items-center justify-between">
                <span className="text-slate-500">Withdrawable Balance:</span>
                <span className="font-mono font-bold text-base text-emerald-700">
                  {formatPaise(balances.withdrawableBalance)}
                </span>
              </div>

              {hasBankDetails && hasUpiDetails && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Payout Method
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPayoutMethod('BANK');
                        setConfirmStep(false);
                      }}
                      className={`py-2 px-3 rounded border font-semibold ${
                        payoutMethod === 'BANK'
                          ? 'border-[#001244] bg-[#FAF7F2] text-[#001244]'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      Bank Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPayoutMethod('UPI');
                        setConfirmStep(false);
                      }}
                      className={`py-2 px-3 rounded border font-semibold ${
                        payoutMethod === 'UPI'
                          ? 'border-[#001244] bg-[#FAF7F2] text-[#001244]'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      UPI Transfer
                    </button>
                  </div>
                </div>
              )}

              <div className="p-2.5 rounded bg-[#FAF7F2] border border-[#E2E6EE] text-[11px] text-slate-700">
                <span className="font-semibold text-[#001244] block mb-0.5">Destination Snapshot:</span>
                {payoutMethod === 'BANK' && hasBankDetails ? (
                  <span className="font-mono">
                    {savedDetails.accountHolderName} • {savedDetails.accountNumber} ({savedDetails.ifsc || savedDetails.ifscCode})
                  </span>
                ) : (
                  <span className="font-mono">UPI: {savedDetails.upiId}</span>
                )}
              </div>

              <div>
                <label
                  htmlFor="payout-amount"
                  className="block font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Withdrawal Amount (in INR ₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    id="payout-amount"
                    type="number"
                    min={minPayoutRupees}
                    max={Math.floor(balances.withdrawableBalance / 100)}
                    step="1"
                    required
                    value={payoutAmountRupees}
                    onChange={(e) => {
                      setPayoutAmountRupees(e.target.value);
                      setConfirmStep(false);
                    }}
                    placeholder={String(minPayoutRupees)}
                    className="w-full pl-8 pr-3 py-2 text-sm font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Minimum withdrawal: {formatPaise(minPayoutPaise)}.
                </p>
              </div>

              <div>
                <label
                  htmlFor="payout-notes"
                  className="block font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Notes (Optional)
                </label>
                <input
                  id="payout-notes"
                  type="text"
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                  placeholder="Monthly commission withdrawal"
                  className="w-full px-3 py-2 rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              {confirmStep && (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  Confirm withdrawal of <strong>₹{payoutAmountRupees}</strong> via{' '}
                  <strong>{payoutMethod}</strong>? Once submitted, the destination snapshot cannot be edited.
                </div>
              )}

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
                  className="px-5 py-2 text-xs font-semibold rounded bg-[#001244] text-[#FFE7A8] hover:bg-[#001A5E] transition-colors disabled:opacity-50"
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
