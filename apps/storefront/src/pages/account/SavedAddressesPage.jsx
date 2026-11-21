import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Plus,
  Trash2,
  Check,
  Building,
  Phone,
  X,
  Loader2,
  Edit2,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function SavedAddressesPage() {
  const toast = useToast();
  const [addresses, setAddresses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const initialFormState = {
    name: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: false,
  };
  const [formData, setFormData] = useState(initialFormState);

  const loadAddresses = async () => {
    try {
      setIsLoading(true);
      const res = await storefrontService.listAddresses();
      const list = res?.data || res || [];
      setAddresses(Array.isArray(list) ? list : []);
    } catch {
      setAddresses([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setFormData(initialFormState);
    setShowModal(true);
  };

  const handleOpenEditModal = (addr) => {
    setEditingId(addr._id || addr.id);
    setFormData({
      name: addr.name || '',
      phone: addr.phone || '',
      addressLine1: addr.addressLine1 || addr.line1 || '',
      addressLine2: addr.addressLine2 || addr.line2 || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      isDefault: Boolean(addr.isDefault),
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Recipient name is required');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(formData.phone.trim())) {
      toast.error('Valid 10-digit Indian phone number required');
      return;
    }
    if (!formData.addressLine1.trim()) {
      toast.error('Street address is required');
      return;
    }
    if (!/^\d{6}$/.test(formData.pincode.trim())) {
      toast.error('Valid 6-digit postal code required');
      return;
    }
    if (!formData.city.trim() || !formData.state.trim()) {
      toast.error('City and State are required');
      return;
    }

    try {
      setIsSaving(true);
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        line1: formData.addressLine1.trim(),
        line2: formData.addressLine2.trim() || undefined,
        addressLine1: formData.addressLine1.trim(),
        addressLine2: formData.addressLine2.trim() || undefined,
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
        isDefault: Boolean(formData.isDefault),
      };

      if (editingId) {
        if (typeof storefrontService.updateAddress === 'function') {
          await storefrontService.updateAddress(editingId, payload);
          toast.success('Address updated successfully');
        } else {
          await storefrontService.deleteAddress(editingId);
          await storefrontService.createAddress(payload);
          toast.success('Address updated successfully');
        }
      } else {
        await storefrontService.createAddress(payload);
        toast.success('Address added to your address book');
      }

      setShowModal(false);
      setFormData(initialFormState);
      setEditingId(null);
      await loadAddresses();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to save address');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (id) => {
    try {
      setActionId(id);
      await storefrontService.setDefaultAddress(id);
      toast.success('Default delivery destination updated');
      await loadAddresses();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to set default address');
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to remove this delivery address?')) return;
    try {
      setActionId(id);
      await storefrontService.deleteAddress(id);
      toast.success('Address removed from address book');
      await loadAddresses();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to remove address');
    } finally {
      setActionId(null);
    }
  };

  // Filter addresses by search query
  const filteredAddresses = addresses.filter((addr) => {
    const q = activeSearch.trim().toLowerCase();
    if (!q) return true;
    const name = (addr.name || '').toLowerCase();
    const phone = (addr.phone || '').toLowerCase();
    const line1 = (addr.addressLine1 || addr.line1 || '').toLowerCase();
    const line2 = (addr.addressLine2 || addr.line2 || '').toLowerCase();
    const city = (addr.city || '').toLowerCase();
    const state = (addr.state || '').toLowerCase();
    const pincode = (addr.pincode || '').toLowerCase();
    return (
      name.includes(q) ||
      phone.includes(q) ||
      line1.includes(q) ||
      line2.includes(q) ||
      city.includes(q) ||
      state.includes(q) ||
      pincode.includes(q)
    );
  });

  return (
    <div className="space-y-3.5 max-w-5xl">
      {/* Top Header & Search Card (Compact) */}
      <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-2xs p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#9A6700]" />
              <h1 className="font-serif text-base sm:text-lg font-bold text-[#001244]">
                Saved Shipping Addresses
              </h1>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Manage your residential, boutique, and gifting delivery destinations.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-[#001244] hover:bg-[#001b66] text-white text-[11px] font-semibold uppercase tracking-wider transition-colors shadow-2xs shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Add New Address</span>
          </button>
        </div>

        {/* Search Bar & Summary Bar */}
        <div className="mt-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveSearch(searchQuery);
            }}
            className="flex items-center gap-1.5 flex-1 max-w-md"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveSearch(e.target.value);
                }}
                placeholder="Search by name, city, PIN..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded border border-slate-300 bg-white placeholder:text-slate-400 focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveSearch('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 rounded"
                  title="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-[#001244] text-xs font-semibold border border-slate-300 transition-colors shrink-0"
            >
              <Search className="w-3 h-3 text-[#9A6700]" />
              <span>Search</span>
            </button>
          </form>

          {!isLoading && addresses.length > 0 && (
            <div className="text-[11px] text-slate-500 flex items-center gap-2 shrink-0">
              <span>
                {activeSearch ? (
                  <>
                    Found <strong className="text-[#001244] font-semibold">{filteredAddresses.length}</strong> of{' '}
                    {addresses.length}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveSearch('');
                      }}
                      className="ml-1.5 text-[#9A6700] hover:underline font-semibold"
                    >
                      Reset
                    </button>
                  </>
                ) : (
                  <>
                    Total Saved:{' '}
                    <strong className="text-[#001244] font-semibold">{addresses.length}</strong>
                  </>
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-2xs p-8 text-center">
          <Loader2 className="w-6 h-6 text-[#001244] animate-spin mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-700">Loading your address book...</p>
        </div>
      ) : addresses.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-2xs p-6 sm:p-8 text-center max-w-md mx-auto">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700]">
            <MapPin className="w-6 h-6" />
          </div>
          <h2 className="font-serif text-base font-bold text-[#001244] mb-1">
            No Saved Addresses Found
          </h2>
          <p className="text-[11px] text-slate-500 mb-4 leading-relaxed">
            You haven&apos;t saved any delivery addresses yet. Add your primary residential or boutique
            address for seamless checkout.
          </p>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Add Your First Address</span>
          </button>
        </div>
      ) : filteredAddresses.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-2xs p-6 text-center max-w-md mx-auto">
          <Search className="w-7 h-7 text-slate-300 mx-auto mb-2" />
          <h3 className="font-semibold text-xs text-[#001244] mb-1">
            No matching addresses found
          </h3>
          <p className="text-[11px] text-slate-500 mb-3">
            No saved addresses matched &ldquo;{activeSearch}&rdquo;. Try another name, city, or PIN.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSearch('');
            }}
            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300"
          >
            <X className="w-3 h-3" />
            <span>Clear Search</span>
          </button>
        </div>
      ) : (
        /* Reduced Width & Compact Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredAddresses.map((addr) => {
            const addrId = addr._id || addr.id;
            const isDefault = Boolean(addr.isDefault);
            const isOperating = actionId === addrId;

            return (
              <div
                key={addrId}
                className={`bg-white rounded-lg border transition-all p-3 sm:p-3.5 flex flex-col justify-between ${
                  isDefault
                    ? 'border-[#001244] ring-1 ring-[#001244] bg-[#FAF7F2]/40 shadow-xs'
                    : 'border-[#E2E6EE] hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div>
                  {/* Top Row: Name + Default Badge + Action Icons */}
                  <div className="flex items-center justify-between gap-1.5 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-xs sm:text-sm text-[#001244] truncate">
                        {addr.name}
                      </span>
                      {isDefault && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider bg-[#001244] text-[#D4AF37] shrink-0">
                          <Check className="w-2.5 h-2.5" />
                          DEFAULT
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(addr)}
                        className="p-1 text-slate-400 hover:text-[#001244] hover:bg-slate-100 rounded transition-colors"
                        title="Edit address"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(addrId)}
                        disabled={isOperating}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors disabled:opacity-50"
                        title="Remove address"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Compact Address Body */}
                  <div className="text-[11px] sm:text-xs text-slate-600 leading-snug space-y-0.5 mb-2.5">
                    <p className="font-medium text-slate-800 truncate">
                      {addr.addressLine1 || addr.line1}
                    </p>
                    {(addr.addressLine2 || addr.line2) && (
                      <p className="text-slate-500 truncate">
                        {addr.addressLine2 || addr.line2}
                      </p>
                    )}
                    <p className="text-slate-700">
                      {addr.city}, {addr.state} —{' '}
                      <span className="font-mono font-semibold text-[#001244]">{addr.pincode}</span>
                    </p>
                  </div>
                </div>

                {/* Bottom Row: Phone + Primary Status / Make Default */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] gap-2">
                  <span className="text-slate-500 flex items-center gap-1 font-mono text-[11px] truncate">
                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                    +91 {addr.phone}
                  </span>

                  {isDefault ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Primary
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addrId)}
                      disabled={isOperating}
                      className="text-[11px] font-semibold text-[#001244] hover:text-[#9A6700] hover:underline transition-colors disabled:opacity-50 shrink-0"
                    >
                      {isOperating ? 'Setting...' : 'Make Default'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Address Modal Dialog (Compact) */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 max-w-md w-full p-4 sm:p-5 my-6 relative animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2.5 mb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <Building className="w-4 h-4 text-[#9A6700]" />
                <h3 className="font-serif text-sm sm:text-base font-bold text-[#001244]">
                  {editingId ? 'Edit Delivery Address' : 'Add New Shipping Address'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="saved-addr-name"
                    className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                  >
                    Recipient Full Name *
                  </label>
                  <input
                    id="saved-addr-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Vikram Mehta"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="saved-addr-phone"
                    className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                  >
                    Contact Mobile (10 digits) *
                  </label>
                  <input
                    id="saved-addr-phone"
                    type="tel"
                    required
                    maxLength={10}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="saved-addr-line1"
                  className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Flat, House no., Building, Street *
                </label>
                <input
                  id="saved-addr-line1"
                  type="text"
                  required
                  value={formData.addressLine1}
                  onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                  placeholder="Flat 4B, Gulmohar Court, Linking Road"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div>
                <label
                  htmlFor="saved-addr-line2"
                  className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Area, Colony, Sector, Landmark (Optional)
                </label>
                <input
                  id="saved-addr-line2"
                  type="text"
                  value={formData.addressLine2}
                  onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                  placeholder="Near National Park Gate"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="saved-addr-pin"
                    className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                  >
                    Pincode *
                  </label>
                  <input
                    id="saved-addr-pin"
                    type="text"
                    required
                    maxLength={6}
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    placeholder="400050"
                    className="w-full px-2 py-1.5 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="saved-addr-city"
                    className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                  >
                    City *
                  </label>
                  <input
                    id="saved-addr-city"
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Mumbai"
                    className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="saved-addr-state"
                    className="block text-[10px] font-semibold text-slate-700 uppercase tracking-wider mb-1"
                  >
                    State *
                  </label>
                  <input
                    id="saved-addr-state"
                    type="text"
                    required
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="Maharashtra"
                    className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 select-none">
                  <input
                    type="checkbox"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                    className="rounded border-slate-300 text-[#001244] focus:ring-[#001244]"
                  />
                  <span>Set as primary default delivery destination</span>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 text-xs font-semibold rounded bg-[#001244] text-white hover:bg-[#001b66] transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSaving && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{isSaving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SavedAddressesPage;
