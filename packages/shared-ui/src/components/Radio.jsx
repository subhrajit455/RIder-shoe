import React from 'react';
import { cn } from '../utils/cn';

/**
 * Luxury Radio Component.
 */
export const Radio = React.forwardRef(function Radio(
  {
    checked = false,
    onChange,
    label,
    description,
    disabled = false,
    name,
    value,
    className,
    id,
    ...props
  },
  ref
) {
  const inputId = id || (label ? `rad-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={cn('flex items-start gap-3', className)}>
      <div className="relative flex items-center h-5">
        <input
          ref={ref}
          id={inputId}
          name={name}
          type="radio"
          value={value}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className="peer sr-only"
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            'h-5 w-5 rounded-full border border-slate-300 bg-white transition-all duration-150 flex items-center justify-center cursor-pointer select-none',
            'peer-focus:ring-2 peer-focus:ring-[#D4AF37] peer-focus:ring-offset-1',
            'peer-checked:border-[#001244]',
            disabled && 'opacity-50 cursor-not-allowed bg-slate-100'
          )}
        >
          {checked && (
            <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37] transition-all scale-100" />
          )}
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
        </div>
      )}
    </div>
  );
});
