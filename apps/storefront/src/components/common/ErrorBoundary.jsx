import React, { Component } from 'react';
import { AlertTriangle, RefreshCw, Home, ShieldAlert } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // In production, forward to Sentry or internal error log
    if (typeof globalThis !== 'undefined' && globalThis.process?.env?.NODE_ENV !== 'test') {
      console.error('Atelier ErrorBoundary caught an exception:', error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[75vh] flex items-center justify-center p-6 bg-[#FAF7F2]">
          <div className="max-w-md w-full bg-white rounded-lg shadow-sm border border-[#E2E6EE] p-8 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9A6700] to-[#D4AF37]" />

            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shadow-xs">
              <ShieldAlert className="w-7 h-7" />
            </div>

            <span className="text-[10px] font-mono tracking-widest uppercase text-[#9A6700] font-bold block mb-1">
              Atelier Notice
            </span>
            <h1 className="font-serif text-2xl font-bold text-[#001244] mb-2">
              Service Interruption
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed mb-6">
              Our bespoke boutique encountered an unexpected display interruption. Your shopping bag and saved wishlist remain securely preserved.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Page</span>
              </button>
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs"
              >
                <Home className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Return to Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

