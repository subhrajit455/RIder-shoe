import React, { useState } from 'react';
import { cn } from '../utils/cn';

/**
 * Lightweight Luxury Tooltip Component.
 */
export function Tooltip({ children, content, position = 'top', className }) {
  const [isVisible, setIsVisible] = useState(false);

  if (!content) return children;

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div
          role="tooltip"
          className={cn(
            'absolute z-50 whitespace-nowrap rounded-sm bg-[#001244] px-2.5 py-1 text-xs font-medium text-white shadow-lg pointer-events-none transition-opacity duration-150 border border-[#D4AF37]/30',
            positions[position],
            className
          )}
        >
          {content}
        </div>
      )}
    </div>
  );
}
