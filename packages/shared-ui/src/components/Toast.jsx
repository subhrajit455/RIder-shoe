import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../utils/cn';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback(id => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message, type = 'info', duration = 4000 }) => {
      const id = Date.now().toString(36) + Math.random().toString(36).substring(2);
      setToasts(prev => [...prev, { id, title, message, type }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      {/* Toast Render Container - Top-Right Side with Fixed Width */}
      <div className="ynr-toast-container fixed top-4 sm:top-6 right-4 sm:right-6 z-[100] flex flex-col items-end gap-2.5 pointer-events-none">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return {
    ...ctx,
    success: (msg, title) =>
      ctx.addToast({
        message: typeof msg === 'object' ? msg.message : msg,
        title: typeof msg === 'object' ? msg.title : title,
        type: 'success',
      }),
    error: (msg, title) =>
      ctx.addToast({
        message: typeof msg === 'object' ? msg.message : msg,
        title: typeof msg === 'object' ? msg.title : title,
        type: 'error',
      }),
    info: (msg, title) =>
      ctx.addToast({
        message: typeof msg === 'object' ? msg.message : msg,
        title: typeof msg === 'object' ? msg.title : title,
        type: 'info',
      }),
    warning: (msg, title) =>
      ctx.addToast({
        message: typeof msg === 'object' ? msg.message : msg,
        title: typeof msg === 'object' ? msg.title : title,
        type: 'warning',
      }),
  };
}

function ToastItem({ toast, onClose }) {
  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-[#1B5E20] shrink-0" />,
    error: <AlertCircle className="h-5 w-5 text-[#B3261E] shrink-0" />,
    warning: <AlertTriangle className="h-5 w-5 text-[#B78103] shrink-0" />,
    info: <Info className="h-5 w-5 text-[#D4AF37] shrink-0" />,
  };

  const borders = {
    success: 'border-slate-200 shadow-lg',
    error: 'border-rose-200 shadow-lg',
    warning: 'border-amber-200 shadow-lg',
    info: 'border-slate-200 shadow-lg',
  };

  return (
    <div
      role="alert"
      className={cn(
        'pointer-events-auto flex items-center gap-3 rounded-lg border bg-white px-4 py-3 sm:py-3.5 w-[320px] sm:w-[350px] max-w-[calc(100vw-2rem)] shadow-lg animate-in fade-in slide-in-from-right-4 duration-300 transition-all text-slate-800',
        borders[toast.type] || borders.info
      )}
    >
      <div className="shrink-0">{icons[toast.type] || icons.info}</div>

      <div className="flex-1 min-w-0 pr-1">
        {toast.title ? (
          <p className="font-semibold text-xs text-slate-900 leading-tight mb-0.5">
            {toast.title}
          </p>
        ) : null}
        {toast.message ? (
          <p className="text-xs sm:text-sm font-medium text-slate-700 leading-snug line-clamp-2">
            {toast.message}
          </p>
        ) : null}
      </div>

      <button
        onClick={onClose}
        type="button"
        className="shrink-0 text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1 rounded-md transition-colors cursor-pointer"
        aria-label="Close notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
