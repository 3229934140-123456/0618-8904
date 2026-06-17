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
  History,
  X,
  CheckCircle2,
  XCircle,
  Clock3,
  Play,
  Eye,
  Settings,
  ShieldCheck,
  Calendar,
  ChevronRight,
} from 'lucide-react';
import type { ChartType, QueryRequest, AsyncTask, PermissionDetails } from '../../shared/types';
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

const PERMISSION_ITEMS: { key: keyof PermissionDetails; label: string; icon: typeof Eye }[] = [
  { key: 'canView', label: '查看报表', icon: Eye },
  { key: 'canExecute', label: '执行查询', icon: Play },
  { key: 'canEdit', label: '编辑报表', icon: Pencil },
  { key: 'canShare', label: '分享报表', icon: Share2 },
  { key: 'canSchedule', label: '定时任务', icon: Calendar },
];

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function TaskStatusBadge({ status }: { status: AsyncTask['status'] }) {
  const config = {
    pending: { icon: Clock3, color: 'bg-amber-500/15 text-amber-400 border-amber-500/30', label: '等待中' },
    running: { icon: Loader2, color: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30', label: '执行中' },
    completed: { icon: CheckCircle2, color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', label: '已完成' },
    failed: { icon: XCircle, color: 'bg-rose-500/15 text-rose-400 border-rose-500/30', label: '失败' },
  }[status];
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${config.color}`}>
      {status === 'running' ? <Icon className="w-3 h-3 animate-spin" /> : <Icon className="w-3 h-3" />}
      {config.label}
    </span>
  );
}

function AsyncProgressCard({
  task,
  onClose,
  onRetry,
}: {
  task: AsyncTask;
  onClose: () => void;
  onRetry: () => void;
}) {
  return (
    <div className="glass-card p-5 mb-6 border border-cyan-500/20">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          {task.status === 'running' && <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />}
          {task.status === 'completed' && <CheckCircle2 className="w-6 h-6 text-emerald-400" />}
          {task.status === 'failed' && <XCircle className="w-6 h-6 text-rose-400" />}
          {task.status === 'pending' && <Clock3 className="w-6 h-6 text-amber-400" />}
          <div>
            <h4 className="font-semibold text-white">
              {task.status === 'pending' && '查询任务已提交'}
              {task.status === 'running' && '正在查询大数据量报表'}
              {task.status === 'completed' && '查询完成'}
              {task.status === 'failed' && '查询失败'}
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              任务 ID: {task.id.substring(0, 8)}...
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 text-sm">
        <div>
          <span className="text-slate-500">当前状态</span>
          <div className="mt-1">
            <TaskStatusBadge status={task.status} />
          </div>
        </div>
        <div>
          <span className="text-slate-500">提交时间</span>
          <p className="text-white mt-1">{formatTime(task.createdAt)}</p>
        </div>
        {task.completedAt && (
          <div>
            <span className="text-slate-500">完成时间</span>
            <p className="text-white mt-1">{formatTime(task.completedAt)}</p>
          </div>
        )}
      </div>

      {task.summary && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <span className="text-slate-500 text-sm">结果摘要</span>
          <p className="text-cyan-400 font-medium mt-1">{task.summary}</p>
        </div>
      )}

      {task.error && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <span className="text-slate-500 text-sm">错误原因</span>
          <p className="text-rose-400 mt-1 text-sm">{task.error}</p>
        </div>
      )}

      {task.status === 'failed' && (
        <div className="mt-4 flex justify-end">
          <button onClick={onRetry} className="btn-primary text-sm">
            重新查询
          </button>
        </div>
      )}
    </div>
  );
}

function QueryHistoryPanel({
  tasks,
  currentTaskId,
  onSelect,
  onClose,
}: {
  tasks: AsyncTask[];
  currentTaskId: string | null;
  onSelect: (task: AsyncTask) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed right-0 top-0 h-full w-80 glass-card border-l border-white/10 z-50 flex flex-col shadow-2xl">
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <h3 className="font-semibold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-400" />
          最近查询记录
        </h3>
        <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {tasks.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">暂无查询记录</p>
        ) : (
          tasks.map((task) => (
            <button
              key={task.id}
              onClick={() => onSelect(task)}
              className={`w-full text-left p-3 rounded-lg transition-all ${
                currentTaskId === task.id
                  ? 'bg-cyan-500/15 border border-cyan-500/30'
                  : 'hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <TaskStatusBadge status={task.status} />
                {currentTaskId === task.id && (
                  <span className="text-xs text-cyan-400">当前查看</span>
                )}
              </div>
              {task.summary && (
                <p className="text-sm text-slate-300 line-clamp-2 mb-1">{task.summary}</p>
              )}
              <p className="text-xs text-slate-500">{formatTime(task.createdAt)}</p>
            </button>
          ))
        )}
      </div>
      <div className="p-3 border-t border-white/10">
        <p className="text-xs text-slate-500 text-center">最多显示最近 20 条记录</p>
      </div>
    </div>
  );
}

function PermissionPanel({
  permission,
  onClose,
}: {
  permission: PermissionDetails;
  onClose: () => void;
}) {
  return (
    <div className="fixed right-0 top-0 h-full w-80 glass-card border-l border-white/10 z-50 flex flex-col shadow-2xl">
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <h3 className="font-semibold text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          我的权限
        </h3>
        <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {PERMISSION_ITEMS.map(({ key, label, icon: Icon }) => (
          <div
            key={key}
            className={`flex items-center gap-3 p-3 rounded-lg border ${
              permission[key]
                ? 'bg-emerald-500/10 border-emerald-500/20'
                : 'bg-slate-500/10 border-slate-500/20 opacity-60'
            }`}
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              permission[key] ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-500'
            }`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <p className={`font-medium text-sm ${permission[key] ? 'text-white' : 'text-slate-500'}`}>
                {label}
              </p>
            </div>
            {permission[key] ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <XCircle className="w-4 h-4 text-slate-500" />
            )}
          </div>
        ))}
      </div>
      <div className="p-4 border-t border-white/10">
        <p className="text-xs text-slate-500">
          权限由报表所有者设置，如需更多权限请联系管理员
        </p>
      </div>
    </div>
  );
}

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
  const [permission, setPermission] = useState<PermissionDetails>({
    canView: true,
    canExecute: true,
    canEdit: true,
    canShare: true,
    canSchedule: true,
  });
  const [showProgress, setShowProgress] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPermission, setShowPermission] = useState(false);
  const [taskHistory, setTaskHistory] = useState<AsyncTask[]>([]);
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null);

  const pollingRef = useRef<number | null>(null);

  const fetchTaskHistory = useCallback(async (reportId: string) => {
    try {
      const res = await fetch(`/api/reports/${reportId}/tasks?userId=u-admin&limit=20`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setTaskHistory(json.data);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const extractTaskIdFromUrl = useCallback((search: string): string | null => {
    const searchParams = new URLSearchParams(search);
    const relatedId = searchParams.get('relatedId') || '';
    const taskIdFromUrl = searchParams.get('taskId');
    if (taskIdFromUrl) return taskIdFromUrl;
    if (relatedId.includes('?taskId=')) {
      const parts = relatedId.split('?taskId=');
      return parts[1] || null;
    }
    if (relatedId && /^[0-9a-f-]{36}$/.test(relatedId)) {
      return relatedId;
    }
    return null;
  }, []);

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
        setPermission({ canView: false, canExecute: false, canEdit: false, canShare: false, canSchedule: false });
        return;
      }
      const json = await res.json();
      if (json.success && json.data) {
        setPermission(json.data);
      }
    } catch {
      setPermission({ canView: true, canExecute: true, canEdit: true, canShare: true, canSchedule: true });
    }
  }, []);

  const pollTask = useCallback(async (taskId: string) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }
    setAsyncPolling(true);
    setShowProgress(true);

    const doPoll = async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) {
          stopPolling();
          return;
        }
        const json = await res.json();
        if (!json.success || !json.data) {
          return;
        }
        const task: AsyncTask = json.data;
        setAsyncTask(task);
        setCurrentTaskId(taskId);

        if (task.status === 'completed') {
          stopPolling();
          useReportStore.setState({ queryResult: task.result ?? null, loading: false, error: null });
          setAsyncPolling(false);
          setToast('查询完成');
          setTimeout(() => setToast(null), 3000);
          fetchTaskHistory(task.reportId);
          localStorage.setItem(`lastTask_${task.reportId}`, taskId);
        } else if (task.status === 'failed') {
          stopPolling();
          useReportStore.setState({ error: task.error ?? '查询失败', loading: false, queryResult: null });
          setAsyncPolling(false);
          fetchTaskHistory(task.reportId);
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
  }, [fetchTaskHistory]);

  const loadTaskResult = useCallback(async (task: AsyncTask) => {
    setCurrentTaskId(task.id);
    setAsyncTask(task);
    setShowProgress(true);
    if (task.result) {
      useReportStore.setState({ queryResult: task.result, loading: false, error: null });
      localStorage.setItem(`lastTask_${task.reportId}`, task.id);
    } else if (task.status === 'pending' || task.status === 'running') {
      pollTask(task.id);
    }
  }, [pollTask]);

  const runInitialQuery = useCallback(async (report: { id: string; config: any; dataSourceId: string; tableName: string }) => {
    const lastTaskId = localStorage.getItem(`lastTask_${report.id}`);
    if (lastTaskId) {
      try {
        const res = await fetch(`/api/tasks/${lastTaskId}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            const task: AsyncTask = json.data;
            if (task.status === 'completed' && task.result) {
              loadTaskResult(task);
              setShowProgress(true);
              return;
            } else if (task.status === 'pending' || task.status === 'running') {
              pollTask(lastTaskId);
              return;
            }
          }
        }
      } catch {
        // ignore
      }
    }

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
        setAsyncTask({ id: response.taskId, reportId: report.id, userId: 'u-admin', status: 'pending', createdAt: new Date().toISOString() });
        setCurrentTaskId(response.taskId);
        pollTask(response.taskId);
      } else {
        useReportStore.setState({ queryResult: response.data ?? null, loading: false });
        setCurrentTaskId(null);
        localStorage.removeItem(`lastTask_${report.id}`);
      }
    } catch (err: any) {
      useReportStore.setState({ error: err.message ?? '查询失败', loading: false });
    }
  }, [pollTask, loadTaskResult]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      await fetchReports();
      const report = useReportStore.getState().reports.find((r) => r.id === id);
      if (!report || cancelled) return;

      useReportStore.setState({ currentReport: report, drillPath: [], drillFilters: [] });
      setActiveChartType(report.chartType);
      await Promise.all([
        fetchPermission(report.id),
        fetchTaskHistory(report.id),
      ]);

      const taskIdFromUrl = extractTaskIdFromUrl(location.search);
      if (taskIdFromUrl) {
        const taskRes = await fetch(`/api/tasks/${taskIdFromUrl}`);
        if (taskRes.ok) {
          const taskJson = await taskRes.json();
          if (taskJson.success && taskJson.data) {
            const task: AsyncTask = taskJson.data;
            if (task.status === 'completed' && task.result) {
              loadTaskResult(task);
              setShowProgress(true);
              return;
            } else if (task.status === 'pending' || task.status === 'running') {
              pollTask(taskIdFromUrl);
              return;
            }
          }
        }
      }
      runInitialQuery(report);
    })();

    return () => {
      cancelled = true;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [id]);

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

  const handleRetry = () => {
    if (currentReport) {
      setShowProgress(false);
      runInitialQuery(currentReport);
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
    <div className={`space-y-6 transition-all ${showHistory || showPermission ? 'pr-80' : ''}`}>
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
          <button
            onClick={() => { setShowPermission(true); setShowHistory(false); }}
            className="btn-secondary"
            title="查看我的权限"
          >
            <ShieldCheck className="w-4 h-4" />
            权限
          </button>
          <button
            onClick={() => { setShowHistory(true); setShowPermission(false); }}
            className="btn-secondary"
            title="查看查询历史"
          >
            <History className="w-4 h-4" />
            历史
            {taskHistory.length > 0 && (
              <span className="ml-1 text-xs bg-cyan-500/20 text-cyan-400 px-1.5 rounded-full">
                {taskHistory.length}
              </span>
            )}
          </button>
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

      {showProgress && asyncTask && (
        <AsyncProgressCard
          task={asyncTask}
          onClose={() => setShowProgress(false)}
          onRetry={handleRetry}
        />
      )}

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
        <button
          onClick={() => currentReport && runInitialQuery(currentReport)}
          className="ml-auto text-sm px-3 py-1 rounded-md text-cyan-400 hover:bg-cyan-500/10 transition-all flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5" />
          重新查询
        </button>
        {asyncTask && (
          <div className={`flex items-center gap-2 text-xs px-3 py-1 rounded-full border ${
            asyncTask.status === 'completed' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
            asyncTask.status === 'failed' ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' :
            'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
          }`}>
            {asyncTask.status === 'pending' && <Clock3 className="w-3.5 h-3.5" />}
            {asyncTask.status === 'running' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {asyncTask.status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
            {asyncTask.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
            {asyncTask.status === 'pending' && '等待执行'}
            {asyncTask.status === 'running' && '查询中...'}
            {asyncTask.status === 'completed' && '查询完成'}
            {asyncTask.status === 'failed' && '查询失败'}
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

      {showHistory && (
        <QueryHistoryPanel
          tasks={taskHistory}
          currentTaskId={currentTaskId}
          onSelect={(task) => {
            loadTaskResult(task);
          }}
          onClose={() => setShowHistory(false)}
        />
      )}

      {showPermission && (
        <PermissionPanel
          permission={permission}
          onClose={() => setShowPermission(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 px-4 py-2.5 rounded-lg text-sm shadow-xl animate-pulse z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
