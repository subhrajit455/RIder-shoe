import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { PERMISSIONS } from '@younora/shared-constants';
import { settingsService } from '../../services/settings.service';
import { marketingService } from '../../services/marketing.service';
import {
  LayoutDashboard,
  Shirt,
  Layers,
  ShoppingBag,
  RotateCcw,
  Users,
  Wallet,
  Settings,
  LogOut,
  X,
  PlusCircle,
  ShoppingCart,
  Heart,
  Star,
  FileText,
  Ticket,
  LayoutGrid,
  MessageSquare,
} from 'lucide-react';
import { cn } from '@younora/shared-ui';

/**
 * Rebuilt Consolidated CRM Navigation Sidebar (Phase S2).
 * Collapses 30 complex ERP menus into 16 plain-language operational items (Plan §3.1).
 */
export function Sidebar({ isOpen, onClose }) {
  const { user, isSuperAdmin, hasPermission, logout } = useAuth();
  const navigate = useNavigate();

  // Load platform settings to gate features like Reselling
  const canReadSettings = hasPermission(PERMISSIONS.SETTINGS_MANAGE) || hasPermission(PERMISSIONS.RESELLERS_MANAGE);
  const { data: settingsData } = useQuery({
    queryKey: ['sidebar-settings'],
    enabled: canReadSettings,
    queryFn: async () => {
      try {
        const res = await settingsService.getSettings();
        return res ?? null;
      } catch {
        return null;
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const isResellerEnabled = Boolean(
    settingsData?.data?.features?.reseller ??
    settingsData?.features?.reseller ??
    settingsData?.data?.reselling?.enabled ??
    settingsData?.reselling?.enabled
  );

  // Live count of unread customer enquiries
  const canReadEnquiries = hasPermission(PERMISSIONS.CMS_MANAGE);
  const { data: enquiriesData } = useQuery({
    queryKey: ['sidebar-new-enquiries'],
    enabled: canReadEnquiries,
    queryFn: async () => {
      try {
        const res = await marketingService.listEnquiries({ status: 'NEW', limit: 1 });
        return res ?? null;
      } catch {
        return null;
      }
    },
    refetchInterval: 30000,
  });

  const unreadEnquiriesCount = enquiriesData?.meta?.total ?? 0;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Exactly 16 plain-language navigation items per Plan §3.1 & §6.9
  const navSections = [
    {
      title: 'Core',
      items: [
        { label: 'Dashboard', path: '/', icon: LayoutDashboard },
        {
          label: 'Products',
          path: '/catalog/products',
          icon: Shirt,
          permission: PERMISSIONS.PRODUCTS_READ,
        },
        {
          label: 'Categories & Sizes',
          path: '/catalog/categories',
          icon: Layers,
          permission: PERMISSIONS.CATEGORIES_MANAGE,
        },
      ],
    },
    {
      title: 'Orders & Sales',
      items: [
        {
          label: 'Orders',
          path: '/orders',
          icon: ShoppingBag,
          permission: PERMISSIONS.ORDERS_READ,
        },
        {
          label: 'Create Order',
          path: '/orders/new',
          icon: PlusCircle,
          permission: PERMISSIONS.ORDERS_WRITE,
        },
        {
          label: 'Returns',
          path: '/returns',
          icon: RotateCcw,
          permission: PERMISSIONS.MANUAL_RETURNS_MANAGE,
        },
      ],
    },
    {
      title: 'Customers & Interest',
      items: [
        {
          label: 'Customers',
          path: '/customers',
          icon: Users,
          permission: PERMISSIONS.CUSTOMERS_READ,
        },
        {
          label: 'Carts',
          path: '/cart-items',
          icon: ShoppingCart,
          permission: PERMISSIONS.ORDERS_READ,
        },
        {
          label: 'Wishlists',
          path: '/wishlist-items',
          icon: Heart,
          permission: PERMISSIONS.ORDERS_READ,
        },
        {
          label: 'Reviews',
          path: '/reviews',
          icon: Star,
          permission: PERMISSIONS.REVIEWS_MANAGE,
        },
      ],
    },
    {
      title: 'Marketing & Content',
      items: [
        {
          label: 'Coupons',
          path: '/marketing/coupons',
          icon: Ticket,
          permission: PERMISSIONS.COUPONS_MANAGE,
        },
        {
          label: 'Home Page',
          path: '/marketing/home-page',
          icon: LayoutGrid,
          permission: PERMISSIONS.CMS_MANAGE,
        },
        {
          label: 'Pages',
          path: '/marketing/pages',
          icon: FileText,
          permission: PERMISSIONS.CMS_MANAGE,
        },
        {
          label: 'Enquiries',
          path: '/marketing/enquiries',
          icon: MessageSquare,
          permission: PERMISSIONS.CMS_MANAGE,
          badge: unreadEnquiriesCount > 0 ? `${unreadEnquiriesCount} New` : null,
          badgeColor: 'bg-amber-950 text-amber-300 border border-amber-800 font-bold',
        },
      ],
    },
    {
      title: 'Administration',
      items: [
        {
          label: 'Resellers',
          path: '/resellers',
          icon: Wallet,
          permission: PERMISSIONS.RESELLERS_MANAGE,
          badge: isResellerEnabled ? 'Active' : 'Paused',
          badgeColor: isResellerEnabled
            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
            : 'bg-slate-800 text-slate-400 border border-slate-700',
        },
        {
          label: 'Settings',
          path: '/settings',
          icon: Settings,
          permission: PERMISSIONS.SETTINGS_MANAGE,
        },
      ],
    },
  ];

  // Filter items based on permissions & roles
  const filteredSections = navSections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter((item) => {
        if (isSuperAdmin) return true;
        if (item.role) return user?.role === item.role;
        if (item.permission) return hasPermission(item.permission);
        return true;
      }),
    }))
    .filter((sec) => sec.items.length > 0);

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen ? (
        <div
          className="fixed inset-0 z-40 bg-ynr-navy-950/60 backdrop-blur-xs md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 h-full bg-ynr-navy-950 text-white flex flex-col shrink-0 border-r border-ynr-navy-800 transition-transform duration-300 ease-in-out md:static md:translate-x-0 md:z-auto',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="h-16 shrink-0 flex items-center justify-between px-5 border-b border-ynr-navy-800">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Younora Logo"
              className="h-9 w-9 object-contain rounded-full shadow-md ring-1 ring-ynr-gold-500/60 shrink-0"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <div>
              <span className="text-base   font-bold tracking-widest text-white block leading-none">
                YOUNORA
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-ynr-gold-500 font-semibold block mt-1">
                Luxury Fashion CRM
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="md:hidden p-1 text-slate-400 hover:text-white"
            type="button"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6 sidebar-scroll">
          {filteredSections.map((section) => (
            <div key={section.title} className="space-y-1">
              <h3 className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider font-mono">
                {section.title}
              </h3>

              <div className="space-y-0.5 pt-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => {
                        if (window.innerWidth < 768) {
                          onClose();
                        }
                      }}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 px-3 py-2 rounded-sm text-xs font-medium transition-all duration-150',
                          isActive
                            ? 'bg-ynr-navy-900 text-ynr-gold-300 font-semibold shadow-xs border-l-2 border-ynr-gold-500'
                            : 'text-slate-300 hover:text-white hover:bg-ynr-navy-900/60'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-ynr-gold-500" />
                      <span className="truncate flex-1">{item.label}</span>
                      {item.badge && (
                        <span
                          className={cn(
                            'text-[9px] font-mono px-1.5 py-0.5 rounded uppercase font-bold tracking-wider shrink-0',
                            item.badgeColor
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Footer & Logout */}
        <div className="p-3 border-t border-ynr-navy-800 bg-ynr-navy-950/80">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2 text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-950/20 rounded-sm transition-colors"
            type="button"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
