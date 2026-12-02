import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '@/store/useUiStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { formatDateTime } from '@/lib/utils';
import { NotificationDateBucket, NotificationItem } from '@/types';
import { format, parseISO } from 'date-fns';
import {
  Bell,
  X,
  CheckCheck,
  CalendarCheck,
  AlertTriangle,
  FileCheck,
  UserCheck,
  MapPin,
  Calendar,
  Briefcase,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type FilterTab = 'all' | 'overdue' | 'today' | 'visits' | 'date';

const BUCKET_META: Record<
  NotificationDateBucket,
  { title: string; badgeClass: string; dotClass: string }
> = {
  overdue: {
    title: 'Overdue Action Needed',
    badgeClass: 'bg-status-clay/15 text-status-clay border-status-clay/30',
    dotClass: 'bg-status-clay',
  },
  today: {
    title: 'Today Schedule',
    badgeClass: 'bg-gold/15 text-gold border-gold/40',
    dotClass: 'bg-gold',
  },
  tomorrow: {
    title: 'Tomorrow Schedule',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  upcoming: {
    title: 'Upcoming Dates',
    badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    dotClass: 'bg-sky-400',
  },
};

export function NotificationDrawer() {
  const { notificationsDrawerOpen, setNotificationsDrawerOpen } = useUiStore();
  const { notifications, markAsRead, markAllAsRead, dismissNotification } = useNotificationStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'overdue') {
      return notifications.filter((n) => n.dateBucket === 'overdue');
    }
    if (activeTab === 'today') {
      return notifications.filter((n) => n.dateBucket === 'today');
    }
    if (activeTab === 'visits') {
      return notifications.filter((n) => n.type === 'site_visit');
    }
    if (activeTab === 'date') {
      return notifications.filter((n) => n.dueDate === selectedDate);
    }
    return notifications;
  }, [notifications, activeTab, selectedDate]);

  // Group notifications cleanly by date (YYYY-MM-DD) or 'Recent Updates'
  const groupedSections = useMemo(() => {
    const groups = new Map<string, { label: string; bucket?: NotificationDateBucket; items: NotificationItem[] }>();

    for (const notif of filteredNotifications) {
      const key = notif.dueDate || 'general';
      if (!groups.has(key)) {
        let label = 'Recent Updates';
        if (notif.dueDate) {
          try {
            const parsed = parseISO(notif.dueDate);
            const dateStr = format(parsed, 'EEE, d MMM yyyy');
            if (notif.dateBucket === 'overdue') label = `Overdue • ${dateStr}`;
            else if (notif.dateBucket === 'today') label = `Today • ${dateStr}`;
            else if (notif.dateBucket === 'tomorrow') label = `Tomorrow • ${dateStr}`;
            else label = dateStr;
          } catch {
            label = notif.dueDate;
          }
        }
        groups.set(key, { label, bucket: notif.dateBucket, items: [] });
      }
      groups.get(key)!.items.push(notif);
    }

    return Array.from(groups.entries());
  }, [filteredNotifications]);

  if (!notificationsDrawerOpen) return null;

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'site_visit':
        return <MapPin className="w-4 h-4 text-emerald-400" />;
      case 'followup':
        return <CalendarCheck className="w-4 h-4 text-bronze" />;
      case 'handover':
        return <Briefcase className="w-4 h-4 text-gold" />;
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

  const handleNotificationClick = (notif: NotificationItem) => {
    markAsRead(notif.id);
    setNotificationsDrawerOpen(false);
    if (notif.linkUrl) {
      navigate(notif.linkUrl);
    } else if (notif.leadId) {
      navigate(`/leads/${notif.leadId}`);
    }
  };

  const overdueCount = notifications.filter((n) => n.dateBucket === 'overdue').length;
  const todayCount = notifications.filter((n) => n.dateBucket === 'today').length;
  const visitsCount = notifications.filter((n) => n.type === 'site_visit').length;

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
            <div>
              <h3 className="font-serif font-semibold text-base text-ink">
                Date-Wise Alerts &amp; Visits
              </h3>
              <p className="text-[10px] text-muted-text">
                Live scheduled visits, follow-ups &amp; handovers by date
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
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

        {/* Date Filter Tabs + Date Picker */}
        <div className="px-4 py-2.5 border-b border-border/60 bg-surface-subtle/40 space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all' as FilterTab, label: `All (${notifications.length})` },
              { id: 'overdue' as FilterTab, label: `Overdue (${overdueCount})` },
              { id: 'today' as FilterTab, label: `Today (${todayCount})` },
              { id: 'visits' as FilterTab, label: `Site Visits (${visitsCount})` },
              { id: 'date' as FilterTab, label: 'Pick Date' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'px-2.5 py-1 rounded-chip text-[10px] font-mono whitespace-nowrap border transition-colors',
                  activeTab === tab.id
                    ? 'bg-ink text-gold border-gold/50 font-bold'
                    : 'bg-surface border-border text-muted-text hover:text-ink'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'date' && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-muted-text flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-gold" />
                Schedule for date:
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-8 px-2.5 rounded-input border border-border bg-surface text-xs font-mono text-ink focus:outline-none focus:border-gold"
              />
            </div>
          )}
        </div>

        {/* Date-Grouped Notification List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {groupedSections.length === 0 ? (
            <div className="py-12 text-center text-muted-text space-y-2">
              <Bell className="w-8 h-8 mx-auto opacity-30 stroke-[1.5]" />
              <p className="text-xs font-medium">
                {activeTab === 'date'
                  ? `No site visits or follow-ups scheduled for ${selectedDate}.`
                  : 'All caught up! No pending date notifications.'}
              </p>
            </div>
          ) : (
            groupedSections.map(([dateKey, group]) => {
              const bucketMeta = group.bucket ? BUCKET_META[group.bucket] : null;
              return (
                <div key={dateKey} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      {bucketMeta && (
                        <span className={cn('w-2 h-2 rounded-full', bucketMeta.dotClass)} />
                      )}
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-text">
                        {group.label}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-muted-text">
                      {group.items.length} item{group.items.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {group.items.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={cn(
                        'p-3 rounded-card border transition-all cursor-pointer select-none group relative',
                        notif.read
                          ? 'border-border/60 bg-surface/60 opacity-75'
                          : 'border-border bg-surface-subtle/50 shadow-sm hover:border-gold/50'
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 p-1.5 rounded-lg bg-surface border border-border shrink-0">
                          {getIcon(notif.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-ink truncate">
                              {notif.title}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {!notif.read && (
                                <span className="w-2 h-2 rounded-full bg-gold shrink-0" />
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  dismissNotification(notif.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-muted-text hover:text-status-clay transition-opacity"
                                title="Dismiss notification"
                                aria-label="Dismiss notification"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <p className="text-[11px] text-muted-text mt-0.5 leading-relaxed line-clamp-2">
                            {notif.message}
                          </p>

                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {notif.categoryLabel && (
                              <span
                                className={cn(
                                  'text-[9px] font-mono px-1.5 py-0.5 rounded border font-semibold',
                                  notif.dateBucket
                                    ? BUCKET_META[notif.dateBucket].badgeClass
                                    : 'border-border text-muted-text'
                                )}
                              >
                                {notif.categoryLabel}
                              </span>
                            )}
                            <span className="text-[10px] text-muted-text/80 font-mono">
                              {notif.dueDate
                                ? `${notif.dueDate}${notif.dueTime ? ` • ${notif.dueTime}` : ''}`
                                : formatDateTime(notif.timestamp)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
