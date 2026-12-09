import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { NotificationItem, Lead, FollowUp, Project, User } from '@/types';
import { SEED_NOTIFICATIONS } from '@/data/seed';
import { formatISO } from 'date-fns';
import { generateDateWiseNotifications } from '@/lib/dateNotifications';

interface NotificationState {
  notifications: NotificationItem[];
  manualNotifications: NotificationItem[];
  readIds: string[];
  dismissedIds: string[];
  addNotification: (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => void;
  refreshDateNotifications: (input: {
    leads: Lead[];
    followUps: FollowUp[];
    projects?: Project[];
    referenceDate?: Date;
    viewer?: User | null;
  }) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  dismissNotification: (id: string) => void;
  unreadCount: () => number;
  resetData: () => void;
}

function mergeNotifications(
  dateItems: NotificationItem[],
  manualItems: NotificationItem[],
  readIds: string[],
  dismissedIds: string[]
): NotificationItem[] {
  const readSet = new Set(readIds);
  const dismissedSet = new Set(dismissedIds);
  const cleanedManual = manualItems
    .filter((m) => !dismissedSet.has(m.id))
    .map((m) => ({ ...m, read: m.read || readSet.has(m.id) }));

  // Date-wise schedule notifications first (Overdue -> Today -> Tomorrow -> Upcoming), then recent manual alerts
  return [...dateItems, ...cleanedManual];
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: SEED_NOTIFICATIONS,
      manualNotifications: [],
      readIds: [],
      dismissedIds: [],

      addNotification: (item) => {
        const newNotif: NotificationItem = {
          ...item,
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: formatISO(new Date()),
          read: false,
        };
        set((state) => {
          const nextManual = [newNotif, ...state.manualNotifications].slice(0, 100);
          const dateOnly = state.notifications.filter((n) => n.id.startsWith('dw-'));
          return {
            manualNotifications: nextManual,
            notifications: mergeNotifications(dateOnly, nextManual, state.readIds, state.dismissedIds),
          };
        });
      },

      refreshDateNotifications: ({ leads, followUps, projects = [], referenceDate, viewer }) => {
        const state = get();
        const dateItems = generateDateWiseNotifications({
          leads,
          followUps,
          projects,
          referenceDate,
          readIds: state.readIds,
          dismissedIds: state.dismissedIds,
          viewer,
        });
        const merged = mergeNotifications(
          dateItems,
          state.manualNotifications,
          state.readIds,
          state.dismissedIds
        );
        set({ notifications: merged });
      },

      markAsRead: (id) => {
        set((state) => {
          const nextReadIds = state.readIds.includes(id)
            ? state.readIds
            : [id, ...state.readIds].slice(0, 500);
          return {
            readIds: nextReadIds,
            manualNotifications: state.manualNotifications.map((n) =>
              n.id === id ? { ...n, read: true } : n
            ),
            notifications: state.notifications.map((n) =>
              n.id === id ? { ...n, read: true } : n
            ),
          };
        });
      },

      markAllAsRead: () => {
        set((state) => {
          const allIds = state.notifications.map((n) => n.id);
          const nextReadIds = Array.from(new Set([...allIds, ...state.readIds])).slice(0, 500);
          return {
            readIds: nextReadIds,
            manualNotifications: state.manualNotifications.map((n) => ({ ...n, read: true })),
            notifications: state.notifications.map((n) => ({ ...n, read: true })),
          };
        });
      },

      dismissNotification: (id) => {
        set((state) => {
          const nextDismissed = state.dismissedIds.includes(id)
            ? state.dismissedIds
            : [id, ...state.dismissedIds].slice(0, 500);
          return {
            dismissedIds: nextDismissed,
            manualNotifications: state.manualNotifications.filter((n) => n.id !== id),
            notifications: state.notifications.filter((n) => n.id !== id),
          };
        });
      },

      unreadCount: () => {
        return get().notifications.filter((n) => !n.read).length;
      },

      resetData: () =>
        set({
          notifications: [],
          manualNotifications: [],
          readIds: [],
          dismissedIds: [],
        }),
    }),
    {
      name: 'eus_notification_storage',
      version: 5,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 5) {
          return {
            notifications: [],
            manualNotifications: [],
            readIds: Array.isArray(persistedState?.readIds) ? persistedState.readIds : [],
            dismissedIds: Array.isArray(persistedState?.dismissedIds) ? persistedState.dismissedIds : [],
          };
        }
        return persistedState;
      },
    }
  )
);
