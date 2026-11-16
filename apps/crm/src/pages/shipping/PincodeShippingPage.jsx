import React, { useState, useEffect } from 'react';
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
import { shippingService } from '../../services/shipping.service';
import {
  MapPin,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  Edit2,
  Truck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

export function PincodeShippingPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Form State
  const [pincode, setPincode] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Query Pincode Rates
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminShippingPrices', { page, search: debouncedSearch }],
    queryFn: () =>
      shippingService.listShippingPrices({
        page,
        limit: 20,
        search: debouncedSearch.trim() || undefined,
      }),
  });

  const rates = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: rates.length };

  // Save Mutation (Create or Update)
  const saveMutation = useMutation({
    mutationFn: (payload) => {
      if (editingItem && editingItem._id) {
        return shippingService.updateShippingPrice(editingItem._id, payload);
      }
      return shippingService.createShippingPrice(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminShippingPrices'] });
      addToast({
        title: editingItem ? 'Rate Updated' : 'Rate Added',
        message: `Custom shipping rate for pincode ${pincode} has been saved.`,
        type: 'success',
      });
      closeModal();
    },
    onError: (err) => {
      addToast({
        title: 'Operation Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id) => shippingService.deleteShippingPrice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminShippingPrices'] });
      addToast({
        title: 'Rate Removed',
        message: 'The pincode shipping rate was deleted.',
        type: 'success',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Delete Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    },
  });

  const openCreateModal = () => {
    setEditingItem(null);
    setPincode('');
    setPriceRupees('');
    setNotes('');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setPincode(item.pincode || '');
    setPriceRupees(item.price ? String(item.price / 100) : '0');
    setNotes(item.notes || '');
    setIsActive(item.isActive !== false);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setPincode('');
    setPriceRupees('');
    setNotes('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanPin = pincode.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      addToast({
        title: 'Invalid Pincode',
        message: 'Please provide a valid 6-digit Indian postal code.',
        type: 'warning',
      });
      return;
    }

    const rupees = parseFloat(priceRupees);
    if (isNaN(rupees) || rupees < 0) {
      addToast({
        title: 'Invalid Amount',
        message: 'Shipping price must be 0 or greater.',
        type: 'warning',
      });
      return;
    }

    const priceInPaise = Math.round(rupees * 100);

    saveMutation.mutate({
      pincode: cleanPin,
      price: priceInPaise,
      notes: notes.trim() || undefined,
      isActive,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <Truck className="w-6 h-6 text-ynr-gold-500" />
            Pincode Shipping Rates
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure destination-specific freight fees by 6-digit Indian postal code (Green Tree Parity §2.3 &amp; §2.5).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            size="sm"
            onClick={openCreateModal}
            className="bg-primary text-primary-foreground flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Pincode Rate
          </Button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex items-center gap-3 bg-card border border-border/60 rounded-xl p-3 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by 6-digit pincode or notes..."
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Rates Table */}
      <div className="bg-card border border-border/60 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b border-border/60 text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
              <tr>
                <th className="py-3 px-4">Pincode</th>
                <th className="py-3 px-4">Custom Shipping Fee</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-3 px-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="py-3 px-4"><Skeleton className="h-4 w-16" /></td>
                    <td className="py-3 px-4"><Skeleton className="h-4 w-16" /></td>
                    <td className="py-3 px-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="py-3 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-3 px-4 text-right"><Skeleton className="h-4 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : rates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    <MapPin className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium text-xs">No pincode shipping overrides found</p>
                    <p className="text-[11px] mt-0.5">Orders use the global standard shipping fee configured in Settings.</p>
                  </td>
                </tr>
              ) : (
                rates.map((item) => (
                  <tr key={item._id} className="hover:bg-muted/20 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-foreground text-sm flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-ynr-gold-500 shrink-0" />
                      {item.pincode}
                    </td>

                    <td className="py-3 px-4 font-mono font-semibold text-foreground">
                      {formatPaise(item.price)}
                    </td>

                    <td className="py-3 px-4">
                      {item.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          <XCircle className="w-3 h-3" /> Inactive
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-muted-foreground">
                      {item.notes || '—'}
                    </td>

                    <td className="py-3 px-4 font-mono text-muted-foreground text-[11px]">
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : '—'}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(item)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                          title="Edit Rate"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (window.confirm(`Delete custom shipping rate for pincode ${item.pincode}?`)) {
                              deleteMutation.mutate(item._id);
                            }
                          }}
                          className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                          title="Delete Rate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="p-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing page {meta.page} of {meta.totalPages} ({meta.total} total overrides)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2.5 text-xs"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-7 px-2.5 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Rate Modal */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={closeModal}
          title={editingItem ? `Edit Shipping Rate: Pincode ${editingItem.pincode}` : 'Add Custom Pincode Shipping Rate'}
          description="Destination postal code custom rate. Orders exceeding free shipping threshold still receive complimentary shipping."
          size="sm"
        >
          <form onSubmit={handleSubmit} className="space-y-4 py-2 text-xs">
            <div>
              <label className="block text-xs font-semibold text-foreground uppercase mb-1">
                6-Digit Indian Pincode *
              </label>
              <Input
                type="text"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 110001 or 560001"
                className="font-mono font-bold text-foreground text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground uppercase mb-1">
                Shipping Fee (₹) *
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                required
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
                placeholder="e.g. 150 or 0 for free"
                className="font-mono font-bold text-foreground text-sm"
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Stored internally as integer paise (Rule 7).
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground uppercase mb-1">
                Internal Operational Note
              </label>
              <Input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Remote hill area surcharge / Special partner route"
                className="text-xs"
              />
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-primary focus:ring-ynr-gold-500"
                />
                <span>Active (Enable rate lookup for this pincode)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={closeModal}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saveMutation.isPending}
                className="bg-primary text-primary-foreground font-semibold"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Rate'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default PincodeShippingPage;
