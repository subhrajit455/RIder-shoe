import React, { useState, useEffect } from 'react';
import { User, Lock } from 'lucide-react';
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

  useEffect(() => {
    if (customer) {
      setProfileData({
        name: customer.name || '',
        gender: customer.gender || '',
        dob: customer.dob ? customer.dob.split('T')[0] : '',
      });
    }
  }, [customer]);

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

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1. Personal Information Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
          <User className="w-5 h-5 text-[#9A6700]" />
          <h2 className="  text-lg font-bold text-[#001244]">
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

      {/* 2. Change Password Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
          <Lock className="w-5 h-5 text-[#9A6700]" />
          <h2 className="  text-lg font-bold text-[#001244]">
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
    </div>
  );
}

export default AccountProfilePage;
