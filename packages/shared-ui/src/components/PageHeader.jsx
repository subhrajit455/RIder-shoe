import React from 'react';
import { cn } from '../utils/cn';

/**
 * Editorial Page Header Component.
 * Standardizes title, subtitle/breadcrumbs, and action buttons across CRM and Storefront pages.
 *
 * @param {string} title - Primary page heading.
 * @param {string|React.ReactNode} [subtitle] - Descriptive subtitle or context note.
 * @param {React.ReactNode} [breadcrumbs] - Breadcrumb navigation bar above title.
 * @param {React.ReactNode} [actions] - Right-aligned primary/secondary action buttons.
 * @param {React.ReactNode} [tabs] - Optional sub-tabs or category filters rendered underneath.
 * @param {string} [className] - Optional container styling.
 */
export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  tabs,
  className,
}) {
  return (
    <header className={cn('mb-6 sm:mb-8', className)}>
      {breadcrumbs ? <div className="mb-2">{breadcrumbs}</div> : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1A100B]">
            {title}
          </h1>
          {subtitle ? (
            typeof subtitle === 'string' ? (
              <p className="mt-1 text-sm text-slate-500 max-w-2xl">{subtitle}</p>
            ) : (
              subtitle
            )
          ) : null}
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            {actions}
          </div>
        ) : null}
      </div>

      {tabs ? <div className="mt-4 border-b border-[#E7DCC8]">{tabs}</div> : null}
    </header>
  );
}

export default PageHeader;
