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
  Heart,
  Search,
  Eye,
  User,
  Phone,
  Mail,
  RefreshCw,
  Clock,
  Sparkles,
} from 'lucide-react';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function WishlistListPage() {
  const { addToast } = useToast();

  const [wishlists, setWishlists] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modal view for customer wishlist details (same UX as Green Tree AdminWishlist)
  const [selectedWishlist, setSelectedWishlist] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchWishlists = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = { page, limit };
      if (search.trim()) params.search = search.trim();

      const res = await customerInsightService.listAdminWishlists(params);
      const items = extractList(res);
      setWishlists(items);
      setTotal(res?.meta?.total ?? items.length);
    } catch (err) {
      addToast({
        title: 'Failed to load wishlists',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, addToast]);

  useEffect(() => {
    fetchWishlists();
  }, [fetchWishlists]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchWishlists();
  };

  const openWishlistDetails = (item) => {
    setSelectedWishlist(item);
    setIsModalOpen(true);
  };

  const closeWishlistDetails = () => {
    setSelectedWishlist(null);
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
              Customer Wishlists
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Wishlisted Items
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Luxury client desire desk: discover high-affinity couture pieces saved by registered shoppers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchWishlists}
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

      {/* Wishlists Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Wishlisted Couture Garment</th>
                <th className="py-3 px-4">Brand / Fabric</th>
                <th className="py-3 px-4 text-right">Price Range (₹)</th>
                <th className="py-3 px-4">Date Saved</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-44" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-28" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-4 w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-6 w-12 ml-auto" /></td>
                  </tr>
                ))
              ) : wishlists.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <Heart className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">No customer wishlists recorded yet.</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Garments wishlisted by customers on Storefront will be tracked here.
                    </p>
                  </td>
                </tr>
              ) : (
                wishlists.map((entry) => {
                  const customer = entry.customer;
                  const product = entry.product;
                  const primaryImage =
                    product?.colors?.[0]?.images?.[0]?.url ||
                    product?.media?.images?.[0]?.url ||
                    product?.images?.[0]?.url;
                  const minPrice = product?.priceRange?.min || product?.price || 0;
                  const maxPrice = product?.priceRange?.max || product?.price || 0;

                  return (
                    <tr key={entry._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Customer */}
                      <td className="py-3 px-4">
                        {customer ? (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-800 block text-xs">
                              {customer.name || 'Registered Customer'}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono block">
                              {customer.phone || customer.email || '—'}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 font-mono">
                            Guest User ({entry.guestToken ? `${entry.guestToken.slice(0, 8)}...` : 'Anonymous'})
                          </span>
                        )}
                      </td>

                      {/* Garment */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {primaryImage ? (
                            <img
                              src={primaryImage}
                              alt={product?.name || 'Garment'}
                              className="h-10 w-8 object-cover rounded border border-slate-200"
                            />
                          ) : (
                            <div className="h-10 w-8 bg-slate-100 rounded border border-slate-200 flex items-center justify-center">
                              <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                          )}
                          <div>
                            <span className="font-serif font-bold text-slate-800 block truncate max-w-xs">
                              {product?.name || 'Couture Garment'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono block">
                              {product?.slug || '—'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Brand / Fabric */}
                      <td className="py-3 px-4 text-slate-600">
                        <span className="block">{product?.brand || 'Younora Atelier'}</span>
                        <span className="text-[10px] text-slate-400 block">{product?.fabric || 'Pure Silk / Handloom'}</span>
                      </td>

                      {/* Price Range (Rule 7) */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#001244]">
                        {minPrice === maxPrice
                          ? formatPaise(minPrice)
                          : `${formatPaise(minPrice)} - ${formatPaise(maxPrice)}`}
                      </td>

                      {/* Date Added */}
                      <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                        {entry.addedAt ? new Date(entry.addedAt).toLocaleDateString('en-IN') : '—'}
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
                            onClick={() => openWishlistDetails(entry)}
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
              {wishlists.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> wishlisted items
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

      {/* Wishlist Details Modal (Direct & Simple like Green Tree) */}
      {isModalOpen && selectedWishlist && (
        <Modal
          isOpen={isModalOpen}
          onClose={closeWishlistDetails}
          title="Customer Wishlist Record"
          description={`Saved item #${selectedWishlist._id}`}
          size="md"
        >
          <div className="space-y-4">
            {/* Customer Coordinates */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <span className="text-slate-400 text-[10px] uppercase font-semibold block">Client Identity</span>
              <div className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                {selectedWishlist.customer?.name || (selectedWishlist.guestToken ? `Guest User (${selectedWishlist.guestToken.slice(0, 8)}...)` : 'Guest Shopper')}
              </div>
              <div className="flex items-center gap-4 text-slate-500 font-mono text-[11px] pt-1">
                {selectedWishlist.customer?.phone ? (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {selectedWishlist.customer.phone}
                  </span>
                ) : null}
                {selectedWishlist.customer?.email ? (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {selectedWishlist.customer.email}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Garment Overview */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <span className="text-slate-400 text-[10px] uppercase font-semibold block">Saved Garment</span>
              <div className="flex items-start gap-3">
                {selectedWishlist.product?.colors?.[0]?.images?.[0]?.url ||
                selectedWishlist.product?.media?.images?.[0]?.url ||
                selectedWishlist.product?.images?.[0]?.url ? (
                  <img
                    src={
                      selectedWishlist.product?.colors?.[0]?.images?.[0]?.url ||
                      selectedWishlist.product?.media?.images?.[0]?.url ||
                      selectedWishlist.product?.images?.[0]?.url
                    }
                    alt={selectedWishlist.product.name}
                    className="h-20 w-16 object-cover rounded border border-slate-200"
                  />
                ) : null}
                <div className="space-y-1 text-xs">
                  <h4 className="font-serif font-bold text-slate-800 text-base">
                    {selectedWishlist.product?.name || 'Garment'}
                  </h4>
                  <p className="text-slate-500">
                    {selectedWishlist.product?.brand || 'Younora Atelier'} &bull;{' '}
                    {selectedWishlist.product?.fabric || 'Pure Silk'}
                  </p>
                  <p className="font-mono font-bold text-[#001244] text-sm pt-1">
                    {formatPaise(selectedWishlist.product?.priceRange?.min || selectedWishlist.product?.price || 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="flex items-center gap-1 font-mono text-[11px] text-slate-400">
                <Clock className="h-3 w-3" />
                Saved on: {new Date(selectedWishlist.addedAt).toLocaleDateString('en-IN')}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={closeWishlistDetails}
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

export default WishlistListPage;

