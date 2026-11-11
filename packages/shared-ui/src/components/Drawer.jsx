import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Luxury Slide-Over Drawer Component.
 */
export function Drawer({
  isOpen,
  onClose,
  title,
  description,
  children,
  width = 'max-w-md',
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
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 overflow-hidden">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-[#000D2E]/60 backdrop-blur-sm transition-opacity duration-300"
          onClick={onClose}
          aria-hidden="true"
        />

        <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
          <div
            className={cn(
              'w-screen bg-white border-l border-slate-200 shadow-2xl flex flex-col',
              width,
              className
            )}
          >
            {/* Header */}
            <div className="flex items-start justify-between p-6 border-b border-slate-200 bg-[#F8FAFC]">
              <div>
                {title ? (
                  <h3 className="text-lg font-serif font-semibold text-[#001244]">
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
                <span className="sr-only">Close drawer</span>
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
