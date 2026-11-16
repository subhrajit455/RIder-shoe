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
        'flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-sm border border-dashed border-[#E7DCC8] bg-[#F8F1E4]/40',
        className
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EFE4D0] text-[#1A100B] mb-4 shadow-xs">
        <Icon className="h-7 w-7 text-[#B07D2A]" />
      </div>

      <h4 className="text-base font-serif font-bold text-[#1A100B]">
        {title}
      </h4>

      <p className="text-sm text-slate-500 max-w-sm mt-1 mb-6 leading-relaxed">
        {description}
      </p>

      {action ? <div>{action}</div> : null}
    </div>
  );
}

export default EmptyState;
