import React from 'react';
import { PackageOpen } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * Editorial Empty State Component with icon, title, subtitle, and action slot.
 */
export function EmptyState({
  icon: Icon = PackageOpen,
  title = 'No items found',
  description = 'There are currently no records matching this query.',
  action,
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-12 text-center rounded-sm border border-dashed border-slate-200 bg-[#F8FAFC]',
        className
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-[#001244] mb-4">
        <Icon className="h-7 w-7" />
      </div>

      <h4 className="text-base font-serif font-semibold text-[#001244]">
        {title}
      </h4>

      <p className="text-sm text-slate-500 max-w-sm mt-1 mb-6">
        {description}
      </p>

      {action ? <div>{action}</div> : null}
    </div>
  );
}
