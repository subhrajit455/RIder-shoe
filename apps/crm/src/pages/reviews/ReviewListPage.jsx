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
} from '@younora/shared-ui';
import { reviewService } from '../../services/review.service';
import {
  Star,
  Search,
  MessageSquare,
  CheckCircle,
  XCircle,
  EyeOff,
  Trash2,
  Reply,
  ShieldCheck,
  RefreshCw,
  Check,
} from 'lucide-react';

export function ReviewListPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [rating, setRating] = useState('');

  // Selected reviews for bulk operations
  const [selectedReviewIds, setSelectedReviewIds] = useState([]);

  // Reply Modal State
  const [replyingReview, setReplyingReview] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminReviews', { page, search, status, rating }],
    queryFn: () =>
      reviewService.listReviews({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: status || undefined,
        rating: rating ? Number(rating) : undefined,
      }),
  });

  const reviews = Array.isArray(data?.data) ? data.data : data?.data?.items || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: reviews.length };

  // Status Change Mutation
  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => reviewService.updateReviewStatus(id, { status }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['adminReviews'] });
      addToast({
        type: 'success',
        title: 'Review Status Updated',
        message: `Review transitioned to ${vars.status}.`,
      });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Action Failed',
        message: err.response?.data?.message || err.message,
      });
    },
  });

  // Bulk Status Mutation
  const bulkStatusMutation = useMutation({
    mutationFn: ({ ids, status }) => reviewService.bulkUpdateStatus({ reviewIds: ids, status }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['adminReviews'] });
      setSelectedReviewIds([]);
      addToast({
        type: 'success',
        title: 'Bulk Update Successful',
        message: `Updated ${vars.ids.length} reviews to ${vars.status}.`,
      });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Bulk Action Failed',
        message: err.response?.data?.message || err.message,
      });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id) => reviewService.deleteReview(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminReviews'] });
      addToast({
        type: 'success',
        title: 'Review Removed',
        message: 'Review successfully deleted from catalog.',
      });
    },
  });

  const handleSelectAll = () => {
    if (selectedReviewIds.length === reviews.length) {
      setSelectedReviewIds([]);
    } else {
      setSelectedReviewIds(reviews.map((r) => r._id));
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedReviewIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleOpenReplyModal = (rev) => {
    setReplyingReview(rev);
    setReplyText(rev.adminReply?.text || rev.adminReply?.reply || '');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !replyingReview) return;

    setIsSubmittingReply(true);
    try {
      await reviewService.replyToReview(replyingReview._id, {
        text: replyText.trim(),
        reply: replyText.trim(),
      });
      queryClient.invalidateQueries({ queryKey: ['adminReviews'] });
      addToast({
        type: 'success',
        title: 'Reply Published',
        message: 'Official Atelier reply attached to review.',
      });
      setReplyingReview(null);
      setReplyText('');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Reply Failed',
        message: err.response?.data?.message || err.message,
      });
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // KPI aggregates
  const pendingCount = reviews.filter((r) => r.status === 'PENDING').length;
  const visibleCount = reviews.filter((r) => r.status === 'VISIBLE' || r.status === 'APPROVED').length;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
            Product Reviews Moderation Desk
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Moderate customer product feedback, approve verified buyer ratings, and publish official atelier replies.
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
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Total Reviews
          </span>
          <span className="text-xl font-serif font-bold text-[#001244] mt-1 block">
            {meta.total || reviews.length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider block">
            Pending Moderation
          </span>
          <span className="text-xl font-serif font-bold text-amber-600 mt-1 block">
            {pendingCount}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider block">
            Visible & Live
          </span>
          <span className="text-xl font-serif font-bold text-emerald-700 mt-1 block">
            {visibleCount}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Average Rating
          </span>
          <span className="text-xl font-serif font-bold text-[#D4AF37] mt-1 flex items-center gap-1">
            ★ {avgRating} <span className="text-xs font-normal text-slate-400">/ 5</span>
          </span>
        </div>
      </div>

      {/* Filter and Bulk Operations Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by product, customer name, review title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-sm border border-slate-300 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-40 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="VISIBLE">Visible (Live)</option>
            <option value="PENDING">Pending Moderation</option>
            <option value="HIDDEN">Hidden from Store</option>
          </Select>

          <Select
            value={rating}
            onChange={(e) => {
              setRating(e.target.value);
              setPage(1);
            }}
            className="w-36 text-xs"
          >
            <option value="">All Star Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </Select>
        </div>

        {/* Bulk Action Controls */}
        <div className="flex items-center gap-3">
          {reviews.length > 0 && (
            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reviews.length > 0 && selectedReviewIds.length === reviews.length}
                onChange={handleSelectAll}
                className="w-4 h-4 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
              />
              Select All
            </label>
          )}

          {selectedReviewIds.length > 0 && (
            <div className="flex items-center gap-2 bg-amber-50 p-2 rounded-lg border border-amber-200 text-xs">
              <span className="font-semibold text-amber-900">
                {selectedReviewIds.length} Selected:
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => bulkStatusMutation.mutate({ ids: selectedReviewIds, status: 'VISIBLE' })}
                disabled={bulkStatusMutation.isPending}
                className="h-7 text-xs bg-white text-emerald-700 hover:bg-emerald-50 border-emerald-300"
              >
                Show
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => bulkStatusMutation.mutate({ ids: selectedReviewIds, status: 'HIDDEN' })}
                disabled={bulkStatusMutation.isPending}
                className="h-7 text-xs bg-white text-slate-700 hover:bg-slate-50"
              >
                Hide
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-16 text-center shadow-xs">
            <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#001244]">No reviews match filter</p>
            <p className="text-xs text-slate-400 mt-1">Customer feedback will appear here as purchases are reviewed.</p>
          </div>
        ) : (
          reviews.map((rev) => {
            const isSelected = selectedReviewIds.includes(rev._id);
            const stars = Array.from({ length: 5 }, (_, i) => i < (rev.rating || 5));

            return (
              <div
                key={rev._id}
                className={`bg-white rounded-xl border p-5 shadow-xs space-y-4 transition-colors ${
                  isSelected ? 'border-amber-400 bg-amber-50/20' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Header row: Checkbox, Rating, Product info, Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleSelect(rev._id)}
                      className="w-4 h-4 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                    />

                    {/* Star Rating */}
                    <div className="flex items-center text-[#D4AF37]">
                      {stars.map((filled, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${filled ? 'fill-[#D4AF37]' : 'text-slate-200'}`}
                        />
                      ))}
                    </div>

                    <div className="text-xs text-slate-500">
                      <span>on </span>
                      <strong className="text-[#001244]">
                        {rev.product?.name || rev.productName || 'Garment'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        rev.status === 'VISIBLE' || rev.status === 'APPROVED'
                          ? 'success'
                          : rev.status === 'PENDING'
                          ? 'warning'
                          : 'secondary'
                      }
                      size="sm"
                    >
                      {rev.status === 'APPROVED' ? 'VISIBLE' : rev.status}
                    </Badge>

                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString('en-IN') : '—'}
                    </span>
                  </div>
                </div>

                {/* Review Body */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center font-serif font-bold text-[11px] shrink-0 select-none border border-[#D4AF37]/30">
                      {(rev.customer?.name || rev.userName || 'P').trim().charAt(0).toUpperCase()}
                    </div>
                    <span className="font-semibold text-slate-800">
                      {rev.customer?.name || rev.userName || 'Anonymous Patron'}
                    </span>
                    {rev.isVerifiedBuyer && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                        <ShieldCheck className="w-3.5 h-3.5" /> Verified Buyer
                      </span>
                    )}
                  </div>

                  {rev.title && (
                    <h4 className="font-bold text-sm text-[#001244]">{rev.title}</h4>
                  )}
                  <p className="text-slate-700 leading-relaxed text-xs">{rev.comment || rev.review}</p>
                </div>

                {/* Staff Reply Display */}
                {(rev.adminReply?.text || rev.adminReply?.reply) && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5 ml-4 border-l-2 border-l-[#D4AF37]">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center font-serif font-bold text-[10px] shrink-0 select-none border border-[#D4AF37]/40">
                        {(rev.adminReply.by?.name || rev.adminReply.byName || 'Younora Concierge').trim().charAt(0).toUpperCase()}
                      </div>
                      <span className="font-bold text-[#001244] flex items-center gap-1">
                        <Reply className="w-3.5 h-3.5 text-[#D4AF37]" /> {rev.adminReply.by?.name || rev.adminReply.byName || 'Younora Atelier Response'}
                      </span>
                      {rev.adminReply.at && (
                        <span className="text-[10px] text-slate-400 ml-auto">
                          {new Date(rev.adminReply.at).toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 pl-7">{rev.adminReply.text || rev.adminReply.reply}</p>
                  </div>
                )}

                {/* Action Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-2">
                    {rev.status !== 'VISIBLE' && rev.status !== 'APPROVED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => statusMutation.mutate({ id: rev._id, status: 'VISIBLE' })}
                        className="text-xs h-7 text-emerald-700 hover:bg-emerald-50 border-emerald-300 flex items-center gap-1"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Show
                      </Button>
                    )}

                    {rev.status !== 'HIDDEN' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => statusMutation.mutate({ id: rev._id, status: 'HIDDEN' })}
                        className="text-xs h-7 text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleOpenReplyModal(rev)}
                      className="text-xs h-7 text-[#001244] hover:bg-slate-100 flex items-center gap-1"
                    >
                      <Reply className="w-3.5 h-3.5 text-[#D4AF37]" />
                      {rev.adminReply?.text || rev.adminReply?.reply ? 'Edit Reply' : 'Reply'}
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (typeof window !== 'undefined' && window.confirm('Permanently delete this customer review?')) {
                          deleteMutation.mutate(rev._id);
                        }
                      }}
                      className="text-xs h-7 text-rose-600 hover:bg-rose-50 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Footer */}
      {meta.totalPages > 1 && (
        <div className="p-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-white rounded-xl">
          <span>
            Page {meta.page} of {meta.totalPages} ({meta.total} reviews)
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Reply Modal */}
      {replyingReview && (
        <Modal
          isOpen={Boolean(replyingReview)}
          onClose={() => setReplyingReview(null)}
          title="Atelier Response"
          description={`Reply to review for ${replyingReview.product?.name || 'Garment'}.`}
          size="md"
        >
          <form onSubmit={handleSendReply} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className="font-semibold text-slate-800 block">
                {replyingReview.customer?.name || 'Patron'}:
              </span>
              <p className="text-slate-600 mt-1 italic">"{replyingReview.comment}"</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Official Atelier Reply *
              </label>
              <textarea
                rows={4}
                placeholder="Thank you for your appreciation of our handcrafted embroidery..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="w-full text-xs p-3 rounded border border-slate-300 focus:border-[#D4AF37] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setReplyingReview(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmittingReply || !replyText.trim()}
                isLoading={isSubmittingReply}
                className="bg-[#001244] text-white"
              >
                Publish Response
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default ReviewListPage;

