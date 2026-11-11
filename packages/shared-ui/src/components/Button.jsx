import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Luxury Haute Couture Button Component.
 * Styled with Younora's Imperial Navy and Polished Royal Gold palette.
 */
export const Button = React.forwardRef(function Button(
  {
    children,
    className,
    variant = 'primary',
    size = 'md',
    isLoading = false,
    disabled = false,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    type = 'button',
    ...props
  },
  ref
) {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-all duration-200 cursor-pointer select-none rounded-sm focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.99] tracking-wide';

  const variants = {
    primary:
      'bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25 focus:ring-[#D4AF37]',
    secondary:
      'border border-[#D4AF37]/50 bg-white text-[#001244] hover:bg-[#F8FAFC] hover:border-[#D4AF37] focus:ring-[#D4AF37]',
    dark:
      'bg-[#001244] text-white hover:bg-[#071B4C] border border-[#001244] focus:ring-[#D4AF37]',
    ghost:
      'bg-transparent text-[#001244] hover:bg-slate-100 focus:ring-[#D4AF37]',
    danger:
      'bg-[#B3261E] text-white hover:bg-[#921E17] focus:ring-[#B3261E]',
  };

  const sizes = {
    sm: 'text-xs px-3.5 py-1.5 gap-1.5 h-8 font-medium',
    md: 'text-sm px-5 py-2.5 gap-2 h-10',
    lg: 'text-sm uppercase tracking-[0.1em] px-7 py-3.5 gap-2.5 h-12 font-semibold',
    icon: 'h-10 w-10 p-0 items-center justify-center',
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : LeftIcon ? (
        <span className="shrink-0">{React.isValidElement(LeftIcon) ? LeftIcon : <LeftIcon className="h-4 w-4" />}</span>
      ) : null}
      {children}
      {!isLoading && RightIcon ? (
        <span className="shrink-0">{React.isValidElement(RightIcon) ? RightIcon : <RightIcon className="h-4 w-4" />}</span>
      ) : null}
    </button>
  );
});
