import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/auth.service';
import { Button, Input, Badge, useToast } from '@younora/shared-ui';
import { User, Phone, Lock, ShieldCheck, KeyRound, CheckCircle2 } from 'lucide-react';
import { ROLES } from '@younora/shared-constants';

export function Profile() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  // Profile update form state
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Handle Profile Update
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    try {
      await authService.updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
      });
      await refreshUser();
      addToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your personal details have been saved.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message,
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Handle Password Change
  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters in length.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setPasswordError('');
    setIsChangingPassword(true);

    try {
      await authService.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast({
        type: 'success',
        title: 'Password Changed',
        message: 'Your administrative password has been updated securely.',
      });
    } catch (err) {
      setPasswordError(err.message || 'Failed to change password');
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Page Header */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
          Account Profile & Security
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage your personal administrative identity, contact numbers, and security credentials.
        </p>
      </div>

      {/* Admin Identity Card */}
      <div className="bg-white p-6 rounded-sm border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-[#001244] text-[#D4AF37] border-2 border-[#D4AF37] flex items-center justify-center text-xl font-bold font-serif shadow-xs">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-serif font-bold text-[#001244]">
                {user?.name}
              </h2>
              <Badge variant={user?.role === ROLES.SUPER_ADMIN ? 'navy' : 'neutral'}>
                {user?.role === ROLES.SUPER_ADMIN ? 'Super Admin' : 'Staff Member'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{user?.email}</p>
            <div className="flex items-center gap-2 mt-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Active Security Session (Bearer + HTTP-only Cookie)</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 text-right font-mono hidden sm:block">
          <p>Younora Luxury CRM</p>
          <p className="text-[11px] text-slate-400 mt-0.5">RBAC Validated</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Details Form */}
        <section className="bg-white p-6 rounded-sm border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <User className="h-4 w-4 text-[#D4AF37]" />
            <h3 className="text-sm font-serif font-bold text-[#001244]">
              Personal Information
            </h3>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              required
            />

            <Input
              label="Business Email (Read-Only)"
              value={user?.email || ''}
              disabled
              helperText="Email changes must be performed via Super Admin staff manager"
            />

            <Input
              label="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              leftIcon={Phone}
            />

            <Button
              type="submit"
              variant="dark"
              size="sm"
              isLoading={isUpdatingProfile}
            >
              Save Profile Details
            </Button>
          </form>
        </section>

        {/* Change Password Form */}
        <section id="security" className="bg-white p-6 rounded-sm border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <KeyRound className="h-4 w-4 text-[#D4AF37]" />
            <h3 className="text-sm font-serif font-bold text-[#001244]">
              Change Password
            </h3>
          </div>

          {passwordError ? (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-700 rounded-sm">
              {passwordError}
            </div>
          ) : null}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={Lock}
              required
            />

            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              leftIcon={Lock}
              required
            />

            <Input
              label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={Lock}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isChangingPassword}
            >
              Update Password
            </Button>
          </form>
        </section>
      </div>

      {/* Permissions Transparency Section */}
      <section className="bg-white p-6 rounded-sm border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
          <h3 className="text-sm font-serif font-bold text-[#001244]">
            Your Assigned Role & RBAC Capabilities
          </h3>
        </div>

        {user?.role === ROLES.SUPER_ADMIN ? (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-sm text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#001244]">Unrestricted Super Administrator Authority</p>
            <p className="text-slate-500">
              You possess all system privileges: staff provisioning, orders refunding, batch stock adjustments, and reseller financial payouts.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">
              The following permissions are explicitly assigned to your staff identity:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {Array.isArray(user?.permissions) && user.permissions.length > 0 ? (
                user.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="text-xs font-mono bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-sm text-[#001244]"
                  >
                    {perm}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400 italic">No specific granular permissions assigned.</span>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

