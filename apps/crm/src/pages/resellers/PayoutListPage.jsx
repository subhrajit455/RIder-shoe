import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  CreditCard,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
} from 'lucide-react';

export function PayoutListPage({ isEmbedded = false } = {}) {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Settlement Modals
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [isMarkPaidModalOpen, setIsMarkPaidModalOpen] = useState(false);
  const [utrReference, setUtrReference] = useState('');
  const [paymentMode, setPaymentMode] = useState('IMPS');
  const [settlementNote, setSettlementNote] = useState('');

  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminPayouts', { page, search, statusFilter }],
    queryFn: () =>
      resellingService.listPayouts({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      }),
  });

  const payouts = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: payouts.length };

  // Calculate high-level summary KPIs
  const pendingCount = payouts.filter((p) => p.status === 'REQUESTED' || p.status === 'PENDING').length;
  const approvedCount = payouts.filter((p) => p.status === 'APPROVED').length;
  const totalPaidOutPaise = payouts
    .filter((p) => p.status === 'PAID')
    .reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalPendingPaise = payouts
    .filter((p) => p.status === 'REQUESTED' || p.status === 'PENDING' || p.status === 'APPROVED')
    .reduce((acc, p) => acc + (p.amount || 0), 0);

  // Approve Mutation
  const approveMutation = useMutation({
    mutationFn: (id) => resellingService.approvePayout(id),
    onSuccess: (res) => {
      addToast({
        title: 'Payout Approved',
        description: res?.message || 'Payout approved for offline banking settlement.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminPayouts']);
    },
    onError: (err) => {
      addToast({
        title: 'Approval Failed',
        description: err?.response?.data?.message || err?.message || 'Could not approve payout.',
        variant: 'destructive',
      });
    },
  });

  // Mark Paid Mutation
  const markPaidMutation = useMutation({
    mutationFn: ({ id, payload }) => resellingService.markPayoutPaid(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'Settlement Recorded',
        description: res?.message || 'Payout marked as settled with UTR reference.',
        variant: 'success',
      });
      setIsMarkPaidModalOpen(false);
      setUtrReference('');
      setSettlementNote('');
      setSelectedPayout(null);
      queryClient.invalidateQueries(['adminPayouts']);
    },
    onError: (err) => {
      addToast({
        title: 'Settlement Failed',
        description: err?.response?.data?.message || err?.message || 'Could not mark payout paid.',
        variant: 'destructive',
      });
    },
  });

  // Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: ({ id, payload }) => resellingService.rejectPayout(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'Payout Rejected',
        description: res?.message || 'Payout rejected and balance restored to partner wallet.',
        variant: 'success',
      });
      setIsRejectModalOpen(false);
      setRejectReason('');
      setSelectedPayout(null);
      queryClient.invalidateQueries(['adminPayouts']);
    },
    onError: (err) => {
      addToast({
        title: 'Rejection Failed',
        description: err?.response?.data?.message || err?.message || 'Could not reject payout.',
        variant: 'destructive',
      });
    },
  });

  const handleExportCsv = async () => {
    try {
      const blob = await resellingService.exportPayoutsCsv({
        status: statusFilter || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payouts_export_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      addToast({
        title: 'Export Failed',
        description: 'Failed to download payouts CSV.',
        variant: 'destructive',
      });
    }
  };

  const handleOpenDetail = async (payout) => {
    setSelectedPayout(payout);
    setDetailData(null);
    setIsDetailModalOpen(true);
    try {
      setIsLoadingDetail(true);
      const res = await resellingService.getPayout(payout._id);
      setDetailData(res?.data || res);
    } catch (err) {
      addToast({
        title: 'Failed to load payout details',
        description: err?.response?.data?.message || err?.message || 'Could not fetch payout details.',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleOpenMarkPaid = (payout) => {
    setSelectedPayout(payout);
    setUtrReference('');
    setPaymentMode(payout?.payoutMethod === 'UPI' ? 'UPI' : 'IMPS');
    setSettlementNote('');
    setIsMarkPaidModalOpen(true);
  };

  const handleOpenReject = (payout) => {
    setSelectedPayout(payout);
    setRejectReason('');
    setIsRejectModalOpen(true);
  };

  return (
    <div className={isEmbedded ? "space-y-6" : "space-y-6 p-6"}>
      {/* Header */}
      {!isEmbedded && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
              <CreditCard className="w-6 h-6 text-ynr-gold-500" />
              Partner Payout Requests & Settlement Desk
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Review reseller withdrawal requests, execute NEFT/RTGS/UPI settlements, and record banking UTR numbers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading || isRefetching}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      )}
      {isEmbedded && (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 text-xs h-8"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            className="flex items-center gap-1.5 text-xs h-8"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Pending Requests
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold   text-amber-600 dark:text-amber-400 mt-2">
            {pendingCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Awaiting staff authorization</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Approved (To Settle)
            </span>
            <CheckCircle2 className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold   text-blue-600 dark:text-blue-400 mt-2">
            {approvedCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Ready for banking transfer dispatch</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Outstanding Liability
            </span>
            <DollarSign className="w-4 h-4 text-ynr-gold-500" />
          </div>
          <div className="text-2xl font-bold   text-foreground mt-2">
            {formatPaise(totalPendingPaise)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Pending + approved withdrawal queue</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Settled in View
            </span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold   text-emerald-600 dark:text-emerald-400 mt-2">
            {formatPaise(totalPaidOutPaise)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Dispatched to bank/UPI accounts</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by payout # (PAY-...), reseller code (RSL-...), or bank reference..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-full"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-52"
          >
            <option value="">All Payout Statuses</option>
            <option value="REQUESTED">Pending Review</option>
            <option value="APPROVED">Processing / Approved</option>
            <option value="PAID">Paid / Settled</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </div>
      </div>

      {/* Payouts Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Payout #</th>
                <th className="py-3.5 px-4">Partner Details</th>
                <th className="py-3.5 px-4">Requested On</th>
                <th className="py-3.5 px-4 text-right">Amount (₹)</th>
                <th className="py-3.5 px-4">Destination Coordinates</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4">UTR Reference</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-44" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-48" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : payouts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <CreditCard className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No payout requests found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try adjusting your search criteria.' : 'Withdrawal requests will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                payouts.map((payout) => {
                  const snap = payout.accountSnapshot || payout.destinationAccount || {};
                  const partnerName =
                    payout.reseller?.businessName ||
                    payout.reseller?.name ||
                    payout.resellerBusinessName ||
                    'Trade Reseller';
                  const partnerCode =
                    payout.reseller?.resellerCode || payout.resellerCode || 'RSL';

                  return (
                    <tr key={payout._id} className="hover:bg-muted/30 transition-colors">
                      {/* Payout # */}
                      <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                        {payout.payoutNo}
                      </td>

                      {/* Partner Details */}
                      <td className="py-3.5 px-4">
                        <div
                          className="cursor-pointer hover:underline"
                          onClick={() =>
                            payout.reseller?._id && navigate(`/resellers/${payout.reseller._id}`)
                          }
                        >
                          <div className="font-semibold text-foreground flex items-center gap-1.5">
                            {partnerName}
                          </div>
                          <span className="text-xs text-primary font-mono">{partnerCode}</span>
                        </div>
                      </td>

                      {/* Requested Date */}
                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        {new Date(payout.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4 text-right   font-bold text-foreground">
                        {formatPaise(payout.amount || 0)}
                      </td>

                      {/* Destination Coordinates */}
                      <td className="py-3.5 px-4 text-xs space-y-0.5">
                        {snap.accountNumber ? (
                          <>
                            <div className="font-semibold text-foreground">
                              {snap.bankName || snap.accountHolderName || 'Bank Account'}
                            </div>
                            <div className="font-mono text-muted-foreground">
                              Acc: {snap.accountNumber}
                            </div>
                            <div className="font-mono text-muted-foreground text-[11px]">
                              IFSC: {snap.ifsc || snap.ifscCode}
                            </div>
                          </>
                        ) : snap.upiId ? (
                          <div className="font-mono text-foreground font-semibold">
                            UPI: {snap.upiId}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">{payout.payoutMethod || 'Bank Transfer'}</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        <Badge
                          variant={
                            payout.status === 'PAID'
                              ? 'success'
                              : payout.status === 'APPROVED'
                                ? 'info'
                                : payout.status === 'REQUESTED' || payout.status === 'PENDING'
                                  ? 'warning'
                                  : 'destructive'
                          }
                          className="text-[11px]"
                        >
                          {payout.status === 'REQUESTED' ? 'PENDING' : payout.status === 'APPROVED' ? 'PROCESSING' : payout.status}
                        </Badge>
                      </td>

                      {/* UTR */}
                      <td className="py-3.5 px-4 text-xs font-mono">
                        {payout.utr ? (
                          <span>{payout.utr}{payout.paymentMode ? ` (${payout.paymentMode})` : ''}</span>
                        ) : (
                          <span className="text-muted-foreground italic">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenDetail(payout)}
                            className="text-xs h-7 px-2 text-muted-foreground hover:text-foreground"
                            title="View Payout Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          {(payout.status === 'REQUESTED' || payout.status === 'PENDING') && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => approveMutation.mutate(payout._id)}
                                disabled={approveMutation.isPending}
                                className="text-xs h-7 text-blue-600 border-blue-500/30 hover:bg-blue-50"
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => handleOpenMarkPaid(payout)}
                                className="text-xs h-7 bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                Mark Paid
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleOpenReject(payout)}
                                className="text-xs h-7 text-destructive hover:bg-destructive/10"
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {payout.status === 'APPROVED' && (
                            <>
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => handleOpenMarkPaid(payout)}
                                className="text-xs h-7 bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                Mark Paid
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleOpenReject(payout)}
                                className="text-xs h-7 text-destructive hover:bg-destructive/10"
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {payout.status === 'PAID' && (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                            </span>
                          )}

                          {payout.status === 'REJECTED' && (
                            <span className="text-xs text-destructive">Rejected</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border/40 text-xs text-muted-foreground">
            <span>
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} total requests)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page >= meta.totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Mark Paid Modal */}
      <Modal
        isOpen={isMarkPaidModalOpen}
        onClose={() => setIsMarkPaidModalOpen(false)}
        title={`Record Settlement for ${selectedPayout?.payoutNo}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Confirm that the bank transfer or UPI payout has been dispatched. Enter the transaction reference (UTR) provided by the bank.
          </p>

          <div className="p-3 bg-muted rounded text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Payout Amount:</span>
              <span className="font-bold text-foreground  ">
                {formatPaise(selectedPayout?.amount || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Destination:</span>
              <span className="font-mono text-foreground">
                {selectedPayout?.accountSnapshot?.accountNumber ||
                  selectedPayout?.accountSnapshot?.upiId ||
                  selectedPayout?.payoutMethod ||
                  'Bank Account'}
              </span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Payment Mode *
            </label>
            <Select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full"
            >
              <option value="IMPS">IMPS</option>
              <option value="NEFT">NEFT</option>
              <option value="RTGS">RTGS</option>
              <option value="UPI">UPI</option>
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Bank UTR / Transaction Reference Number *
            </label>
            <Input
              placeholder="e.g. CMS123456789012 or UPI/2611/..."
              value={utrReference}
              onChange={(e) => setUtrReference(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Admin Comment / Settlement Note
            </label>
            <Input
              placeholder="e.g. Dispatched via HDFC NetBanking batch..."
              value={settlementNote}
              onChange={(e) => setSettlementNote(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsMarkPaidModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={markPaidMutation.isPending || !utrReference.trim()}
              onClick={() =>
                markPaidMutation.mutate({
                  id: selectedPayout._id,
                  payload: {
                    utr: utrReference.trim(),
                    paymentMode,
                    adminNote: settlementNote.trim() || undefined,
                  },
                })
              }
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Confirm Settlement
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title={`Reject Payout ${selectedPayout?.payoutNo}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Rejecting this withdrawal request will immediately restore the reserved amount ({formatPaise(selectedPayout?.amount || 0)}) back to the partner's withdrawable wallet balance.
          </p>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Rejection Reason *
            </label>
            <Input
              placeholder="e.g. Bank IFSC invalid, account holder name mismatch, or UPI ID unreachable..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={rejectMutation.isPending || !rejectReason.trim()}
              onClick={() =>
                rejectMutation.mutate({
                  id: selectedPayout._id,
                  payload: { reason: rejectReason.trim() },
                })
              }
            >
              Confirm Rejection & Restore Balance
            </Button>
          </div>
        </div>
      </Modal>

      {/* Payout Detail Modal */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={`Payout Request Details — ${selectedPayout?.payoutNo || ''}`}
      >
        {isLoadingDetail ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : detailData ? (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded bg-muted/60 space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reseller:</span>
                <span className="font-semibold text-foreground">
                  {detailData.payout?.reseller?.resellerBusinessName || detailData.payout?.reseller?.name} (
                  {detailData.payout?.reseller?.resellerCode || 'N/A'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Requested Amount:</span>
                <span className="font-mono font-bold text-foreground">
                  {formatPaise(detailData.payout?.amount || 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Available / Pending Wallet:</span>
                <span className="font-mono text-foreground">
                  {formatPaise(detailData.balances?.availableBalance || 0)} /{' '}
                  {formatPaise(detailData.balances?.pendingBalance || 0)}
                </span>
              </div>
            </div>

            <div className="p-3 rounded border border-border/60 space-y-1">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                Submitted Payout Snapshot ({detailData.payout?.payoutMethod || 'BANK'})
                {!detailData.canViewSensitive && ' • Masked'}
              </div>
              {detailData.destinationDetails?.accountNumber && (
                <>
                  <div>Holder: {detailData.destinationDetails.accountHolderName || '—'}</div>
                  <div className="font-mono">A/C: {detailData.destinationDetails.accountNumber}</div>
                  <div className="font-mono">
                    IFSC: {detailData.destinationDetails.ifsc || detailData.destinationDetails.ifscCode}
                    {detailData.destinationDetails.bankName ? ` • ${detailData.destinationDetails.bankName}` : ''}
                  </div>
                </>
              )}
              {detailData.destinationDetails?.upiId && (
                <div className="font-mono">UPI: {detailData.destinationDetails.upiId}</div>
              )}
            </div>

            {Array.isArray(detailData.previousPayouts) && detailData.previousPayouts.length > 0 && (
              <div className="space-y-1">
                <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                  Previous Payouts ({detailData.previousPayouts.length})
                </div>
                <div className="max-h-28 overflow-y-auto divide-y divide-border/40 border rounded">
                  {detailData.previousPayouts.map((prev) => (
                    <div key={prev._id} className="flex justify-between px-2.5 py-1.5">
                      <span className="font-mono">{prev.payoutNo}</span>
                      <span className="font-mono">{formatPaise(prev.amount || 0)}</span>
                      <span>{prev.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(detailData.recentTransactions) && detailData.recentTransactions.length > 0 && (
              <div className="space-y-1">
                <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                  Recent Wallet Ledger ({detailData.recentTransactions.length})
                </div>
                <div className="max-h-28 overflow-y-auto divide-y divide-border/40 border rounded">
                  {detailData.recentTransactions.map((tx) => (
                    <div key={tx._id} className="flex justify-between px-2.5 py-1.5">
                      <span className="font-mono">{tx.type}</span>
                      <span className="truncate max-w-[160px] text-muted-foreground">{tx.note}</span>
                      <span className="font-mono">{formatPaise(tx.amount || 0)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default PayoutListPage;
