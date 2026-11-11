import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Luxury Checkbox Component.
 */
export const Checkbox = React.forwardRef(function Checkbox(
  {
    checked = false,
    onChange,
    label,
    description,
    disabled = false,
    error,
    className,
    id,
    ...props
  },
  ref
) {
  const inputId = id || (label ? `chk-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={cn('flex items-start gap-3', className)}>
      <div className="relative flex items-center h-5">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className="peer sr-only"
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            'h-5 w-5 rounded-sm border border-slate-300 bg-white transition-all duration-150 flex items-center justify-center cursor-pointer select-none',
            'peer-focus:ring-2 peer-focus:ring-[#D4AF37] peer-focus:ring-offset-1',
            'peer-checked:bg-[#001244] peer-checked:border-[#001244] peer-checked:text-[#D4AF37]',
            disabled && 'opacity-50 cursor-not-allowed bg-slate-100',
            error && 'border-[#B3261E]'
          )}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </label>
      </div>

      {(label || description) && (
        <div className="flex flex-col text-sm">
          {label && (
            <label
              htmlFor={inputId}
              className={cn(
                'font-medium text-[#001244] cursor-pointer select-none leading-5',
                disabled && 'cursor-not-allowed opacity-50'
              )}
            >
              {label}
            </label>
          )}
          {description && (
            <span className="text-xs text-slate-500 mt-0.5">{description}</span>
          )}
          {error && <span className="text-xs text-[#B3261E] mt-1">{error}</span>}
        </div>
      )}
    </div>
  );
});
