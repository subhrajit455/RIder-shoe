import React from 'react';
import { cn } from '../utils/cn';

/**
 * Editorial Tabs Component.
 */
export function Tabs({ tabs = [], activeTab, onChange, className, variant = 'line' }) {
  if (variant === 'pills') {
    return (
      <div className={cn('flex items-center gap-1.5 p-1 rounded-sm bg-slate-100', className)}>
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              disabled={tab.disabled}
              className={cn(
                'px-4 py-2 text-xs uppercase tracking-wider font-semibold rounded-sm transition-all duration-150 select-none cursor-pointer',
                isActive
                  ? 'bg-[#001244] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#001244] hover:bg-slate-200/60',
                tab.disabled && 'opacity-50 cursor-not-allowed'
              )}
            >
              {tab.label}
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'ml-2 px-1.5 py-0.5 text-[10px] rounded-full',
                    isActive ? 'bg-[#D4AF37] text-[#001244]' : 'bg-slate-200 text-slate-700'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cn('border-b border-slate-200 flex items-center gap-8', className)}>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            disabled={tab.disabled}
            className={cn(
              'pb-3 pt-2 text-xs uppercase tracking-[0.1em] font-semibold transition-all duration-150 border-b-2 -mb-px select-none cursor-pointer flex items-center gap-2',
              isActive
                ? 'border-[#001244] text-[#001244]'
                : 'border-transparent text-slate-500 hover:text-[#001244] hover:border-slate-300',
              tab.disabled && 'opacity-50 cursor-not-allowed'
            )}
          >
            {tab.label}
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'px-2 py-0.5 text-[10px] rounded-full font-sans',
                  isActive ? 'bg-[#001244] text-[#D4AF37]' : 'bg-slate-100 text-slate-600'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
