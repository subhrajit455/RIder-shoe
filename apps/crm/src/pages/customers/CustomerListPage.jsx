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
import { customerService } from '../../services/customer.service';
import {
  Users,
  Search,
  Eye,
  RefreshCw,
  ShoppingBag,
  DollarSign,
  AlertTriangle,
  Ban,
  ShieldCheck,
  Phone,
  Mail,
  Calendar,
} from 'lucide-react';

export function CustomerListPage() {
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isBlockedFilter, setIsBlockedFilter] = useState('');
  const [codRestrictedFilter, setCodRestrictedFilter] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminCustomers', { page, search, isBlockedFilter, codRestrictedFilter }],
    queryFn: () =>
      customerService.listCustomers({
        page,
        limit: 20,
        search: search.trim() || undefined,
        isBlocked: isBlockedFilter !== '' ? isBlockedFilter : undefined,
        codRestricted: codRestrictedFilter !== '' ? codRestrictedFilter : undefined,
      }),
  });

  const customers = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: customers.length };

  // Calculate high-level summary KPIs
  const totalSpendAll = customers.reduce((acc, c) => acc + (c.totalSpent || 0), 0);
  const blockedCount = customers.filter((c) => c.isBlocked).length;
  const codRestrictedCount = customers.filter((c) => c.codRestricted).length;

  return (
    <div className="space-y-6 p-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="w-6 h-6 text-ynr-gold-500" />
            Customer & Patron Registry
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage luxury patrons, monitor lifetime spend, enforce fraud/COD restrictions, and inspect order histories.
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

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Patrons
            </span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {meta.total}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Active registered customer accounts</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Cumulative Spend
            </span>
            <DollarSign className="w-4 h-4 text-ynr-gold-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {formatPaise(totalSpendAll)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">From customers in current view</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              COD Restricted
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-amber-600 dark:text-amber-400 mt-2">
            {codRestrictedCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">High-RTO or fraud risk restricted</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Blocked Accounts
            </span>
            <Ban className="w-4 h-4 text-destructive" />
          </div>
          <div className="text-2xl font-bold font-serif text-destructive mt-2">
            {blockedCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Suspended customer profiles</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by patron name, email, or phone number..."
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
            value={isBlockedFilter}
            onChange={(e) => {
              setIsBlockedFilter(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-44"
          >
            <option value="">All Statuses</option>
            <option value="false">Active Only</option>
            <option value="true">Blocked Only</option>
          </Select>

          <Select
            value={codRestrictedFilter}
            onChange={(e) => {
              setCodRestrictedFilter(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-48"
          >
            <option value="">All COD States</option>
            <option value="false">COD Allowed</option>
            <option value="true">COD Restricted</option>
          </Select>
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Patron Details</th>
                <th className="py-3.5 px-4">Contact Info</th>
                <th className="py-3.5 px-4 text-center">Orders</th>
                <th className="py-3.5 px-4 text-right">Lifetime Spend</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">COD Access</th>
                <th className="py-3.5 px-4 text-right">Registered</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-40" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-48" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-12 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <Users className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No customers found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try clearing your search query or filters.' : 'Registered patrons will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((customer) => {
                  const initial = (customer.name || customer.email || 'P').charAt(0).toUpperCase();

                  return (
                    <tr
                      key={customer._id}
                      className="hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/customers/${customer._id}`)}
                    >
                      {/* Patron Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-ynr-navy-900 text-ynr-gold-400 font-serif font-bold text-sm flex items-center justify-center shrink-0 border border-ynr-gold-500/30">
                            {initial}
                          </div>
                          <div>
                            <div className="font-semibold text-foreground flex items-center gap-2">
                              {customer.name || 'Valued Patron'}
                              {customer.resellerStatus === 'ACTIVE' && (
                                <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                                  Reseller
                                </Badge>
                              )}
                            </div>
                            <span className="text-xs text-muted-foreground font-mono">
                              ID: {customer._id.slice(-6).toUpperCase()}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td className="py-3.5 px-4 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 text-foreground">
                          <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>{customer.email || '—'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>{customer.phone || '—'}</span>
                        </div>
                      </td>

                      {/* Orders Count */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-muted text-xs font-semibold text-foreground">
                          <ShoppingBag className="w-3 h-3 text-muted-foreground" />
                          {customer.totalOrders || 0}
                        </div>
                      </td>

                      {/* Lifetime Spend */}
                      <td className="py-3.5 px-4 text-right font-serif font-semibold text-foreground">
                        {formatPaise(customer.totalSpent || 0)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        {customer.isBlocked ? (
                          <Badge variant="destructive" className="flex items-center gap-1 mx-auto w-fit text-[11px]">
                            <Ban className="w-3 h-3" />
                            Blocked
                          </Badge>
                        ) : (
                          <Badge variant="success" className="flex items-center gap-1 mx-auto w-fit text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                            <ShieldCheck className="w-3 h-3" />
                            Active
                          </Badge>
                        )}
                      </td>

                      {/* COD Access */}
                      <td className="py-3.5 px-4 text-center">
                        {customer.codRestricted ? (
                          <Badge variant="warning" className="text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                            Restricted
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Allowed</span>
                        )}
                      </td>

                      {/* Registered Date */}
                      <td className="py-3.5 px-4 text-right text-xs text-muted-foreground">
                        <div className="flex items-center justify-end gap-1">
                          <Calendar className="w-3 h-3 text-muted-foreground" />
                          {new Date(customer.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/customers/${customer._id}`)}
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

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border/40 text-xs text-muted-foreground">
            <span>
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} total patrons)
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

