import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Mobile-First Bottom Sheet Component.
 * Slides smoothly from the bottom on small screens, offering an intuitive touch target
 * for filters, size guides, reselling options, or address selectors.
 *
 * @param {boolean} isOpen - Whether sheet is currently visible.
 * @param {Function} onClose - Callback invoked when backdrop or close button is clicked.
 * @param {string} [title] - Header title of the bottom sheet.
 * @param {React.ReactNode} children - Sheet content.
 * @param {React.ReactNode} [footer] - Fixed bottom footer (e.g. Apply button).
 * @param {string} [className] - Additional content container styling.
 * @param {string} [maxHeight='max-h-[85vh]'] - Tailwind max height constraint.
 */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
  footer,
  className,
  maxHeight = 'max-h-[85vh]',
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#0B0705]/60 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet Content Panel */}
      <div
        className={cn(
          'ynr-bottom-sheet relative w-full rounded-t-2xl bg-white shadow-2xl transition-transform duration-300 ease-out border-t border-[#E7DCC8] flex flex-col',
          maxHeight,
          className
        )}
        role="dialog"
        aria-modal="true"
      >
        {/* Drag Handle Bar */}
        <div className="flex w-full items-center justify-center pt-3 pb-1" onClick={onClose}>
          <div className="h-1.5 w-12 rounded-full bg-[#E7DCC8] hover:bg-[#D9A441] transition-colors cursor-pointer" />
        </div>

        {/* Header */}
        {title ? (
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#E7DCC8]/60">
            <h3 className="  text-lg font-bold text-[#1A100B]">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-[#F8F1E4] hover:text-[#1A100B] transition-colors"
              aria-label="Close sheet"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-4 flex-1 overscroll-contain">
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer ? (
          <div className="ynr-bottom-sheet-footer border-t border-[#E7DCC8] bg-[#F8F1E4]/50 px-5 py-3 safe-area-bottom">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default BottomSheet;
