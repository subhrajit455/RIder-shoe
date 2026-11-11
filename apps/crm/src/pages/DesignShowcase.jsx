import React, { useState } from 'react';
import {
  Button,
  Input,
  Select,
  Badge,
  Checkbox,
  Radio,
  Switch,
  Tabs,
  Tooltip,
  Modal,
  Drawer,
  CardSkeleton,
  EmptyState,
  DataTable,
  useToast,
  formatPaise,
  formatISTDate,
} from '@younora/shared-ui';
import {
  Search,
  Mail,
  ShieldCheck,
  ArrowRight,
  Filter,
  Plus,
  Trash2,
  Package,
  Layers,
  CheckCircle2,
} from 'lucide-react';

export function DesignShowcase() {
  const { addToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [switchVal, setSwitchVal] = useState(true);
  const [checkboxVal, setCheckboxVal] = useState(true);
  const [radioVal, setRadioVal] = useState('express');

  // Sample data table items strictly adhering to Rule 7 (Integer paise)
  const sampleProducts = [
    {
      id: 'prod-001',
      title: 'Varanasi Katan Silk Royal Saree',
      sku: 'YN-SR-001-RED',
      category: 'Sarees',
      pricePaise: 2499900, // ₹24,999.00
      stock: 14,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prod-002',
      title: 'Heritage Chanderi Zari Anarkali',
      sku: 'YN-AK-002-GLD',
      category: 'Anarkalis',
      pricePaise: 1850000, // ₹18,500.00
      stock: 4,
      status: 'LOW_STOCK',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'prod-003',
      title: 'Gulmarg Velvet Embroidered Shawl',
      sku: 'YN-SH-003-BLK',
      category: 'Shawls',
      pricePaise: 3200000, // ₹32,000.00
      stock: 0,
      status: 'OUT_OF_STOCK',
      createdAt: new Date(Date.now() - 172800000).toISOString(),
    },
  ];

  const columns = [
    {
      header: 'Product Details',
      accessor: 'title',
      render: (title, row) => (
        <div>
          <p className="font-semibold text-sm text-[#001244]">{title}</p>
          <p className="text-xs text-slate-500 font-mono mt-0.5">{row.sku}</p>
        </div>
      ),
    },
    {
      header: 'Category',
      accessor: 'category',
      render: cat => <span className="text-xs uppercase tracking-wider text-slate-600 font-medium">{cat}</span>,
    },
    {
      header: 'Price (Paise → INR)',
      accessor: 'pricePaise',
      align: 'right',
      render: paise => (
        <span className="font-semibold text-sm tabular-nums text-[#001244]">
          {formatPaise(paise)}
        </span>
      ),
    },
    {
      header: 'Stock Parity',
      accessor: 'stock',
      align: 'center',
      render: stock => (
        <span className="font-medium text-xs text-slate-700 bg-slate-100 px-2 py-0.5 rounded-sm">
          {stock} units
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      align: 'center',
      render: status => {
        const variants = {
          ACTIVE: 'success',
          LOW_STOCK: 'warning',
          OUT_OF_STOCK: 'danger',
        };
        return <Badge variant={variants[status] || 'neutral'}>{status.replace(/_/g, ' ')}</Badge>;
      },
    },
    {
      header: 'Batch Lineage (IST)',
      accessor: 'createdAt',
      render: date => <span className="text-xs text-slate-500">{formatISTDate(date)}</span>,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Top Luxury Announcement Bar */}
      <div className="bg-[#000D2E] text-white py-2 px-6 text-xs flex items-center justify-between border-b border-[#071B4C]">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
          <span className="tracking-[0.1em] text-slate-300 uppercase">Younora Executive Portal</span>
        </div>
        <div className="text-slate-400 font-mono text-[11px]">
          Timezone: Asia/Kolkata (IST) &bull; Currency: Integer Paise
        </div>
      </div>

      {/* Main Header with Official Logo */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img
              src="/logo.png"
              alt="Younora Logo"
              className="h-12 w-12 object-contain rounded-full shadow-xs border border-slate-200"
            />
            <div>
              <h1 className="text-xl font-serif font-bold text-[#001244] tracking-wide">
                YOUNORA
              </h1>
              <p className="text-[11px] uppercase tracking-[0.15em] text-[#B27D31] font-semibold">
                Haute Couture Administrative Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Tooltip content="Inventory parity verified">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-emerald-50 text-emerald-800 text-xs font-medium border border-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                FIFO Parity 100%
              </span>
            </Tooltip>
            <Button
              variant="dark"
              size="sm"
              leftIcon={ShieldCheck}
              onClick={() =>
                addToast({
                  type: 'info',
                  title: 'Security Active',
                  message: 'RBAC Authorization and refresh mutex operational.',
                })
              }
            >
              Audited Shell
            </Button>
          </div>
        </div>
      </header>

      {/* Sub-header Navigation Tabs */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <Tabs
            tabs={[
              { id: 'overview', label: 'Design Tokens & UI' },
              { id: 'components', label: 'Inputs & Controls' },
              { id: 'table', label: 'Inventory & Rule 7' },
              { id: 'feedback', label: 'Dialogs & Skeletons' },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
          />
        </div>
      </div>

      {/* Body Container */}
      <main className="max-w-7xl mx-auto px-6 py-10 space-y-12">
        {/* SECTION 1: COLOR PALETTE DERIVED FROM LOGO */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="mb-6">
            <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
              1. Brand Color Palette (Derived Directly from Official Logo)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Extracted directly from the Younora logo emblem. Imperial Midnight Navy establishes authority and contrast; Royal Polished Gold provides focal luxury accents.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            <div className="p-4 rounded-sm bg-[#000D2E] text-white shadow-xs">
              <p className="text-xs font-mono font-semibold">#000D2E</p>
              <p className="text-xs text-slate-400 mt-1">Navy 950</p>
            </div>
            <div className="p-4 rounded-sm bg-[#001244] text-white shadow-xs">
              <p className="text-xs font-mono font-semibold">#001244</p>
              <p className="text-xs text-[#D4AF37] mt-1 font-semibold">Brand Navy</p>
            </div>
            <div className="p-4 rounded-sm bg-[#071B4C] text-white shadow-xs">
              <p className="text-xs font-mono font-semibold">#071B4C</p>
              <p className="text-xs text-slate-300 mt-1">Navy 800</p>
            </div>
            <div className="p-4 rounded-sm bg-[#D4AF37] text-[#001244] shadow-xs font-semibold">
              <p className="text-xs font-mono">#D4AF37</p>
              <p className="text-xs mt-1">Royal Gold</p>
            </div>
            <div className="p-4 rounded-sm bg-[#B27D31] text-white shadow-xs font-semibold">
              <p className="text-xs font-mono">#B27D31</p>
              <p className="text-xs mt-1">Gold 600</p>
            </div>
            <div className="p-4 rounded-sm bg-[#F8FAFC] border border-slate-200 text-[#001244] shadow-xs">
              <p className="text-xs font-mono font-semibold">#F8FAFC</p>
              <p className="text-xs text-slate-500 mt-1">Porcelain Canvas</p>
            </div>
          </div>
        </section>

        {/* SECTION 2: LUXURY BUTTONS */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="mb-6">
            <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
              2. Tailored Action Buttons (No AI Tropes)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Purpose-built action controls with refined 2px radius and high contrast. Zero generic AI sparkle icons.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Button variant="primary" leftIcon={Plus}>
              Create Order
            </Button>
            <Button variant="secondary" leftIcon={Filter}>
              Filter Batches
            </Button>
            <Button variant="dark" leftIcon={Layers}>
              Audit Ledger
            </Button>
            <Button variant="ghost" rightIcon={ArrowRight}>
              Export Reports
            </Button>
            <Button variant="danger" leftIcon={Trash2}>
              Deactivate Staff
            </Button>
            <Button variant="primary" isLoading>
              Syncing Inventory
            </Button>
          </div>
        </section>

        {/* SECTION 3: FORM CONTROLS & SELECTION */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="mb-6">
            <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
              3. Professional Inputs, Controls & Form Primitives
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Structured form elements adhering to WCAG AA guidelines with integrated Zod validation states.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <Input
              label="Product Title"
              placeholder="e.g. Zari Embroidered Silk Lehenga"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              helperText="Enter official catalog collection title"
            />
            <Input
              label="Search Catalog"
              placeholder="Filter by SKU or Batch #..."
              leftIcon={Search}
            />
            <Input
              label="Staff Email"
              type="email"
              placeholder="staff@younora.com"
              leftIcon={Mail}
              error={inputError || undefined}
              onBlur={e => {
                if (!e.target.value.includes('@')) {
                  setInputError('Please enter a valid business email');
                } else {
                  setInputError('');
                }
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-slate-100">
            <Select
              label="Audience Hierarchy"
              placeholder="Select Target Audience"
              options={[
                { value: 'women', label: 'Women Haute Couture' },
                { value: 'men', label: 'Men Bespoke Sherwanis' },
                { value: 'bridal', label: 'Bridal Heritage Collection' },
              ]}
            />
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] block">
                Toggles & Selection
              </span>
              <Checkbox
                label="Enable Reselling for Variant"
                description="Allows registered resellers to share with customized margin."
                checked={checkboxVal}
                onChange={e => setCheckboxVal(e.target.checked)}
              />
            </div>
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244] block">
                Fulfilment Mode
              </span>
              <Radio
                name="fulfilment"
                label="Bigship Express Courier"
                description="Automated label dispatch and AWB sync"
                checked={radioVal === 'express'}
                onChange={() => setRadioVal('express')}
              />
              <Switch
                label="COD Payment Active"
                description="Customer can pay upon delivery"
                checked={switchVal}
                onChange={setSwitchVal}
              />
            </div>
          </div>
        </section>

        {/* SECTION 4: BADGES & STATUS PILLS */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="mb-6">
            <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
              4. Executive Status Badges
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              High-contrast status indicators for order lifecycles and batch audit tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="navy">Super Admin</Badge>
            <Badge variant="gold">VIP Approved</Badge>
            <Badge variant="success">Dispatched</Badge>
            <Badge variant="warning">FIFO Hold</Badge>
            <Badge variant="danger">Restocked / Damaged</Badge>
            <Badge variant="neutral">Draft Record</Badge>
          </div>
        </section>

        {/* SECTION 5: DATA TABLE (RULE 7 CONSUMER) */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
                5. Inventory Ledger & Batch Parity (Rule 7 Integer Paise)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Monetary calculations strictly adhere to integer paise (`formatPaise`).
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={Plus}
              onClick={() =>
                addToast({
                  type: 'info',
                  title: 'Receive Stock',
                  message: 'Batch intake wizard initialized.',
                })
              }
            >
              Receive Stock
            </Button>
          </div>

          <DataTable
            columns={columns}
            data={sampleProducts}
            pagination={{
              page: 1,
              limit: 20,
              total: 3,
              onPageChange: p => console.log('Page change:', p),
            }}
          />
        </section>

        {/* SECTION 6: TOAST & MODAL INTERACTIONS */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="mb-6">
            <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
              6. Executive Dialogs & Feedback
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Accessible modals and slide-over drawers with smooth transitions and backdrop blur.
            </p>
          </div>

          <div className="flex flex-wrap gap-4">
            <Button variant="secondary" onClick={() => setIsModalOpen(true)}>
              Open Confirmation Modal
            </Button>
            <Button variant="secondary" onClick={() => setIsDrawerOpen(true)}>
              Open Filter Drawer
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                addToast({
                  type: 'success',
                  title: 'Order Allocated',
                  message: 'Batch YN-2026-B001 allocated via FIFO session.',
                })
              }
            >
              Trigger Success Toast
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                addToast({
                  type: 'error',
                  title: 'Parity Exception',
                  message: 'Insufficient batch units for requested variant.',
                })
              }
            >
              Trigger Error Toast
            </Button>
          </div>
        </section>

        {/* SECTION 7: SKELETONS & EMPTY STATES */}
        <section className="bg-white p-8 rounded-sm border border-slate-200 shadow-xs">
          <div className="mb-6">
            <h2 className="text-lg font-serif font-bold text-[#001244] tracking-wide">
              7. Loading Skeletons & Standardized Empty States
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <p className="text-xs uppercase tracking-[0.1em] text-slate-500 font-semibold mb-3">
                Card Shimmer Loading Placeholder
              </p>
              <CardSkeleton />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.1em] text-slate-500 font-semibold mb-3">
                Editorial Empty State
              </p>
              <EmptyState
                icon={Package}
                title="No Return Records Pending"
                description="There are currently no customer returns pending manual batch restocking."
                action={
                  <Button variant="secondary" size="sm">
                    Refresh Ledger
                  </Button>
                }
              />
            </div>
          </div>
        </section>
      </main>

      {/* Confirmation Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Confirm Restock to Batch"
        description="Verify original batch lineage before returning units to inventory."
      >
        <p className="text-sm text-slate-600 mb-6">
          Are you sure you want to restock <strong>2 units</strong> to batch{' '}
          <span className="font-mono bg-slate-100 text-[#001244] px-1.5 py-0.5 rounded-sm font-semibold">
            YN-2026-B001
          </span>
          ? This will atomically update variant stock inside a Mongoose transaction session.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setIsModalOpen(false);
              addToast({
                type: 'success',
                title: 'Restocked',
                message: 'Units restored to batch YN-2026-B001.',
              });
            }}
          >
            Confirm Restock
          </Button>
        </div>
      </Modal>

      {/* Slide-over Drawer */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Filter Inventory Ledger"
        description="Filter catalog by luxury attributes and batch thresholds"
      >
        <div className="space-y-4">
          <Input label="Fabric Attribute" placeholder="e.g. Pure Mulberry Silk, Zari" />
          <Select
            label="Stock Condition"
            options={[
              { value: 'all', label: 'All Batches' },
              { value: 'low', label: 'Below Low Stock Threshold' },
            ]}
          />
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setIsDrawerOpen(false)}>
              Reset
            </Button>
            <Button variant="primary" size="sm" onClick={() => setIsDrawerOpen(false)}>
              Apply Filters
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
