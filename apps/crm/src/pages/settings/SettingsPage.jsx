import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { settingsService } from '../../services/settings.service';
import {
  Settings,
  Building,
  CreditCard,
  Truck,
  RotateCcw,
  Star,
  FileText,
  Save,
  RefreshCw,
  CheckCircle2,
  MapPin,
  ExternalLink,
} from 'lucide-react';

export function SettingsPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('store'); // 'store' | 'payments' | 'shipping' | 'returns' | 'reviews' | 'invoice'

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['adminFullSettings'],
    queryFn: () => settingsService.getSettings(),
  });

  const settings = data?.data || {};

  // Form State
  // 1. Store
  const [storeName, setStoreName] = useState('');
  const [storeEmail, setStoreEmail] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [stateCode, setStateCode] = useState('07');

  // 2. Payments
  const [onlineEnabled, setOnlineEnabled] = useState(true);
  const [codEnabled, setCodEnabled] = useState(true);
  const [codAdvanceRequired, setCodAdvanceRequired] = useState(true);
  const [codMinRupees, setCodMinRupees] = useState('');
  const [codMaxRupees, setCodMaxRupees] = useState('');
  const [codFeeRupees, setCodFeeRupees] = useState('');
  const [prepaidDiscountEnabled, setPrepaidDiscountEnabled] = useState(false);
  const [prepaidDiscountPercent, setPrepaidDiscountPercent] = useState(0);

  // 3. Shipping
  const [freeShippingAboveRupees, setFreeShippingAboveRupees] = useState('');
  const [flatFeeRupees, setFlatFeeRupees] = useState('');

  // 4. Returns
  const [policyText, setPolicyText] = useState('');
  const [windowDays, setWindowDays] = useState(7);

  // 5. Reviews
  const [moderationMode, setModerationMode] = useState('HOLD');

  // 6. Invoice
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [resellingPrefix, setResellingPrefix] = useState('RINV');
  const [termsText, setTermsText] = useState('');
  const [footerNote, setFooterNote] = useState('');

  useEffect(() => {
    if (settings) {
      // Store
      if (settings.store) {
        setStoreName(settings.store.name || '');
        setStoreEmail(settings.store.email || '');
        setStorePhone(settings.store.phone || '');
        setGstin(settings.store.gstin || '');
        setStateCode(settings.store.stateCode || '07');
      }
      // Payments
      if (settings.payments) {
        setOnlineEnabled(Boolean(settings.payments.onlineEnabled));
        setCodEnabled(Boolean(settings.payments.codEnabled));
        setCodAdvanceRequired(settings.payments.codAdvanceRequired !== false);
        setCodMinRupees(settings.payments.codMinOrder ? Math.round(settings.payments.codMinOrder / 100) : '');
        setCodMaxRupees(settings.payments.codMaxOrder ? Math.round(settings.payments.codMaxOrder / 100) : '');
        setCodFeeRupees(settings.payments.codFee ? Math.round(settings.payments.codFee / 100) : '');
        setPrepaidDiscountEnabled(Boolean(settings.payments.prepaidDiscount?.enabled));
        setPrepaidDiscountPercent(settings.payments.prepaidDiscount?.percent || 0);
      }
      // Shipping
      if (settings.shipping) {
        setFreeShippingAboveRupees(
          settings.shipping.freeShippingAbove ? Math.round(settings.shipping.freeShippingAbove / 100) : ''
        );
        setFlatFeeRupees(settings.shipping.flatFee ? Math.round(settings.shipping.flatFee / 100) : '');
      }
      // Returns
      if (settings.returns) {
        setPolicyText(settings.returns.policyText || '');
        setWindowDays(settings.returns.windowDays ?? 7);
      }
      // Reviews
      if (settings.reviews) {
        setModerationMode(settings.reviews.moderationMode || 'HOLD');
      }
      // Invoice
      if (settings.invoice) {
        setInvoicePrefix(settings.invoice.prefix || 'INV');
        setResellingPrefix(settings.invoice.resellingPrefix || 'RINV');
        setTermsText(settings.invoice.termsText || '');
        setFooterNote(settings.invoice.footerNote || '');
      }
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: ({ section, payload }) => settingsService.updateSection(section, payload),
    onSuccess: (_, variables) => {
      addToast({
        title: 'Settings Saved',
        description: `Section ${variables.section} successfully updated.`,
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminFullSettings']);
    },
    onError: (err) => {
      addToast({
        title: 'Save Failed',
        description: err?.response?.data?.message || err?.message || 'Could not update settings.',
        variant: 'destructive',
      });
    },
  });

  const handleSaveStore = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      section: 'store',
      payload: {
        name: storeName.trim(),
        email: storeEmail.trim(),
        phone: storePhone.trim(),
        gstin: gstin.trim().toUpperCase(),
        stateCode: stateCode.trim(),
      },
    });
  };

  const handleSavePayments = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      section: 'payments',
      payload: {
        onlineEnabled,
        codEnabled,
        codAdvanceRequired,
        codMinOrder: codMinRupees ? Math.round(Number(codMinRupees) * 100) : null,
        codMaxOrder: codMaxRupees ? Math.round(Number(codMaxRupees) * 100) : null,
        codFee: codFeeRupees ? Math.round(Number(codFeeRupees) * 100) : 0,
        prepaidDiscount: {
          enabled: prepaidDiscountEnabled,
          percent: Number(prepaidDiscountPercent) || 0,
        },
      },
    });
  };

  const handleSaveShipping = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      section: 'shipping',
      payload: {
        freeShippingAbove: freeShippingAboveRupees
          ? Math.round(Number(freeShippingAboveRupees) * 100)
          : null,
        flatFee: flatFeeRupees ? Math.round(Number(flatFeeRupees) * 100) : 0,
      },
    });
  };

  const handleSaveReturns = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      section: 'returns',
      payload: {
        policyText: policyText.trim(),
        windowDays: Number(windowDays),
      },
    });
  };

  const handleSaveReviews = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      section: 'reviews',
      payload: {
        moderationMode,
      },
    });
  };

  const handleSaveInvoice = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      section: 'invoice',
      payload: {
        prefix: invoicePrefix.trim().toUpperCase(),
        resellingPrefix: resellingPrefix.trim().toUpperCase(),
        termsText: termsText.trim(),
        footerNote: footerNote.trim(),
      },
    });
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-foreground flex items-center gap-2">
            <Settings className="w-6 h-6 text-ynr-gold-500" />
            Platform & Commerce Configuration
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure store metadata, GST legal identifiers, payment modes, shipping fees, and tax invoice terms.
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

      {/* Tabs */}
      <div className="flex border-b border-border/60 gap-4 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab('store')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'store'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Building className="w-4 h-4" />
          Store Profile & GST
        </button>

        <button
          onClick={() => setActiveTab('payments')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'payments'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Payments & COD
        </button>

        <button
          onClick={() => setActiveTab('shipping')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'shipping'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Truck className="w-4 h-4" />
          Shipping Rates
        </button>

        <button
          onClick={() => setActiveTab('returns')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'returns'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          Return Policy
        </button>

        <button
          onClick={() => setActiveTab('reviews')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'reviews'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Star className="w-4 h-4" />
          Reviews Moderation
        </button>

        <button
          onClick={() => setActiveTab('invoice')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'invoice'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileText className="w-4 h-4" />
          Invoicing & Legal
        </button>
      </div>

      {/* Tab 1: Store & GST */}
      {activeTab === 'store' && (
        <form onSubmit={handleSaveStore} className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Store Profile & Tax Identifiers
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Store Name *
              </label>
              <Input
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Concierge Support Email *
              </label>
              <Input
                type="email"
                value={storeEmail}
                onChange={(e) => setStoreEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Support Phone *
              </label>
              <Input
                value={storePhone}
                onChange={(e) => setStorePhone(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                GSTIN (Tax Identification) *
              </label>
              <Input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Origin State Code (e.g. 07 for Delhi) *
              </label>
              <Input
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button type="submit" disabled={updateMutation.isPending} className="flex items-center gap-1.5">
              <Save className="w-4 h-4" />
              Save Store Profile
            </Button>
          </div>
        </form>
      )}

      {/* Tab 2: Payments & COD */}
      {activeTab === 'payments' && (
        <form onSubmit={handleSavePayments} className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-6">
          <div className="border-b border-border/40 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-serif font-bold text-base text-foreground">
                Payment Gateways & Cash On Delivery Controls
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Manage online Razorpay checkout, Green Tree COD switches, and partial advance deposit requirements.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${codEnabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {codEnabled ? 'COD: ENABLED' : 'COD: DISABLED'}
              </span>
            </div>
          </div>

          {/* Green Tree COD Master Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card 1: Master COD Toggle */}
            <div className={`p-4 rounded-xl border transition-all ${codEnabled ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CreditCard className={`w-4 h-4 ${codEnabled ? 'text-emerald-700' : 'text-slate-500'}`} />
                    <span className="text-xs font-bold font-serif text-foreground uppercase tracking-wide">
                      Cash On Delivery (COD) Master Switch
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Allow customers across serviceable Indian PIN codes to select Cash on Delivery during checkout.
                  </p>
                </div>
                <input
                  type="checkbox"
                  id="codMasterToggle"
                  checked={codEnabled}
                  onChange={(e) => setCodEnabled(e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
              </div>
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Storefront Status:</span>
                <span className={codEnabled ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                  {codEnabled ? 'Active on Checkout' : 'Turned Off (Prepaid Only)'}
                </span>
              </div>
            </div>

            {/* Card 2: Green Tree Partial Advance Requirement */}
            <div className={`p-4 rounded-xl border transition-all ${!codEnabled ? 'opacity-50 pointer-events-none bg-slate-50 border-slate-200' : codAdvanceRequired ? 'bg-amber-50/50 border-amber-200' : 'bg-sky-50/40 border-sky-200'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <RotateCcw className={`w-4 h-4 ${codAdvanceRequired ? 'text-amber-700' : 'text-sky-700'}`} />
                    <span className="text-xs font-bold font-serif text-foreground uppercase tracking-wide">
                      COD Partial Advance Deposit (20/50/80%)
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {codAdvanceRequired
                      ? 'Customers pay a partial advance deposit (20%, 50%, or 80%) online via Razorpay. Balance collected at doorstep.'
                      : 'Zero advance required. Customers pay 100% in cash to the courier upon delivery (pure COD).'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  id="codAdvanceToggle"
                  checked={codAdvanceRequired}
                  onChange={(e) => setCodAdvanceRequired(e.target.checked)}
                  disabled={!codEnabled}
                  className="w-5 h-5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
              </div>
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Advance Policy:</span>
                <span className={codAdvanceRequired ? 'text-amber-800 font-bold' : 'text-sky-800 font-bold'}>
                  {codAdvanceRequired ? 'Partial Advance Required' : '100% Cash On Delivery (Zero Advance)'}
                </span>
              </div>
            </div>
          </div>

          {/* Gateway & Rules Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/40">
            <div className="flex items-center gap-2 pt-2 md:col-span-2">
              <input
                type="checkbox"
                id="onlineToggle"
                checked={onlineEnabled}
                onChange={(e) => setOnlineEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-primary cursor-pointer"
              />
              <label htmlFor="onlineToggle" className="text-xs text-foreground font-semibold cursor-pointer">
                Enable Online Prepaid Payments (Razorpay Gateway: UPI, Cards, NetBanking)
              </label>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Minimum Order for COD (₹)
              </label>
              <Input
                type="number"
                placeholder="No min if blank (e.g. 1000)"
                value={codMinRupees}
                onChange={(e) => setCodMinRupees(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Maximum Order for COD (₹)
              </label>
              <Input
                type="number"
                placeholder="e.g. 50000"
                value={codMaxRupees}
                onChange={(e) => setCodMaxRupees(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                COD Handling Surcharge (₹)
              </label>
              <Input
                type="number"
                placeholder="0 if free"
                value={codFeeRupees}
                onChange={(e) => setCodFeeRupees(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Prepaid Discount Incentive (%)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="prepaidDiscToggle"
                  checked={prepaidDiscountEnabled}
                  onChange={(e) => setPrepaidDiscountEnabled(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-primary cursor-pointer"
                />
                <Input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="e.g. 5"
                  value={prepaidDiscountPercent}
                  onChange={(e) => setPrepaidDiscountPercent(e.target.value)}
                  disabled={!prepaidDiscountEnabled}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button type="submit" disabled={updateMutation.isPending} className="flex items-center gap-1.5">
              <Save className="w-4 h-4" />
              Save Payment Settings
            </Button>
          </div>
        </form>
      )}

      {/* Tab 3: Shipping Rates */}
      {activeTab === 'shipping' && (
        <form onSubmit={handleSaveShipping} className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Logistics & Freight Configuration
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Complimentary Free Shipping Threshold (₹)
              </label>
              <Input
                type="number"
                placeholder="e.g. 5000"
                value={freeShippingAboveRupees}
                onChange={(e) => setFreeShippingAboveRupees(e.target.value)}
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Orders with subtotal exceeding this amount receive free delivery.
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Flat Standard Delivery Fee (₹)
              </label>
              <Input
                type="number"
                placeholder="e.g. 150"
                value={flatFeeRupees}
                onChange={(e) => setFlatFeeRupees(e.target.value)}
              />
              <span className="text-[11px] text-muted-foreground mt-0.5 block">
                Applied to orders below the free delivery cutoff.
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button type="submit" disabled={updateMutation.isPending} className="flex items-center gap-1.5">
              <Save className="w-4 h-4" />
              Save Shipping Rates
            </Button>
          </div>

          {/* Pincode Rates Link Card */}
          <div className="mt-4 pt-4 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20 p-4 rounded-lg">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-ynr-gold-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-xs text-foreground block">
                  Pincode-Specific Shipping Overrides (Green Tree Parity §2.3)
                </span>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Configure custom delivery fees for specific 6-digit postal codes (remote zones, express zones).
                </p>
              </div>
            </div>
            <Link
              to="/shipping/pincode-rates"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors shrink-0"
            >
              <span>Manage Pincode Rates</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </form>
      )}

      {/* Tab 4: Return Policy */}
      {activeTab === 'returns' && (
        <form onSubmit={handleSaveReturns} className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Returns, Exchanges & Restocking Policy
          </h3>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Return Eligibility Window (Days)
              </label>
              <Input
                type="number"
                min="0"
                max="30"
                value={windowDays}
                onChange={(e) => setWindowDays(e.target.value)}
                className="w-44"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Customer-Facing Policy Text
              </label>
              <textarea
                rows={4}
                value={policyText}
                onChange={(e) => setPolicyText(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button type="submit" disabled={updateMutation.isPending} className="flex items-center gap-1.5">
              <Save className="w-4 h-4" />
              Save Return Policy
            </Button>
          </div>
        </form>
      )}

      {/* Tab 5: Reviews */}
      {activeTab === 'reviews' && (
        <form onSubmit={handleSaveReviews} className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Product Reviews Moderation Mode
          </h3>

          <div className="space-y-4 max-w-md">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Approval Policy
              </label>
              <Select
                value={moderationMode}
                onChange={(e) => setModerationMode(e.target.value)}
                className="w-full"
              >
                <option value="HOLD">Hold All Reviews for Staff Moderation (Recommended)</option>
                <option value="AUTO">Auto-Approve 4 & 5 Star Reviews Immediately</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button type="submit" disabled={updateMutation.isPending} className="flex items-center gap-1.5">
              <Save className="w-4 h-4" />
              Save Review Policy
            </Button>
          </div>
        </form>
      )}

      {/* Tab 6: Invoicing */}
      {activeTab === 'invoice' && (
        <form onSubmit={handleSaveInvoice} className="bg-card border border-border/60 rounded-xl p-5 shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-foreground border-b border-border/40 pb-2">
            Official Tax Invoices & Legal Terms
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Standard Invoice Prefix
              </label>
              <Input
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Reselling Invoice Prefix
              </label>
              <Input
                value={resellingPrefix}
                onChange={(e) => setResellingPrefix(e.target.value)}
              />
            </div>

            <div className="col-span-full">
              <label className="text-xs font-semibold text-foreground block mb-1">
                Invoice Terms & Conditions
              </label>
              <textarea
                rows={3}
                value={termsText}
                onChange={(e) => setTermsText(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="col-span-full">
              <label className="text-xs font-semibold text-foreground block mb-1">
                Footer Note
              </label>
              <Input
                value={footerNote}
                onChange={(e) => setFooterNote(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button type="submit" disabled={updateMutation.isPending} className="flex items-center gap-1.5">
              <Save className="w-4 h-4" />
              Save Invoice Settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default SettingsPage;
