import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Input,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { resellingService } from '../../services/reselling.service';
import { orderService } from '../../services/order.service';
import {
  FileText,
  Search,
  Download,
  RefreshCw,
} from 'lucide-react';

export function ResellerInvoiceListPage({ isEmbedded = false } = {}) {
  const { addToast } = useToast();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminResellingInvoices', { page, search }],
    queryFn: () =>
      resellingService.listResellingInvoices({
        page,
        limit: 20,
        search: search.trim() || undefined,
      }),
  });

  const invoices = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: invoices.length };

  const handleDownloadPdf = async (inv) => {
    try {
      setDownloadingId(inv._id);
      const orderId = inv.order?._id || inv.order || inv.orderNo;
      const blob = await orderService.downloadInvoice(orderId, 'RESELLING');
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${inv.number || 'reselling-invoice'}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch {
      addToast({
        title: 'Download Failed',
        description: 'Failed to download official reselling invoice PDF.',
        variant: 'destructive',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className={isEmbedded ? "space-y-6" : "space-y-6 p-6"}>
      {/* Header */}
      {!isEmbedded && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
              <FileText className="w-6 h-6 text-ynr-gold-500" />
              Reselling Invoices & Trade Billing Desk
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Browse and download customer-facing Reselling Invoices featuring partner branding and retail selling prices.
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

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by invoice number (RINV-...), order number, reseller name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-full"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Order #</th>
                <th className="py-3.5 px-4">Generated Date</th>
                <th className="py-3.5 px-4">Reseller Partner</th>
                <th className="py-3.5 px-4">Buyer Particulars</th>
                <th className="py-3.5 px-4 text-right">Invoiced Amount</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-40" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <FileText className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No reselling invoices found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try clearing your search query.' : 'Generated trade invoices will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const partnerName =
                    inv.reseller?.businessName ||
                    inv.reseller?.resellerBusinessName ||
                    inv.reseller?.name ||
                    inv.resellerName ||
                    'Trade Reseller';
                  const partnerCode = inv.reseller?.resellerCode || inv.resellerCode || 'RSL';
                  const buyerName =
                    inv.buyerName ||
                    inv.issuedTo?.name ||
                    inv.buyer?.name ||
                    inv.shippingAddress?.name ||
                    'Customer';
                  const amount =
                    inv.amount ??
                    inv.totals?.grandTotal ??
                    inv.grandTotal ??
                    inv.pricing?.grandTotal ??
                    0;

                  return (
                    <tr key={inv._id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                        {inv.number || inv.invoiceNumber || 'RINV-AUTO'}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs text-primary font-semibold">
                        {inv.orderNo || inv.order?.orderNo || '—'}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        {new Date(inv.generatedAt || inv.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">{partnerName}</div>
                        <span className="text-xs text-muted-foreground font-mono">{partnerCode}</span>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-foreground">
                        {buyerName}
                      </td>

                      <td className="py-3.5 px-4 text-right   font-bold text-foreground">
                        {formatPaise(amount)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadPdf(inv)}
                          disabled={downloadingId === inv._id}
                          className="flex items-center gap-1.5 text-xs ml-auto"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {downloadingId === inv._id ? 'Generating...' : 'PDF Invoice'}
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
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} total invoices)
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

export default ResellerInvoiceListPage;
