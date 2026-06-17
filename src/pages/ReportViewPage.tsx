import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Download,
  BarChart2,
  LineChart as LineChartIcon,
  PieChart as PieChartIcon,
  AreaChart as AreaChartIcon,
  Table2,
  ScatterChart as ScatterChartIcon,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type { ChartType, QueryRequest } from '../../shared/types';
import { useReportStore } from '../stores/report.store';
import ChartRenderer from '../components/chart/ChartRenderer';
import DrillDownBreadcrumb from '../components/chart/DrillDownBreadcrumb';
import DataTable from '../components/chart/DataTable';

const CHART_TOGGLE: { type: ChartType; icon: typeof BarChart2; label: string }[] = [
  { type: 'bar', icon: BarChart2, label: '柱状图' },
  { type: 'line', icon: LineChartIcon, label: '折线图' },
  { type: 'pie', icon: PieChartIcon, label: '饼图' },
  { type: 'area', icon: AreaChartIcon, label: '面积图' },
  { type: 'scatter', icon: ScatterChartIcon, label: '散点图' },
  { type: 'table', icon: Table2, label: '数据表格' },
];

export default function ReportViewPage() {
  const { id } = useParams<{ id: string }>();
  const {
    currentReport,
    queryResult,
    loading,
    error,
    drillPath,
    drillFilters,
    fetchReports,
    executeReport,
    drillDown,
    goBackToLevel,
  } = useReportStore();

  const [activeChartType, setActiveChartType] = useState<ChartType>('bar');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [asyncPolling, setAsyncPolling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const buildRequest = useCallback((): QueryRequest | null => {
    if (!currentReport) return null;
    const levels = currentReport.config.drillDown?.levels ?? [];
    const currentDepth = drillFilters.length;
    let dimensions = currentReport.config.dimensions;
    if (levels.length > 0 && currentDepth < levels.length) {
      const level = levels[currentDepth];
      dimensions = [{ column: level.column, alias: level.column }];
    } else if (levels.length > 0 && currentDepth >= levels.length) {
      dimensions = currentReport.config.dimensions;
    }
    return {
      dataSourceId: currentReport.dataSourceId,
      tableName: currentReport.tableName,
      dimensions,
      measures: currentReport.config.measures,
      filters: currentReport.config.filters,
      sorts: currentReport.config.sorts,
      limit: currentReport.config.limit,
      drillDownFilters: drillFilters,
    };
  }, [currentReport, drillFilters]);

  const runQuery = useCallback(async () => {
    const request = buildRequest();
    if (!request) return;
    await executeReport(request);
  }, [buildRequest, executeReport]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      await fetchReports();
      const report = useReportStore.getState().reports.find((r) => r.id === id);
      if (report) {
        useReportStore.setState({ currentReport: report, drillPath: [], drillFilters: [] });
        setActiveChartType(report.chartType);
        const levels = report.config.drillDown?.levels ?? [];
        const initialDepth = 0;
        let dimensions = report.config.dimensions;
        if (levels.length > 0) {
          dimensions = [{ column: levels[0].column, alias: levels[0].column }];
        }
        const request: QueryRequest = {
          dataSourceId: report.dataSourceId,
          tableName: report.tableName,
          dimensions,
          measures: report.config.measures,
          filters: report.config.filters,
          sorts: report.config.sorts,
          limit: report.config.limit,
        };
        const res = await fetch('/api/reports/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        });
        if (!res.ok) return;
        const response = await res.json();
        if (response.type === 'async' && response.taskId) {
          setAsyncPolling(true);
          pollTask(response.taskId);
        } else {
          useReportStore.setState({ queryResult: response.data ?? null });
        }
      }
    })();
  }, [id, fetchReports]);

  const pollTask = async (taskId: string) => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) return;
        const task = await res.json();
        if (task.status === 'completed') {
          clearInterval(interval);
          setAsyncPolling(false);
          useReportStore.setState({ queryResult: task.result ?? null, loading: false });
          setToast('查询完成');
          setTimeout(() => setToast(null), 3000);
        } else if (task.status === 'failed') {
          clearInterval(interval);
          setAsyncPolling(false);
          useReportStore.setState({ error: task.error ?? '查询失败', loading: false });
        }
      } catch {
        clearInterval(interval);
        setAsyncPolling(false);
      }
    }, 2000);
  };

  useEffect(() => {
    if (drillFilters.length > 0 && currentReport) {
      runQuery();
    }
  }, [drillFilters, currentReport, runQuery]);

  const handleDrillDown = (column: string, value: string | number) => {
    if (!currentReport?.config.drillDown) return;
    const level = currentReport.config.drillDown.levels[drillPath.length];
    if (!level) return;
    drillDown({ column, value });
  };

  const handleBreadcrumbNavigate = (index: number) => {
    if (index === -1) {
      goBackToLevel(0);
    } else {
      goBackToLevel(index + 1);
    }
  };

  const breadcrumbPath = drillPath.map((f, i) => {
    const level = currentReport?.config.drillDown?.levels[i];
    return { level: f.column, label: level?.label ?? f.column, value: f.value };
  });

  const handleExport = () => {
    if (!queryResult || !currentReport) return;
    const csv = [
      queryResult.columns.join(','),
      ...queryResult.rows.map((row) =>
        queryResult.columns.map((c) => JSON.stringify(row[c] ?? '')).join(',')
      ),
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentReport.title}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !queryResult) {
    return (
      <div className="space-y-6">
        <Link to="/reports" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          返回报表列表
        </Link>
        <div className="glass-card p-6 min-h-[500px] flex items-center justify-center">
          <div className="skeleton w-full h-64" />
        </div>
      </div>
    );
  }

  if (error && !queryResult) {
    return (
      <div className="space-y-6">
        <Link to="/reports" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          返回报表列表
        </Link>
        <div className="glass-card p-6 min-h-[500px] flex items-center justify-center">
          <div className="flex items-center gap-2 text-red-400">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/reports" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        返回报表列表
      </Link>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-cyan-400" />
          <h2 className="text-2xl font-semibold font-[var(--font-heading)]">
            {currentReport?.title ?? '报表查看'}
          </h2>
        </div>
        <button onClick={handleExport} className="btn-secondary" disabled={!queryResult}>
          <Download className="w-4 h-4" />
          导出
        </button>
      </div>

      <div className="flex items-center gap-2">
        {CHART_TOGGLE.map(({ type, icon: Icon, label }) => (
          <button
            key={type}
            onClick={() => {
              setActiveChartType(type);
              setViewMode(type === 'table' ? 'table' : 'chart');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeChartType === type
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => setViewMode('chart')}
          className={`text-sm px-3 py-1 rounded-md transition-all ${viewMode === 'chart' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}
        >
          图表视图
        </button>
        <button
          onClick={() => setViewMode('table')}
          className={`text-sm px-3 py-1 rounded-md transition-all ${viewMode === 'table' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}
        >
          数据表格
        </button>
      </div>

      <DrillDownBreadcrumb path={breadcrumbPath} onNavigate={handleBreadcrumbNavigate} />

      <div className="glass-card p-6">
        {asyncPolling ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            <span className="text-slate-400 text-sm">查询中...</span>
          </div>
        ) : viewMode === 'chart' ? (
          <ChartRenderer
            chartType={activeChartType === 'table' ? 'bar' : activeChartType}
            data={queryResult}
            onDrillDown={currentReport?.config.drillDown ? handleDrillDown : undefined}
          />
        ) : (
          <DataTable data={queryResult} />
        )}
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 px-4 py-2.5 rounded-lg text-sm shadow-xl animate-pulse">
          {toast}
        </div>
      )}
    </div>
  );
}
