import React, { useState, useEffect } from 'react';
import {
  User,
  MapPin,
  Lock,
  Plus,
  Trash2,
  Check,
  CheckCircle2,
  Building,
  Phone,
  X,
  Loader2,
} from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function AccountProfilePage() {
  const { customer, refreshProfile } = useCustomerAuth();
  const toast = useToast();

  // Profile Form State
  const [profileData, setProfileData] = useState({
    name: customer?.name || '',
    gender: customer?.gender || '',
    dob: customer?.dob ? customer.dob.split('T')[0] : '',
  });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Password Form State
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Address State
  const [addresses, setAddresses] = useState([]);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(true);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [addressFormData, setAddressFormData] = useState({
    name: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: false,
  });
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  useEffect(() => {
    if (customer) {
      setProfileData({
        name: customer.name || '',
        gender: customer.gender || '',
        dob: customer.dob ? customer.dob.split('T')[0] : '',
      });
    }
  }, [customer]);

  const loadAddresses = async () => {
    try {
      setIsLoadingAddresses(true);
      const res = await storefrontService.listAddresses();
      const list = res?.data || res || [];
      setAddresses(Array.isArray(list) ? list : []);
    } catch {
      setAddresses([]);
    } finally {
      setIsLoadingAddresses(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  // Update Profile Submit
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!profileData.name.trim()) {
      toast.error('Name cannot be empty');
      return;
    }

    try {
      setIsUpdatingProfile(true);
      const payload = {
        name: profileData.name.trim(),
        gender: profileData.gender || undefined,
        dob: profileData.dob || undefined,
      };
      await storefrontService.updateCustomerProfile(payload);
      await refreshProfile();
      toast.success('Profile details updated successfully');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update profile');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Change Password Submit
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!passwordData.currentPassword) {
      toast.error('Current password is required');
      return;
    }
    if (passwordData.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    try {
      setIsChangingPassword(true);
      await storefrontService.changeCustomerPassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      toast.success('Password changed successfully');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to change password');
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Save Address Submit
  const handleAddressSubmit = async (e) => {
    e.preventDefault();
    if (!addressFormData.name.trim()) {
      toast.error('Recipient name is required');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(addressFormData.phone.trim())) {
      toast.error('Valid 10-digit Indian phone number required');
      return;
    }
    if (!addressFormData.addressLine1.trim()) {
      toast.error('Street address is required');
      return;
    }
    if (!/^\d{6}$/.test(addressFormData.pincode.trim())) {
      toast.error('Valid 6-digit postal code required');
      return;
    }
    if (!addressFormData.city.trim() || !addressFormData.state.trim()) {
      toast.error('City and State are required');
      return;
    }

    try {
      setIsSavingAddress(true);
      await storefrontService.createAddress({
        name: addressFormData.name.trim(),
        phone: addressFormData.phone.trim(),
        line1: addressFormData.addressLine1.trim(),
        line2: addressFormData.addressLine2.trim() || undefined,
        addressLine1: addressFormData.addressLine1.trim(),
        addressLine2: addressFormData.addressLine2.trim() || undefined,
        city: addressFormData.city.trim(),
        state: addressFormData.state.trim(),
        pincode: addressFormData.pincode.trim(),
        isDefault: Boolean(addressFormData.isDefault),
      });
      toast.success('Address added to your address book');
      setShowAddressModal(false);
      setAddressFormData({
        name: '',
        phone: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        state: '',
        pincode: '',
        isDefault: false,
      });
      loadAddresses();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to save address');
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      await storefrontService.setDefaultAddress(id);
      toast.success('Default delivery address updated');
      loadAddresses();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to set default address');
    }
  };

  const handleDeleteAddress = async (id) => {
    if (!window.confirm('Are you sure you want to remove this delivery address?')) return;
    try {
      await storefrontService.deleteAddress(id);
      toast.success('Address removed');
      loadAddresses();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete address');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-8">
      {/* 1. Personal Information Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
          <User className="w-5 h-5 text-[#9A6700]" />
          <h2 className="font-serif text-lg font-bold text-[#001244]">
            Personal Profile Details
          </h2>
        </div>

        <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={profileData.name}
                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Email Address (Verified)
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={customer?.email || ''}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-gender"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Gender (Optional)
              </label>
              <select
                id="profile-gender"
                value={profileData.gender}
                onChange={(e) => setProfileData({ ...profileData, gender: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
              >
                <option value="">Prefer not to state</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-dob"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Date of Birth (Optional)
              </label>
              <input
                id="profile-dob"
                type="date"
                value={profileData.dob}
                onChange={(e) => setProfileData({ ...profileData, dob: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isUpdatingProfile}
              className="py-2.5 px-6 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {isUpdatingProfile ? 'Saving...' : 'Update Profile'}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Saved Addresses Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-4 sm:p-6">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#9A6700]" />
            <h2 className="font-serif text-lg font-bold text-[#001244]">
              Saved Shipping Addresses
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAddressModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#001244] text-white hover:bg-[#001b66] transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Add Address</span>
          </button>
        </div>

        {isLoadingAddresses ? (
          <div className="py-8 text-center text-xs text-slate-500">
            <Loader2 className="w-6 h-6 text-[#001244] animate-spin mx-auto mb-2" />
            Loading address book...
          </div>
        ) : addresses.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 rounded border border-dashed border-slate-200">
            <MapPin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-600">No addresses saved yet</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Add your delivery addresses for seamless 1-click checkout.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr._id || addr.id}
                className={`p-4 rounded border transition-all relative ${
                  addr.isDefault
                    ? 'border-[#001244] bg-[#FAF7F2]/50 shadow-xs ring-1 ring-[#001244]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs sm:text-sm text-[#001244]">
                      {addr.name}
                    </span>
                    {addr.isDefault && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#001244] text-[#D4AF37]">
                        <Check className="w-2.5 h-2.5" />
                        DEFAULT
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr._id || addr.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                    title="Remove address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  {addr.addressLine1 || addr.line1}
                  {(addr.addressLine2 || addr.line2) ? `, ${addr.addressLine2 || addr.line2}` : ''}
                  <br />
                  {addr.city}, {addr.state} —{' '}
                  <span className="font-mono font-semibold">{addr.pincode}</span>
                </p>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    +91 {addr.phone}
                  </span>
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(addr._id || addr.id)}
                      className="text-[11px] font-semibold text-[#001244] hover:text-[#9A6700] hover:underline"
                    >
                      Make Default
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Change Password Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
          <Lock className="w-5 h-5 text-[#9A6700]" />
          <h2 className="font-serif text-lg font-bold text-[#001244]">
            Update Atelier Password
          </h2>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-lg">
          <div>
            <label
              htmlFor="curr-pass"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Current Password
            </label>
            <input
              id="curr-pass"
              type="password"
              required
              value={passwordData.currentPassword}
              onChange={(e) =>
                setPasswordData({ ...passwordData, currentPassword: e.target.value })
              }
              placeholder="••••••••"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-pass"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                New Password (Min 8)
              </label>
              <input
                id="new-pass"
                type="password"
                required
                value={passwordData.newPassword}
                onChange={(e) =>
                  setPasswordData({ ...passwordData, newPassword: e.target.value })
                }
                placeholder="••••••••"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
              />
            </div>
            <div>
              <label
                htmlFor="conf-pass"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Confirm Password
              </label>
              <input
                id="conf-pass"
                type="password"
                required
                value={passwordData.confirmPassword}
                onChange={(e) =>
                  setPasswordData({ ...passwordData, confirmPassword: e.target.value })
                }
                placeholder="••••••••"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isChangingPassword}
              className="py-2.5 px-6 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {isChangingPassword ? 'Updating...' : 'Change Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Add Address Modal */}
      {showAddressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xl max-w-lg w-full p-4 sm:p-6 relative animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="font-serif text-base font-bold text-[#001244]">
                Add New Shipping Address
              </h3>
              <button
                type="button"
                onClick={() => setShowAddressModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddressSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="addr-name"
                    className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                  >
                    Recipient Name *
                  </label>
                  <input
                    id="addr-name"
                    type="text"
                    required
                    value={addressFormData.name}
                    onChange={(e) =>
                      setAddressFormData({ ...addressFormData, name: e.target.value })
                    }
                    placeholder="Vikram Mehta"
                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="addr-phone"
                    className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                  >
                    Contact Mobile *
                  </label>
                  <input
                    id="addr-phone"
                    type="tel"
                    required
                    maxLength={10}
                    value={addressFormData.phone}
                    onChange={(e) =>
                      setAddressFormData({ ...addressFormData, phone: e.target.value })
                    }
                    placeholder="9123456789"
                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="addr-line1"
                  className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                >
                  Flat, House no., Building, Street *
                </label>
                <input
                  id="addr-line1"
                  type="text"
                  required
                  value={addressFormData.addressLine1}
                  onChange={(e) =>
                    setAddressFormData({ ...addressFormData, addressLine1: e.target.value })
                  }
                  placeholder="Flat 4B, Gulmohar Court, Linking Road"
                  className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div>
                <label
                  htmlFor="addr-line2"
                  className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                >
                  Area, Colony, Sector, Landmark (Optional)
                </label>
                <input
                  id="addr-line2"
                  type="text"
                  value={addressFormData.addressLine2}
                  onChange={(e) =>
                    setAddressFormData({ ...addressFormData, addressLine2: e.target.value })
                  }
                  placeholder="Near National Park Gate"
                  className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="addr-pin"
                    className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                  >
                    Pincode *
                  </label>
                  <input
                    id="addr-pin"
                    type="text"
                    required
                    maxLength={6}
                    value={addressFormData.pincode}
                    onChange={(e) =>
                      setAddressFormData({ ...addressFormData, pincode: e.target.value })
                    }
                    placeholder="400050"
                    className="w-full px-3 py-1.5 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="addr-city"
                    className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                  >
                    City *
                  </label>
                  <input
                    id="addr-city"
                    type="text"
                    required
                    value={addressFormData.city}
                    onChange={(e) =>
                      setAddressFormData({ ...addressFormData, city: e.target.value })
                    }
                    placeholder="Mumbai"
                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="addr-state"
                    className="block text-[11px] font-semibold text-slate-700 uppercase mb-1"
                  >
                    State *
                  </label>
                  <input
                    id="addr-state"
                    type="text"
                    required
                    value={addressFormData.state}
                    onChange={(e) =>
                      setAddressFormData({ ...addressFormData, state: e.target.value })
                    }
                    placeholder="Maharashtra"
                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                  />
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={addressFormData.isDefault}
                    onChange={(e) =>
                      setAddressFormData({ ...addressFormData, isDefault: e.target.checked })
                    }
                    className="rounded border-slate-300 text-[#001244] focus:ring-[#001244]"
                  />
                  <span>Set as primary default delivery destination</span>
                </label>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddressModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAddress}
                  className="px-5 py-2 text-xs font-semibold rounded bg-[#001244] text-white hover:bg-[#001b66] transition-colors disabled:opacity-50"
                >
                  {isSavingAddress ? 'Saving Address...' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AccountProfilePage;

