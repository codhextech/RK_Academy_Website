'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Bell,
  GraduationCap,
  ShieldAlert,
  CheckCheck,
  Clock,
} from 'lucide-react';

interface AdminNotificationItem {
  id: string;
  type: 'enrollment' | 'admin_change';
  audience: 'all_admins' | 'superadmin_only';
  title: string;
  message: string;
  href: string;
  actorId?: string;
  actorName?: string;
  actorUsername?: string;
  module?: string;
  createdAt: string;
  isRead: boolean;
}

interface AdminNotificationsBellProps {
  role: 'superadmin' | 'staff';
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';

  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return 'Just now';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(isoDate).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

export default function AdminNotificationsBell({ role }: AdminNotificationsBellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'enrollment' | 'admin_change'>('all');
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        const sorted = [...(data.notifications || [])].sort(
          (a: AdminNotificationItem, b: AdminNotificationItem) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setNotifications(sorted);
        setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
      }
    } catch {
      // Silent background poll failure
    }
  }, []);

  // Fetch on mount, on route change, on focus, and poll every 15s
  useEffect(() => {
    fetchNotifications();

    const interval = window.setInterval(fetchNotifications, 15000);
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchNotifications, pathname]);

  // Close dropdown on click-outside or Escape key
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleNotificationClick = async (item: AdminNotificationItem) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      try {
        const res = await fetch('/api/admin/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id }),
        });
        const data = await res.json();
        if (res.ok && data.success && typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Ignore transient network error
      }
    }

    setOpen(false);
    if (item.href) {
      router.push(item.href);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);

    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      await fetch('/api/admin/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      fetchNotifications();
    } finally {
      setMarkingAll(false);
    }
  };

  const visibleList =
    role === 'superadmin' && activeTab !== 'all'
      ? notifications.filter((n) => n.type === activeTab)
      : notifications;

  const enrollmentUnreadCount = notifications.filter(
    (n) => !n.isRead && n.type === 'enrollment'
  ).length;
  const adminChangeUnreadCount = notifications.filter(
    (n) => !n.isRead && n.type === 'admin_change'
  ).length;

  return (
    <div ref={containerRef} className="relative">
      {/* Notification Bell Button */}
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications();
        }}
        aria-label="Admin Notifications"
        aria-expanded={open}
        className="relative p-2 text-slate-600 hover:text-[#062343] hover:bg-slate-100 rounded-xl border border-slate-200/80 bg-white transition-colors cursor-pointer"
        title="Notifications"
      >
        <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs border-2 border-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown Panel */}
      {open && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#062343]">Notifications</h3>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingAll}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0098DA] hover:text-[#0A3663] transition-colors cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* Filter Tabs for Super Admin */}
          {role === 'superadmin' && (
            <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-1.5 bg-white">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  activeTab === 'all'
                    ? 'bg-[#0A3663] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('enrollment')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  activeTab === 'enrollment'
                    ? 'bg-[#0098DA] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>Enrollments</span>
                {enrollmentUnreadCount > 0 && (
                  <span
                    className={`px-1.5 rounded-full text-[9px] font-extrabold ${
                      activeTab === 'enrollment'
                        ? 'bg-white text-[#0098DA]'
                        : 'bg-sky-100 text-[#0098DA]'
                    }`}
                  >
                    {enrollmentUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin_change')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  activeTab === 'admin_change'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>Admin Changes</span>
                {adminChangeUnreadCount > 0 && (
                  <span
                    className={`px-1.5 rounded-full text-[9px] font-extrabold ${
                      activeTab === 'admin_change'
                        ? 'bg-white text-amber-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {adminChangeUnreadCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Notification Items List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {visibleList.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400 space-y-1.5">
                <Bell className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-semibold text-slate-500">No notifications yet</p>
                <p className="text-[11px] text-slate-400">
                  {role === 'superadmin'
                    ? 'New student enrollments and admin activity alerts will appear here.'
                    : 'New student enrollment alerts will appear here.'}
                </p>
              </div>
            ) : (
              visibleList.map((item) => {
                const isEnrollment = item.type === 'enrollment';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      item.isRead
                        ? 'bg-white hover:bg-slate-50'
                        : 'bg-sky-50/55 hover:bg-sky-50'
                    }`}
                  >
                    {/* Category Icon */}
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                        isEnrollment
                          ? 'bg-sky-100 text-[#0098DA] border-sky-200'
                          : 'bg-amber-100 text-amber-700 border-amber-200'
                      }`}
                    >
                      {isEnrollment ? (
                        <GraduationCap className="w-4 h-4" />
                      ) : (
                        <ShieldAlert className="w-4 h-4" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#062343] truncate">
                          {item.title}
                        </span>
                        {!item.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#0098DA] shrink-0" />
                        )}
                      </div>

                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
                        {item.message}
                      </p>

                      <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-400 flex-wrap">
                        {item.module && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                            {item.module}
                          </span>
                        )}
                        {item.actorUsername && (
                          <span className="font-mono text-amber-700 font-semibold">
                            @{item.actorUsername}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 ml-auto">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
