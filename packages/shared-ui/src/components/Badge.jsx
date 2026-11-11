import React from 'react';
import { cn } from '../utils/cn';

/**
 * Luxury Badge / Pill indicator.
 */
export function Badge({
  children,
  variant = 'neutral',
  size = 'md',
  className,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center font-medium uppercase tracking-[0.1em] rounded-full select-none transition-colors duration-150';

  const variants = {
    gold: 'bg-[#FBF6E9] text-[#9A7019] border border-[#D4AF37]/40',
    navy: 'bg-[#001244] text-[#F3E5AB] border border-[#001244]',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border border-rose-200',
    neutral: 'bg-slate-100 text-slate-700 border border-slate-200',
    dark: 'bg-[#001244] text-white border border-[#071B4C]',
  };

  const sizes = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-xs px-3.5 py-1.5 font-semibold',
  };

  return (
    <span className={cn(baseStyles, variants[variant], sizes[size], className)} {...props}>
      {children}
    </span>
  );
}
