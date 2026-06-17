import { useEffect, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Database, Table, Type, Hash, Calendar, Search } from 'lucide-react';
import { useDataSourceStore } from '@/stores/datasource.store';
import { useDesignerStore } from '@/stores/designer.store';
import type { ColumnMeta } from '../../../shared/types';

function DraggableField({ column }: { column: ColumnMeta }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `field-${column.columnName}`,
    data: { column },
  });

  const getIcon = () => {
    const dt = column.dataType.toLowerCase();
    if (dt.includes('int') || dt.includes('float') || dt.includes('double') || dt.includes('decimal') || dt.includes('numeric')) {
      return <Hash className="w-3.5 h-3.5 text-emerald-400" />;
    }
    if (dt.includes('date') || dt.includes('time') || dt.includes('timestamp')) {
      return <Calendar className="w-3.5 h-3.5 text-cyan-400" />;
    }
    return <Type className="w-3.5 h-3.5 text-slate-400" />;
  };

  const getTypeBadgeColor = () => {
    const dt = column.dataType.toLowerCase();
    if (dt.includes('int') || dt.includes('float') || dt.includes('double') || dt.includes('decimal') || dt.includes('numeric')) {
      return 'bg-emerald-500/15 text-emerald-400';
    }
    if (dt.includes('date') || dt.includes('time') || dt.includes('timestamp')) {
      return 'bg-cyan-500/15 text-cyan-400';
    }
    return 'bg-slate-500/15 text-slate-400';
  };

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-grab active:cursor-grabbing transition-all ${
        isDragging
          ? 'opacity-50 bg-cyan-500/10 border border-cyan-500/30'
          : 'hover:bg-white/5 border border-transparent'
      }`}
    >
      {getIcon()}
      <span className="text-sm text-slate-300 flex-1 truncate">{column.columnName}</span>
      <span className={`text-[10px] px-1.5 py-0.5 rounded ${getTypeBadgeColor()}`}>
        {column.dataType}
      </span>
    </div>
  );
}

export default function FieldPanel() {
  const [search, setSearch] = useState('');
  const {
    dataSources,
    tables,
    columns,
    fetchDataSources,
    fetchTables,
    fetchColumns,
  } = useDataSourceStore();
  const { selectedDataSourceId, selectedTableName, setDataSource, setTable } = useDesignerStore();

  useEffect(() => {
    fetchDataSources();
  }, [fetchDataSources]);

  useEffect(() => {
    if (selectedDataSourceId) {
      fetchTables(selectedDataSourceId);
    }
  }, [selectedDataSourceId, fetchTables]);

  useEffect(() => {
    if (selectedDataSourceId && selectedTableName) {
      fetchColumns(selectedDataSourceId, selectedTableName);
    }
  }, [selectedDataSourceId, selectedTableName, fetchColumns]);

  const filtered = columns.filter((c) =>
    c.columnName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="glass-card p-4 h-full flex flex-col gap-4 overflow-hidden">
      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            数据源
          </label>
          <select
            value={selectedDataSourceId}
            onChange={(e) => setDataSource(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-cyan-500/50"
          >
            <option value="">选择数据源</option>
            {dataSources.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
            <Table className="w-3.5 h-3.5" />
            数据表
          </label>
          <select
            value={selectedTableName}
            onChange={(e) => setTable(e.target.value)}
            disabled={!selectedDataSourceId}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-cyan-500/50 disabled:opacity-40"
          >
            <option value="">选择数据表</option>
            {tables.map((t) => (
              <option key={t.tableName} value={t.tableName}>
                {t.tableName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedTableName && (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索字段..."
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          <div className="text-xs text-slate-500">
            {filtered.length} 个字段
          </div>

          <div className="flex-1 overflow-y-auto space-y-0.5 min-h-0">
            {filtered.map((col) => (
              <DraggableField key={col.columnName} column={col} />
            ))}
          </div>
        </>
      )}

      {!selectedTableName && (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-slate-500">请先选择数据源和数据表</p>
        </div>
      )}
    </div>
  );
}
