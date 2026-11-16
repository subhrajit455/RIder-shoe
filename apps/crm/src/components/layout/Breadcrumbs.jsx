import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const ROUTE_LABELS = {
  catalog: 'Products',
  products: 'Products',
  categories: 'Categories & Sizes',
  inventory: 'Stock',
  batches: 'Batches',
  orders: 'Orders',
  new: 'Create Order',
  'cart-items': 'Carts',
  'wishlist-items': 'Wishlists',
  shipments: 'Orders',
  returns: 'Returns',
  customers: 'Customers',
  reviews: 'Reviews',
  resellers: 'Resellers',
  payouts: 'Payouts',
  marketing: 'Marketing',
  coupons: 'Coupons',
  'home-page': 'Home Page',
  banners: 'Home Page',
  'home-sections': 'Home Page',
  pages: 'Pages',
  enquiries: 'Enquiries',
  staff: 'Staff',
  settings: 'Settings',
  reports: 'Reports',
  audit: 'Activity Log',
  profile: 'Account Profile',
};

export function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  if (segments.length === 0) {
    return null; // Dashboard doesn't need redundant breadcrumb
  }

  return (
    <nav aria-label="Breadcrumb" className="mb-6 flex items-center text-xs text-slate-500">
      <ol className="flex items-center gap-1.5 flex-wrap">
        <li>
          <Link
            to="/"
            className="flex items-center gap-1 hover:text-ynr-espresso transition-colors"
          >
            <Home className="h-3 w-3 text-slate-400" />
            <span>Dashboard</span>
          </Link>
        </li>

        {segments.map((segment, idx) => {
          const path = `/${segments.slice(0, idx + 1).join('/')}`;
          const isLast = idx === segments.length - 1;
          const label = ROUTE_LABELS[segment] || segment.replace(/-/g, ' ');

          return (
            <li key={path} className="flex items-center gap-1.5">
              <ChevronRight className="h-3 w-3 text-slate-300" />
              {isLast ? (
                <span className="font-semibold text-ynr-espresso capitalize">
                  {label}
                </span>
              ) : (
                <Link
                  to={path}
                  className="hover:text-ynr-espresso transition-colors capitalize"
                >
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

