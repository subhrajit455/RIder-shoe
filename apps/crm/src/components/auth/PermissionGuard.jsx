import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { AccessDenied } from '../../pages/AccessDenied';

export function PermissionGuard({
  permission,
  permissions = [],
  role,
  fallback,
  children,
}) {
  const { user, isSuperAdmin, hasPermission, hasAnyPermission } = useAuth();

  if (!user) return null;

  // Super Admin bypasses all checks
  if (isSuperAdmin) {
    return children;
  }

  // If a specific role is required (e.g. SUPER_ADMIN)
  if (role && user.role !== role) {
    return fallback !== undefined ? fallback : <AccessDenied requiredPermission={`Role: ${role}`} />;
  }

  // Check single permission
  if (permission && !hasPermission(permission)) {
    return fallback !== undefined ? fallback : <AccessDenied requiredPermission={permission} />;
  }

  // Check multiple permissions (OR check)
  if (permissions.length > 0 && !hasAnyPermission(permissions)) {
    return fallback !== undefined ? fallback : <AccessDenied requiredPermission={permissions.join(' | ')} />;
  }

  return children;
}

