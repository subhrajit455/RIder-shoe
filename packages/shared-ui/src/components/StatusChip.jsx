import React from 'react';
import { cn } from '../utils/cn';

/**
 * Maps standard Younora backend status strings to visual chip variants.
 */
function resolveVariant(status, explicitVariant) {
  if (explicitVariant) return explicitVariant;
  if (!status) return 'neutral';

  const s = String(status).toUpperCase();

  // Success (Green)
  if (['PAID', 'DELIVERED', 'COMPLETED', 'ACTIVE', 'APPROVED', 'IN_STOCK', 'CAPTURED'].includes(s)) {
    return 'success';
  }

  // Warning (Gold / Amber)
  if (['PENDING', 'PROCESSING', 'CONFIRMED', 'LOW_STOCK', 'PARTIALLY_PAID', 'AWAITING_PAYMENT'].includes(s)) {
    return 'warning';
  }

  // Info / Transit (Blue / Indigo)
  if (['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'MANIFESTED', 'VERIFIED'].includes(s)) {
    return 'info';
  }

  // Danger / Reversal (Red)
  if (['CANCELLED', 'FAILED', 'REJECTED', 'OUT_OF_STOCK', 'VOID', 'EXPIRED', 'SUSPENDED'].includes(s)) {
    return 'danger';
  }

  // Amber / Return (Orange)
  if (['RETURN_REQUESTED', 'RETURNED', 'RESTOCKED', 'DAMAGE_WRITEOFF', 'RTO'].includes(s)) {
    return 'amber';
  }

  // Gold accent (VIP / Luxury)
  if (['SUPER_ADMIN', 'RESELLER', 'FEATURED', 'BESTSELLER'].includes(s)) {
    return 'gold';
  }

  return 'neutral';
}

const variantStyles = {
  success: 'bg-[#2E7D4F]/10 text-[#2E7D4F] border-[#2E7D4F]/25',
  warning: 'bg-[#D98E04]/10 text-[#B07D2A] border-[#D98E04]/25',
  info: 'bg-[#2F6F8F]/10 text-[#2F6F8F] border-[#2F6F8F]/25',
  danger: 'bg-[#B3261E]/10 text-[#B3261E] border-[#B3261E]/25',
  amber: 'bg-[#E8731A]/10 text-[#E8731A] border-[#E8731A]/25',
  gold: 'bg-[#FFF4D6] text-[#B07D2A] border-[#D9A441]/40',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

const dotStyles = {
  success: 'bg-[#2E7D4F]',
  warning: 'bg-[#D98E04]',
  info: 'bg-[#2F6F8F]',
  danger: 'bg-[#B3261E]',
  amber: 'bg-[#E8731A]',
  gold: 'bg-[#D9A441]',
  neutral: 'bg-slate-400',
};

/**
 * Universal Status Chip Component.
 * Displays order states, payment statuses, stock indicators, and reseller badges.
 *
 * @param {string} [status] - Raw status string (e.g. "CONFIRMED", "PAID").
 * @param {string} [label] - Display label (defaults to status formatted).
 * @param {'success'|'warning'|'info'|'danger'|'amber'|'gold'|'neutral'} [variant] - Explicit color variant.
 * @param {'sm'|'md'} [size='sm'] - Chip size.
 * @param {boolean} [showDot=true] - Whether to render a colored status bullet.
 * @param {string} [className] - Optional extra class styling.
 */
export function StatusChip({
  status,
  label,
  variant,
  size = 'sm',
  showDot = true,
  className,
}) {
  const resolved = resolveVariant(status, variant);
  const displayLabel = label || (status ? String(status).replace(/_/g, ' ') : '');

  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full border transition-colors',
        size === 'sm' ? 'px-2 py-0.5 text-[11px] gap-1' : 'px-2.5 py-1 text-xs gap-1.5',
        variantStyles[resolved] || variantStyles.neutral,
        className
      )}
    >
      {showDot ? (
        <span
          className={cn(
            'rounded-full shrink-0',
            size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2',
            dotStyles[resolved] || dotStyles.neutral
          )}
        />
      ) : null}
      <span className="capitalize tracking-tight">{displayLabel}</span>
    </span>
  );
}

export default StatusChip;
