import { useEffect, useState } from 'react';
import {
  UserPlus,
  X,
  Shield,
  Users,
} from 'lucide-react';
import { useReportStore } from '@/stores/report.store';
import type { UserRole, PermissionLevel, User, ReportPermission } from '../../shared/types';

const roleBadge: Record<UserRole, string> = {
  admin: 'bg-cyan-500/15 text-cyan-400',
  editor: 'bg-emerald-500/15 text-emerald-400',
  viewer: 'bg-slate-500/15 text-slate-400',
};

const roleLabel: Record<UserRole, string> = {
  admin: '管理员',
  editor: '编辑者',
  viewer: '查看者',
};

const mockUsers: User[] = [
  { id: '1', username: 'admin', email: 'admin@bi.studio', role: 'admin', createdAt: '2025-01-01T00:00:00Z' },
  { id: '2', username: 'zhangsan', email: 'zhangsan@bi.studio', role: 'editor', createdAt: '2025-03-15T00:00:00Z' },
  { id: '3', username: 'lisi', email: 'lisi@bi.studio', role: 'viewer', createdAt: '2025-05-20T00:00:00Z' },
];

export default function SettingsPage() {
  const { reports, fetchReports } = useReportStore();

  const [activeTab, setActiveTab] = useState<'team' | 'permissions'>('team');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('viewer');

  const [permReportId, setPermReportId] = useState('');
  const [permissions, setPermissions] = useState<ReportPermission[]>([]);
  const [users] = useState<User[]>(mockUsers);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    if (permReportId) {
      fetch(`/api/reports/${permReportId}/permissions`)
        .then((res) => (res.ok ? res.json() : { data: [] }))
        .then((json) => setPermissions(json.data ?? []))
        .catch(() => setPermissions([]));
    }
  }, [permReportId]);

  const handleInvite = () => {
    setShowInvite(false);
    setInviteName('');
    setInviteEmail('');
    setInviteRole('viewer');
  };

  const handlePermChange = (userId: string, permission: PermissionLevel) => {
    setPermissions((prev) => {
      const existing = prev.find((p) => p.userId === userId);
      if (existing) {
        return prev.map((p) => (p.userId === userId ? { ...p, permission } : p));
      }
      return [...prev, { id: `${permReportId}-${userId}`, reportId: permReportId, userId, permission }];
    });
  };

  const handleSavePerms = async () => {
    if (!permReportId) return;
    const viewUsers = permissions.filter((p) => p.permission === 'view').map((p) => p.userId);
    const editUsers = permissions.filter((p) => p.permission === 'edit').map((p) => p.userId);
    try {
      if (viewUsers.length > 0) {
        await fetch(`/api/reports/${permReportId}/share`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds: viewUsers, permission: 'view' }),
        });
      }
      if (editUsers.length > 0) {
        await fetch(`/api/reports/${permReportId}/share`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds: editUsers, permission: 'edit' }),
        });
      }
    } catch {}
  };

  const tabs = [
    { key: 'team' as const, label: '团队成员', icon: Users },
    { key: 'permissions' as const, label: '权限管理', icon: Shield },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-white">系统设置</h2>

      <div className="flex gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
                activeTab === tab.key
                  ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'team' && (
        <div className="glass-card overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
            <h3 className="text-white font-medium">团队成员</h3>
            <button
              onClick={() => setShowInvite(true)}
              className="btn-primary flex items-center gap-2 text-sm"
            >
              <UserPlus className="w-4 h-4" />
              邀请成员
            </button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left p-4 text-slate-400 font-medium">用户名</th>
                <th className="text-left p-4 text-slate-400 font-medium">邮箱</th>
                <th className="text-left p-4 text-slate-400 font-medium">角色</th>
                <th className="text-left p-4 text-slate-400 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="p-4 text-white">{u.username}</td>
                  <td className="p-4 text-slate-300">{u.email}</td>
                  <td className="p-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${roleBadge[u.role]}`}>
                      {roleLabel[u.role]}
                    </span>
                  </td>
                  <td className="p-4">
                    {u.role !== 'admin' && (
                      <button className="text-slate-400 hover:text-rose-400 text-sm transition-colors">
                        移除
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'permissions' && (
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-medium">权限管理</h3>
            <select
              value={permReportId}
              onChange={(e) => setPermReportId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white text-sm focus:outline-none focus:border-cyan-500/50"
            >
              <option value="">选择报表</option>
              {reports.map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </select>
          </div>

          {permReportId ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left p-3 text-slate-400 font-medium">用户</th>
                      <th className="text-center p-3 text-slate-400 font-medium">查看</th>
                      <th className="text-center p-3 text-slate-400 font-medium">编辑</th>
                      <th className="text-center p-3 text-slate-400 font-medium">无</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const perm = permissions.find((p) => p.userId === u.id);
                      const current = perm?.permission ?? 'none';
                      return (
                        <tr key={u.id} className="border-b border-slate-800/50">
                          <td className="p-3 text-white">{u.username}</td>
                          {(['view', 'edit', 'none'] as const).map((level) => (
                            <td key={level} className="p-3 text-center">
                              <input
                                type="radio"
                                name={`perm-${u.id}`}
                                checked={current === level}
                                onChange={() => handlePermChange(u.id, level as PermissionLevel)}
                                className="accent-cyan-500"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end mt-4">
                <button
                  onClick={handleSavePerms}
                  className="px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors"
                >
                  保存权限
                </button>
              </div>
            </>
          ) : (
            <p className="text-slate-500 text-center py-8">请选择报表以管理权限</p>
          )}
        </div>
      )}

      {showInvite && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowInvite(false)}>
          <div className="glass-card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">邀请成员</h3>
              <button onClick={() => setShowInvite(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">用户名</label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">邮箱</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">角色</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-white focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="viewer">查看者</option>
                  <option value="editor">编辑者</option>
                  <option value="admin">管理员</option>
                </select>
              </div>
              <div className="flex justify-end gap-3">
                <button onClick={() => setShowInvite(false)} className="px-4 py-2 rounded-lg text-slate-400 hover:text-white transition-colors">取消</button>
                <button onClick={handleInvite} className="px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors">邀请</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
