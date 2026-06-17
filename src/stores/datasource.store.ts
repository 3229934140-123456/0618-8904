import { create } from 'zustand';
import type {
  DataSource,
  TableMeta,
  ColumnMeta,
  DataSourceConfig,
} from '../../shared/types';

interface DataSourceState {
  dataSources: DataSource[];
  loading: boolean;
  error: string | null;
  selectedDataSource: DataSource | null;
  tables: TableMeta[];
  selectedTable: TableMeta | null;
  columns: ColumnMeta[];
  previewData: Record<string, unknown>[] | null;
}

interface DataSourceActions {
  fetchDataSources: () => Promise<void>;
  createDataSource: (
    name: string,
    type: DataSource['type'],
    config: DataSourceConfig
  ) => Promise<void>;
  updateDataSource: (
    id: string,
    data: Partial<Pick<DataSource, 'name' | 'config'>>
  ) => Promise<void>;
  deleteDataSource: (id: string) => Promise<void>;
  testConnection: (id: string) => Promise<boolean>;
  selectDataSource: (ds: DataSource | null) => void;
  fetchTables: (dataSourceId: string) => Promise<void>;
  fetchColumns: (dataSourceId: string, tableName: string) => Promise<void>;
  fetchPreview: (
    dataSourceId: string,
    tableName: string,
    limit?: number
  ) => Promise<void>;
}

export const useDataSourceStore = create<DataSourceState & DataSourceActions>(
  (set) => ({
    dataSources: [],
    loading: false,
    error: null,
    selectedDataSource: null,
    tables: [],
    selectedTable: null,
    columns: [],
    previewData: null,

    fetchDataSources: async () => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/datasources');
        if (!res.ok) throw new Error('Failed to fetch data sources');
        const json = await res.json();
        set({ dataSources: json.data ?? json, loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    createDataSource: async (name, type, config) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch('/api/datasources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, type, config }),
        });
        if (!res.ok) throw new Error('Failed to create data source');
        const json = await res.json();
        const ds = json.data ?? json;
        set((state) => ({
          dataSources: [...state.dataSources, ds],
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    updateDataSource: async (id, data) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/datasources/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error('Failed to update data source');
        const json = await res.json();
        const updated = json.data ?? json;
        set((state) => ({
          dataSources: state.dataSources.map((ds) =>
            ds.id === id ? updated : ds
          ),
          selectedDataSource:
            state.selectedDataSource?.id === id
              ? updated
              : state.selectedDataSource,
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    deleteDataSource: async (id) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/datasources/${id}`, {
          method: 'DELETE',
        });
        if (!res.ok) throw new Error('Failed to delete data source');
        set((state) => ({
          dataSources: state.dataSources.filter((ds) => ds.id !== id),
          selectedDataSource:
            state.selectedDataSource?.id === id
              ? null
              : state.selectedDataSource,
          loading: false,
        }));
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    testConnection: async (id: string) => {
      try {
        const res = await fetch(`/api/datasources/${id}/test`, {
          method: 'POST',
        });
        const json = await res.json();
        return json.success === true;
      } catch {
        return false;
      }
    },

    selectDataSource: (ds) => {
      set({ selectedDataSource: ds, tables: [], columns: [], previewData: null });
    },

    fetchTables: async (dataSourceId) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(`/api/datasources/${dataSourceId}/tables`);
        if (!res.ok) throw new Error('Failed to fetch tables');
        const json = await res.json();
        set({ tables: json.data ?? json, loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    fetchColumns: async (dataSourceId, tableName) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(
          `/api/datasources/${dataSourceId}/tables/${tableName}/columns`
        );
        if (!res.ok) throw new Error('Failed to fetch columns');
        const json = await res.json();
        set({ columns: json.data ?? json, loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },

    fetchPreview: async (dataSourceId, tableName, limit = 50) => {
      set({ loading: true, error: null });
      try {
        const res = await fetch(
          `/api/datasources/${dataSourceId}/tables/${tableName}/preview?limit=${limit}`
        );
        if (!res.ok) throw new Error('Failed to fetch preview');
        const json = await res.json();
        set({ previewData: json.data ?? json, loading: false });
      } catch (err) {
        set({
          error: err instanceof Error ? err.message : 'Unknown error',
          loading: false,
        });
      }
    },
  })
);
