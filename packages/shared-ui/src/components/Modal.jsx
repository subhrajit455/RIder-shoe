import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Luxury Modal Dialog Component with backdrop blur, escape listener, and smooth fade-in.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
  className,
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#000D2E]/70 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog Surface */}
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative w-full rounded-sm bg-white border border-slate-200 shadow-2xl z-10 overflow-hidden transform transition-all duration-300 max-h-[90vh] flex flex-col',
          maxWidth,
          className
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-4 sm:p-6 border-b border-slate-200 bg-[#F8FAFC] shrink-0">
          <div>
            {title ? (
              <h3 className="text-base sm:text-lg font-serif font-semibold text-[#001244]">
                {title}
              </h3>
            ) : null}
            {description ? (
              <p className="text-xs text-slate-500 mt-1">{description}</p>
            ) : null}
          </div>

          <button
            onClick={onClose}
            type="button"
            className="rounded-sm p-1 text-slate-400 hover:text-[#001244] hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          >
            <X className="h-5 w-5" />
            <span className="sr-only">Close modal</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
