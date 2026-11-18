import React from 'react';
import { cn } from '../utils/cn';

/**
 * Luxury Toggle Switch Component.
 */
export const Switch = React.forwardRef(function Switch(
  {
    checked = false,
    onChange,
    label,
    description,
    disabled = false,
    className,
    id,
    ...props
  },
  ref
) {
  const inputId = id || (label ? `sw-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      {(label || description) && (
        <div className="flex flex-col text-sm">
          {label && (
            <label
              htmlFor={inputId}
              className={cn(
                'font-medium text-[#001244] cursor-pointer select-none',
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

      <button
        ref={ref}
        id={inputId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange && onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2',
          checked ? 'bg-[#001244]' : 'bg-slate-200',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        {...props}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform ring-0 transition duration-200 ease-in-out',
            checked ? 'translate-x-5 bg-[#D4AF37]' : 'translate-x-0'
          )}
        />
      </button>
    </div>
  );
});
