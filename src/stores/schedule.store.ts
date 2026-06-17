import { create } from 'zustand';
import type { ScheduleTask, TaskLog } from '../../shared/types';

interface ScheduleState {
  schedules: ScheduleTask[];
  loading: boolean;
  error: string | null;
  logs: TaskLog[];
}

interface ScheduleActions {
  fetchSchedules: () => Promise<void>;
  createSchedule: (
    data: Omit<ScheduleTask, 'id' | 'createdAt' | 'lastRunAt' | 'lastRunStatus'>
  ) => Promise<void>;
  updateSchedule: (
    id: string,
    data: Partial<ScheduleTask>
  ) => Promise<void>;
  deleteSchedule: (id: string) => Promise<void>;
  fetchLogs: (scheduleId: string) => Promise<void>;
}

export const useScheduleStore = create<ScheduleState & ScheduleActions>(
  (set) => ({
    schedules: [],
    loading: false,
    error: null,
    logs: [],

    fetchSchedules: async () => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/schedules');
        if (!res.ok) throw new Error('Failed to fetch schedules');
        const json = await res.json();
        set({ schedules: json.data ?? json, loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    createSchedule: async (data) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/schedules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('Failed to create schedule');
        const json = await res.json();
        const schedule = json.data ?? json;
        set((state) => ({
          schedules: [...state.schedules, schedule],
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    updateSchedule: async (id, data) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/schedules/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('Failed to update schedule');
        const json = await res.json();
        const updated = json.data ?? json;
        set((state) => ({
          schedules: state.schedules.map((s) =>
            s.id === id ? updated : s
          ),
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    deleteSchedule: async (id) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/schedules/${id}`, {
          method: 'DELETE',
        });
        if (!res.ok) throw new Error('Failed to delete schedule');
        set((state) => ({
          schedules: state.schedules.filter((s) => s.id !== id),
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    fetchLogs: async (scheduleId) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/schedules/${scheduleId}/logs`);
        if (!res.ok) throw new Error('Failed to fetch logs');
        const json = await res.json();
        set({ logs: json.data ?? json, loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },
  })
);
