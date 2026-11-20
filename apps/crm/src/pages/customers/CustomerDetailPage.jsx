import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Badge,
  Modal,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { customerService } from '../../services/customer.service';
import {
  ArrowLeft,
  Users,
  Mail,
  Phone,
  Calendar,
  ShoppingBag,
  DollarSign,
  MapPin,
  FileText,
  Ban,
  ShieldCheck,
  AlertTriangle,
  Send,
  ExternalLink,
  CreditCard,
  Truck,
  CheckCircle2,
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

export function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'addresses' | 'notes'
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [newNote, setNewNote] = useState('');

  // Fetch customer profile
  const { data, isLoading } = useQuery({
    queryKey: ['adminCustomer', id],
    queryFn: () => customerService.getCustomer(id),
    enabled: Boolean(id),
  });

  const customer = data?.data;
  const addresses = customer?.addresses || [];
  const orders = customer?.orders || [];
  const adminNotes = customer?.adminNotes || [];
  const stats = customer?.stats || {
    totalOrders: orders.length,
    totalSpent: 0,
  };

  // Block/Unblock Mutation
  const blockMutation = useMutation({
    mutationFn: (payload) => customerService.updateBlockStatus(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'Status Updated',
        description: res?.message || 'Customer account status updated successfully.',
        variant: 'success',
      });
      setIsBlockModalOpen(false);
      setBlockReason('');
      queryClient.invalidateQueries(['adminCustomer', id]);
      queryClient.invalidateQueries(['adminCustomers']);
    },
    onError: (err) => {
      addToast({
        title: 'Action Failed',
        description: err?.response?.data?.message || err?.message || 'Failed to update block status.',
        variant: 'destructive',
      });
    },
  });

  // COD Restriction Mutation
  const codMutation = useMutation({
    mutationFn: (payload) => customerService.updateCodRestriction(id, payload),
    onSuccess: (res) => {
      addToast({
        title: 'COD Policy Updated',
        description: res?.message || 'Customer COD restriction updated.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminCustomer', id]);
      queryClient.invalidateQueries(['adminCustomers']);
    },
    onError: (err) => {
      addToast({
        title: 'Action Failed',
        description: err?.response?.data?.message || err?.message || 'Failed to update COD access.',
        variant: 'destructive',
      });
    },
  });

  // Admin Note Mutation
  const noteMutation = useMutation({
    mutationFn: (payload) => customerService.addAdminNote(id, payload),
    onSuccess: () => {
      addToast({
        title: 'Note Recorded',
        description: 'Internal admin note appended to customer history.',
        variant: 'success',
      });
      setNewNote('');
      queryClient.invalidateQueries(['adminCustomer', id]);
    },
    onError: (err) => {
      addToast({
        title: 'Note Failed',
        description: err?.response?.data?.message || err?.message || 'Failed to record note.',
        variant: 'destructive',
      });
    },
  });

  const handleToggleBlock = () => {
    if (customer?.isBlocked) {
      // Unblock directly
      blockMutation.mutate({ isBlocked: false });
    } else {
      // Open modal for reason
      setIsBlockModalOpen(true);
    }
  };

  const handleConfirmBlock = () => {
    blockMutation.mutate({
      isBlocked: true,
      reason: blockReason.trim() || 'Blocked by administrator',
    });
  };

  const handleToggleCod = () => {
    codMutation.mutate({
      codRestricted: !customer?.codRestricted,
    });
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    noteMutation.mutate({ note: newNote.trim() });
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-64" />
        </div>
        <Skeleton className="h-44 w-full rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="p-12 text-center">
        <Users className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
        <h2 className="text-xl font-bold font-serif text-foreground">Customer Not Found</h2>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          The requested customer account does not exist or may have been removed.
        </p>
        <Button variant="outline" onClick={() => navigate('/customers')}>
          Return to Registry
        </Button>
      </div>
    );
  }

  const initial = (customer.name || customer.fullName || customer.email || 'P')
    .trim()
    .charAt(0)
    .toUpperCase();
  const avatarColor = getAvatarStyle(customer.name || customer.fullName || customer.email);
  const aov = stats.totalOrders > 0 ? Math.round(stats.totalSpent / stats.totalOrders) : 0;

  return (
    <div className="space-y-6 p-6">
      {/* Back button and quick actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/40 pb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/customers')}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Patrons
        </Button>

        <div className="flex items-center gap-2">
          {/* COD Toggle Button */}
          <Button
            variant={customer.codRestricted ? 'outline' : 'secondary'}
            size="sm"
            onClick={handleToggleCod}
            disabled={codMutation.isPending}
            className="flex items-center gap-1.5"
          >
            <AlertTriangle className={`w-3.5 h-3.5 ${customer.codRestricted ? 'text-amber-500' : ''}`} />
            {customer.codRestricted ? 'Restore COD Access' : 'Restrict COD'}
          </Button>

          {/* Block/Unblock Button */}
          <Button
            variant={customer.isBlocked ? 'outline' : 'destructive'}
            size="sm"
            onClick={handleToggleBlock}
            disabled={blockMutation.isPending}
            className="flex items-center gap-1.5"
          >
            {customer.isBlocked ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Unblock Patron
              </>
            ) : (
              <>
                <Ban className="w-3.5 h-3.5" />
                Block Patron
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Customer Profile Banner */}
      <div className="bg-card border border-border/60 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className={`w-16 h-16 rounded-full ${avatarColor} font-serif font-bold text-2xl flex items-center justify-center shrink-0 border-2 shadow-xs`}>
              {initial}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-serif font-bold text-foreground">
                  {customer.name || 'Valued Patron'}
                </h1>
                {customer.isBlocked ? (
                  <Badge variant="destructive" className="flex items-center gap-1 text-xs">
                    <Ban className="w-3 h-3" /> Blocked
                  </Badge>
                ) : (
                  <Badge variant="success" className="flex items-center gap-1 text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" /> Active Patron
                  </Badge>
                )}
                {customer.resellerStatus === 'ACTIVE' && (
                  <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                    Atelier Reseller
                  </Badge>
                )}
                {customer.codRestricted && (
                  <Badge variant="warning" className="text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                    COD Restricted
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground mt-2">
                <div className="flex items-center gap-1.5 text-foreground">
                  <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{customer.email || '—'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{customer.phone || '—'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>
                    Patron Since{' '}
                    {new Date(customer.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              {customer.isBlocked && customer.blockReason && (
                <div className="mt-3 text-xs bg-destructive/10 text-destructive border border-destructive/20 rounded p-2.5">
                  <strong>Suspension Reason:</strong> {customer.blockReason}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Orders
            </span>
            <ShoppingBag className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {stats.totalOrders}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Completed & in-flight atelier orders</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Cumulative Spend
            </span>
            <DollarSign className="w-4 h-4 text-ynr-gold-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {formatPaise(stats.totalSpent)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Lifetime revenue from patron</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Average Order Value
            </span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-serif text-foreground mt-2">
            {formatPaise(aov)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Spend per checkout</p>
        </div>

        <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              COD Eligibility
            </span>
            <CreditCard className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-lg font-bold font-serif mt-2">
            {customer.codRestricted ? (
              <span className="text-amber-600 dark:text-amber-400">Prepaid Only</span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400">COD Allowed</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {customer.codRestricted ? 'Restricted due to delivery exceptions' : 'Standard checkout terms apply'}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-border/60 gap-4">
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'orders'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          Order History ({orders.length})
        </button>

        <button
          onClick={() => setActiveTab('addresses')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'addresses'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <MapPin className="w-4 h-4" />
          Saved Addresses ({addresses.length})
        </button>

        <button
          onClick={() => setActiveTab('notes')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'notes'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileText className="w-4 h-4" />
          CRM Admin Notes ({adminNotes.length})
        </button>
      </div>

      {/* Tab 1: Orders */}
      {activeTab === 'orders' && (
        <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-center">Items</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-center">Fulfillment Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      No order transactions placed by this patron yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const payable = order.pricing?.grandTotal || order.pricing?.finalPayable || order.totalAmount || 0;

                    return (
                      <tr
                        key={order._id}
                        className="hover:bg-muted/30 transition-colors cursor-pointer"
                        onClick={() => navigate(`/orders/${order.orderNo}`)}
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                          {order.orderNo}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-4 text-center text-xs">
                          {order.items?.length || 1} {order.items?.length === 1 ? 'item' : 'items'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-serif font-semibold text-foreground">
                          {formatPaise(payable)}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span className="font-medium text-foreground">{order.paymentMethod || 'PREPAID'}</span>
                          <span className="text-muted-foreground ml-1.5 font-mono text-[11px]">
                            ({order.paymentStatus || 'PENDING'})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <Badge variant="outline" className="text-xs">
                            {order.orderStatus || 'CONFIRMED'}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/orders/${order.orderNo}`)}
                            className="flex items-center gap-1 text-xs text-primary"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Saved Addresses */}
      {activeTab === 'addresses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {addresses.length === 0 ? (
            <div className="col-span-full py-12 text-center text-muted-foreground bg-card border border-border/60 rounded-lg">
              <MapPin className="w-8 h-8 mx-auto text-muted-foreground/40 mb-2" />
              <p className="font-medium">No saved addresses on file</p>
              <p className="text-xs text-muted-foreground">Patron hasn't saved delivery destinations yet.</p>
            </div>
          ) : (
            addresses.map((addr) => (
              <div
                key={addr._id}
                className="bg-card border border-border/60 rounded-lg p-4 shadow-xs space-y-2 relative"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-foreground">
                    {addr.fullName || addr.name || customer.name}
                  </span>
                  {addr.isDefault && (
                    <Badge variant="secondary" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                      Default Delivery
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground space-y-0.5">
                  <p>{addr.addressLine1 || addr.line1 || '—'}</p>
                  {addr.addressLine2 || addr.line2 ? <p>{addr.addressLine2 || addr.line2}</p> : null}
                  <p>
                    {addr.city}, {addr.state} - {addr.pincode}
                  </p>
                  <p className="pt-1 text-foreground font-mono">
                    Phone: {addr.phone || customer.phone || '—'}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: CRM Admin Notes */}
      {activeTab === 'notes' && (
        <div className="space-y-6">
          {/* Note Input Card */}
          <form onSubmit={handleAddNote} className="bg-card border border-border/60 rounded-lg p-4 shadow-xs space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
              Record Internal CRM Consultation or Action Note
            </label>
            <textarea
              rows={3}
              placeholder="Enter internal staff notes, customer preferences, VIP concierge requests, or fraud investigation details..."
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={!newNote.trim() || noteMutation.isPending}
                className="flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                {noteMutation.isPending ? 'Saving...' : 'Add Note'}
              </Button>
            </div>
          </form>

          {/* Notes History */}
          <div className="space-y-3">
            {adminNotes.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground bg-card border border-border/60 rounded-lg">
                <FileText className="w-8 h-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="font-medium text-sm">No internal notes recorded yet</p>
                <p className="text-xs text-muted-foreground">Notes recorded here are strictly private to Atelier staff.</p>
              </div>
            ) : (
              adminNotes.map((noteItem, idx) => (
                <div key={idx} className="bg-card border border-border/60 rounded-lg p-4 shadow-xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{noteItem.author || 'Staff Member'}</span>
                    <span>
                      {new Date(noteItem.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{noteItem.note}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Block Confirmation Modal */}
      <Modal
        isOpen={isBlockModalOpen}
        onClose={() => setIsBlockModalOpen(false)}
        title="Suspend Customer Account"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Blocking this customer will immediately prevent them from logging in, checking out, or placing future atelier orders.
          </p>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Reason for Account Suspension *
            </label>
            <Input
              placeholder="e.g., Repeated COD delivery refusals, fraudulent chargeback risk..."
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsBlockModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmBlock}
              disabled={blockMutation.isPending}
            >
              {blockMutation.isPending ? 'Suspending...' : 'Confirm Suspension'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

