import { create } from 'zustand';
import type { Notification } from '../../shared/types';

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
}

interface NotificationActions {
  fetchNotifications: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState & NotificationActions>(
  (set) => ({
    notifications: [],
    unreadCount: 0,

    fetchNotifications: async () => {
      try {
        const res = await fetch('/api/notifications?userId=u-admin');
        if (!res.ok) throw new Error('Failed to fetch notifications');
        const json = await res.json();
        const data: Notification[] = json.data ?? json;
        set({
          notifications: data,
          unreadCount: data.filter((n) => !n.read).length,
        });
      } catch {
      }
    },

    markRead: async (id) => {
      try {
        const res = await fetch(`/api/notifications/${id}/read`, {
          method: 'PUT',
        });
        if (!res.ok) return;
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
          unreadCount: Math.max(0, state.unreadCount - 1),
        }));
      } catch {
      }
    },

    markAllRead: async () => {
      try {
        const res = await fetch('/api/notifications/read-all', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: 'u-admin' }),
        });
        if (!res.ok) return;
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
          unreadCount: 0,
        }));
      } catch {
      }
    },
  })
);
