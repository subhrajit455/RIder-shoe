import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PERMISSIONS, ROLES } from '@younora/shared-constants';
import {
  LayoutDashboard,
  Shirt,
  Layers,
  ShoppingBag,
  Truck,
  RotateCcw,
  Users,
  Wallet,
  UserCheck,
  Settings,
  History,
  Palette,
  LogOut,
  X,
  PlusCircle,
  SlidersHorizontal,
  AlertTriangle,
  ShoppingCart,
  Heart,
  Star,
  FileText,
  Ticket,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquare,
  BarChart3,
} from 'lucide-react';
import { cn } from '@younora/shared-ui';

export function Sidebar({ isOpen, onClose }) {
  const { user, isSuperAdmin, hasPermission, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navSections = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', path: '/', icon: LayoutDashboard },
      ],
    },
    {
      title: 'Catalog',
      items: [
        {
          label: 'Products & Matrix',
          path: '/catalog/products',
          icon: Shirt,
          permission: PERMISSIONS.PRODUCTS_READ,
        },
        {
          label: 'Taxonomy & Sizes',
          path: '/catalog/categories',
          icon: Layers,
          permission: PERMISSIONS.CATEGORIES_MANAGE,
        },
      ],
    },
    {
      title: 'Inventory & FIFO',
      items: [
        {
          label: 'Batch Lineage',
          path: '/inventory/batches',
          icon: Layers,
          permission: PERMISSIONS.INVENTORY_READ,
        },
        {
          label: 'Receive Stock',
          path: '/inventory/receive',
          icon: PlusCircle,
          permission: PERMISSIONS.INVENTORY_WRITE,
        },
        {
          label: 'Stock Adjustments',
          path: '/inventory/adjustments',
          icon: SlidersHorizontal,
          permission: PERMISSIONS.INVENTORY_WRITE,
        },
        {
          label: 'Movement Ledger',
          path: '/inventory/movements',
          icon: History,
          permission: PERMISSIONS.INVENTORY_READ,
        },
        {
          label: 'Low Stock Alerts',
          path: '/inventory/low-stock',
          icon: AlertTriangle,
          permission: PERMISSIONS.INVENTORY_READ,
        },
      ],
    },
    {
      title: 'Sales & Fulfilment',
      items: [
        {
          label: 'Orders & Payments',
          path: '/orders',
          icon: ShoppingBag,
          permission: PERMISSIONS.ORDERS_READ,
        },
        {
          label: 'Customer Carts',
          path: '/cart-items',
          icon: ShoppingCart,
          permission: PERMISSIONS.ORDERS_READ,
        },
        {
          label: 'Customer Wishlists',
          path: '/wishlist-items',
          icon: Heart,
          permission: PERMISSIONS.ORDERS_READ,
        },
        {
          label: 'Bigship Shipping',
          path: '/shipments',
          icon: Truck,
          permission: PERMISSIONS.SHIPPING_MANAGE,
        },
        {
          label: 'Manual Returns',
          path: '/returns',
          icon: RotateCcw,
          permission: PERMISSIONS.MANUAL_RETURNS_MANAGE,
        },
      ],
    },
    {
      title: 'Customer Relations',
      items: [
        {
          label: 'Customer Registry',
          path: '/customers',
          icon: Users,
          permission: PERMISSIONS.CUSTOMERS_READ,
        },
        {
          label: 'Product Reviews',
          path: '/reviews',
          icon: Star,
          permission: PERMISSIONS.REVIEWS_MANAGE,
        },
      ],
    },
    {
      title: 'Reselling Programme',
      items: [
        {
          label: 'Reseller Accounts',
          path: '/resellers',
          icon: Users,
          permission: PERMISSIONS.RESELLERS_MANAGE,
        },
        {
          label: 'Payout Requests',
          path: '/payouts',
          icon: Wallet,
          permission: PERMISSIONS.PAYOUTS_MANAGE,
        },
        {
          label: 'Reselling Orders',
          path: '/reselling/orders',
          icon: ShoppingBag,
          permission: PERMISSIONS.RESELLERS_MANAGE,
        },
        {
          label: 'Trade Invoices',
          path: '/reselling/invoices',
          icon: FileText,
          permission: PERMISSIONS.RESELLING_INVOICES_READ,
        },
        {
          label: 'Programme Settings',
          path: '/reselling/settings',
          icon: Settings,
          permission: PERMISSIONS.SETTINGS_MANAGE,
        },
      ],
    },
    {
      title: 'Marketing & Content',
      items: [
        {
          label: 'Coupons & Promos',
          path: '/marketing/coupons',
          icon: Ticket,
          permission: PERMISSIONS.COUPONS_MANAGE,
        },
        {
          label: 'Promotional Banners',
          path: '/marketing/banners',
          icon: ImageIcon,
          permission: PERMISSIONS.CMS_MANAGE,
        },
        {
          label: 'Homepage Builder',
          path: '/marketing/home-sections',
          icon: LayoutGrid,
          permission: PERMISSIONS.CMS_MANAGE,
        },
        {
          label: 'Static Pages',
          path: '/marketing/pages',
          icon: FileText,
          permission: PERMISSIONS.CMS_MANAGE,
        },
        {
          label: 'Patron Enquiries',
          path: '/marketing/enquiries',
          icon: MessageSquare,
          permission: PERMISSIONS.CMS_MANAGE,
        },
      ],
    },
    {
      title: 'Administration',
      items: [
        {
          label: 'Staff Management',
          path: '/staff',
          icon: UserCheck,
          role: ROLES.SUPER_ADMIN,
        },
        {
          label: 'Platform Settings',
          path: '/settings',
          icon: Settings,
          permission: PERMISSIONS.SETTINGS_MANAGE,
        },
        {
          label: 'Business Statements',
          path: '/reports',
          icon: BarChart3,
          permission: PERMISSIONS.REPORTS_READ,
        },
        {
          label: 'Audit Ledger',
          path: '/audit',
          icon: History,
          permission: PERMISSIONS.AUDIT_READ,
        },
        {
          label: 'Design Showcase',
          path: '/design',
          icon: Palette,
        },
      ],
    },
  ];

  // Filter items based on permissions
  const filteredSections = navSections
    .map(sec => ({
      ...sec,
      items: sec.items.filter(item => {
        if (isSuperAdmin) return true;
        if (item.role) return user?.role === item.role;
        if (item.permission) return hasPermission(item.permission);
        return true;
      }),
    }))
    .filter(sec => sec.items.length > 0);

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
              src="/logo-dark.png"
              alt="Younora Logo"
              className="h-10 w-10 object-contain rounded-full shadow-md ring-1 ring-ynr-gold-500/60 shrink-0"
            />
            <div>
              <span className="text-base font-serif font-bold tracking-widest text-white block leading-none">
                YOUNORA
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-ynr-gold-500 font-semibold block mt-1">
                Luxury CRM
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="md:hidden p-1 text-slate-400 hover:text-white"
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Navigation - Independent Scrolling Context */}
        <div className="flex-1 overflow-y-auto overscroll-contain sidebar-scroll px-3 py-4 space-y-6">
          {filteredSections.map((section, idx) => (
            <div key={idx}>
              <p className="px-3 text-[10px] uppercase tracking-[0.18em] font-semibold text-ynr-gold-500/80 mb-2">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map(item => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => onClose && onClose()}
                      end={item.path === '/'}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 px-3 py-2 rounded-sm text-xs font-medium transition-colors select-none',
                          isActive
                            ? 'bg-ynr-navy-800 text-ynr-gold-300 font-semibold border-l-2 border-ynr-gold-500'
                            : 'text-slate-300 hover:text-white hover:bg-ynr-navy-800/50'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 text-ynr-gold-500" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Card & Logout Footer */}
        <div className="shrink-0 p-4 border-t border-ynr-navy-800 bg-ynr-navy-950">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="h-8 w-8 rounded-full bg-ynr-navy-800 border border-ynr-gold-500/50 flex items-center justify-center text-xs font-bold text-ynr-gold-300 shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-white truncate">
                  {user?.name || 'Administrator'}
                </p>
                <p className="text-[10px] text-slate-400 font-mono truncate">
                  {user?.role === ROLES.SUPER_ADMIN ? 'Super Admin' : 'Staff Member'}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Sign Out"
              type="button"
              className="p-1.5 text-slate-400 hover:text-rose-400 transition-colors rounded hover:bg-white/5"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

