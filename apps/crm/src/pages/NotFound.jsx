import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@younora/shared-ui';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-sm p-8 shadow-sm flex flex-col items-center">
        <div className="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center text-[#001244] mb-4">
          <Compass className="h-8 w-8" />
        </div>

        <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#D4AF37] mb-1">
          404 &bull; Page Not Found
        </span>

        <h2 className="text-2xl font-serif font-bold text-[#001244] mb-2">
          Administrative View Not Located
        </h2>

        <p className="text-sm text-slate-500 mb-6">
          The requested administrative resource does not exist or has been relocated within the CRM portal.
        </p>

        <Link to="/">
          <Button variant="secondary" size="sm" leftIcon={ArrowLeft}>
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}

