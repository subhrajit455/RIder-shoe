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
  ShoppingBag,
  Search,
  RefreshCw,
  ExternalLink,
  DollarSign,
  TrendingUp,
} from 'lucide-react';

export function ResellerOrderListPage({ isEmbedded = false } = {}) {
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [marginStatusFilter, setMarginStatusFilter] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminResellingOrders', { page, search, marginStatusFilter }],
    queryFn: () =>
      resellingService.listResellingOrders({
        page,
        limit: 20,
        search: search.trim() || undefined,
        marginStatus: marginStatusFilter || undefined,
      }),
  });

  const orders = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: orders.length };

  const totalMarginAll = orders.reduce(
    (acc, o) => acc + (o.resellerMarginTotal ?? o.reselling?.marginTotal ?? o.marginPaise ?? 0),
    0
  );
  const totalVolumeAll = orders.reduce(
    (acc, o) => acc + (o.pricing?.finalPrice || o.reselling?.buyerAmount || o.pricing?.grandTotal || o.totalAmount || 0),
    0
  );

  return (
    <div className={isEmbedded ? "space-y-6" : "space-y-6 p-6"}>
      {/* Header */}
      {!isEmbedded && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
              <ShoppingBag className="w-6 h-6 text-ynr-gold-500" />
              Reselling Orders & Commission Ledger
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track orders generated through partner share links, evaluate commission margins, and audit payout eligibility.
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Reselling Orders
            </span>
            <ShoppingBag className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-bold   text-foreground mt-2">
            {meta.total}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Orders placed via affiliate share links</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Gross Merchandising Value
            </span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold   text-emerald-600 dark:text-emerald-400 mt-2">
            {formatPaise(totalVolumeAll)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Total revenue from reselling orders</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Partner Commission Margins
            </span>
            <TrendingUp className="w-4 h-4 text-ynr-gold-500" />
          </div>
          <div className="text-2xl font-bold   text-ynr-gold-600 dark:text-ynr-gold-400 mt-2">
            {formatPaise(totalMarginAll)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Total affiliate margins accrued</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by order #, reseller code, partner business name..."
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
            value={marginStatusFilter}
            onChange={(e) => {
              setMarginStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-56"
          >
            <option value="">All Margin Statuses</option>
            <option value="PENDING">Pending (Delivery / Hold)</option>
            <option value="AVAILABLE">Available / Released</option>
            <option value="REVERSED">Reversed (Return / Cancel)</option>
          </Select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Order #</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Reseller Partner</th>
                <th className="py-3.5 px-4">Destination</th>
                <th className="py-3.5 px-4 text-right">Order Total</th>
                <th className="py-3.5 px-4 text-right">Partner Margin</th>
                <th className="py-3.5 px-4 text-center">Fulfillment</th>
                <th className="py-3.5 px-4 text-center">Margin State</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-40" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground">
                    <ShoppingBag className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No reselling orders found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try adjusting your search criteria.' : 'Orders generated via partner links will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((ord) => {
                  const resellerObj = ord.reseller || ord.reselling?.reseller;
                  const partnerName =
                    resellerObj?.resellerBusinessName ||
                    resellerObj?.businessName ||
                    resellerObj?.name ||
                    ord.resellerBusinessName ||
                    'Trade Partner';
                  const partnerCode = resellerObj?.resellerCode || ord.resellerCode || 'RSL';
                  const marginAmount = ord.resellerMarginTotal ?? ord.reselling?.marginTotal ?? ord.marginPaise ?? 0;
                  const total =
                    ord.pricing?.finalPrice ||
                    ord.reselling?.buyerAmount ||
                    ord.pricing?.grandTotal ||
                    ord.totalAmount ||
                    0;
                  const orderStatus = ord.orderStatus || ord.status || 'CONFIRMED';
                  const marginStatus = ord.marginStatus || ord.reselling?.marginStatus || 'PENDING';

                  return (
                    <tr
                      key={ord._id}
                      className="hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/orders/${ord.orderNo}`)}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                        {ord.orderNo}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">{partnerName}</div>
                        <span className="text-xs text-primary font-mono">{partnerCode}</span>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        {ord.shippingAddress?.city
                          ? `${ord.shippingAddress.city}, ${ord.shippingAddress.state || ''}`
                          : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-right   font-semibold text-foreground">
                        {formatPaise(total)}
                      </td>

                      <td className="py-3.5 px-4 text-right   font-bold text-ynr-gold-600 dark:text-ynr-gold-400">
                        {formatPaise(marginAmount)}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <Badge variant="outline" className="text-xs">
                          {orderStatus}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <Badge
                          variant={
                            marginStatus === 'AVAILABLE'
                              ? 'success'
                              : marginStatus === 'REVERSED' || marginStatus === 'CANCELLED'
                                ? 'destructive'
                                : 'warning'
                          }
                          className="text-[11px]"
                        >
                          {marginStatus}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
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
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} total orders)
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

export default ResellerOrderListPage;
