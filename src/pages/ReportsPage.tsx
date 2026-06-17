import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Plus,
  Star,
  StarOff,
  Search,
  Eye,
  Pencil,
  Share2,
  X,
  Loader2,
} from 'lucide-react';
import { useReportStore } from '@/stores/report.store';
import { useDataSourceStore } from '@/stores/datasource.store';
import type { ChartType, PermissionLevel, Report } from '../../shared/types';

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

const filterTabs = ['全部', '我的报表', '收藏', '已分享'] as const;
type FilterTab = typeof filterTabs[number];

interface ShareModalState {
  open: boolean;
  reportId: string;
}

export default function ReportsPage() {
  const navigate = useNavigate();
  const { reports, loading, fetchReports, toggleFavorite } = useReportStore();
  const { dataSources, fetchDataSources } = useDataSourceStore();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('全部');
  const [shareModal, setShareModal] = useState<ShareModalState>({ open: false, reportId: '' });
  const [shareUsers, setShareUsers] = useState('');
  const [sharePermission, setSharePermission] = useState<PermissionLevel>('view');
  const [editPermissions, setEditPermissions] = useState<Record<string, boolean>>({});
  const [loadingPerms, setLoadingPerms] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchReports();
    fetchDataSources();
  }, [fetchReports, fetchDataSources]);

  const fetchPermission = useCallback(async (reportId: string) => {
    if (editPermissions[reportId] !== undefined || loadingPerms[reportId]) return;
    setLoadingPerms(prev => ({ ...prev, [reportId]: true }));
    try {
      const res = await fetch(`/api/reports/${reportId}/permission?userId=u-admin`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setEditPermissions(prev => ({ ...prev, [reportId]: json.data.canEdit }));
        }
      }
    } catch {
      setEditPermissions(prev => ({ ...prev, [reportId]: false }));
    } finally {
      setLoadingPerms(prev => {
        const next = { ...prev };
        delete next[reportId];
        return next;
      });
    }
  }, [editPermissions, loadingPerms]);

  const canEdit = (report: Report) => {
    if (report.createdBy === 'u-admin') return true;
    return editPermissions[report.id] ?? false;
  };

  const dsNameMap = new Map(dataSources.map((ds) => [ds.id, ds.name]));

  const filtered = reports.filter((r) => {
    if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (activeTab === '我的报表') return r.createdBy === 'u-admin';
    if (activeTab === '收藏') return r.isFavorite;
    if (activeTab === '已分享') return r.createdBy !== 'u-admin';
    return true;
  });

  const handleShare = async () => {
    if (!shareUsers.trim() || !shareModal.reportId) return;
    const userIds = shareUsers.split(',').map((u) => u.trim()).filter(Boolean);
    if (userIds.length === 0) return;
    try {
      await fetch(`/api/reports/${shareModal.reportId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds, permission: sharePermission }),
      });
    } catch {}
    setShareModal({ open: false, reportId: '' });
    setShareUsers('');
    setSharePermission('view');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-white">报表中心</h2>
        <Link to="/reports/designer" className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          新建报表
        </Link>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索报表..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/60 border border-slate-700/50 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
        />
      </div>

      <div className="flex gap-2">
        {filterTabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm transition-colors ${
              activeTab === tab
                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-44 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 text-lg">暂无报表</p>
          <p className="text-slate-500 text-sm mt-1">创建第一个报表开始数据分析</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="glass-card p-5 group relative hover:border-cyan-500/30 transition-colors cursor-pointer"
              onClick={() => navigate(`/reports/view/${r.id}`)}
            >
              <div className="flex items-start justify-between mb-2">
                <span className="text-white font-bold truncate">{r.title}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ml-2 ${chartBadgeColor[r.chartType]}`}>
                  {chartLabel[r.chartType]}
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-1">{dsNameMap.get(r.dataSourceId) ?? r.dataSourceId}</p>
              {r.description && (
                <p className="text-sm text-slate-400 line-clamp-2 mb-3">{r.description}</p>
              )}
              <div className="flex items-center justify-between mt-auto pt-2 border-t border-slate-700/30">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{new Date(r.createdAt).toLocaleDateString('zh-CN')}</span>
                  <span>·</span>
                  <span>{r.createdBy}</span>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); toggleFavorite(r.id); }}
                  className="text-slate-500 hover:text-amber-400 transition-colors"
                >
                  {r.isFavorite ? <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> : <StarOff className="w-4 h-4" />}
                </button>
              </div>

              <div
                className="absolute inset-0 bg-slate-950/70 rounded-xl flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity"
                onMouseEnter={() => fetchPermission(r.id)}
              >
                <button
                  onClick={(e) => { e.stopPropagation(); navigate(`/reports/view/${r.id}`); }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 text-sm transition-colors"
                >
                  <Eye className="w-4 h-4" /> 查看
                </button>
                {canEdit(r) && (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/reports/designer/${r.id}`); }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-500/20 text-slate-300 hover:bg-slate-500/30 text-sm transition-colors"
                    >
                      <Pencil className="w-4 h-4" /> 编辑
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setShareModal({ open: true, reportId: r.id }); }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 text-sm transition-colors"
                    >
                      <Share2 className="w-4 h-4" /> 分享
                    </button>
                  </>
                )}
                {loadingPerms[r.id] && (
                  <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {shareModal.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShareModal({ open: false, reportId: '' })}>
          <div className="glass-card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">分享报表</h3>
              <button onClick={() => setShareModal({ open: false, reportId: '' })} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">用户ID（逗号分隔）</label>
                <input
                  type="text"
                  value={shareUsers}
                  onChange={(e) => setShareUsers(e.target.value)}
                  placeholder="user1, user2"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">权限</label>
                <select
                  value={sharePermission}
                  onChange={(e) => setSharePermission(e.target.value as PermissionLevel)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="view">查看</option>
                  <option value="edit">编辑</option>
                </select>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShareModal({ open: false, reportId: '' })}
                  className="px-4 py-2 rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleShare}
                  className="px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors"
                >
                  确认分享
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
