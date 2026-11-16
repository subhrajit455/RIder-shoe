import React from 'react';
import { cn } from '../utils/cn';

/**
 * Shimmering loading skeleton with warm artisanal cream tones.
 */
export function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded bg-[#EFE4D0]/80',
        className
      )}
      {...props}
    />
  );
}

/**
 * Pre-composed Card Skeleton for product listings or dashboard widgets.
 */
export function CardSkeleton({ className }) {
  return (
    <div className={cn('rounded-lg border border-[#E7DCC8] bg-white p-4 space-y-3', className)}>
      <Skeleton className="h-48 w-full rounded" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <div className="flex justify-between pt-2">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-8 w-24 rounded" />
      </div>
    </div>
  );
}

export default Skeleton;
