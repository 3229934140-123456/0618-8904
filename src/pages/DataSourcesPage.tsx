import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database, Plus, Pencil, Trash2, Plug, Loader2, X, CheckCircle2, XCircle,
} from 'lucide-react';
import { useDataSourceStore } from '@/stores/datasource.store';
import type { DataSourceType, DataSourceConfig, DataSource } from '../../shared/types';

const TYPE_COLORS: Record<DataSourceType, string> = {
  sqlite: 'bg-slate-500/20 text-slate-300',
  mysql: 'bg-blue-500/20 text-blue-300',
  postgresql: 'bg-indigo-500/20 text-indigo-300',
};

const TYPE_LABELS: Record<DataSourceType, string> = {
  sqlite: 'SQLite',
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
};

const STATUS_DOT: Record<string, string> = {
  connected: 'bg-emerald-400',
  disconnected: 'bg-slate-500',
  error: 'bg-rose-400',
};

const STATUS_LABEL: Record<string, string> = {
  connected: '已连接',
  disconnected: '未连接',
  error: '连接错误',
};

function Toast({ msg, ok, onClose }: { msg: string; ok: boolean; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-xl backdrop-blur-md border ${ok ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/15 border-rose-500/30 text-rose-300'}`}>
      {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
      <span className="text-sm font-medium">{msg}</span>
      <button onClick={onClose} className="ml-2 opacity-60 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
    </div>
  );
}

function DsFormModal({
  open, edit, onClose,
}: {
  open: boolean;
  edit: DataSource | null;
  onClose: () => void;
}) {
  const { createDataSource, updateDataSource } = useDataSourceStore();
  const [name, setName] = useState('');
  const [type, setType] = useState<DataSourceType>('mysql');
  const [config, setConfig] = useState<DataSourceConfig>({ host: 'localhost', port: 3306, database: '', username: '', password: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (edit) {
      setName(edit.name);
      setType(edit.type);
      setConfig(edit.config);
    } else {
      setName('');
      setType('mysql');
      setConfig({ host: 'localhost', port: 3306, database: '', username: '', password: '' });
    }
  }, [open, edit]);

  const handleTypeChange = (t: DataSourceType) => {
    setType(t);
    if (t === 'sqlite') {
      setConfig({ database: '', filePath: '' });
    } else {
      setConfig({ host: 'localhost', port: t === 'mysql' ? 3306 : 5432, database: '', username: '', password: '' });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (edit) {
        await updateDataSource(edit.id, { name, config });
      } else {
        await createDataSource(name, type, config);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="glass-card p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold font-[var(--font-heading)] text-white">
            {edit ? '编辑数据源' : '新增数据源'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1.5">名称</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" />
          </div>

          {!edit && (
            <div>
              <label className="block text-sm text-slate-400 mb-1.5">类型</label>
              <div className="flex gap-2">
                {(['mysql', 'postgresql', 'sqlite'] as DataSourceType[]).map((t) => (
                  <button key={t} onClick={() => handleTypeChange(t)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${type === t ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-white/5 text-slate-400 border border-white/10 hover:bg-white/10'}`}>
                    {TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {type === 'sqlite' ? (
            <div>
              <label className="block text-sm text-slate-400 mb-1.5">文件路径</label>
              <input value={config.filePath ?? ''} onChange={(e) => setConfig({ ...config, filePath: e.target.value, database: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" placeholder="/path/to/database.db" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">主机</label>
                <input value={config.host ?? ''} onChange={(e) => setConfig({ ...config, host: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">端口</label>
                <input type="number" value={config.port ?? ''} onChange={(e) => setConfig({ ...config, port: Number(e.target.value) })} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">数据库</label>
                <input value={config.database} onChange={(e) => setConfig({ ...config, database: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">用户名</label>
                <input value={config.username ?? ''} onChange={(e) => setConfig({ ...config, username: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm text-slate-400 mb-1.5">密码</label>
                <input type="password" value={config.password ?? ''} onChange={(e) => setConfig({ ...config, password: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50" />
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onClose} className="btn-secondary">取消</button>
          <button onClick={handleSave} disabled={saving || !name} className="btn-primary disabled:opacity-40">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {edit ? '保存' : '创建'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DataSourcesPage() {
  const navigate = useNavigate();
  const { dataSources, loading, fetchDataSources, deleteDataSource, testConnection } = useDataSourceStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DataSource | null>(null);
  const [deleting, setDeleting] = useState<DataSource | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  useEffect(() => { fetchDataSources(); }, [fetchDataSources]);

  const handleTest = async (ds: DataSource) => {
    setTesting(ds.id);
    const ok = await testConnection(ds.id);
    setTesting(null);
    setToast({ msg: ok ? '连接成功' : '连接失败', ok });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteDataSource(deleting.id);
    setDeleting(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Database className="w-6 h-6 text-cyan-400" />
          <h2 className="text-2xl font-semibold font-[var(--font-heading)]">数据源管理</h2>
        </div>
        <button className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true); }}>
          <Plus className="w-4 h-4" />
          新增数据源
        </button>
      </div>

      {loading && dataSources.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-40 rounded-xl" />
          ))}
        </div>
      ) : dataSources.length === 0 ? (
        <div className="glass-card p-16 text-center">
          <Database className="w-16 h-16 text-slate-700 mx-auto mb-4" />
          <p className="text-slate-400 text-lg font-[var(--font-heading)]">暂无数据源</p>
          <p className="text-slate-500 text-sm mt-2">点击「新增数据源」开始连接您的数据库</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {dataSources.map((ds) => (
            <div
              key={ds.id}
              onClick={() => navigate(`/datasources/${ds.id}`)}
              className="glass-card p-5 cursor-pointer hover:border-cyan-500/30 transition-all group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <span className={`w-2 h-2 rounded-full ${STATUS_DOT[ds.status]}`} />
                  <span className="text-white font-medium">{ds.name}</span>
                </div>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${TYPE_COLORS[ds.type]}`}>
                  {TYPE_LABELS[ds.type]}
                </span>
              </div>
              <p className="text-sm text-slate-400 mb-4">{ds.config.database}</p>
              <p className="text-xs text-slate-500 mb-4">{STATUS_LABEL[ds.status]}</p>
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => { setEditing(ds); setModalOpen(true); }} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="编辑">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => handleTest(ds)} disabled={testing === ds.id} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-cyan-400 transition-colors" title="测试连接">
                  {testing === ds.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
                </button>
                <button onClick={() => setDeleting(ds)} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-rose-400 transition-colors" title="删除">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DsFormModal open={modalOpen} edit={editing} onClose={() => { setModalOpen(false); setEditing(null); }} />

      {deleting && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setDeleting(null)}>
          <div className="glass-card p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold font-[var(--font-heading)] text-white mb-2">确认删除</h3>
            <p className="text-sm text-slate-400 mb-5">确定要删除数据源「{deleting.name}」吗？此操作不可撤销。</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleting(null)} className="btn-secondary">取消</button>
              <button onClick={handleDelete} className="btn-danger">删除</button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast msg={toast.msg} ok={toast.ok} onClose={() => setToast(null)} />}
    </div>
  );
}
