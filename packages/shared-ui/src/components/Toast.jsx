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
      {/* Toast Render Container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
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
    success: <CheckCircle2 className="h-5 w-5 text-[#1B5E20]" />,
    error: <AlertCircle className="h-5 w-5 text-[#B3261E]" />,
    warning: <AlertTriangle className="h-5 w-5 text-[#B78103]" />,
    info: <Info className="h-5 w-5 text-[#D4AF37]" />,
  };

  const borders = {
    success: 'border-[#1B5E20]/30',
    error: 'border-[#B3261E]/30',
    warning: 'border-[#B78103]/30',
    info: 'border-[#D4AF37]/40',
  };

  return (
    <div
      role="alert"
      className={cn(
        'pointer-events-auto flex items-start gap-3 rounded-sm border bg-white p-4 shadow-xl text-sm text-[#1E293B] animate-in fade-in slide-in-from-bottom-2 duration-200',
        borders[toast.type] || borders.info
      )}
    >
      <div className="shrink-0 mt-0.5">{icons[toast.type] || icons.info}</div>

      <div className="flex-1">
        {toast.title ? (
          <p className="font-semibold text-xs uppercase tracking-wider text-[#001244]">
            {toast.title}
          </p>
        ) : null}
        {toast.message ? (
          <p className="text-xs text-slate-500 mt-0.5">{toast.message}</p>
        ) : null}
      </div>

      <button
        onClick={onClose}
        type="button"
        className="shrink-0 text-slate-400 hover:text-[#001244] p-0.5 rounded transition-colors"
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Close alert</span>
      </button>
    </div>
  );
}
