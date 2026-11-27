import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Skeleton,
  formatPaise,
} from '@younora/shared-ui';
import { resellingService } from '../../services/reselling.service';
import {
  Users,
  Search,
  Eye,
  RefreshCw,
  DollarSign,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
} from 'lucide-react';

export function ResellerListPage({ isEmbedded = false } = {}) {
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminResellers', { page, search, statusFilter }],
    queryFn: () =>
      resellingService.listResellers({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      }),
  });

  const resellers = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: resellers.length };
  const stats = meta.stats || {};

  // Calculate high-level summary KPIs (prefer backend global stats)
  const totalPartners = stats.totalPartners ?? meta.total ?? resellers.length;
  const pendingCount = stats.pendingCount ?? resellers.filter((r) => r.resellerStatus === 'PENDING').length;
  const activeCount = stats.activeCount ?? resellers.filter((r) => r.resellerStatus === 'APPROVED').length;
  const suspendedCount = stats.suspendedCount ?? resellers.filter((r) => r.resellerStatus === 'SUSPENDED').length;
  const totalLifetimeEarnings =
    stats.cumulativeMarginEarned ??
    resellers.reduce(
      (acc, r) => acc + (r.wallet?.lifetimeEarnings || r.stats?.lifetimeEarnings || 0),
      0
    );
  const totalExpectedMargin =
    stats.cumulativeExpectedMargin ??
    resellers.reduce(
      (acc, r) => acc + (r.wallet?.expectedMargin || 0),
      0
    );

  return (
    <div className={isEmbedded ? "space-y-6" : "space-y-6 p-6"}>
      {/* Header */}
      {!isEmbedded && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
              <Users className="w-6 h-6 text-ynr-gold-500" />
              Atelier Reseller Partners
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage affiliate luxury partners, onboard trade resellers, and audit partner margins.
            </p>
          </div>
          <div className="flex items-center gap-2">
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

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Partners
            </span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-bold   text-foreground mt-2">
            {totalPartners}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Enrolled trade & affiliate resellers</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Pending Onboarding
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold   text-amber-600 dark:text-amber-400 mt-2">
            {pendingCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Awaiting staff verification & approval</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Active Trade Partners
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold   text-emerald-600 dark:text-emerald-400 mt-2">
            {activeCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Generating sales ({suspendedCount} suspended)
          </p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Cumulative Margin Earned
            </span>
            <DollarSign className="w-4 h-4 text-ynr-gold-500" />
          </div>
          <div className="text-2xl font-bold   text-foreground mt-2">
            {formatPaise(totalLifetimeEarnings)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Accrued commissions{totalExpectedMargin > 0 ? ` (+${formatPaise(totalExpectedMargin)} expected)` : ''}
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by reseller code (RSL-...), business name, owner name, phone, or email..."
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
            <option value="">All Account Statuses</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved & Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </div>
      </div>

      {/* Resellers Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Partner Identity</th>
                <th className="py-3.5 px-4">Reseller Code</th>
                <th className="py-3.5 px-4">Contact Coordinates</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Expected Margin</th>
                <th className="py-3.5 px-4 text-right">Lifetime Margin</th>
                <th className="py-3.5 px-4 text-right">Withdrawable Balance</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-44" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-48" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : resellers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <Users className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No reseller partners found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try adjusting your search query or filter.' : 'Partner applications will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                resellers.map((reseller) => {
                  const initial = (reseller.businessName || reseller.name || 'R').charAt(0).toUpperCase();
                  const expectedMargin = reseller.wallet?.expectedMargin || 0;
                  const lifetimeMargin = reseller.wallet?.lifetimeEarnings || reseller.stats?.lifetimeEarnings || 0;
                  const withdrawable = reseller.wallet?.withdrawableBalance || 0;

                  return (
                    <tr
                      key={reseller._id}
                      className="hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/resellers/${reseller._id}`)}
                    >
                      {/* Identity */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-ynr-navy-900 text-ynr-gold-400   font-bold text-sm flex items-center justify-center shrink-0 border border-ynr-gold-500/30">
                            {initial}
                          </div>
                          <div>
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              {reseller.businessName || reseller.name || 'Atelier Partner'}
                            </div>
                            <span className="text-xs text-muted-foreground">
                              Contact: {reseller.name || '—'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Code */}
                      <td className="py-3.5 px-4 font-mono font-bold text-xs text-primary">
                        {reseller.resellerCode || (
                          <span className="text-muted-foreground font-normal italic">Unassigned</span>
                        )}
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 text-foreground">
                          <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>{reseller.email || '—'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>{reseller.phone || '—'}</span>
                        </div>
                      </td>

                      {/* Account Status */}
                      <td className="py-3.5 px-4 text-center">
                        {reseller.resellerStatus === 'APPROVED' ? (
                          <Badge variant="success" className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                            Approved
                          </Badge>
                        ) : reseller.resellerStatus === 'PENDING' ? (
                          <Badge variant="warning" className="text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                            Pending Review
                          </Badge>
                        ) : reseller.resellerStatus === 'SUSPENDED' ? (
                          <Badge variant="destructive" className="text-[11px]">
                            Suspended
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[11px]">
                            {reseller.resellerStatus || 'None'}
                          </Badge>
                        )}
                      </td>

                      {/* Expected Margin */}
                      <td className="py-3.5 px-4 text-right   font-semibold text-blue-600 dark:text-blue-400">
                        {formatPaise(expectedMargin)}
                      </td>

                      {/* Lifetime Margin */}
                      <td className="py-3.5 px-4 text-right   font-semibold text-foreground">
                        {formatPaise(lifetimeMargin)}
                      </td>

                      {/* Withdrawable Balance */}
                      <td className="py-3.5 px-4 text-right   font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatPaise(withdrawable)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/resellers/${reseller._id}`)}
                          className="flex items-center gap-1 text-xs text-primary hover:text-primary/80"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </Button>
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
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} total partners)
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
    </div>
  );
}

export default ResellerListPage;
