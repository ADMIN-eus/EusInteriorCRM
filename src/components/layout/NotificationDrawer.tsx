import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '@/store/useUiStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { formatDateTime } from '@/lib/utils';
import {
  Bell,
  X,
  CheckCheck,
  CalendarCheck,
  AlertTriangle,
  FileCheck,
  UserCheck,
  Flame,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function NotificationDrawer() {
  const { notificationsDrawerOpen, setNotificationsDrawerOpen } = useUiStore();
  const { notifications, markAsRead, markAllAsRead } = useNotificationStore();
  const navigate = useNavigate();

  if (!notificationsDrawerOpen) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'followup':
        return <CalendarCheck className="w-4 h-4 text-bronze" />;
      case 'stale_lead':
        return <AlertTriangle className="w-4 h-4 text-status-clay" />;
      case 'approval_request':
        return <FileCheck className="w-4 h-4 text-status-ochre" />;
      case 'assigned':
        return <UserCheck className="w-4 h-4 text-status-sage" />;
      default:
        return <Bell className="w-4 h-4 text-bronze" />;
    }
  };

  const handleNotificationClick = (id: string, leadId?: string) => {
    markAsRead(id);
    setNotificationsDrawerOpen(false);
    if (leadId) {
      navigate(`/leads/${leadId}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-xs animate-in fade-in"
        onClick={() => setNotificationsDrawerOpen(false)}
      />

      {/* Drawer */}
      <div className="relative w-full max-w-sm sm:max-w-md h-full bg-surface border-l border-border shadow-elevated flex flex-col z-10 animate-in slide-in-from-right duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-bronze" />
            <h3 className="font-serif font-semibold text-base text-ink">Notifications</h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={markAllAsRead}
              className="text-[11px] text-muted-text hover:text-ink flex items-center gap-1 px-2 py-1 rounded hover:bg-surface-subtle transition-colors"
              title="Mark all as read"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
            <button
              onClick={() => setNotificationsDrawerOpen(false)}
              className="p-1 rounded-input text-muted-text hover:text-ink"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-muted-text">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-30 stroke-[1.5]" />
              <p className="text-xs">All caught up! No notifications.</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => handleNotificationClick(notif.id, notif.leadId)}
                className={cn(
                  'p-3.5 rounded-card border transition-all cursor-pointer select-none',
                  notif.read
                    ? 'border-border/60 bg-surface/60 opacity-70'
                    : 'border-border bg-surface-subtle/40 shadow-sm hover:border-bronze/40'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 p-1.5 rounded-lg bg-surface border border-border shrink-0">
                    {getIcon(notif.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink truncate">{notif.title}</p>
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-bronze shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted-text mt-0.5 leading-relaxed line-clamp-2">
                      {notif.message}
                    </p>
                    <span className="text-[10px] text-muted-text/80 font-mono mt-1 block">
                      {formatDateTime(notif.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
