import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Luxury Editorial Breadcrumbs.
 */
export function Breadcrumb({ items = [], className }) {
  if (!items.length) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center text-xs text-slate-500', className)}>
      <ol className="flex items-center gap-1.5 flex-wrap">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;

          return (
            <li key={idx} className="flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-300" />}
              {isLast || !item.href ? (
                <span className={cn('font-medium', isLast ? 'text-[#001244] font-semibold' : 'text-slate-500')}>
                  {item.label}
                </span>
              ) : (
                <a
                  href={item.href}
                  className="hover:text-[#D4AF37] transition-colors"
                >
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
