import { create } from 'zustand';
import type {
  Report,
  QueryResult,
  DrillDownFilter,
  QueryRequest,
} from '../../shared/types';

interface ReportState {
  reports: Report[];
  currentReport: Report | null;
  queryResult: QueryResult | null;
  loading: boolean;
  error: string | null;
  drillPath: DrillDownFilter[];
  drillFilters: DrillDownFilter[];
}

interface ReportActions {
  fetchReports: () => Promise<void>;
  createReport: (
    data: Omit<Report, 'id' | 'createdBy' | 'isFavorite' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateReport: (id: string, data: Partial<Report>) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  executeReport: (request: QueryRequest) => Promise<void>;
  drillDown: (filter: DrillDownFilter) => void;
  goBackToLevel: (level: number) => void;
}

export const useReportStore = create<ReportState & ReportActions>(
  (set, get) => ({
    reports: [],
    currentReport: null,
    queryResult: null,
    loading: false,
    error: null,
    drillPath: [],
    drillFilters: [],

    fetchReports: async () => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/reports?userId=u-admin');
        if (!res.ok) throw new Error('Failed to fetch reports');
        const json = await res.json();
        set({ reports: json.data ?? [], loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    createReport: async (data) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('Failed to create report');
        const json = await res.json();
        const report = json.data ?? json;
        set((state) => ({
          reports: [...state.reports, report],
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    updateReport: async (id, data) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/reports/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('Failed to update report');
        const json = await res.json();
        const updated = json.data ?? json;
        set((state) => ({
          reports: state.reports.map((r) => (r.id === id ? updated : r)),
          currentReport:
            state.currentReport?.id === id ? updated : state.currentReport,
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    deleteReport: async (id) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/reports/${id}`, {
          method: 'DELETE',
        });
        if (!res.ok) throw new Error('Failed to delete report');
        set((state) => ({
          reports: state.reports.filter((r) => r.id !== id),
          currentReport:
            state.currentReport?.id === id ? null : state.currentReport,
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    toggleFavorite: async (id) => {
      try {
        const res = await fetch(`/api/reports/${id}/favorite`, {
          method: 'POST',
        });
        if (!res.ok) throw new Error('Failed to toggle favorite');
        set((state) => ({
          reports: state.reports.map((r) =>
            r.id === id ? { ...r, isFavorite: !r.isFavorite } : r
          ),
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    },

    executeReport: async (request) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/reports/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        });
        if (!res.ok) throw new Error('Failed to execute report');
        const response = await res.json();
        set({
          queryResult: response.data ?? null,
          loading: false,
        });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    drillDown: (filter) => {
      const { drillPath, drillFilters } = get();
      set({
        drillPath: [...drillPath, filter],
        drillFilters: [...drillFilters, filter],
      });
    },

    goBackToLevel: (level) => {
      const { drillFilters } = get();
      set({
        drillPath: drillFilters.slice(0, level),
        drillFilters: drillFilters.slice(0, level),
      });
    },
  })
);
