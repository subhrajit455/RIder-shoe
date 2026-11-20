import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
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
  Plus,
  Copy,
  Check,
  Clock,
} from 'lucide-react';

const AVATAR_STYLES = [
  'bg-amber-100 text-amber-900 border-amber-300',
  'bg-indigo-100 text-indigo-900 border-indigo-300',
  'bg-emerald-100 text-emerald-900 border-emerald-300',
  'bg-rose-100 text-rose-900 border-rose-300',
  'bg-purple-100 text-purple-900 border-purple-300',
  'bg-sky-100 text-sky-900 border-sky-300',
  'bg-teal-100 text-teal-900 border-teal-300',
  'bg-orange-100 text-orange-900 border-orange-300',
];

const getAvatarStyle = (name = '') => {
  const code = (name || 'P').trim().toUpperCase().charCodeAt(0) || 65;
  return AVATAR_STYLES[code % AVATAR_STYLES.length];
};

export function CustomerListPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isBlockedFilter, setIsBlockedFilter] = useState('');
  const [codRestrictedFilter, setCodRestrictedFilter] = useState('');

  // Add Customer modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerCity, setNewCustomerCity] = useState('');
  const [newCustomerState, setNewCustomerState] = useState('Delhi');
  const [newCustomerPincode, setNewCustomerPincode] = useState('');
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedPass, setCopiedPass] = useState(false);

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
  const totalDueAll = customers.reduce((acc, c) => acc + (c.totalDue || 0), 0);
  const blockedCount = customers.filter((c) => c.isBlocked).length;
  const codRestrictedCount = customers.filter((c) => c.codRestricted).length;

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      addToast({ title: 'Validation Error', message: 'Customer name is required', type: 'warning' });
      return;
    }
    const cleanPhone = newCustomerPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length !== 10) {
      addToast({ title: 'Validation Error', message: 'Valid 10-digit phone number is required', type: 'warning' });
      return;
    }

    setIsCreatingCustomer(true);
    try {
      const addresses = newCustomerAddress.trim()
        ? [
            {
              line1: newCustomerAddress.trim(),
              city: newCustomerCity.trim() || 'New Delhi',
              state: newCustomerState.trim() || 'Delhi',
              pincode: newCustomerPincode.trim() || '110030',
            },
          ]
        : [];

      const res = await customerService.createCustomer({
        name: newCustomerName.trim(),
        phone: cleanPhone,
        email: newCustomerEmail.trim() || undefined,
        addresses,
      });

      const resData = res?.data || res;
      setCreatedResult(resData);
      addToast({
        title: 'Customer Created',
        message: 'Customer account registered with temporary credentials.',
        type: 'success',
      });
      refetch();
    } catch (err) {
      addToast({
        title: 'Registration Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsCreatingCustomer(false);
    }
  };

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
            size="sm"
            onClick={() => {
              setCreatedResult(null);
              setNewCustomerName('');
              setNewCustomerPhone('');
              setNewCustomerEmail('');
              setNewCustomerAddress('');
              setNewCustomerCity('New Delhi');
              setNewCustomerState('Delhi');
              setNewCustomerPincode('110030');
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-1.5 bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Customer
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

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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
              Total Outstanding Due
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-amber-600 dark:text-amber-400 mt-2">
            {formatPaise(totalDueAll)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Pending payments in current view</p>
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
                <th className="py-3.5 px-4 text-right">Total Due</th>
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
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground">
                    <Users className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No customers found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try clearing your search query or filters.' : 'Registered patrons will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((customer) => {
                  const initial = (customer.name || customer.fullName || customer.email || 'P')
                    .trim()
                    .charAt(0)
                    .toUpperCase();
                  const avatarColor = getAvatarStyle(customer.name || customer.fullName || customer.email);

                  return (
                    <tr
                      key={customer._id}
                      className="hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/customers/${customer._id}`)}
                    >
                      {/* Patron Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full ${avatarColor} font-serif font-bold text-sm flex items-center justify-center shrink-0 border shadow-2xs`}>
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

                      {/* Total Due */}
                      <td className="py-3.5 px-4 text-right">
                        {customer.totalDue > 0 ? (
                          <span className="font-mono font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-xs">
                            {formatPaise(customer.totalDue)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Fully Paid
                          </span>
                        )}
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

      {/* Add Customer Modal */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title={createdResult ? 'Customer Registered Successfully' : 'Register New Customer'}
          size="md"
        >
          {createdResult ? (
            <div className="space-y-4 py-2">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-3">
                <span className="text-xs text-emerald-800 font-semibold block">
                  Customer account created with temporary credentials:
                </span>
                <div className="text-xs space-y-1 font-mono text-slate-700 bg-white p-3 rounded border border-emerald-200">
                  <div>Name: <strong>{createdResult.customer?.name}</strong></div>
                  <div>Phone: <strong>{createdResult.customer?.phone}</strong></div>
                  {createdResult.customer?.email ? <div>Email: <strong>{createdResult.customer?.email}</strong></div> : null}
                </div>
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">Temporary Password</span>
                  <div className="flex items-center justify-between p-2.5 bg-white border border-emerald-300 rounded font-mono text-base font-bold text-[#001244]">
                    <span>{createdResult.temporaryPassword}</span>
                    <Button
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(createdResult.temporaryPassword);
                        setCopiedPass(true);
                        setTimeout(() => setCopiedPass(false), 2000);
                      }}
                      className="bg-[#001244] text-white"
                    >
                      {copiedPass ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                      {copiedPass ? 'Copied!' : 'Copy'}
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] text-emerald-700 leading-relaxed">
                  Provide this password to the patron. They will be required to change their password when logging into the storefront portal.
                </p>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setCreatedResult(null);
                  }}
                  className="bg-[#001244] text-white"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateCustomer} className="space-y-3.5 py-2 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                  Full Name *
                </label>
                <Input
                  required
                  placeholder="e.g. Radhika Sharma"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    Phone Number (10 digits) *
                  </label>
                  <Input
                    required
                    placeholder="9876543210"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    Email Address (Optional)
                  </label>
                  <Input
                    type="email"
                    placeholder="patron@gmail.com"
                    value={newCustomerEmail}
                    onChange={(e) => setNewCustomerEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                  Address Line 1
                </label>
                <Input
                  placeholder="Street / Apartment / House No."
                  value={newCustomerAddress}
                  onChange={(e) => setNewCustomerAddress(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">City</label>
                  <Input
                    placeholder="City"
                    value={newCustomerCity}
                    onChange={(e) => setNewCustomerCity(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">State</label>
                  <Input
                    placeholder="State"
                    value={newCustomerState}
                    onChange={(e) => setNewCustomerState(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">PIN Code</label>
                  <Input
                    placeholder="PIN Code"
                    value={newCustomerPincode}
                    onChange={(e) => setNewCustomerPincode(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingCustomer}
                  className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
                >
                  {isCreatingCustomer ? 'Creating...' : 'Register Customer'}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}

