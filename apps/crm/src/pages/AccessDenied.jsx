import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@younora/shared-ui';

export function AccessDenied({ requiredPermission }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-sm p-8 shadow-sm flex flex-col items-center">
        <div className="h-16 w-16 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-5">
          <ShieldAlert className="h-8 w-8" />
        </div>

        <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-rose-600 mb-1">
          403 &bull; Access Denied
        </span>

        <h2 className="text-2xl font-serif font-bold text-[#001244] mb-2">
          Insufficient Permissions
        </h2>

        <p className="text-sm text-slate-500 mb-6 leading-relaxed">
          Your staff account does not have authorization to view or manage this administrative resource.
          {requiredPermission ? (
            <span className="block mt-2 font-mono text-xs text-[#001244] bg-slate-100 px-2 py-1 rounded-sm">
              Required: {requiredPermission}
            </span>
          ) : null}
        </p>

        <div className="flex gap-3">
          <Link to="/">
            <Button variant="secondary" size="sm" leftIcon={ArrowLeft}>
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

