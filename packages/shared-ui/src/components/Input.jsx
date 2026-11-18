import React from 'react';
import { cn } from '../utils/cn';

/**
 * Luxury Form Input with crisp label, left/right icons, and error handling.
 */
export const Input = React.forwardRef(function Input(
  {
    label,
    error,
    helperText,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    className,
    containerClassName,
    id,
    disabled = false,
    ...props
  },
  ref
) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={cn('w-full flex flex-col gap-1.5', containerClassName)}>
      {label ? (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244]"
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        {LeftIcon ? (
          <div className="absolute left-3.5 flex items-center pointer-events-none text-slate-400">
            {React.isValidElement(LeftIcon) ? LeftIcon : <LeftIcon className="h-4 w-4" />}
          </div>
        ) : null}

        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          className={cn(
            'w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#001244] placeholder:text-slate-400 transition-colors duration-200 focus:border-[#D4AF37] focus:outline-none focus:ring-1 focus:ring-[#D4AF37] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
            LeftIcon && 'pl-10',
            RightIcon && 'pr-10',
            error && 'border-[#B3261E] focus:border-[#B3261E] focus:ring-[#B3261E]',
            className
          )}
          {...props}
        />

        {RightIcon ? (
          <div className="absolute right-3.5 flex items-center pointer-events-none text-slate-400">
            {React.isValidElement(RightIcon) ? RightIcon : <RightIcon className="h-4 w-4" />}
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="text-xs font-medium text-[#B3261E] mt-0.5">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-slate-500 mt-0.5">{helperText}</p>
      ) : null}
    </div>
  );
});
