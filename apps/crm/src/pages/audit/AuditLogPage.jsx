import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Skeleton,
} from '@younora/shared-ui';
import { auditService } from '../../services/audit.service';
import {
  History,
  Search,
  RefreshCw,
  Eye,
  Shield,
  User,
  Activity,
} from 'lucide-react';

export function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminAuditLogs', { page, actionFilter, entityFilter }],
    queryFn: () =>
      auditService.listLogs({
        page,
        limit: 25,
        action: actionFilter || undefined,
        entity: entityFilter || undefined,
      }),
  });

  const logs = Array.isArray(data?.data) ? data.data : data?.data?.logs || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: logs.length };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <History className="w-6 h-6 text-ynr-gold-500" />
            Administrative Audit & Security Ledger
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Immutable tracking of privileged staff mutations, inventory adjustments, price changes, and security events.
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

      {/* Filter Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-56">
          <Select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="w-full"
          >
            <option value="">All Action Types</option>
            <option value="LOGIN">Staff Sign-In</option>
            <option value="ORDER_STATUS_CHANGED">Order Status Progression</option>
            <option value="STOCK_ADJUSTMENT">Inventory Adjustment</option>
            <option value="RESELLER_APPROVED">Reseller Approval</option>
            <option value="PAYOUT_PAID">Payout Settlement</option>
            <option value="SETTINGS_UPDATED">Settings Update</option>
          </Select>
        </div>

        <div className="w-full sm:w-56">
          <Select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            className="w-full"
          >
            <option value="">All Target Entities</option>
            <option value="Order">Orders</option>
            <option value="Batch">Inventory Batches</option>
            <option value="Product">Products</option>
            <option value="Reseller">Resellers</option>
            <option value="Settings">Settings</option>
            <option value="User">Staff & Users</option>
          </Select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Timestamp (IST)</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Action Event</th>
                <th className="py-3.5 px-4">Entity</th>
                <th className="py-3.5 px-4">Target ID</th>
                <th className="py-3.5 px-4">IP Coordinates</th>
                <th className="py-3.5 px-4 text-right">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-36" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <History className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No audit entries found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Administrative mutations and security events are logged here.
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4 text-xs font-mono text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-xs text-foreground">
                        {log.actor?.name || log.actorName || 'Staff Member'}
                      </div>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {log.actor?.email || log.actorRole || 'System'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-xs text-primary">
                      {log.action}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      <Badge variant="outline" className="text-[10px]">
                        {log.entity || log.entityType || '—'}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">
                      {log.entityId ? String(log.entityId).slice(-8) : '—'}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">
                      {log.ipAddress || '127.0.0.1'}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedLog(log)}
                        className="text-xs h-7 px-2"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" /> View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border/40 text-xs text-muted-foreground">
            <span>
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} total audit records)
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

      {/* Audit Detail Modal */}
      {selectedLog && (
        <Modal
          isOpen={Boolean(selectedLog)}
          onClose={() => setSelectedLog(null)}
          title={`Audit Record: ${selectedLog.action}`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-muted rounded">
                <span className="text-muted-foreground block text-[10px] uppercase">Actor</span>
                <span className="font-semibold text-foreground">
                  {selectedLog.actor?.name || selectedLog.actorName || 'Staff'} ({selectedLog.actorRole || 'ADMIN'})
                </span>
              </div>
              <div className="p-2.5 bg-muted rounded">
                <span className="text-muted-foreground block text-[10px] uppercase">Target Entity</span>
                <span className="font-semibold text-foreground">
                  {selectedLog.entity} ({selectedLog.entityId || 'Global'})
                </span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Captured Mutation Payload & State Diff
              </label>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto max-h-60">
                {JSON.stringify(selectedLog.metadata || selectedLog.details || {}, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default AuditLogPage;

