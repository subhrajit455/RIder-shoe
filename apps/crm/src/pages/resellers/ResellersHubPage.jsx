import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  Users,
  ShoppingBag,
  CreditCard,
  FileText,
  Settings as SettingsIcon,
  AlertCircle,
  CheckCircle2,
  Power,
  RefreshCw,
} from 'lucide-react';
import { Button, Badge, useToast } from '@younora/shared-ui';
import { PERMISSIONS } from '@younora/shared-constants';
import { useAuth } from '../../context/AuthContext';
import { resellingService } from '../../services/reselling.service';
import { ResellerListPage } from './ResellerListPage';
import { ResellerOrderListPage } from './ResellerOrderListPage';
import { PayoutListPage } from './PayoutListPage';
import { ResellerInvoiceListPage } from './ResellerInvoiceListPage';
import { ResellerSettingsPage } from './ResellerSettingsPage';

const TABS = [
  { id: 'accounts', label: 'Partners', icon: Users, description: 'Partner Accounts', permission: PERMISSIONS.RESELLERS_MANAGE },
  { id: 'orders', label: 'Orders', icon: ShoppingBag, description: 'Sales & Margins', permission: PERMISSIONS.RESELLERS_MANAGE },
  { id: 'payouts', label: 'Payouts', icon: CreditCard, description: 'Settlements', permission: PERMISSIONS.PAYOUTS_MANAGE },
  { id: 'invoices', label: 'Invoices', icon: FileText, description: 'Trade Invoices', permission: PERMISSIONS.RESELLING_INVOICES_READ },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, description: 'Rules & Caps', permission: PERMISSIONS.SETTINGS_MANAGE },
];

export function ResellersHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const visibleTabs = TABS.filter((t) => !t.permission || hasPermission(t.permission));
  const requestedTab = searchParams.get('tab') || 'accounts';
  const activeTab = visibleTabs.some((t) => t.id === requestedTab) ? requestedTab : (visibleTabs[0]?.id || 'accounts');
  const canManageSettings = hasPermission(PERMISSIONS.SETTINGS_MANAGE);
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const { data: settingsData, isLoading: isSettingsLoading, refetch: refetchSettings } = useQuery({
    queryKey: ['adminSettings'],
    queryFn: () => resellingService.getSettings(),
  });

  const resellingSettings = settingsData?.data?.reselling || {};
  const isEnabled = Boolean(
    settingsData?.data?.features?.reseller ?? resellingSettings.enabled
  );

  const toggleMutation = useMutation({
    mutationFn: async (newStatus) => {
      return resellingService.updateSettings({
        ...resellingSettings,
        enabled: newStatus,
      });
    },
    onSuccess: (res, newStatus) => {
      addToast({
        title: newStatus ? 'Reselling Programme Activated' : 'Reselling Programme Paused',
        description: newStatus
          ? 'Partners can now onboard and earn checkout margins.'
          : 'Reselling features and checkout options are currently hidden from patrons.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminSettings']);
      queryClient.invalidateQueries(['sidebar-settings']);
    },
    onError: (err) => {
      addToast({
        title: 'Update Failed',
        description: err?.response?.data?.message || err?.message || 'Could not update programme status.',
        variant: 'destructive',
      });
    },
  });

  const handleTabChange = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <div className="space-y-6 p-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
              <Wallet className="w-6 h-6 text-ynr-gold-500" />
              Resellers Hub
            </h1>
            {!isSettingsLoading && (
              <Badge
                variant={isEnabled ? 'success' : 'outline'}
                className={`text-[10px] font-mono uppercase font-bold flex items-center gap-1 ${isEnabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
              >
                {isEnabled ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Programme Active
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3 text-amber-600" />
                    Programme Paused
                  </>
                )}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Unified partner desk: onboard trade resellers, verify commissions, execute bank payouts, and audit margins.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleMutation.mutate(!isEnabled)}
            disabled={toggleMutation.isPending || isSettingsLoading}
            className={`flex items-center gap-1.5 text-xs font-semibold ${isEnabled
                ? 'hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                : 'bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-600'
              }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{isEnabled ? 'Pause Programme' : 'Activate Programme'}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchSettings()}
            disabled={isSettingsLoading}
            className="flex items-center gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSettingsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Inactive Notice Banner */}
      {!isSettingsLoading && !isEnabled && (
        <div className="bg-amber-50/80 border border-amber-200/80 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-amber-950">Reselling Programme is Currently Inactive</p>
              <p className="text-amber-800 mt-0.5">
                Patrons cannot register as partners or configure reseller margins at checkout. Existing recorded wallet balances remain intact.
              </p>
            </div>
          </div>
          {canManageSettings && (
            <button
              type="button"
              onClick={() => toggleMutation.mutate(true)}
              disabled={toggleMutation.isPending}
              className="shrink-0 font-bold uppercase tracking-wider text-[11px] px-3 py-1.5 rounded bg-amber-600 text-white hover:bg-amber-700 transition-colors"
            >
              Turn On Now
            </button>
          )}
        </div>
      )}

      {/* Tabs Navigation Bar */}
      <div className="border-b border-border/60">
        <nav className="flex space-x-2 sm:space-x-4 overflow-x-auto pb-px" aria-label="Reseller Tabs">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 py-3 px-3.5 border-b-2 font-medium text-xs sm:text-sm whitespace-nowrap transition-colors ${isActive
                    ? 'border-ynr-gold-500 text-foreground font-bold'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                  }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-ynr-gold-500' : 'text-muted-foreground'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Tab Desk Body */}
      <div className="pt-2">
        {activeTab === 'accounts' && <ResellerListPage isEmbedded />}
        {activeTab === 'orders' && <ResellerOrderListPage isEmbedded />}
        {activeTab === 'payouts' && hasPermission(PERMISSIONS.PAYOUTS_MANAGE) && <PayoutListPage isEmbedded />}
        {activeTab === 'invoices' && hasPermission(PERMISSIONS.RESELLING_INVOICES_READ) && <ResellerInvoiceListPage isEmbedded />}
        {activeTab === 'settings' && canManageSettings && <ResellerSettingsPage isEmbedded />}
      </div>
    </div>
  );
}

export default ResellersHubPage;
