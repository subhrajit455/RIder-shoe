import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { resellingService } from '../../services/reselling.service';
import {
  Settings,
  Save,
  RefreshCw,
} from 'lucide-react';

export function ResellerSettingsPage({ isEmbedded = false } = {}) {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['adminSettings'],
    queryFn: () => resellingService.getSettings(),
  });

  const resellingSettings = data?.data?.reselling || {};

  // Form State
  const [enabled, setEnabled] = useState(false);
  const [invoiceMode, setInvoiceMode] = useState('FINAL_PRICE');
  const [senderNameEnabled, setSenderNameEnabled] = useState(false);
  const [defaultMaxMarginPercent, setDefaultMaxMarginPercent] = useState(40);
  const [priceMayExceedMrp, setPriceMayExceedMrp] = useState(false);
  const [couponsAllowed, setCouponsAllowed] = useState(false);
  const [holdDays, setHoldDays] = useState(10);
  const [minPayoutRupees, setMinPayoutRupees] = useState(500);
  const [dailyOrderCap, setDailyOrderCap] = useState(30);

  useEffect(() => {
    if (resellingSettings) {
      setEnabled(Boolean(resellingSettings.enabled));
      setInvoiceMode(resellingSettings.invoiceMode || 'FINAL_PRICE');
      setSenderNameEnabled(Boolean(resellingSettings.senderNameEnabled));
      setDefaultMaxMarginPercent(resellingSettings.defaultMaxMarginPercent ?? 40);
      setPriceMayExceedMrp(Boolean(resellingSettings.priceMayExceedMrp));
      setCouponsAllowed(Boolean(resellingSettings.couponsAllowedOnResellerOrders));
      setHoldDays(resellingSettings.holdDays ?? 10);
      setMinPayoutRupees(
        resellingSettings.minPayout ? Math.round(resellingSettings.minPayout / 100) : 500
      );
      setDailyOrderCap(resellingSettings.dailyOrderCap ?? 30);
    }
  }, [resellingSettings]);

  // Save Settings Mutation
  const saveMutation = useMutation({
    mutationFn: (payload) => resellingService.updateResellingSettings(payload),
    onSuccess: (res) => {
      addToast({
        title: 'Settings Saved',
        description: res?.message || 'Reselling programme settings updated successfully.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminSettings']);
    },
    onError: (err) => {
      addToast({
        title: 'Save Failed',
        description: err?.response?.data?.message || err?.message || 'Could not update settings.',
        variant: 'destructive',
      });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      enabled,
      invoiceMode,
      senderNameEnabled,
      defaultMaxMarginPercent: Number(defaultMaxMarginPercent),
      priceMayExceedMrp,
      couponsAllowedOnResellerOrders: couponsAllowed,
      holdDays: Number(holdDays),
      minPayout: Math.round(Number(minPayoutRupees) * 100),
      dailyOrderCap: Number(dailyOrderCap),
    });
  };

  if (isLoading) {
    return (
      <div className={isEmbedded ? "space-y-6 max-w-4xl" : "p-6 space-y-6 max-w-4xl"}>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className={isEmbedded ? "space-y-6 max-w-4xl" : "space-y-6 p-6 max-w-4xl"}>
      {/* Header */}
      {!isEmbedded && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
              <Settings className="w-6 h-6 text-ynr-gold-500" />
              Reselling Programme & Margin Configuration
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Configure partner onboarding thresholds, margin ceilings, hold periods, and shipping label branding.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="flex items-center gap-1.5 w-fit"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
        </div>
      )}

      {/* Settings Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Programme Activation Card */}
        <div className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-base text-foreground">
                Reselling Ecosystem Status
              </h3>
              <p className="text-xs text-muted-foreground">
                Master switch to enable or pause reseller registrations, share links, and commissions.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>
        </div>

        {/* Margin & Pricing Controls */}
        <div className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Margin Limits & Price Protections
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Default Maximum Margin (%)
              </label>
              <Input
                type="number"
                min="0"
                max="100"
                value={defaultMaxMarginPercent}
                onChange={(e) => setDefaultMaxMarginPercent(e.target.value)}
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Upper commission margin cap when creating share links (default: 40%).
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Invoice Mode
              </label>
              <Select
                value={invoiceMode}
                onChange={(e) => setInvoiceMode(e.target.value)}
                className="w-full"
              >
                <option value="FINAL_PRICE">Final Retail Price (Base + Reseller Margin)</option>
                <option value="BASE_PRICE">Base Store Price Only</option>
              </Select>
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Determines the unit rate displayed on customer invoices.
              </span>
            </div>
          </div>

          <div className="pt-2 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
              <input
                type="checkbox"
                checked={priceMayExceedMrp}
                onChange={(e) => setPriceMayExceedMrp(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-primary"
              />
              <span>Allow Reseller Selling Price to exceed Maximum Retail Price (MRP)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
              <input
                type="checkbox"
                checked={couponsAllowed}
                onChange={(e) => setCouponsAllowed(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-primary"
              />
              <span>Allow Store Promotional Coupons on Reselling Checkouts</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
              <input
                type="checkbox"
                checked={senderNameEnabled}
                onChange={(e) => setSenderNameEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-primary"
              />
              <span>Print Reseller Business Name as Sender on Shipping Courier Labels</span>
            </label>
          </div>
        </div>

        {/* Payout & Settlement Rules */}
        <div className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Settlement Schedule & Withdrawal Thresholds
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Margin Hold Period (Days)
              </label>
              <Input
                type="number"
                min="0"
                max="60"
                value={holdDays}
                onChange={(e) => setHoldDays(e.target.value)}
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Days after order delivery before margin is released to withdrawable wallet.
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Minimum Withdrawal Threshold (₹)
              </label>
              <Input
                type="number"
                min="100"
                value={minPayoutRupees}
                onChange={(e) => setMinPayoutRupees(e.target.value)}
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Minimum wallet balance required to request offline bank payout.
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Daily Order Cap per Reseller
              </label>
              <Input
                type="number"
                min="1"
                value={dailyOrderCap}
                onChange={(e) => setDailyOrderCap(e.target.value)}
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Prevents bot flooding by capping daily orders per affiliate account.
              </span>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            {saveMutation.isPending ? 'Saving Settings...' : 'Save Reselling Settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default ResellerSettingsPage;
