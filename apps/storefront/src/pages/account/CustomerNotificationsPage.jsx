import React, { useState, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  Package,
  Sparkles,
  Info,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function CustomerNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const toast = useToast();

  const loadNotifications = async () => {
    try {
      setIsLoading(true);
      const res = await storefrontService.getNotifications();
      const list = res?.data || res?.notifications || res || [];
      setNotifications(Array.isArray(list) ? list : []);
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await storefrontService.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: new Date() })));
      if (typeof window !== 'undefined' && typeof window.CustomEvent === 'function') {
        window.dispatchEvent(
          new window.CustomEvent('ynr:notifications_updated', { detail: { unreadCount: 0 } })
        );
      }
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update notifications');
    }
  };

  const handleMarkOneRead = async (id) => {
    try {
      await storefrontService.markNotificationRead(id);
      setNotifications((prev) => {
        const next = prev.map((n) =>
          n._id === id || n.id === id ? { ...n, isRead: true, readAt: new Date() } : n
        );
        const newUnread = next.filter((n) => !n.isRead).length;
        if (typeof window !== 'undefined' && typeof window.CustomEvent === 'function') {
          window.dispatchEvent(
            new window.CustomEvent('ynr:notifications_updated', { detail: { unreadCount: newUnread } })
          );
        }
        return next;
      });
    } catch {
      // Ignore
    }
  };

  const handleDelete = async (id) => {
    try {
      await storefrontService.deleteNotification(id);
      setNotifications((prev) => {
        const next = prev.filter((n) => n._id !== id && n.id !== id);
        const newUnread = next.filter((n) => !n.isRead).length;
        if (typeof window !== 'undefined' && typeof window.CustomEvent === 'function') {
          window.dispatchEvent(
            new window.CustomEvent('ynr:notifications_updated', { detail: { unreadCount: newUnread } })
          );
        }
        return next;
      });
      toast.info('Notification dismissed');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete');
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'ORDER_STATUS':
      case 'ORDER_PLACED':
      case 'ORDER_SHIPPED':
        return <Package className="w-4 h-4 text-indigo-600" />;
      case 'PROMOTION':
      case 'PRIVILEGE':
        return <Sparkles className="w-4 h-4 text-[#9A6700]" />;
      default:
        return <Info className="w-4 h-4 text-[#001244]" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-100">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#001244] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#9A6700]" />
              <span>In-App Atelier Alerts</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Real-time updates regarding garment tailoring, consignment dispatch, and bespoke privileges.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-[#FFE7A8] text-[#9A6700] border border-[#D4AF37]/40">
                {unreadCount} Unread
              </span>
            )}

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>Mark all read</span>
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Loading your notification stream...
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-16 bg-[#FAF7F2]/50 rounded border border-dashed border-[#E2E6EE]">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
            <h2 className="font-serif text-base font-bold text-[#001244]">
              You're All Caught Up
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              There are no new notifications at this time. We will alert you the moment your garments enter dispatch.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((item) => {
              const id = item._id || item.id;
              const dateStr = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Just now';

              return (
                <div
                  key={id}
                  onClick={() => {
                    if (!item.isRead) {
                      handleMarkOneRead(id);
                    }
                  }}
                  className={`p-4 transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                    !item.isRead ? 'bg-[#FAF7F2]/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="p-2 rounded-full bg-white border border-[#E2E6EE] shadow-xs mt-0.5">
                      {getNotificationIcon(item.type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs sm:text-sm font-semibold text-[#001244]">
                          {item.title}
                        </h3>
                        {!item.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#D4AF37]" title="Unread" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {item.message || item.body}
                      </p>
                      <span className="text-[10px] text-slate-400 font-mono mt-2 block">
                        {dateStr}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkOneRead(id)}
                        className="text-[11px] text-[#001244] hover:underline font-medium"
                      >
                        Read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                      title="Dismiss alert"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default CustomerNotificationsPage;

