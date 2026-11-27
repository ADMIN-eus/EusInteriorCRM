import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { NotificationItem } from '@/types';
import { SEED_NOTIFICATIONS } from '@/data/seed';
import { formatISO } from 'date-fns';

interface NotificationState {
  notifications: NotificationItem[];
  addNotification: (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  unreadCount: () => number;
  resetData: () => void;
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: SEED_NOTIFICATIONS,

      addNotification: (item) => {
        const newNotif: NotificationItem = {
          ...item,
          id: `n-${Date.now()}`,
          timestamp: formatISO(new Date()),
          read: false,
        };
        set((state) => ({
          notifications: [newNotif, ...state.notifications],
        }));
      },

      markAsRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        }));
      },

      markAllAsRead: () => {
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
        }));
      },

      unreadCount: () => {
        return get().notifications.filter((n) => !n.read).length;
      },

      resetData: () => set({ notifications: [] }),
    }),
    {
      name: 'eus_notification_storage',
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 3) {
          return {
            ...persistedState,
            notifications: [],
          };
        }
        return persistedState;
      },
    }
  )
);
