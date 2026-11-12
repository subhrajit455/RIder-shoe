import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/logo.png"
            alt="Younora Logo"
            className="h-16 w-16 object-contain rounded-full border border-slate-200 shadow-sm animate-pulse"
          />
          <div className="flex items-center gap-2 text-sm text-[#001244] font-medium">
            <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
            <span>Verifying administrative session...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

