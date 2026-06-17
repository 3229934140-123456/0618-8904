import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Database, Search, Key, Table2, Loader2, ChevronRight, Columns3, Eye,
  RefreshCw,
} from 'lucide-react';
import { useDataSourceStore } from '@/stores/datasource.store';
import type { TableMeta, ColumnMeta } from '../../shared/types';

const TYPE_COLORS: Record<string, string> = {
  string: 'bg-blue-500/20 text-blue-300',
  number: 'bg-emerald-500/20 text-emerald-300',
  date: 'bg-amber-500/20 text-amber-300',
  boolean: 'bg-purple-500/20 text-purple-300',
  other: 'bg-slate-500/20 text-slate-300',
};

function classifyType(dt: string): string {
  const lower = dt.toLowerCase();
  if (/varchar|char|text|string|clob/.test(lower)) return 'string';
  if (/int|float|double|decimal|numeric|number|serial|real|money/.test(lower)) return 'number';
  if (/date|time|timestamp/.test(lower)) return 'date';
  if (/bool/.test(lower)) return 'boolean';
  return 'other';
}

function TypeBadge({ dataType }: { dataType: string }) {
  const kind = classifyType(dataType);
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[kind]}`}>
      {dataType}
    </span>
  );
}

function ColumnInfoTab({ columns }: { columns: ColumnMeta[] }) {
  if (columns.length === 0) {
    return <p className="text-sm text-slate-500 py-8 text-center">暂无字段信息</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left">
            <th className="pb-3 pr-4 text-slate-400 font-medium">字段名</th>
            <th className="pb-3 pr-4 text-slate-400 font-medium">数据类型</th>
            <th className="pb-3 pr-4 text-slate-400 font-medium">可为空</th>
            <th className="pb-3 pr-4 text-slate-400 font-medium">主键</th>
            <th className="pb-3 text-slate-400 font-medium">默认值</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((col) => (
            <tr key={col.columnName} className="border-b border-white/5 hover:bg-white/5 transition-colors">
              <td className="py-2.5 pr-4 text-white font-medium flex items-center gap-1.5">
                {col.isPrimaryKey && <Key className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                {col.columnName}
              </td>
              <td className="py-2.5 pr-4"><TypeBadge dataType={col.dataType} /></td>
              <td className="py-2.5 pr-4">
                {col.nullable
                  ? <span className="text-slate-400">是</span>
                  : <span className="text-rose-400">否</span>}
              </td>
              <td className="py-2.5 pr-4">
                {col.isPrimaryKey
                  ? <span className="text-amber-400">是</span>
                  : <span className="text-slate-500">-</span>}
              </td>
              <td className="py-2.5 text-slate-500 font-mono text-xs">{col.defaultValue ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DataPreviewTab({ data }: { data: Record<string, unknown>[] | null }) {
  if (!data || data.length === 0) {
    return <p className="text-sm text-slate-500 py-8 text-center">暂无预览数据</p>;
  }
  const cols = Object.keys(data[0]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left">
            {cols.map((c) => (
              <th key={c} className="pb-3 pr-4 text-slate-400 font-medium whitespace-nowrap">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
              {cols.map((c) => (
                <td key={c} className="py-2 pr-4 text-slate-300 whitespace-nowrap font-mono text-xs max-w-[200px] truncate">
                  {row[c] != null ? String(row[c]) : <span className="text-slate-600">NULL</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DataSourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    dataSources, tables, columns, previewData, loading,
    fetchTables, fetchColumns, fetchPreview, selectDataSource,
  } = useDataSourceStore();

  const [selectedTable, setSelectedTable] = useState<TableMeta | null>(null);
  const [activeTab, setActiveTab] = useState<'columns' | 'preview'>('columns');
  const [search, setSearch] = useState('');
  const [rescanning, setRescanning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const ds = dataSources.find((d) => d.id === id);
    if (ds) selectDataSource(ds);
    fetchTables(id);
  }, [id, dataSources, fetchTables, selectDataSource]);

  const handleRescan = async () => {
    if (!id || rescanning) return;
    setRescanning(true);
    try {
      const res = await fetch(`/api/datasources/${id}/rescan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          useDataSourceStore.setState({ tables: json.data.tables });
          if (selectedTable) {
            const updatedTable = json.data.tables.find((t: TableMeta) => t.tableName === selectedTable.tableName);
            if (updatedTable) {
              setSelectedTable(updatedTable);
              await Promise.all([
                fetchColumns(id, updatedTable.tableName),
                fetchPreview(id, updatedTable.tableName, 100),
              ]);
            } else {
              setSelectedTable(null);
            }
          }
          setToast(json.data.message);
          setTimeout(() => setToast(null), 3000);
        }
      } else {
        const err = await res.json();
        setToast(`扫描失败: ${err.error}`);
        setTimeout(() => setToast(null), 3000);
      }
    } catch {
      setToast('扫描失败，请稍后重试');
      setTimeout(() => setToast(null), 3000);
    } finally {
      setRescanning(false);
    }
  };

  const handleSelectTable = (table: TableMeta) => {
    setSelectedTable(table);
    setActiveTab('columns');
    if (!id) return;
    fetchColumns(id, table.tableName);
    fetchPreview(id, table.tableName, 100);
  };

  const filteredTables = useMemo(
    () => tables.filter((t) => t.tableName.toLowerCase().includes(search.toLowerCase())),
    [tables, search],
  );

  const ds = dataSources.find((d) => d.id === id);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 text-sm">
        <Link to="/datasources" className="text-slate-400 hover:text-cyan-400 transition-colors">数据源</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
        <span className="text-slate-300">{ds?.name ?? id}</span>
      </div>

      <div className="glass-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => window.history.back()} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <Database className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-xl font-semibold font-[var(--font-heading)] text-white">{ds?.name ?? '数据源详情'}</h2>
              <p className="text-sm text-slate-400 mt-0.5">{ds?.type?.toUpperCase()} · {ds?.config?.database ?? 'N/A'}</p>
            </div>
          </div>
          <button
            onClick={handleRescan}
            disabled={rescanning}
            className="btn-secondary flex items-center gap-2"
          >
            {rescanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {rescanning ? '扫描中...' : '重新扫描表结构'}
          </button>
        </div>
      </div>

      <div className="flex gap-6 min-h-[500px]">
        <div className="w-72 shrink-0 glass-card p-4 flex flex-col">
          <div className="mb-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索表名..."
                className="w-full bg-white/5 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
              />
            </div>
          </div>

          {loading && tables.length === 0 ? (
            <div className="space-y-2 flex-1">
              {[1, 2, 3, 4].map((i) => (<div key={i} className="skeleton h-12 rounded-lg" />))}
            </div>
          ) : filteredTables.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-sm text-slate-500">{tables.length === 0 ? '暂无数据表' : '无匹配结果'}</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-1">
              {filteredTables.map((t) => (
                <button
                  key={t.tableName}
                  onClick={() => handleSelectTable(t)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-all ${
                    selectedTable?.tableName === t.tableName
                      ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                      : 'hover:bg-white/5 text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Table2 className="w-4 h-4 shrink-0 opacity-60" />
                    <span className="text-sm font-medium truncate">{t.tableName}</span>
                  </div>
                  {t.rowCount !== undefined && (
                    <p className="text-xs text-slate-500 mt-0.5 ml-6">{t.rowCount.toLocaleString()} 行</p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 glass-card p-5 flex flex-col min-w-0">
          {selectedTable ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold font-[var(--font-heading)] text-white">{selectedTable.tableName}</h3>
                <div className="flex gap-1 bg-white/5 rounded-lg p-0.5">
                  <button
                    onClick={() => setActiveTab('columns')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                      activeTab === 'columns' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    字段信息
                  </button>
                  <button
                    onClick={() => setActiveTab('preview')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                      activeTab === 'preview' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    数据预览
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
                </div>
              ) : activeTab === 'columns' ? (
                <ColumnInfoTab columns={columns} />
              ) : (
                <DataPreviewTab data={previewData} />
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <Table2 className="w-12 h-12 text-slate-700 mb-3" />
              <p className="text-slate-400 font-[var(--font-heading)]">选择一个数据表</p>
              <p className="text-slate-500 text-sm mt-1">从左侧列表选择表以查看详细信息</p>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 px-4 py-2.5 rounded-lg text-sm shadow-xl animate-pulse z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
