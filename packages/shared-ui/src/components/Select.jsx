import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Luxury Select Component with customized caret and options support.
 */
export const Select = React.forwardRef(function Select(
  {
    label,
    error,
    helperText,
    options = [],
    placeholder = 'Select option...',
    className,
    containerClassName,
    id,
    disabled = false,
    children,
    ...props
  },
  ref
) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={cn('w-full flex flex-col gap-1.5', containerClassName)}>
      {label ? (
        <label
          htmlFor={selectId}
          className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244]"
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          className={cn(
            'w-full appearance-none rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#001244] transition-colors duration-200 focus:border-[#D4AF37] focus:outline-none focus:ring-1 focus:ring-[#D4AF37] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
            error && 'border-[#B3261E] focus:border-[#B3261E] focus:ring-[#B3261E]',
            className
          )}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {children
            ? children
            : options.map(opt => {
                const value = typeof opt === 'object' ? opt.value : opt;
                const optLabel = typeof opt === 'object' ? opt.label : opt;
                return (
                  <option key={value} value={value}>
                    {optLabel}
                  </option>
                );
              })}
        </select>

        <div className="absolute right-3.5 flex items-center pointer-events-none text-slate-400">
          <ChevronDown className="h-4 w-4" />
        </div>
      </div>

      {error ? (
        <p className="text-xs font-medium text-[#B3261E] mt-0.5">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-slate-500 mt-0.5">{helperText}</p>
      ) : null}
    </div>
  );
});
