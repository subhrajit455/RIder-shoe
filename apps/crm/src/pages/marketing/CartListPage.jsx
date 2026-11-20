import React, { useState, useEffect, useCallback } from 'react';
import {
  Button,
  Input,
  Modal,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { customerInsightService } from '../../services/customerInsight.service';
import {
  ShoppingCart,
  Search,
  Eye,
  User,
  Phone,
  Mail,
  RefreshCw,
  Tag,
  Clock,
  Sparkles,
} from 'lucide-react';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

const getItemImage = (item) =>
  item?.product?.colors?.[0]?.images?.[0]?.url ||
  item?.product?.media?.images?.[0]?.url ||
  item?.product?.images?.[0]?.url ||
  item?.variant?.image?.url ||
  null;

export function CartListPage() {
  const { addToast } = useToast();

  const [carts, setCarts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modal view for cart details (same UX as Green Tree AdminCart)
  const [selectedCart, setSelectedCart] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchCarts = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = { page, limit };
      if (search.trim()) params.search = search.trim();

      const res = await customerInsightService.listAdminCarts(params);
      const items = extractList(res);
      setCarts(items);
      setTotal(res?.meta?.total ?? items.length);
    } catch (err) {
      addToast({
        title: 'Failed to load cart items',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, addToast]);

  useEffect(() => {
    fetchCarts();
  }, [fetchCarts]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchCarts();
  };

  const openCartDetails = (cart) => {
    setSelectedCart(cart);
    setIsModalOpen(true);
  };

  const closeCartDetails = () => {
    setSelectedCart(null);
    setIsModalOpen(false);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Customer Cart Items
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Active Carts
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time customer intent desk: monitor shopping bags, pending garments, and applied discount coupons of registered patrons.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCarts}
            disabled={isLoading}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 text-slate-400 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter / Search Bar (Clean and Simple like Green Tree) */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name, email, phone, or garment..."
              className="pl-9 bg-slate-50/70 border-slate-200 text-[#001244] placeholder:text-slate-400 focus:bg-white w-full"
            />
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="submit"
              size="sm"
              className="bg-[#001244] text-white hover:bg-[#001c66] px-4 h-10 w-full sm:w-auto"
            >
              Search
            </Button>
            {search ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="h-10 text-xs text-slate-600 hover:text-[#001244]"
              >
                Clear
              </Button>
            ) : null}
          </div>
        </form>
      </div>

      {/* Cart Items Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Cart Couture Garment</th>
                <th className="py-3 px-4 text-center">Items & Units</th>
                <th className="py-3 px-4 text-right">Est. Value (₹)</th>
                <th className="py-3 px-4">Coupon</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-44" /></td>
                    <td className="py-4 px-4 text-center"><Skeleton className="h-4 w-16 mx-auto" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-4 w-20 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-16" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-6 w-12 ml-auto" /></td>
                  </tr>
                ))
              ) : carts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <ShoppingCart className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">No active customer carts found.</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      When customers add garments to their bag on Storefront, they will appear here.
                    </p>
                  </td>
                </tr>
              ) : (
                carts.map((cart) => {
                  const customer = cart.customer;
                  const firstItem = cart.items?.[0];
                  const hasMore = cart.items?.length > 1;

                  return (
                    <tr key={cart._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Customer */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-slate-800 block text-xs">
                            {customer?.name || 'Registered Patron'}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono block">
                            {customer?.phone || customer?.email || '—'}
                          </span>
                        </div>
                      </td>

                      {/* Cart Couture Garment */}
                      <td className="py-3 px-4">
                        {firstItem ? (
                          <div className="flex items-center gap-3">
                            {getItemImage(firstItem) ? (
                              <img
                                src={getItemImage(firstItem)}
                                alt={firstItem.product?.name || 'Garment'}
                                className="h-10 w-8 object-cover rounded border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="h-10 w-8 bg-slate-100 rounded border border-slate-200 flex items-center justify-center shrink-0">
                                <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                              </div>
                            )}
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-serif font-bold text-slate-800 block truncate max-w-xs" title={firstItem.product?.name}>
                                  {firstItem.product?.name || 'Couture Garment'}
                                </span>
                                {firstItem.variant?.size ? (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] border border-slate-200 shrink-0">
                                    {firstItem.variant.size}
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400 font-mono block">
                                  {firstItem.product?.slug || '—'}
                                </span>
                                {hasMore ? (
                                  <span className="text-[10px] text-[#B27D31] font-semibold bg-[#D4AF37]/15 px-1.5 py-0.5 rounded">
                                    +{cart.items.length - 1} more
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Empty Cart</span>
                        )}
                      </td>

                      {/* Items & Units Count */}
                      <td className="py-3 px-4 text-center font-mono">
                        <span className="font-semibold text-[#001244]">{cart.itemsCount}</span>{' '}
                        <span className="text-slate-400 text-[11px]">({cart.totalUnits} units)</span>
                      </td>

                      {/* Estimated Value in ₹ (Rule 7) */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#001244]">
                        {formatPaise(cart.totalPaise)}
                      </td>

                      {/* Coupon */}
                      <td className="py-3 px-4">
                        {cart.couponCode ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <Tag className="h-3 w-3" />
                            {cart.couponCode}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Last Activity */}
                      <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                        {cart.updatedAt ? new Date(cart.updatedAt).toLocaleString('en-IN') : '—'}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {customer?.phone ? (
                            <a
                              href={`tel:${customer.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                              title={`Call ${customer.phone}`}
                            >
                              <Phone className="h-3 w-3" />
                              Call
                            </a>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openCartDetails(cart)}
                            className="h-8 px-2.5 text-xs text-[#001244] hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1 text-[#D4AF37]" />
                            View
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{' '}
            <span className="font-semibold text-[#001244]">
              {carts.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> cart bags
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Prev
            </Button>

            <span className="font-mono text-xs text-slate-700 px-1 font-semibold">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Cart Details Modal (Direct & Simple like Green Tree) */}
      {isModalOpen && selectedCart && (
        <Modal
          isOpen={isModalOpen}
          onClose={closeCartDetails}
          title="Customer Shopping Bag"
          description={`Cart record #${selectedCart._id}`}
          size="lg"
        >
          <div className="space-y-5">
            {/* Customer Details Header Card */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-semibold block">Customer</span>
                <div className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                  {selectedCart.customer?.name || 'Registered Patron'}
                </div>
                <div className="flex items-center gap-4 text-slate-500 font-mono text-[11px] pt-0.5">
                  {selectedCart.customer?.phone ? (
                    <a
                      href={`tel:${selectedCart.customer.phone}`}
                      className="flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                    >
                      <Phone className="h-3 w-3" /> {selectedCart.customer.phone} (Call)
                    </a>
                  ) : null}
                  {selectedCart.customer?.email ? (
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3" /> {selectedCart.customer.email}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="text-right sm:border-l sm:border-slate-200 sm:pl-4">
                <span className="text-slate-400 text-[10px] uppercase font-semibold block">Total Estimated Value</span>
                <span className="font-mono text-base font-bold text-[#001244]">
                  {formatPaise(selectedCart.totalPaise)}
                </span>
                {selectedCart.couponCode ? (
                  <span className="block text-[10px] text-emerald-700 font-semibold mt-0.5">
                    Coupon: {selectedCart.couponCode}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Cart Line Items Table */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#001244] mb-2 flex items-center gap-1.5">
                <ShoppingCart className="h-3.5 w-3.5 text-[#D4AF37]" />
                Cart Garments ({selectedCart.items?.length || 0})
              </h3>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase font-semibold text-[#001244]">
                    <tr>
                      <th className="py-2.5 px-3">Garment</th>
                      <th className="py-2.5 px-3">Variant / SKU</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedCart.items?.map((item, idx) => {
                      const unitPrice = item.variant?.sellingPrice || 0;
                      const lineTotal = unitPrice * (item.qty || 1);
                      const itemImg = getItemImage(item);

                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              {itemImg ? (
                                <img
                                  src={itemImg}
                                  alt={item.product?.name || 'Garment'}
                                  className="h-9 w-7 object-cover rounded border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="h-9 w-7 bg-slate-100 rounded border border-slate-200 flex items-center justify-center shrink-0">
                                  <Sparkles className="h-3 w-3 text-slate-400" />
                                </div>
                              )}
                              <div>
                                <span className="font-serif font-bold text-slate-800 block text-xs truncate max-w-[180px]">
                                  {item.product?.name || 'Garment'}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono block">
                                  {item.product?.slug || '—'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                            {item.variant?.sku || '—'}{' '}
                            <span className="text-slate-400">({item.variant?.size || 'Free Size'})</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800">
                            {item.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatPaise(unitPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#001244]">
                            {formatPaise(lineTotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer with Timestamp */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-400">
              <span className="flex items-center gap-1 font-mono text-[11px]">
                <Clock className="h-3 w-3" />
                Updated: {new Date(selectedCart.updatedAt).toLocaleString('en-IN')}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={closeCartDetails}
                className="bg-white border-slate-200 text-slate-700"
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default CartListPage;

