import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Database,
  BarChart3,
  Clock,
  Bell,
  Plus,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { useReportStore } from '@/stores/report.store';
import { useDataSourceStore } from '@/stores/datasource.store';
import { useScheduleStore } from '@/stores/schedule.store';
import { useNotificationStore } from '@/stores/notification.store';
import type { ChartType } from '../../shared/types';

const chartBadgeColor: Record<ChartType, string> = {
  bar: 'bg-cyan-500/15 text-cyan-400',
  line: 'bg-emerald-500/15 text-emerald-400',
  pie: 'bg-amber-500/15 text-amber-400',
  area: 'bg-violet-500/15 text-violet-400',
  scatter: 'bg-rose-500/15 text-rose-400',
  table: 'bg-slate-500/15 text-slate-400',
};

const chartLabel: Record<ChartType, string> = {
  bar: '柱状图',
  line: '折线图',
  pie: '饼图',
  area: '面积图',
  scatter: '散点图',
  table: '表格',
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const { reports, fetchReports } = useReportStore();
  const { dataSources, fetchDataSources } = useDataSourceStore();
  const { schedules, fetchSchedules } = useScheduleStore();
  const { unreadCount, fetchNotifications } = useNotificationStore();

  const [dsCount, setDsCount] = useState(0);
  const [rptCount, setRptCount] = useState(0);
  const [schCount, setSchCount] = useState(0);
  const [notifCount, setNotifCount] = useState(0);

  useEffect(() => {
    const load = async () => {
      await Promise.all([
        fetchDataSources(),
        fetchReports(),
        fetchSchedules(),
        fetchNotifications(),
      ]);
    };
    load();
  }, [fetchDataSources, fetchReports, fetchSchedules, fetchNotifications]);

  useEffect(() => {
    setDsCount(dataSources.length);
  }, [dataSources]);

  useEffect(() => {
    setRptCount(reports.length);
  }, [reports]);

  useEffect(() => {
    setSchCount(Array.isArray(schedules) ? schedules.filter((s) => s.enabled).length : 0);
  }, [schedules]);

  useEffect(() => {
    setNotifCount(unreadCount);
  }, [unreadCount]);

  const recentReports = [...reports]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const stats = [
    { label: '数据源数量', value: dsCount, icon: Database, color: 'text-cyan-400' },
    { label: '报表数量', value: rptCount, icon: BarChart3, color: 'text-emerald-400' },
    { label: '定时任务', value: schCount, icon: Clock, color: 'text-amber-400' },
    { label: '未读通知', value: notifCount, icon: Bell, color: 'text-rose-400' },
  ];

  const actions = [
    { label: '新建报表', icon: Plus, path: '/reports/designer', color: 'text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/10' },
    { label: '管理数据源', icon: Database, path: '/datasources', color: 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10' },
    { label: '定时任务', icon: Clock, path: '/schedules', color: 'text-amber-400 border-amber-500/30 hover:bg-amber-500/10' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-white">欢迎使用 BI Studio</h2>
        <p className="text-slate-400 mt-1">数据驱动决策，洞察业务价值</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="glass-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-400">{s.label}</p>
                  <p className="text-3xl font-bold text-white mt-1">{s.value}</p>
                </div>
                <Icon className={`w-10 h-10 ${s.color} opacity-80`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">最近报表</h3>
          <Link to="/reports" className="text-sm text-cyan-400 hover:text-cyan-300 flex items-center gap-1">
            查看全部 <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        {recentReports.length === 0 ? (
          <p className="text-slate-500 text-center py-8">暂无报表</p>
        ) : (
          <div className="space-y-2">
            {recentReports.map((r) => (
              <Link
                key={r.id}
                to={`/reports/view/${r.id}`}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-white truncate">{r.title}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${chartBadgeColor[r.chartType]}`}>
                    {chartLabel[r.chartType]}
                  </span>
                </div>
                <span className="text-xs text-slate-500 shrink-0 ml-4">
                  {new Date(r.createdAt).toLocaleDateString('zh-CN')}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card p-6">
        <h3 className="text-lg font-semibold text-white mb-4">快捷操作</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {actions.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                onClick={() => navigate(a.path)}
                className={`flex items-center gap-3 p-4 rounded-xl border transition-colors ${a.color}`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
