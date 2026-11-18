import React from 'react';
import { cn } from '../utils/cn';

/**
 * Mobile Bottom Tab Bar Component.
 * Thumb-friendly, 56px fixed bottom navigation bar for mobile storefront and CRM.
 * Visible on screens < 1024px (hidden on lg+ desktop viewports).
 *
 * @param {Array<{ key: string, label: string, icon: React.ComponentType, path?: string, badge?: number|string, onClick?: () => void }>} tabs
 * @param {string} activeKey - Currently active tab key.
 * @param {Function} [onSelect] - Callback when tab is selected: (tab) => void.
 * @param {string} [className] - Optional extra class styling.
 */
export function BottomTabBar({ tabs = [], activeKey, onSelect, className }) {
  if (!tabs || tabs.length === 0) return null;

  return (
    <nav
      className={cn(
        'fixed bottom-0 left-0 right-0 z-40 lg:hidden h-14 bg-white/95 backdrop-blur-md border-t border-[#E7DCC8] shadow-[0_-2px_10px_rgba(26,16,11,0.04)]',
        'safe-area-bottom flex items-center justify-around px-2 select-none',
        className
      )}
      aria-label="Bottom Navigation"
    >
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key;
        const Icon = tab.icon;

        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              if (tab.onClick) tab.onClick();
              if (onSelect) onSelect(tab);
            }}
            className={cn(
              'relative flex flex-1 flex-col items-center justify-center h-full min-w-[48px] py-1 transition-all duration-200',
              isActive
                ? 'text-[#D9A441] font-semibold'
                : 'text-slate-500 hover:text-[#1A100B]'
            )}
          >
            <div className="relative">
              {Icon ? <Icon className={cn('h-5 w-5 transition-transform duration-200', isActive && 'scale-110')} /> : null}
              {tab.badge ? (
                <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E8731A] px-1 text-[9px] font-bold text-white shadow-xs">
                  {tab.badge}
                </span>
              ) : null}
            </div>

            <span className={cn('text-[10px] tracking-tight mt-0.5 leading-none transition-colors', isActive && 'text-[#1A100B]')}>
              {tab.label}
            </span>

            {/* Active gold dot indicator */}
            {isActive ? (
              <span className="absolute bottom-1 h-0.5 w-4 rounded-full bg-[#D9A441]" />
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}

export default BottomTabBar;
