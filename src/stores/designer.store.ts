import { create } from 'zustand';
import type {
  ChartType,
  DimensionField,
  MeasureField,
  FilterCondition,
  SortRule,
  DrillDownLevel,
  QueryResult,
} from '../../shared/types';

interface DesignerState {
  editingReportId: string | null;
  selectedDataSourceId: string;
  selectedTableName: string;
  dimensions: DimensionField[];
  measures: MeasureField[];
  filters: FilterCondition[];
  sorts: SortRule[];
  chartType: ChartType;
  drillDownLevels: DrillDownLevel[];
  limit: number;
  previewResult: QueryResult | null;
  loading: boolean;
}

interface DesignerActions {
  setEditingReportId: (id: string | null) => void;
  setDataSource: (id: string) => void;
  setTable: (name: string) => void;
  addDimension: (dim: DimensionField) => void;
  removeDimension: (column: string) => void;
  addMeasure: (measure: MeasureField) => void;
  removeMeasure: (column: string) => void;
  updateMeasure: (column: string, data: Partial<MeasureField>) => void;
  addFilter: (filter: FilterCondition) => void;
  removeFilter: (index: number) => void;
  updateFilter: (index: number, data: Partial<FilterCondition>) => void;
  addSort: (sort: SortRule) => void;
  removeSort: (index: number) => void;
  setChartType: (chartType: ChartType) => void;
  addDrillLevel: (level: DrillDownLevel) => void;
  removeDrillLevel: (index: number) => void;
  setLimit: (limit: number) => void;
  previewQuery: () => Promise<void>;
  saveReport: (
    title: string,
    description?: string
  ) => Promise<string | null>;
  reset: () => void;
}

const initialState: DesignerState = {
  editingReportId: null,
  selectedDataSourceId: '',
  selectedTableName: '',
  dimensions: [],
  measures: [],
  filters: [],
  sorts: [],
  chartType: 'bar',
  drillDownLevels: [],
  limit: 100,
  previewResult: null,
  loading: false,
};

export const useDesignerStore = create<DesignerState & DesignerActions>(
  (set, get) => ({
    ...initialState,

    setEditingReportId: (id) => set({ editingReportId: id }),

    setDataSource: (id) =>
      set({ selectedDataSourceId: id, selectedTableName: '', dimensions: [], measures: [], filters: [], sorts: [], drillDownLevels: [] }),

    setTable: (name) =>
      set({ selectedTableName: name, dimensions: [], measures: [], filters: [], sorts: [], drillDownLevels: [] }),

    addDimension: (dim) =>
      set((s) => ({ dimensions: [...s.dimensions, dim] })),

    removeDimension: (column) =>
      set((s) => ({ dimensions: s.dimensions.filter((d) => d.column !== column) })),

    addMeasure: (measure) =>
      set((s) => ({ measures: [...s.measures, measure] })),

    removeMeasure: (column) =>
      set((s) => ({ measures: s.measures.filter((m) => m.column !== column) })),

    updateMeasure: (column, data) =>
      set((s) => ({
        measures: s.measures.map((m) =>
          m.column === column ? { ...m, ...data } : m
        ),
      })),

    addFilter: (filter) =>
      set((s) => ({ filters: [...s.filters, filter] })),

    removeFilter: (index) =>
      set((s) => ({ filters: s.filters.filter((_, i) => i !== index) })),

    updateFilter: (index, data) =>
      set((s) => ({
        filters: s.filters.map((f, i) =>
          i === index ? { ...f, ...data } : f
        ),
      })),

    addSort: (sort) =>
      set((s) => ({ sorts: [...s.sorts, sort] })),

    removeSort: (index) =>
      set((s) => ({ sorts: s.sorts.filter((_, i) => i !== index) })),

    setChartType: (chartType) => set({ chartType }),

    addDrillLevel: (level) =>
      set((s) => ({ drillDownLevels: [...s.drillDownLevels, level] })),

    removeDrillLevel: (index) =>
      set((s) => ({ drillDownLevels: s.drillDownLevels.filter((_, i) => i !== index) })),

    setLimit: (limit) => set({ limit }),

    previewQuery: async () => {
      const { selectedDataSourceId, selectedTableName, dimensions, measures, filters, sorts, limit } = get();
      if (!selectedDataSourceId || !selectedTableName) return;
      set({ loading: true });
      try {
        const res = await fetch('/api/reports/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dataSourceId: selectedDataSourceId,
            tableName: selectedTableName,
            dimensions,
            measures,
            filters,
            sorts,
            limit,
          }),
        });
        if (!res.ok) throw new Error('Failed to execute preview');
        const response = await res.json();
        set({ previewResult: response.data ?? null, loading: false });
      } catch {
        set({ loading: false });
      }
    },

    saveReport: async (title, description) => {
      const { editingReportId, selectedDataSourceId, selectedTableName, dimensions, measures, filters, sorts, chartType, drillDownLevels, limit } = get();
      if (!selectedDataSourceId || !selectedTableName) return null;
      set({ loading: true });
      try {
        const body = JSON.stringify({
          title,
          description,
          dataSourceId: selectedDataSourceId,
          tableName: selectedTableName,
          config: {
            dimensions,
            measures,
            filters,
            sorts,
            drillDown: { levels: drillDownLevels },
            limit,
          },
          chartType,
        });
        let res;
        let reportId = editingReportId;
        if (editingReportId) {
          res = await fetch(`/api/reports/${editingReportId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body,
          });
        } else {
          res = await fetch('/api/reports', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
          });
        }
        if (!res.ok) throw new Error('Failed to save report');
        const json = await res.json();
        const report = json.data ?? json;
        reportId = report.id || editingReportId;
        set({ loading: false });
        return reportId;
      } catch {
        set({ loading: false });
        return null;
      }
    },

    reset: () => set(initialState),
  })
);
