import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { reportsService } from '../../services/reports.service';
import {
  BarChart3,
  Download,
  Calendar,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  DollarSign,
  Layers,
  RotateCcw,
  Users,
} from 'lucide-react';

export function ReportsPage() {
  const { addToast } = useToast();

  const [reportType, setReportType] = useState('sales');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminReport', { reportType, from, to }],
    queryFn: () =>
      reportsService.getReport(reportType, {
        from: from || undefined,
        to: to || undefined,
        startDate: from || undefined,
        endDate: to || undefined,
      }),
  });

  const reportData = Array.isArray(data?.data)
    ? data.data
    : data?.data?.rows || data?.data?.items || [];
  const meta = data?.meta || {};

  const formatReportMoney = (paiseVal, rawVal) => {
    if (typeof paiseVal === 'number' && !Number.isNaN(paiseVal)) {
      return formatPaise(paiseVal);
    }
    if (typeof rawVal === 'number' && !Number.isNaN(rawVal)) {
      return formatPaise(rawVal);
    }
    if (typeof rawVal === 'string' && rawVal.trim() !== '') {
      if (rawVal.includes('.')) {
        const numRupees = Number(rawVal);
        if (!Number.isNaN(numRupees)) {
          return formatPaise(Math.round(numRupees * 100));
        }
      }
      const numVal = Number(rawVal);
      if (!Number.isNaN(numVal)) {
        return formatPaise(numVal);
      }
    }
    return formatPaise(0);
  };

  const formatReportDate = (dateVal, fallbackStr) => {
    const val = dateVal || fallbackStr;
    if (!val) return '—';
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-IN');
    }
    return String(val);
  };

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const blob = await reportsService.exportReportCsv(reportType, {
        from: from || undefined,
        to: to || undefined,
        startDate: from || undefined,
        endDate: to || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${reportType}_report_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch {
      addToast({
        title: 'Export Failed',
        description: 'Failed to download report CSV.',
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-ynr-gold-500" />
            Executive Reports & Export Desk
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Generate operational registers, GST tax invoice statements, FIFO inventory audits, and export RFC-4180 CSVs.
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
          <Button
            size="sm"
            onClick={handleExportCsv}
            disabled={isExporting || isLoading || reportData.length === 0}
            className="flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {isExporting ? 'Exporting...' : 'Export CSV'}
          </Button>
        </div>
      </div>

      {/* Report Selection & Date Range Toolbar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-64">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
            Report Statement
          </label>
          <Select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="w-full"
          >
            <option value="sales">Sales & Revenue Register</option>
            <option value="gst-invoices">GST Tax Invoices Register</option>
            <option value="batch-wise">Batch-wise FIFO Inventory Audit</option>
            <option value="manual-returns">Manual Returns & Refunds</option>
            <option value="reselling">Reselling Margins & Liabilities</option>
            <option value="customers">Customer Lifetime Value (LTV)</option>
          </Select>
        </div>

        <div className="w-full sm:w-44">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
            From Date (IST)
          </label>
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>

        <div className="w-full sm:w-44">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
            To Date (IST)
          </label>
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>

        {(from || to) && (
          <div className="self-end pb-0.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom('');
                setTo('');
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Clear Dates
            </Button>
          </div>
        )}
      </div>

      {/* Report Preview Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="p-3 bg-muted/30 border-b border-border/40 flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">
            Statement Preview ({reportData.length} records)
          </span>
          {meta.generatedAt && (
            <span>Generated: {new Date(meta.generatedAt).toLocaleString('en-IN')}</span>
          )}
        </div>

        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/60 sticky top-0 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              {reportType === 'sales' && (
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Taxable</th>
                  <th className="py-3 px-4 text-right">GST</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                </tr>
              )}

              {reportType === 'gst-invoices' && (
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Buyer Particulars</th>
                  <th className="py-3 px-4">Place of Supply</th>
                  <th className="py-3 px-4 text-right">Taxable</th>
                  <th className="py-3 px-4 text-right">Total Tax</th>
                  <th className="py-3 px-4 text-right">Invoice Total</th>
                </tr>
              )}

              {reportType === 'batch-wise' && (
                <tr>
                  <th className="py-3 px-4">Batch Number</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Received</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">Reserved</th>
                  <th className="py-3 px-4 text-right">Sold</th>
                </tr>
              )}

              {reportType === 'manual-returns' && (
                <tr>
                  <th className="py-3 px-4">Return #</th>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Condition</th>
                  <th className="py-3 px-4 text-right">Refund Amount</th>
                  <th className="py-3 px-4">Mode</th>
                </tr>
              )}

              {reportType === 'reselling' && (
                <tr>
                  <th className="py-3 px-4">Reseller Code</th>
                  <th className="py-3 px-4">Partner Name</th>
                  <th className="py-3 px-4 text-center">Orders</th>
                  <th className="py-3 px-4 text-right">Gross Sales</th>
                  <th className="py-3 px-4 text-right">Margin Earned</th>
                  <th className="py-3 px-4 text-right">Pending Liability</th>
                </tr>
              )}

              {reportType === 'customers' && (
                <tr>
                  <th className="py-3 px-4">Patron Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Registered On</th>
                  <th className="py-3 px-4 text-center">Orders</th>
                  <th className="py-3 px-4 text-right">Lifetime Spend</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="py-4 px-4">
                        <Skeleton className="h-5 w-24" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : reportData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <FileSpreadsheet className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No records in selected statement</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Try adjusting the date range or selecting another report.
                    </p>
                  </td>
                </tr>
              ) : (
                reportData.map((row, idx) => (
                  <tr key={row._id || idx} className="hover:bg-muted/30 transition-colors">
                    {reportType === 'sales' && (
                      <>
                        <td className="py-3 px-4 text-xs text-muted-foreground font-mono">
                          {formatReportDate(row.orderDate, row.date)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-foreground">
                          {row.orderNo}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-foreground">
                          {row.customerName || 'Valued Patron'}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <Badge variant="outline" className="text-[10px]">
                            {row.orderStatus || row.status || 'CONFIRMED'}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {row.paymentMethod || 'ONLINE'}
                        </td>
                        <td className="py-3 px-4 text-right font-serif">
                          {formatReportMoney(row.taxableAmountPaise, row.taxableAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-serif">
                          {formatReportMoney(row.totalGstPaise, row.totalGst)}
                        </td>
                        <td className="py-3 px-4 text-right font-serif font-bold text-foreground">
                          {formatReportMoney(row.grandTotalPaise, row.grandTotal)}
                        </td>
                      </>
                    )}

                    {reportType === 'gst-invoices' && (
                      <>
                        <td className="py-3 px-4 font-mono font-bold text-foreground">
                          {row.invoiceNo || row.number}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground font-mono">
                          {formatReportDate(row.invoiceDate, row.date)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-primary">
                          {row.orderNo}
                        </td>
                        <td className="py-3 px-4 text-xs text-foreground">
                          {row.buyerName || row.customerName || 'Customer'}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {row.placeOfSupply || (row.state ? (row.stateCode ? `${row.state} (${row.stateCode})` : row.state) : '—')}
                        </td>
                        <td className="py-3 px-4 text-right font-serif">
                          {formatReportMoney(row.taxableValuePaise, row.taxableValue ?? row.taxableAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-serif">
                          {formatReportMoney(row.totalTaxPaise, row.totalTax)}
                        </td>
                        <td className="py-3 px-4 text-right font-serif font-bold text-foreground">
                          {formatReportMoney(row.totalAmountPaise, row.totalAmount ?? row.grandTotal)}
                        </td>
                      </>
                    )}

                    {reportType === 'batch-wise' && (
                      <>
                        <td className="py-3 px-4 font-mono font-bold text-primary">
                          {row.batchNumber || row.batchNo}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-foreground">
                          {row.productName || row.product?.name || 'Garment Piece'}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <Badge variant="outline" className="text-[10px]">
                            {row.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {row.totalReceived || 0}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600">
                          {row.available ?? row.totalAvailable ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-amber-600">
                          {row.reserved ?? row.totalReserved ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {row.sold ?? row.totalSold ?? 0}
                        </td>
                      </>
                    )}

                    {reportType === 'manual-returns' && (
                      <>
                        <td className="py-3 px-4 font-mono font-bold text-foreground">
                          {row.returnNo}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-primary">
                          {row.orderNo}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {formatReportDate(row.returnDate, row.date)}
                        </td>
                        <td className="py-3 px-4 text-xs text-foreground">
                          {row.customerName || 'Customer'}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <Badge variant="outline" className="text-[10px]">
                            {row.condition}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right font-serif font-bold text-foreground">
                          {formatReportMoney(row.refundAmountPaise, row.refundAmount)}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {row.refundMode}
                        </td>
                      </>
                    )}

                    {reportType === 'reselling' && (
                      <>
                        <td className="py-3 px-4 font-mono font-bold text-primary">
                          {row.resellerCode || 'RSL'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-foreground">
                          {row.resellerName || row.name}
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {row.totalOrders ?? row.ordersCount ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-serif font-medium text-foreground">
                          {formatReportMoney(row.grossSalesPaise, row.grossSales)}
                        </td>
                        <td className="py-3 px-4 text-right font-serif font-bold text-ynr-gold-600 dark:text-ynr-gold-400">
                          {formatReportMoney(row.marginEarnedPaise, row.marginEarned ?? row.lifetimeEarnings)}
                        </td>
                        <td className="py-3 px-4 text-right font-serif text-amber-600">
                          {formatReportMoney(row.pendingLiabilityPaise, row.pendingLiability ?? row.pendingBalance)}
                        </td>
                      </>
                    )}

                    {reportType === 'customers' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-foreground">
                          {row.customerName || row.name}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {row.email || row.phone || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {formatReportDate(row.registeredDate, row.registeredAt)}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-semibold">
                          {row.totalOrders ?? row.ordersCount ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-serif font-bold text-foreground">
                          {formatReportMoney(row.lifetimeSpendPaise, row.lifetimeSpend ?? row.totalSpend)}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ReportsPage;

