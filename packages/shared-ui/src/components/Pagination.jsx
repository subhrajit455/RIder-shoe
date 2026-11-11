import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Standard Pagination component.
 */
export function Pagination({
  page = 1,
  limit = 20,
  total = 0,
  onPageChange,
  onLimitChange,
  className,
}) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row items-center justify-between gap-4 py-3 px-4 border-t border-slate-200 text-xs text-slate-500',
        className
      )}
    >
      <div className="flex items-center gap-3">
        <span>
          Showing <span className="font-semibold text-[#001244]">{startItem}</span> to{' '}
          <span className="font-semibold text-[#001244]">{endItem}</span> of{' '}
          <span className="font-semibold text-[#001244]">{total}</span> items
        </span>

        {onLimitChange ? (
          <select
            value={limit}
            onChange={e => onLimitChange(Number(e.target.value))}
            className="rounded-sm border border-slate-200 bg-white px-2 py-1 text-xs text-[#001244] focus:border-[#D4AF37] focus:outline-none"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="flex h-8 w-8 items-center justify-center rounded-sm border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[#001244]"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only">Previous Page</span>
        </button>

        <span className="px-2 font-medium text-[#001244]">
          Page {page} of {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="flex h-8 w-8 items-center justify-center rounded-sm border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[#001244]"
        >
          <ChevronRight className="h-4 w-4" />
          <span className="sr-only">Next Page</span>
        </button>
      </div>
    </div>
  );
}
