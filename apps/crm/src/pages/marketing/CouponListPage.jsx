import React, { useState } from 'react';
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
import { marketingService } from '../../services/marketing.service';
import {
  Tag,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  Calendar,
  Percent,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';

export function CouponListPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form State
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrderRupees, setMinOrderRupees] = useState('');
  const [maxDiscountRupees, setMaxDiscountRupees] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminCoupons', { page, search }],
    queryFn: () =>
      marketingService.listCoupons({
        page,
        limit: 20,
        search: search.trim() || undefined,
      }),
  });

  const coupons = Array.isArray(data?.data) ? data.data : data?.data?.coupons || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: coupons.length };

  // Create Mutation
  const createMutation = useMutation({
    mutationFn: (payload) => marketingService.createCoupon(payload),
    onSuccess: () => {
      addToast({
        title: 'Coupon Created',
        description: `Promo code ${code.toUpperCase()} is now live.`,
        variant: 'success',
      });
      setIsCreateModalOpen(false);
      resetForm();
      queryClient.invalidateQueries(['adminCoupons']);
    },
    onError: (err) => {
      addToast({
        title: 'Creation Failed',
        description: err?.response?.data?.message || err?.message || 'Could not create coupon.',
        variant: 'destructive',
      });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id) => marketingService.deleteCoupon(id),
    onSuccess: () => {
      addToast({
        title: 'Coupon Removed',
        description: 'Promotional coupon deactivated.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminCoupons']);
    },
    onError: (err) => {
      addToast({
        title: 'Delete Failed',
        description: err?.response?.data?.message || err?.message || 'Could not delete coupon.',
        variant: 'destructive',
      });
    },
  });

  const resetForm = () => {
    setCode('');
    setDiscountType('PERCENTAGE');
    setDiscountValue('');
    setMinOrderRupees('');
    setMaxDiscountRupees('');
    setUsageLimit('');
    setValidUntil('');
    setIsActive(true);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!code.trim() || !discountValue) return;

    const isPercent = discountType === 'PERCENTAGE' || discountType === 'PERCENT';
    const type = isPercent ? 'PERCENT' : 'FLAT';
    const numValue = Number(discountValue);
    // Flat discounts entered in ₹ are stored in integer paise per Rule 7
    const valInPaiseOrPercent = isPercent ? numValue : Math.round(numValue * 100);
    const minOrderValPaise = minOrderRupees ? Math.round(Number(minOrderRupees) * 100) : 0;
    const maxDiscountPaise = maxDiscountRupees ? Math.round(Number(maxDiscountRupees) * 100) : null;
    const expiryIso = validUntil ? new Date(validUntil).toISOString() : null;

    createMutation.mutate({
      code: code.trim().toUpperCase(),
      type,
      value: valInPaiseOrPercent,
      discountType: isPercent ? 'PERCENTAGE' : 'FLAT',
      discountValue: valInPaiseOrPercent,
      minCartValue: minOrderValPaise,
      minOrderValue: minOrderValPaise,
      maxDiscount: maxDiscountPaise,
      usageLimit: usageLimit ? Number(usageLimit) : null,
      expiresAt: expiryIso,
      validUntil: expiryIso,
      isActive,
    });
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <Tag className="w-6 h-6 text-ynr-gold-500" />
            Promotional Coupons & Voucher Vane
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create high-converting luxury promotional vouchers, seasonal discount percentages, and minimum checkout thresholds.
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
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Create Coupon
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by coupon code (e.g. FESTIVE20, WELCOME10)..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-full"
          />
        </div>
      </div>

      {/* Coupons Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Coupon Code</th>
                <th className="py-3.5 px-4">Discount Value</th>
                <th className="py-3.5 px-4 text-right">Min Order Spend</th>
                <th className="py-3.5 px-4 text-right">Max Discount</th>
                <th className="py-3.5 px-4 text-center">Usage</th>
                <th className="py-3.5 px-4">Validity</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-16 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-16 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <Tag className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No coupons found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Create your first promotional voucher code above.
                    </p>
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon._id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                      <span className="px-2.5 py-1 rounded bg-ynr-gold-500/10 text-ynr-gold-700 dark:text-ynr-gold-400 border border-ynr-gold-500/30">
                        {coupon.code}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-foreground">
                      {(coupon.type === 'PERCENT' || coupon.discountType === 'PERCENTAGE')
                        ? `${coupon.value ?? coupon.discountValue}% Off`
                        : formatPaise(coupon.value ?? coupon.discountValue ?? 0)}
                    </td>

                    <td className="py-3.5 px-4 text-right font-serif text-foreground">
                      {(coupon.minCartValue || coupon.minOrderValue)
                        ? formatPaise(coupon.minCartValue || coupon.minOrderValue)
                        : '₹0 (None)'}
                    </td>

                    <td className="py-3.5 px-4 text-right font-serif text-foreground">
                      {coupon.maxDiscount ? formatPaise(coupon.maxDiscount) : 'Unlimited'}
                    </td>

                    <td className="py-3.5 px-4 text-center text-xs text-muted-foreground font-mono">
                      {coupon.usedCount || 0} / {coupon.usageLimit || '∞'}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-muted-foreground">
                      {(coupon.expiresAt || coupon.validUntil) ? (
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{new Date(coupon.expiresAt || coupon.validUntil).toLocaleDateString('en-IN')}</span>
                        </div>
                      ) : (
                        'Never Expires'
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {coupon.isActive ? (
                        <Badge variant="success" className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[11px]">
                          Inactive
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (window.confirm(`Delete coupon ${coupon.code}?`)) {
                            deleteMutation.mutate(coupon._id);
                          }
                        }}
                        className="text-xs text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} coupons)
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

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Luxury Promotional Voucher"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Coupon Code *
            </label>
            <Input
              placeholder="e.g. LUXURY20, WELCOME10"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Discount Type
              </label>
              <Select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Flat Amount (₹)</option>
              </Select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Discount Value *
              </label>
              <Input
                type="number"
                placeholder={discountType === 'PERCENTAGE' ? 'e.g. 15' : 'e.g. 1000'}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Min Order Spend (₹)
              </label>
              <Input
                type="number"
                placeholder="e.g. 5000"
                value={minOrderRupees}
                onChange={(e) => setMinOrderRupees(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Max Discount Cap (₹)
              </label>
              <Input
                type="number"
                placeholder="e.g. 2000"
                value={maxDiscountRupees}
                onChange={(e) => setMaxDiscountRupees(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Usage Limit
              </label>
              <Input
                type="number"
                placeholder="Unlimited if blank"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Valid Until
              </label>
              <Input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveCoupon"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-primary"
            />
            <label htmlFor="isActiveCoupon" className="text-xs text-foreground font-medium cursor-pointer">
              Activate coupon immediately upon creation
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border/40">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Publishing...' : 'Publish Coupon'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default CouponListPage;

