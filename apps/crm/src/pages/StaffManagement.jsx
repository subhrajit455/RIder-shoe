import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { staffService } from '../services/staff.service';
import {
  Button,
  Input,
  Select,
  Badge,
  Checkbox,
  Modal,
  Drawer,
  DataTable,
  useToast,
  formatISTDate,
} from '@younora/shared-ui';
import {
  UserPlus,
  Search,
  Shield,
  KeyRound,
  UserX,
  UserCheck2,
  Lock,
  Phone,
  Mail,
  User,
} from 'lucide-react';
import { ROLES, ALL_PERMISSIONS } from '@younora/shared-constants';

const PERMISSION_GROUPS = [
  {
    category: 'Catalog & Products',
    permissions: [
      { key: 'products.read', label: 'View Products & Variants' },
      { key: 'products.write', label: 'Create & Edit Products' },
      { key: 'categories.manage', label: 'Manage Categories & Attributes' },
    ],
  },
  {
    category: 'Inventory & FIFO Batches',
    permissions: [
      { key: 'inventory.read', label: 'View Stock & Batches' },
      { key: 'inventory.write', label: 'Receive & Adjust Stock' },
      { key: 'inventory.manage', label: 'Full Inventory Management' },
      { key: 'inventory.view-cost', label: 'View Supplier Cost Prices' },
      { key: 'batches.search', label: 'Search Batch Lineage' },
    ],
  },
  {
    category: 'Orders & Fulfilment',
    permissions: [
      { key: 'orders.read', label: 'View Customer Orders' },
      { key: 'orders.write', label: 'Update Order Statuses' },
      { key: 'orders.refund', label: 'Process Manual Refunds' },
      { key: 'shipping.manage', label: 'Bigship Shipping & Manifests' },
      { key: 'returns.manage', label: 'Customer Returns & Exchanges' },
      { key: 'manual-returns.manage', label: 'Manual Returns Restocking' },
    ],
  },
  {
    category: 'Customers & Communications',
    permissions: [
      { key: 'customers.read', label: 'View Customer Profiles' },
      { key: 'customers.manage', label: 'Manage & Moderate Customers' },
      { key: 'notifications.broadcast', label: 'Broadcast Customer Notifications' },
    ],
  },
  {
    category: 'Reselling & Affiliates',
    permissions: [
      { key: 'resellers.manage', label: 'Approve & Manage Resellers' },
      { key: 'resellers.view-sensitive', label: 'View Reseller Bank Details' },
      { key: 'payouts.manage', label: 'Process Payout Requests' },
      { key: 'reselling-invoices.read', label: 'View Reseller Invoices' },
    ],
  },
  {
    category: 'System & Administration',
    permissions: [
      { key: 'staff.manage', label: 'Staff Management (Create/Edit)' },
      { key: 'settings.manage', label: 'Platform & Payment Settings' },
      { key: 'payments.settings', label: 'Configure Payment Gateways' },
      { key: 'reports.read', label: 'Export Business Reports' },
      { key: 'audit.read', label: 'Audit Log Ledger' },
      { key: 'cms.manage', label: 'CMS Banners & Sections' },
      { key: 'coupons.manage', label: 'Discount Coupons' },
      { key: 'reviews.manage', label: 'Moderate Customer Reviews' },
    ],
  },
];

export function StaffManagement() {
  const { user: currentAdmin } = useAuth();
  const { addToast } = useToast();

  const [staffList, setStaffList] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modal / Drawer states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditPermsOpen, setIsEditPermsOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [isDeactivateModalOpen, setIsDeactivateModalOpen] = useState(false);
  const [staffToDeactivate, setStaffToDeactivate] = useState(null);

  // Create form state
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: ROLES.STAFF,
    permissions: [],
  });
  const [createError, setCreateError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit permissions state
  const [editPermissions, setEditPermissions] = useState([]);

  // Fetch staff list
  const fetchStaff = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await staffService.listStaff({
        page,
        limit,
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      });
      setStaffList(res.data?.staff || res.data || []);
      setTotal(res.meta?.total || (res.data?.staff || []).length || 0);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Failed to load staff list',
        message: err.message,
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, roleFilter, statusFilter, addToast]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  // Handle Create Staff
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.name || !createForm.email || !createForm.password) {
      setCreateError('Name, email, and temporary password are required.');
      return;
    }

    setCreateError('');
    setIsSubmitting(true);

    try {
      const payload = {
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        phone: createForm.phone.trim() || undefined,
        role: createForm.role,
        permissions: createForm.role === ROLES.SUPER_ADMIN ? ALL_PERMISSIONS : createForm.permissions,
      };

      await staffService.createStaff(payload);
      addToast({
        type: 'success',
        title: 'Staff Member Created',
        message: `Account for ${payload.name} has been provisioned.`,
      });
      setIsCreateOpen(false);
      setCreateForm({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: ROLES.STAFF,
        permissions: [],
      });
      fetchStaff();
    } catch (err) {
      setCreateError(err.message || 'Failed to create staff member');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Permissions Drawer
  const openEditPermissions = (staff) => {
    setSelectedStaff(staff);
    setEditPermissions(Array.isArray(staff.permissions) ? staff.permissions : []);
    setIsEditPermsOpen(true);
  };

  // Save Updated Permissions
  const handleSavePermissions = async () => {
    if (!selectedStaff) return;
    setIsSubmitting(true);
    try {
      await staffService.updateStaff(selectedStaff.id || selectedStaff._id, {
        permissions: editPermissions,
      });
      addToast({
        type: 'success',
        title: 'Permissions Updated',
        message: `Updated permissions for ${selectedStaff.name}.`,
      });
      setIsEditPermsOpen(false);
      fetchStaff();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle permission in checklist
  const togglePermission = (permKey, currentList, setList) => {
    if (currentList.includes(permKey)) {
      setList(currentList.filter(p => p !== permKey));
    } else {
      setList([...currentList, permKey]);
    }
  };

  // Handle Deactivate / Reactivate
  const handleToggleStatus = async () => {
    if (!staffToDeactivate) return;
    const staffId = staffToDeactivate.id || staffToDeactivate._id;
    const isCurrentlyActive = staffToDeactivate.status === 'ACTIVE';

    try {
      if (isCurrentlyActive) {
        await staffService.deactivateStaff(staffId);
        addToast({
          type: 'success',
          title: 'Staff Deactivated',
          message: `${staffToDeactivate.name}'s access has been revoked.`,
        });
      } else {
        await staffService.reactivateStaff(staffId);
        addToast({
          type: 'success',
          title: 'Staff Reactivated',
          message: `${staffToDeactivate.name}'s access has been restored.`,
        });
      }
      setIsDeactivateModalOpen(false);
      setStaffToDeactivate(null);
      fetchStaff();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Action Failed',
        message: err.message,
      });
    }
  };

  // Table Columns
  const columns = [
    {
      header: 'Staff Member',
      accessor: 'name',
      render: (name, row) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-[#001244] text-[#D4AF37] border border-[#D4AF37]/30 flex items-center justify-center text-xs font-bold   shrink-0">
            {name ? name.charAt(0).toUpperCase() : 'S'}
          </div>
          <div>
            <p className="font-semibold text-sm text-[#001244]">{name}</p>
            <p className="text-xs text-slate-500 font-mono">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: 'Role',
      accessor: 'role',
      render: role => (
        <Badge variant={role === ROLES.SUPER_ADMIN ? 'navy' : 'neutral'}>
          {role === ROLES.SUPER_ADMIN ? 'Super Admin' : 'Staff'}
        </Badge>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      align: 'center',
      render: status => (
        <Badge variant={status === 'ACTIVE' ? 'success' : 'danger'}>
          {status}
        </Badge>
      ),
    },
    {
      header: 'Permissions',
      accessor: 'permissions',
      render: (perms, row) => {
        if (row.role === ROLES.SUPER_ADMIN) {
          return (
            <span className="text-xs font-medium text-[#B27D31]">
              Full Super Admin Access
            </span>
          );
        }
        const count = Array.isArray(perms) ? perms.length : 0;
        return (
          <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-sm">
            {count} capability {count === 1 ? '' : 'rules'}
          </span>
        );
      },
    },
    {
      header: 'Created (IST)',
      accessor: 'createdAt',
      render: date => (
        <span className="text-xs text-slate-500">
          {date ? formatISTDate(date) : '—'}
        </span>
      ),
    },
    {
      header: 'Actions',
      accessor: 'actions',
      align: 'right',
      render: (_, row) => {
        const isSelf = (row.id || row._id) === (currentAdmin?.id || currentAdmin?._id);
        const isSuper = row.role === ROLES.SUPER_ADMIN;

        return (
          <div className="flex items-center justify-end gap-2">
            {!isSuper ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEditPermissions(row)}
                title="Edit assigned permissions"
              >
                Permissions
              </Button>
            ) : null}

            <Button
              variant={row.status === 'ACTIVE' ? 'ghost' : 'secondary'}
              size="sm"
              disabled={isSelf}
              className={row.status === 'ACTIVE' ? 'text-rose-600 hover:bg-rose-50' : 'text-emerald-700'}
              onClick={() => {
                setStaffToDeactivate(row);
                setIsDeactivateModalOpen(true);
              }}
              title={isSelf ? 'Cannot deactivate your own account' : undefined}
            >
              {row.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl   font-bold text-[#001244] tracking-wide">
              Staff & RBAC Administration
            </h1>
            <Badge variant="navy">Super Admin Only</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Provision staff member accounts, assign granular role capabilities, and control system access.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={UserPlus}
          onClick={() => setIsCreateOpen(true)}
        >
          Add Staff Member
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by staff name or email..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-sm border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#D4AF37] focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="text-xs rounded-sm border border-slate-200 bg-white px-3 py-2 text-[#001244] focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="">All Roles</option>
            <option value={ROLES.STAFF}>Staff Members</option>
            <option value={ROLES.SUPER_ADMIN}>Super Administrators</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs rounded-sm border border-slate-200 bg-white px-3 py-2 text-[#001244] focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={staffList}
        isLoading={isLoading}
        emptyTitle="No Staff Accounts Found"
        emptyDescription="There are currently no staff accounts matching this search criteria."
        pagination={{
          page,
          limit,
          total,
          onPageChange: setPage,
          onLimitChange: setLimit,
        }}
      />

      {/* CREATE STAFF DRAWER / MODAL */}
      <Drawer
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Provision New Staff Account"
        description="Enter credentials and assign role permissions"
        width="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-6">
          {createError ? (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-700 rounded-sm">
              {createError}
            </div>
          ) : null}

          <div className="space-y-4">
            <Input
              label="Full Name"
              placeholder="e.g. Ananya Sharma"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              leftIcon={User}
              required
            />

            <Input
              label="Staff Business Email"
              type="email"
              placeholder="ananya@younora.com"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              leftIcon={Mail}
              required
            />

            <Input
              label="Temporary Password"
              type="password"
              placeholder="Minimum 8 characters"
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              leftIcon={Lock}
              required
            />

            <Input
              label="Phone Number (Optional)"
              placeholder="+91 98765 43210"
              value={createForm.phone}
              onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
              leftIcon={Phone}
            />

            <Select
              label="Administrative Role"
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
              options={[
                { value: ROLES.STAFF, label: 'Staff Member (Granular Permissions)' },
                { value: ROLES.SUPER_ADMIN, label: 'Super Administrator (Full System Access)' },
              ]}
            />
          </div>

          {/* Permissions Checklist */}
          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244]">
                Assigned RBAC Capabilities
              </span>
              {createForm.role === ROLES.SUPER_ADMIN ? (
                <span className="text-[11px] font-semibold text-[#D4AF37]">
                  All permissions auto-granted
                </span>
              ) : null}
            </div>

            {createForm.role === ROLES.SUPER_ADMIN ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-sm text-xs text-slate-600">
                Super Administrators bypass fine-grained permission checks and possess unrestricted access to orders, catalog, batches, and reseller wallets.
              </div>
            ) : (
              <div className="space-y-5 max-h-72 overflow-y-auto pr-2">
                {PERMISSION_GROUPS.map((group, gIdx) => (
                  <div key={gIdx} className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1">
                      {group.category}
                    </p>
                    <div className="grid grid-cols-1 gap-2 pl-1">
                      {group.permissions.map((perm) => (
                        <Checkbox
                          key={perm.key}
                          label={perm.label}
                          description={perm.key}
                          checked={createForm.permissions.includes(perm.key)}
                          onChange={() =>
                            togglePermission(
                              perm.key,
                              createForm.permissions,
                              (newList) => setCreateForm({ ...createForm, permissions: newList })
                            )
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
            <Button
              variant="ghost"
              type="button"
              onClick={() => setIsCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              isLoading={isSubmitting}
            >
              Provision Account
            </Button>
          </div>
        </form>
      </Drawer>

      {/* EDIT PERMISSIONS DRAWER */}
      <Drawer
        isOpen={isEditPermsOpen}
        onClose={() => setIsEditPermsOpen(false)}
        title="Edit Staff Capabilities"
        description={selectedStaff ? `Configuring permissions for ${selectedStaff.name} (${selectedStaff.email})` : ''}
        width="max-w-xl"
      >
        <div className="space-y-6">
          <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-2">
            {PERMISSION_GROUPS.map((group, gIdx) => (
              <div key={gIdx} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1">
                  {group.category}
                </p>
                <div className="grid grid-cols-1 gap-2 pl-1">
                  {group.permissions.map((perm) => (
                    <Checkbox
                      key={perm.key}
                      label={perm.label}
                      description={perm.key}
                      checked={editPermissions.includes(perm.key)}
                      onChange={() =>
                        togglePermission(perm.key, editPermissions, setEditPermissions)
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setIsEditPermsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleSavePermissions}
              isLoading={isSubmitting}
            >
              Save Capabilities
            </Button>
          </div>
        </div>
      </Drawer>

      {/* DEACTIVATE / REACTIVATE CONFIRMATION MODAL */}
      <Modal
        isOpen={isDeactivateModalOpen}
        onClose={() => setIsDeactivateModalOpen(false)}
        title={staffToDeactivate?.status === 'ACTIVE' ? 'Revoke Staff Access' : 'Restore Staff Access'}
        description="Verify security intention before toggling administrative status."
      >
        {staffToDeactivate ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Are you sure you want to {staffToDeactivate.status === 'ACTIVE' ? 'deactivate' : 'reactivate'} the account for{' '}
              <strong className="text-[#001244]">{staffToDeactivate.name}</strong> ({staffToDeactivate.email})?
            </p>
            {staffToDeactivate.status === 'ACTIVE' ? (
              <p className="text-xs text-rose-600 bg-rose-50 p-3 rounded-sm border border-rose-200">
                This will immediately invalidate any active refresh sessions and prevent login to the CRM.
              </p>
            ) : null}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                variant="ghost"
                onClick={() => setIsDeactivateModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant={staffToDeactivate.status === 'ACTIVE' ? 'danger' : 'primary'}
                onClick={handleToggleStatus}
              >
                {staffToDeactivate.status === 'ACTIVE' ? 'Confirm Deactivation' : 'Confirm Reactivation'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

