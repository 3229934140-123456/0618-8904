import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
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
  Pencil,
  Share2,
  Clock,
} from 'lucide-react';
import type { ChartType, QueryRequest, AsyncTask } from '../../shared/types';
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
  const location = useLocation();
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
  const [asyncTask, setAsyncTask] = useState<AsyncTask | null>(null);
  const [asyncPolling, setAsyncPolling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [permission, setPermission] = useState<{ canView: boolean; canEdit: boolean }>({ canView: true, canEdit: true });
  const pollingRef = useRef<number | null>(null);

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

  const fetchPermission = useCallback(async (reportId: string) => {
    try {
      const res = await fetch(`/api/reports/${reportId}/permission?userId=u-admin`);
      if (res.status === 403) {
        setPermission({ canView: false, canEdit: false });
        return;
      }
      const json = await res.json();
      if (json.success && json.data) {
        setPermission(json.data);
      }
    } catch {
      setPermission({ canView: true, canEdit: true });
    }
  }, []);

  const pollTask = useCallback(async (taskId: string) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }
    setAsyncPolling(true);

    const doPoll = async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) {
          stopPolling();
          return;
        }
        const task = await res.json();
        setAsyncTask(task);

        if (task.status === 'completed') {
          stopPolling();
          useReportStore.setState({ queryResult: task.result ?? null, loading: false, error: null });
          setAsyncPolling(false);
          setToast('查询完成');
          setTimeout(() => setToast(null), 3000);
        } else if (task.status === 'failed') {
          stopPolling();
          useReportStore.setState({ error: task.error ?? '查询失败', loading: false, queryResult: null });
          setAsyncPolling(false);
        }
      } catch {
        stopPolling();
        setAsyncPolling(false);
      }
    };

    const stopPolling = () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };

    pollingRef.current = window.setInterval(doPoll, 2000);
    doPoll();

    return () => stopPolling();
  }, []);

  const runInitialQuery = useCallback(async (report: { id: string; config: any; dataSourceId: string; tableName: string }) => {
    const levels = report.config.drillDown?.levels ?? [];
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
      userId: 'u-admin',
      reportId: report.id,
    } as any;

    useReportStore.setState({ loading: true, error: null });
    try {
      const res = await fetch('/api/reports/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (!res.ok) {
        const err = await res.json();
        useReportStore.setState({ error: err.error ?? '查询失败', loading: false });
        return;
      }
      const response = await res.json();
      if (response.type === 'async' && response.taskId) {
        setAsyncTask({ id: response.taskId, reportId: report.id, status: 'pending', createdAt: new Date().toISOString() });
        pollTask(response.taskId);
      } else {
        useReportStore.setState({ queryResult: response.data ?? null, loading: false });
      }
    } catch (err: any) {
      useReportStore.setState({ error: err.message ?? '查询失败', loading: false });
    }
  }, [pollTask]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      await fetchReports();
      const report = useReportStore.getState().reports.find((r) => r.id === id);
      if (report) {
        useReportStore.setState({ currentReport: report, drillPath: [], drillFilters: [] });
        setActiveChartType(report.chartType);
        await fetchPermission(report.id);

        const params = new URLSearchParams(location.search);
        const taskId = params.get('taskId');
        if (taskId) {
          pollTask(taskId);
        } else {
          runInitialQuery(report);
        }
      }
    })();

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [id, fetchReports, fetchPermission, pollTask, runInitialQuery, location.search]);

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

  const handleShare = async () => {
    if (!currentReport || !permission.canEdit) return;
    const userId = prompt('请输入要分享的用户ID（多个用逗号分隔）');
    if (!userId) return;
    const userIds = userId.split(',').map(u => u.trim()).filter(Boolean);
    if (userIds.length === 0) return;
    try {
      await fetch(`/api/reports/${currentReport.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds, permission: 'view' }),
      });
      setToast('分享成功');
      setTimeout(() => setToast(null), 2000);
    } catch {
      setToast('分享失败');
      setTimeout(() => setToast(null), 2000);
    }
  };

  if (!permission.canView) {
    return (
      <div className="space-y-6">
        <Link to="/reports" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          返回报表列表
        </Link>
        <div className="glass-card p-12 min-h-[400px] flex flex-col items-center justify-center">
          <AlertCircle className="w-12 h-12 text-rose-400 mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">无访问权限</h3>
          <p className="text-slate-400">您没有查看此报表的权限，请联系报表所有者申请</p>
        </div>
      </div>
    );
  }

  if (loading && !queryResult && !asyncPolling) {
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

  if (error && !queryResult && !asyncPolling) {
    return (
      <div className="space-y-6">
        <Link to="/reports" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          返回报表列表
        </Link>
        <div className="glass-card p-6 min-h-[500px] flex flex-col items-center justify-center gap-4">
          <div className="flex items-center gap-2 text-rose-400">
            <AlertCircle className="w-6 h-6" />
            <span className="text-lg">{error}</span>
          </div>
          <button onClick={() => currentReport && runInitialQuery(currentReport)} className="btn-primary">
            重新查询
          </button>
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
        <div className="flex items-center gap-2">
          {permission.canEdit && (
            <>
              <Link to={`/reports/designer/${currentReport?.id}`} className="btn-secondary">
                <Pencil className="w-4 h-4" />
                编辑
              </Link>
              <Link to={`/schedules?reportId=${currentReport?.id}`} className="btn-secondary">
                <Clock className="w-4 h-4" />
                定时任务
              </Link>
              <button onClick={handleShare} className="btn-secondary">
                <Share2 className="w-4 h-4" />
                分享
              </button>
            </>
          )}
          <button onClick={handleExport} className="btn-secondary" disabled={!queryResult}>
            <Download className="w-4 h-4" />
            导出
          </button>
        </div>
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
        {asyncTask && (
          <div className={`ml-auto flex items-center gap-2 text-xs px-3 py-1 rounded-full ${
            asyncTask.status === 'completed' ? 'bg-emerald-500/15 text-emerald-400' :
            asyncTask.status === 'failed' ? 'bg-rose-500/15 text-rose-400' :
            'bg-cyan-500/15 text-cyan-400'
          }`}>
            {asyncTask.status === 'pending' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {asyncTask.status === 'running' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {asyncTask.status === 'completed' && '查询完成'}
            {asyncTask.status === 'failed' && '查询失败'}
            {asyncTask.status === 'pending' && '等待执行'}
            {asyncTask.status === 'running' && '查询中...'}
          </div>
        )}
      </div>

      <DrillDownBreadcrumb path={breadcrumbPath} onNavigate={handleBreadcrumbNavigate} />

      <div className="glass-card p-6">
        {asyncPolling ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
            <div className="text-center">
              <p className="text-slate-300 font-medium">大数据量查询中</p>
              <p className="text-sm text-slate-500 mt-1">查询完成后会自动显示结果，也可在通知中心查看进度</p>
            </div>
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
