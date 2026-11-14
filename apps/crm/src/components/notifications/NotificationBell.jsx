import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, Trash2, Clock, AlertCircle } from 'lucide-react';
import { notificationService } from '../../services/notification.service';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const menuRef = useRef(null);

  const fetchUnreadCount = async () => {
    try {
      const res = await notificationService.getUnreadCount();
      const count = res?.data?.count ?? res?.count ?? 0;
      setUnreadCount(count);
    } catch {
      // Graceful fallback if offline or unauthorized
    }
  };

  const fetchRecentNotifications = async () => {
    setIsLoading(true);
    try {
      const res = await notificationService.listNotifications({ limit: 10 });
      const items = res?.data?.notifications || res?.data || [];
      setNotifications(Array.isArray(items) ? items : []);
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 60000); // 1 min poll
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchRecentNotifications();
    }
  }, [isOpen]);

  // Outside click to close
  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore
    }
  };

  const handleMarkOneRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setUnreadCount((c) => Math.max(0, c - 1));
      setNotifications((prev) =>
        prev.map((n) => (n._id === id || n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-sm text-slate-600 hover:text-[#001244] hover:bg-slate-100 transition-colors focus:outline-none"
        aria-label="Notifications"
        title="Administrative Notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-[#D4AF37] rounded-full border-2 border-white shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-sm shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#001244]">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#D4AF37]/20 text-[#001244] rounded">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] text-slate-500 hover:text-[#001244] flex items-center gap-1 font-medium transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <Bell className="h-6 w-6 text-slate-300 stroke-[1.5]" />
                <p>No new notifications</p>
              </div>
            ) : (
              notifications.map((item) => {
                const id = item._id || item.id;
                const isRead = item.isRead || item.read;
                return (
                  <div
                    key={id}
                    onClick={() => !isRead && handleMarkOneRead(id)}
                    className={`p-3 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                      isRead ? 'bg-white hover:bg-slate-50 opacity-75' : 'bg-[#FBF9F5] hover:bg-[#F4EFE6]'
                    }`}
                  >
                    <div className="mt-0.5">
                      {!isRead ? (
                        <span className="h-2 w-2 rounded-full bg-[#D4AF37] block mt-1" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-slate-300 block mt-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#001244] leading-snug">
                        {item.title || item.heading || 'System Notification'}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                        {item.message || item.body || item.content}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-mono">
                        <Clock className="h-3 w-3" />
                        <span>
                          {new Date(item.createdAt || Date.now()).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

