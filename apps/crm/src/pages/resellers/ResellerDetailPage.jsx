import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { resellingService } from '../../services/reselling.service';
import {
  ArrowLeft,
  Users,
  CheckCircle2,
  Clock,
  Ban,
  Building,
  Phone,
  Mail,
  Calendar,
  CreditCard,
  DollarSign,
  ShieldCheck,
  SlidersHorizontal,
  Plus,
  ShoppingBag,
  ExternalLink,
} from 'lucide-react';

export function ResellerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'ledger' | 'orders' | 'payouts'

  // Modals state
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustAmountRupees, setAdjustAmountRupees] = useState('');
  const [adjustType, setAdjustType] = useState('ADJUSTMENT_CREDIT');
  const [adjustNote, setAdjustNote] = useState('');

  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [kycStatus, setKycStatus] = useState('VERIFIED');
  const [kycReason, setKycReason] = useState('');

  // Fetch reseller details
  const { data, isLoading } = useQuery({
    queryKey: ['adminReseller', id],
    queryFn: () => resellingService.getReseller(id),
    enabled: Boolean(id),
  });

  const reseller = data?.data?.reseller || data?.data;
  const wallet = data?.data?.wallet || reseller?.wallet || {};
  const ledger = data?.data?.ledger || [];
  const orders = data?.data?.orders || [];
  const payouts = data?.data?.payouts || [];

  // Approve Mutation
  const approveMutation = useMutation({
    mutationFn: () => resellingService.approveReseller(id),
    onSuccess: (res) => {
      addToast({
        title: 'Partner Approved',
        description: res?.message || 'Reseller application approved successfully.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminReseller', id]);
      queryClient.invalidateQueries(['adminResellers']);
    },
    onError: (err) => {
      addToast({
        title: 'Approval Failed',
        description: err?.response?.data?.message || err?.message || 'Could not approve reseller.',
        variant: 'destructive',
      });
    },
  });

  // Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: (payload) => resellingService.rejectReseller(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'Application Rejected',
        description: res?.message || 'Reseller application rejected.',
        variant: 'success',
      });
      setIsRejectModalOpen(false);
      setRejectReason('');
      queryClient.invalidateQueries(['adminReseller', id]);
      queryClient.invalidateQueries(['adminResellers']);
    },
    onError: (err) => {
      addToast({
        title: 'Rejection Failed',
        description: err?.response?.data?.message || err?.message || 'Could not reject application.',
        variant: 'destructive',
      });
    },
  });

  // Suspend Mutation
  const suspendMutation = useMutation({
    mutationFn: (payload) => resellingService.suspendReseller(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'Partner Suspended',
        description: res?.message || 'Reseller suspended and share links deactivated.',
        variant: 'success',
      });
      setIsSuspendModalOpen(false);
      setSuspendReason('');
      queryClient.invalidateQueries(['adminReseller', id]);
      queryClient.invalidateQueries(['adminResellers']);
    },
    onError: (err) => {
      addToast({
        title: 'Suspension Failed',
        description: err?.response?.data?.message || err?.message || 'Could not suspend reseller.',
        variant: 'destructive',
      });
    },
  });

  // Reactivate Mutation
  const reactivateMutation = useMutation({
    mutationFn: () => resellingService.reactivateReseller(id),
    onSuccess: (res) => {
      addToast({
        title: 'Partner Reactivated',
        description: res?.message || 'Reseller reactivated and share links restored.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminReseller', id]);
      queryClient.invalidateQueries(['adminResellers']);
    },
    onError: (err) => {
      addToast({
        title: 'Reactivation Failed',
        description: err?.response?.data?.message || err?.message || 'Could not reactivate reseller.',
        variant: 'destructive',
      });
    },
  });

  // KYC Mutation
  const kycMutation = useMutation({
    mutationFn: (payload) => resellingService.updateKyc(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'KYC Updated',
        description: res?.message || 'Reseller KYC status updated.',
        variant: 'success',
      });
      setIsKycModalOpen(false);
      setKycReason('');
      queryClient.invalidateQueries(['adminReseller', id]);
    },
    onError: (err) => {
      addToast({
        title: 'KYC Update Failed',
        description: err?.response?.data?.message || err?.message || 'Could not update KYC status.',
        variant: 'destructive',
      });
    },
  });

  // Wallet Adjustment Mutation
  const adjustMutation = useMutation({
    mutationFn: (payload) => resellingService.adjustWallet(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'Adjustment Recorded',
        description: res?.message || 'Wallet balance adjustment applied.',
        variant: 'success',
      });
      setIsAdjustModalOpen(false);
      setAdjustAmountRupees('');
      setAdjustNote('');
      queryClient.invalidateQueries(['adminReseller', id]);
    },
    onError: (err) => {
      addToast({
        title: 'Adjustment Failed',
        description: err?.response?.data?.message || err?.message || 'Could not adjust wallet balance.',
        variant: 'destructive',
      });
    },
  });

  const handleConfirmAdjust = () => {
    const val = parseFloat(adjustAmountRupees);
    if (!val || val <= 0) return;
    const amountPaise = Math.round(val * 100);
    adjustMutation.mutate({
      type: adjustType,
      amountPaise,
      note: adjustNote.trim() || undefined,
    });
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (!reseller) {
    return (
      <div className="p-12 text-center">
        <Users className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
        <h2 className="text-xl font-bold font-serif text-foreground">Reseller Not Found</h2>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          The requested trade reseller profile does not exist or may have been deleted.
        </p>
        <Button variant="outline" onClick={() => navigate('/resellers')}>
          Back to Partners
        </Button>
      </div>
    );
  }

  const initial = (reseller.businessName || reseller.name || 'R').charAt(0).toUpperCase();

  return (
    <div className="space-y-6 p-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/40 pb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/resellers')}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Resellers
        </Button>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {reseller.resellerStatus === 'PENDING' && (
            <>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setIsRejectModalOpen(true)}
                disabled={rejectMutation.isPending}
              >
                Reject Application
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => approveMutation.mutate()}
                disabled={approveMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Approve Partner
              </Button>
            </>
          )}

          {reseller.resellerStatus === 'APPROVED' && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setIsSuspendModalOpen(true)}
              disabled={suspendMutation.isPending}
              className="flex items-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" />
              Suspend Partner
            </Button>
          )}

          {reseller.resellerStatus === 'SUSPENDED' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => reactivateMutation.mutate()}
              disabled={reactivateMutation.isPending}
              className="flex items-center gap-1.5 text-emerald-600 border-emerald-500/30 hover:bg-emerald-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Reactivate Partner
            </Button>
          )}
        </div>
      </div>

      {/* Partner Profile Banner */}
      <div className="bg-card border border-border/60 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-ynr-navy-900 text-ynr-gold-400 font-serif font-bold text-2xl flex items-center justify-center shrink-0 border-2 border-ynr-gold-500/40 shadow-sm">
              {initial}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-serif font-bold text-foreground">
                  {reseller.businessName || reseller.name || 'Atelier Partner'}
                </h1>
                {reseller.resellerCode && (
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold border border-primary/20">
                    {reseller.resellerCode}
                  </span>
                )}
                {reseller.resellerStatus === 'APPROVED' ? (
                  <Badge variant="success" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                    Active Partner
                  </Badge>
                ) : reseller.resellerStatus === 'PENDING' ? (
                  <Badge variant="warning" className="text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                    Pending Onboarding
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="text-xs">
                    {reseller.resellerStatus}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground mt-2">
                <div className="flex items-center gap-1.5 text-foreground">
                  <Users className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Contact: {reseller.name || '—'}</span>
                </div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{reseller.email || '—'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{reseller.phone || '—'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>
                    Enrolled{' '}
                    {new Date(reseller.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Withdrawable Balance
            </span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-emerald-600 dark:text-emerald-400 mt-2">
            {formatPaise(wallet.withdrawableBalance || 0)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Ready for settlement payout</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Pending Margin (On Hold)
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-amber-600 dark:text-amber-400 mt-2">
            {formatPaise(wallet.pendingBalance || 0)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Subject to 10-day return window</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Lifetime Margin Earned
            </span>
            <DollarSign className="w-4 h-4 text-ynr-gold-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {formatPaise(wallet.lifetimeEarnings || 0)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Cumulative sales margin</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Settled Payouts
            </span>
            <CreditCard className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {formatPaise(wallet.totalPaidOut || 0)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Dispatched to bank/UPI</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-border/60 gap-4">
        <button
          onClick={() => setActiveTab('profile')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'profile'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Building className="w-4 h-4" />
          Profile & Payout Coordinates
        </button>

        <button
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'ledger'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          Wallet Ledger ({ledger.length})
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'orders'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          Reselling Orders ({orders.length})
        </button>

        <button
          onClick={() => setActiveTab('payouts')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'payouts'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Payout History ({payouts.length})
        </button>
      </div>

      {/* Tab 1: Profile & Payout Coordinates */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Payout Destination Card */}
          <div className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="font-serif font-bold text-base text-foreground flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-ynr-gold-500" />
                Banking & Payout Destination
              </h3>
              <Badge variant="outline" className="text-[10px]">
                {reseller.payoutDetails?.mode || 'BANK_TRANSFER'}
              </Badge>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-border/20">
                <span className="text-muted-foreground">Account Holder:</span>
                <span className="font-semibold text-foreground">
                  {reseller.payoutDetails?.accountHolderName || reseller.name || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-border/20">
                <span className="text-muted-foreground">Bank Name:</span>
                <span className="font-semibold text-foreground">
                  {reseller.payoutDetails?.bankName || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-border/20">
                <span className="text-muted-foreground">Account Number:</span>
                <span className="font-mono font-bold text-foreground">
                  {reseller.payoutDetails?.accountNumber || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-border/20">
                <span className="text-muted-foreground">IFSC Code:</span>
                <span className="font-mono font-bold text-foreground">
                  {reseller.payoutDetails?.ifscCode || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1">
                <span className="text-muted-foreground">UPI ID:</span>
                <span className="font-mono font-semibold text-foreground">
                  {reseller.payoutDetails?.upiId || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* KYC Review Card */}
          <div className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="font-serif font-bold text-base text-foreground flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-ynr-gold-500" />
                Trade KYC Verification
              </h3>
              <Badge
                variant={
                  reseller.kyc?.status === 'VERIFIED'
                    ? 'success'
                    : reseller.kyc?.status === 'REJECTED'
                    ? 'destructive'
                    : 'warning'
                }
                className="text-[10px] capitalize"
              >
                {reseller.kyc?.status?.toLowerCase() || 'pending'}
              </Badge>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-border/20">
                <span className="text-muted-foreground">PAN / Tax ID:</span>
                <span className="font-mono font-bold text-foreground">
                  {reseller.kyc?.panNumber || reseller.kyc?.idNumber || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-border/20">
                <span className="text-muted-foreground">Document Type:</span>
                <span className="font-semibold text-foreground">
                  {reseller.kyc?.documentType || 'PAN_CARD'}
                </span>
              </div>

              {reseller.kyc?.verifiedAt && (
                <div className="flex justify-between items-center py-1 border-b border-border/20">
                  <span className="text-muted-foreground">Verified On:</span>
                  <span className="text-foreground">
                    {new Date(reseller.kyc.verifiedAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              )}

              {reseller.kyc?.rejectionReason && (
                <div className="p-2 bg-destructive/10 text-destructive rounded text-xs">
                  <strong>Rejection Reason:</strong> {reseller.kyc.rejectionReason}
                </div>
              )}
            </div>

            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsKycModalOpen(true)}
                className="w-full flex items-center justify-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Audit & Update KYC Status
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Wallet Ledger */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-base text-foreground">
                Immutable Reseller Wallet Ledger
              </h3>
              <p className="text-xs text-muted-foreground">
                Zero mutable drift; balances are calculated dynamically from credit and debit events.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsAdjustModalOpen(true)}
              className="flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Manual Balance Adjustment
            </Button>
          </div>

          <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Event Type</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Available On</th>
                    <th className="py-3 px-4">Description / Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground">
                        No transactions recorded in this partner's wallet ledger.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((tx) => {
                      const isCredit =
                        tx.type === 'EARNING' || tx.type === 'ADJUSTMENT_CREDIT';

                      return (
                        <tr key={tx._id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3 px-4 text-xs text-muted-foreground">
                            {new Date(tx.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>

                          <td className="py-3 px-4">
                            <Badge variant="outline" className="text-xs font-mono">
                              {tx.type}
                            </Badge>
                          </td>

                          <td
                            className={`py-3 px-4 text-right font-serif font-bold ${
                              isCredit
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isCredit ? '+' : '-'}
                            {formatPaise(Math.abs(tx.amount || 0))}
                          </td>

                          <td className="py-3 px-4 text-center">
                            <Badge
                              variant={
                                tx.status === 'AVAILABLE' || tx.status === 'PAID'
                                  ? 'success'
                                  : tx.status === 'PENDING'
                                  ? 'warning'
                                  : 'destructive'
                              }
                              className="text-[11px]"
                            >
                              {tx.status}
                            </Badge>
                          </td>

                          <td className="py-3 px-4 text-xs text-muted-foreground">
                            {tx.availableOn
                              ? new Date(tx.availableOn).toLocaleDateString('en-IN')
                              : 'Immediate'}
                          </td>

                          <td className="py-3 px-4 text-xs text-foreground">
                            {tx.description || tx.note || tx.orderNo || '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Reselling Orders */}
      {activeTab === 'orders' && (
        <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Buyer City</th>
                  <th className="py-3 px-4 text-right">Order Grand Total</th>
                  <th className="py-3 px-4 text-right">Partner Margin</th>
                  <th className="py-3 px-4 text-center">Margin State</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      No customer orders placed via this partner's share links yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => (
                    <tr
                      key={ord._id}
                      className="hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/orders/${ord.orderNo}`)}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {ord.orderNo}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-xs text-foreground">
                        {ord.shippingAddress?.city || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-serif font-semibold text-foreground">
                        {formatPaise(ord.pricing?.grandTotal || ord.totalAmount || 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-serif font-bold text-ynr-gold-600 dark:text-ynr-gold-400">
                        {formatPaise(ord.resellerMarginTotal || ord.marginPaise || 0)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant="outline" className="text-xs">
                          {ord.marginStatus || 'PENDING'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/orders/${ord.orderNo}`)}
                          className="text-xs text-primary flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Open
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Payout History */}
      {activeTab === 'payouts' && (
        <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                <tr>
                  <th className="py-3 px-4">Payout #</th>
                  <th className="py-3 px-4">Requested On</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Bank / UTR Reference</th>
                  <th className="py-3 px-4">Settled On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      No withdrawal payout requests submitted by this partner.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p._id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {p.payoutNo}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground">
                        {new Date(p.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-serif font-bold text-foreground">
                        {formatPaise(p.amount || 0)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          variant={
                            p.status === 'PAID'
                              ? 'success'
                              : p.status === 'APPROVED'
                              ? 'info'
                              : p.status === 'PENDING'
                              ? 'warning'
                              : 'destructive'
                          }
                          className="text-xs"
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-foreground">
                        {p.utr || p.settlementReference || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground">
                        {p.settledAt ? new Date(p.settledAt).toLocaleDateString('en-IN') : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title="Reject Reseller Application"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Please provide a reason for rejecting this trade partner application.
          </p>
          <Input
            placeholder="e.g., Incomplete trade credentials, unverified business entity..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={rejectMutation.isPending}
              onClick={() => rejectMutation.mutate({ reason: rejectReason })}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>

      {/* Suspend Modal */}
      <Modal
        isOpen={isSuspendModalOpen}
        onClose={() => setIsSuspendModalOpen(false)}
        title="Suspend Reseller Account"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Suspending this partner will immediately deactivate all active share links and block checkout commissions.
          </p>
          <Input
            placeholder="Reason for suspension (e.g. Terms violation, customer complaints)..."
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsSuspendModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={suspendMutation.isPending}
              onClick={() => suspendMutation.mutate({ reason: suspendReason })}
            >
              Confirm Suspension
            </Button>
          </div>
        </div>
      </Modal>

      {/* KYC Modal */}
      <Modal
        isOpen={isKycModalOpen}
        onClose={() => setIsKycModalOpen(false)}
        title="Update Trade KYC Status"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Select Decision
            </label>
            <Select
              value={kycStatus}
              onChange={(e) => setKycStatus(e.target.value)}
              className="w-full"
            >
              <option value="VERIFIED">Verify & Mark Compliant</option>
              <option value="REJECTED">Reject KYC Documents</option>
              <option value="PENDING">Reset to Pending Review</option>
            </Select>
          </div>

          {kycStatus === 'REJECTED' && (
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Rejection Reason *
              </label>
              <Input
                placeholder="e.g., PAN image unreadable, mismatch with bank account..."
                value={kycReason}
                onChange={(e) => setKycReason(e.target.value)}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsKycModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={kycMutation.isPending}
              onClick={() =>
                kycMutation.mutate({
                  status: kycStatus,
                  rejectionReason: kycStatus === 'REJECTED' ? kycReason : undefined,
                })
              }
            >
              Update KYC Status
            </Button>
          </div>
        </div>
      </Modal>

      {/* Wallet Adjustment Modal */}
      <Modal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        title="Manual Wallet Ledger Adjustment"
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Post an immutable credit or debit transaction to the partner's wallet ledger.
          </p>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Adjustment Type
            </label>
            <Select
              value={adjustType}
              onChange={(e) => setAdjustType(e.target.value)}
              className="w-full"
            >
              <option value="ADJUSTMENT_CREDIT">Credit Wallet (+ INR)</option>
              <option value="ADJUSTMENT_DEBIT">Debit Wallet (- INR)</option>
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Amount in Rupees (₹) *
            </label>
            <Input
              type="number"
              step="0.01"
              placeholder="e.g. 500"
              value={adjustAmountRupees}
              onChange={(e) => setAdjustAmountRupees(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Audit Note / Reason *
            </label>
            <Input
              placeholder="e.g., Promotional campaign bonus, fee deduction..."
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsAdjustModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={adjustMutation.isPending || !adjustAmountRupees}
              onClick={handleConfirmAdjust}
            >
              Record Adjustment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default ResellerDetailPage;
