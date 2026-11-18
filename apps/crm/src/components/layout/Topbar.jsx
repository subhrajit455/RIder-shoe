import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '@younora/shared-constants';
import {
  Menu,
  Search,
  User,
  Shield,
  KeyRound,
  LogOut,
  ChevronDown,
} from 'lucide-react';

import { GlobalBatchSearchModal } from '../inventory/GlobalBatchSearchModal';
import { NotificationBell } from '../notifications/NotificationBell';

export function Topbar({ onToggleSidebar }) {
  const { user, isSuperAdmin, logout } = useAuth();
  const [batchQuery, setBatchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [activeBatchSearch, setActiveBatchSearch] = useState('');
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleBatchSearch = (e) => {
    if (e.key === 'Enter' && batchQuery.trim()) {
      setActiveBatchSearch(batchQuery.trim());
      setIsBatchModalOpen(true);
      setBatchQuery('');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="h-16 shrink-0 bg-white border-b border-slate-200 z-30 px-4 md:px-8 flex items-center justify-between shadow-xs">
      {/* Left: Mobile Toggle & Global Batch Lookup */}
      <div className="flex items-center gap-4 flex-1 max-w-md">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-2 text-slate-600 hover:text-ynr-espresso md:hidden rounded hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Global Batch Search Box (§11 Batch System) */}
        <div className="relative w-full">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <Search className="h-4 w-4" />
          </div>
          <input
            type="text"
            value={batchQuery}
            onChange={(e) => setBatchQuery(e.target.value)}
            onKeyDown={handleBatchSearch}
            placeholder="Search batch # (e.g. YN-2026-B001)..."
            className="w-full pl-9 pr-12 py-1.5 text-xs rounded-sm border border-slate-200 bg-slate-50 focus:bg-white focus:border-ynr-gold-500 focus:outline-none focus:ring-1 focus:ring-ynr-gold-500 transition-all placeholder:text-slate-400"
          />
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-400 hidden sm:inline-block">
            ↵ Enter
          </kbd>
        </div>
      </div>

      {/* Right: Operational Meta & User Profile */}
      <div className="flex items-center gap-4">
        {/* Timezone & Operational Clock */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-200 rounded-sm text-xs text-slate-600 font-mono">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>IST &bull; UTC+05:30</span>
        </div>

        {/* Live Administrative Notifications Bell */}
        <NotificationBell />

        {/* User Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2.5 p-1 rounded-sm hover:bg-slate-100 transition-colors focus:outline-none"
          >
            <div className="h-8 w-8 rounded-full bg-ynr-espresso text-ynr-gold-500 border border-ynr-gold-500/50 flex items-center justify-center text-xs font-bold font-serif">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-ynr-espresso leading-tight">
                {user?.name || 'Admin'}
              </p>
              <p className="text-[10px] text-slate-500 font-mono">
                {user?.role === ROLES.SUPER_ADMIN ? 'Super Admin' : 'Staff'}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen ? (
            <div className="absolute right-0 mt-2 w-56 rounded-sm bg-white border border-slate-200 shadow-xl py-1 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/50">
                <p className="text-xs font-semibold text-ynr-espresso truncate">{user?.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                <div className="mt-1.5">
                  <span className="inline-flex text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-ynr-espresso text-ynr-gold-500">
                    {user?.role === ROLES.SUPER_ADMIN ? 'Super Administrator' : 'Staff Member'}
                  </span>
                </div>
              </div>

              <div className="py-1">
                <Link
                  to="/profile"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#1E293B] hover:bg-slate-50 hover:text-ynr-espresso transition-colors"
                >
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  <span>Account & Profile</span>
                </Link>

                <Link
                  to="/profile#security"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#1E293B] hover:bg-slate-50 hover:text-ynr-espresso transition-colors"
                >
                  <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                  <span>Change Password</span>
                </Link>

                {isSuperAdmin ? (
                  <Link
                    to="/staff"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#1E293B] hover:bg-slate-50 hover:text-ynr-espresso transition-colors"
                  >
                    <Shield className="h-3.5 w-3.5 text-slate-400" />
                    <span>Manage Staff</span>
                  </Link>
                ) : null}
              </div>

              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors text-left font-medium"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Global Batch Search Modal */}
      {isBatchModalOpen && (
        <GlobalBatchSearchModal
          isOpen={isBatchModalOpen}
          onClose={() => setIsBatchModalOpen(false)}
          initialQuery={activeBatchSearch}
        />
      )}
    </header>
  );
}

