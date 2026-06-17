import { useEffect, useState } from 'react';
import {
  Clock,
  Plus,
  Pencil,
  Trash2,
  FileText,
  Mail,
  RefreshCw,
  CheckCircle,
  XCircle,
  X,
} from 'lucide-react';
import { useScheduleStore } from '@/stores/schedule.store';
import { useReportStore } from '@/stores/report.store';
import type { ScheduleType } from '../../shared/types';

const cronPresets = [
  { label: '每5分钟', value: '*/5 * * * *' },
  { label: '每15分钟', value: '*/15 * * * *' },
  { label: '每小时', value: '0 * * * *' },
  { label: '每天', value: '0 0 * * *' },
];

export default function SchedulesPage() {
  const {
    schedules,
    loading,
    logs,
    fetchSchedules,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    fetchLogs,
  } = useScheduleStore();
  const { reports, fetchReports } = useReportStore();

  const [showCreate, setShowCreate] = useState(false);
  const [logDrawerId, setLogDrawerId] = useState<string | null>(null);
  const [formReportId, setFormReportId] = useState('');
  const [formType, setFormType] = useState<ScheduleType>('refresh');
  const [formCron, setFormCron] = useState('0 * * * *');
  const [formRecipients, setFormRecipients] = useState('');
  const [formFormat, setFormFormat] = useState<'html' | 'pdf'>('html');

  useEffect(() => {
    fetchSchedules();
    fetchReports();
  }, [fetchSchedules, fetchReports]);

  const handleCreate = async () => {
    if (!formReportId) return;
    await createSchedule({
      reportId: formReportId,
      type: formType,
      cronExpression: formCron,
      enabled: true,
      ...(formType === 'email' && {
        emailConfig: {
          recipients: formRecipients.split(',').map((s) => s.trim()).filter(Boolean),
          format: formFormat,
        },
      }),
    });
    setShowCreate(false);
    setFormReportId('');
    setFormType('refresh');
    setFormCron('0 * * * *');
    setFormRecipients('');
    setFormFormat('html');
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    await updateSchedule(id, { enabled: !enabled });
  };

  const handleDelete = async (id: string) => {
    await deleteSchedule(id);
  };

  const openLogs = async (id: string) => {
    await fetchLogs(id);
    setLogDrawerId(id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-white">定时任务</h2>
        <button
          onClick={() => setShowCreate(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          新建任务
        </button>
      </div>

      {loading && schedules.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-20 animate-pulse" />
          ))}
        </div>
      ) : schedules.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Clock className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 text-lg">暂无定时任务</p>
          <p className="text-slate-500 text-sm mt-1">创建定时任务自动刷新或发送报表</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left p-4 text-slate-400 font-medium">报表名称</th>
                <th className="text-left p-4 text-slate-400 font-medium">类型</th>
                <th className="text-left p-4 text-slate-400 font-medium">Cron表达式</th>
                <th className="text-left p-4 text-slate-400 font-medium">状态</th>
                <th className="text-left p-4 text-slate-400 font-medium">上次执行</th>
                <th className="text-left p-4 text-slate-400 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((s) => (
                <tr key={s.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="p-4 text-white">{s.reportTitle ?? s.reportId}</td>
                  <td className="p-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${s.type === 'refresh' ? 'bg-cyan-500/15 text-cyan-400' : 'bg-amber-500/15 text-amber-400'}`}>
                      {s.type === 'refresh' ? '刷新' : '邮件'}
                    </span>
                  </td>
                  <td className="p-4 text-slate-300 font-mono text-xs">{s.cronExpression}</td>
                  <td className="p-4">
                    <button
                      onClick={() => handleToggle(s.id, s.enabled)}
                      className={`relative w-10 h-5 rounded-full transition-colors ${s.enabled ? 'bg-cyan-500' : 'bg-slate-600'}`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${s.enabled ? 'left-5.5' : 'left-0.5'}`} />
                    </button>
                  </td>
                  <td className="p-4">
                    {s.lastRunAt ? (
                      <div className="flex items-center gap-2">
                        <span className="text-slate-300 text-xs">{new Date(s.lastRunAt).toLocaleString('zh-CN')}</span>
                        {s.lastRunStatus === 'success' ? (
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500 text-xs">—</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <button className="text-slate-400 hover:text-cyan-400 transition-colors" title="编辑">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => openLogs(s.id)} className="text-slate-400 hover:text-amber-400 transition-colors" title="日志">
                        <FileText className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(s.id)} className="text-slate-400 hover:text-rose-400 transition-colors" title="删除">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCreate(false)}>
          <div className="glass-card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">新建任务</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">报表</label>
                <select
                  value={formReportId}
                  onChange={(e) => setFormReportId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="">选择报表</option>
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-2">类型</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" checked={formType === 'refresh'} onChange={() => setFormType('refresh')} className="accent-cyan-500" />
                    <RefreshCw className="w-4 h-4 text-cyan-400" />
                    <span className="text-white">刷新</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" checked={formType === 'email'} onChange={() => setFormType('email')} className="accent-amber-500" />
                    <Mail className="w-4 h-4 text-amber-400" />
                    <span className="text-white">邮件</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Cron 表达式</label>
                <input
                  type="text"
                  value={formCron}
                  onChange={(e) => setFormCron(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white font-mono text-sm focus:outline-none focus:border-cyan-500/50"
                />
                <div className="flex gap-2 mt-2">
                  {cronPresets.map((p) => (
                    <button
                      key={p.value}
                      onClick={() => setFormCron(p.value)}
                      className={`text-xs px-2 py-1 rounded border transition-colors ${formCron === p.value ? 'border-cyan-500/50 text-cyan-400 bg-cyan-500/10' : 'border-slate-700/50 text-slate-400 hover:text-white'}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              {formType === 'email' && (
                <>
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">收件人（逗号分隔）</label>
                    <input
                      type="text"
                      value={formRecipients}
                      onChange={(e) => setFormRecipients(e.target.value)}
                      placeholder="user1@mail.com, user2@mail.com"
                      className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">格式</label>
                    <select
                      value={formFormat}
                      onChange={(e) => setFormFormat(e.target.value as 'html' | 'pdf')}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white focus:outline-none focus:border-cyan-500/50"
                    >
                      <option value="html">HTML</option>
                      <option value="pdf">PDF</option>
                    </select>
                  </div>
                </>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg text-slate-400 hover:text-white transition-colors">取消</button>
                <button onClick={handleCreate} className="px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors">保存</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {logDrawerId && (
        <div className="fixed inset-0 bg-black/50 z-50" onClick={() => setLogDrawerId(null)}>
          <div
            className="absolute right-0 top-0 bottom-0 w-full max-w-md glass-card rounded-none border-l border-slate-700/50 p-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">执行日志</h3>
              <button onClick={() => setLogDrawerId(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            {logs.length === 0 ? (
              <p className="text-slate-500 text-center py-8">暂无日志</p>
            ) : (
              <div className="space-y-4">
                {logs.map((log) => (
                  <div key={log.id} className="relative pl-6 pb-4 border-l-2 border-slate-700/50 last:border-l-0">
                    <div className={`absolute left-[-5px] top-0 w-2 h-2 rounded-full ${log.status === 'success' ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${log.status === 'success' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                        {log.status === 'success' ? '成功' : '失败'}
                      </span>
                      <span className="text-xs text-slate-500">{new Date(log.executedAt).toLocaleString('zh-CN')}</span>
                    </div>
                    <p className="text-sm text-slate-300">{log.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
