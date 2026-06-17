import { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import { useDesignerStore } from '@/stores/designer.store';
import type { FilterOperator, SortDirection } from '../../../shared/types';

const OPERATOR_OPTIONS: { value: FilterOperator; label: string }[] = [
  { value: 'eq', label: '等于' },
  { value: 'neq', label: '不等于' },
  { value: 'gt', label: '大于' },
  { value: 'lt', label: '小于' },
  { value: 'like', label: '包含' },
  { value: 'between', label: '范围' },
];

type TabKey = 'filter' | 'sort' | 'drill';

export default function ConfigPanel() {
  const [activeTab, setActiveTab] = useState<TabKey>('filter');
  const {
    dimensions,
    measures,
    filters,
    sorts,
    drillDownLevels,
    addFilter,
    removeFilter,
    updateFilter,
    addSort,
    removeSort,
    addDrillLevel,
    removeDrillLevel,
  } = useDesignerStore();

  const availableColumns = [
    ...dimensions.map((d) => d.column),
    ...measures.map((m) => m.column),
  ];

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'filter', label: '过滤' },
    { key: 'sort', label: '排序' },
    { key: 'drill', label: '下钻' },
  ];

  return (
    <div className="glass-card p-4 h-full flex flex-col overflow-hidden">
      <div className="flex border-b border-white/10 mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 pb-2 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {activeTab === 'filter' && (
          <div className="space-y-3">
            {filters.map((f, i) => (
              <div key={i} className="space-y-2 p-3 rounded-lg bg-white/5 border border-white/5">
                <div className="flex items-center gap-2">
                  <select
                    value={f.column}
                    onChange={(e) => updateFilter(i, { column: e.target.value })}
                    className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500/50"
                  >
                    <option value="">选择列</option>
                    {availableColumns.map((col) => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                  <select
                    value={f.operator}
                    onChange={(e) => updateFilter(i, { operator: e.target.value as FilterOperator })}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500/50"
                  >
                    {OPERATOR_OPTIONS.map((op) => (
                      <option key={op.value} value={op.value}>{op.label}</option>
                    ))}
                  </select>
                  <button onClick={() => removeFilter(i)} className="text-slate-500 hover:text-red-400 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={typeof f.value === 'string' ? f.value : ''}
                  onChange={(e) => updateFilter(i, { value: e.target.value })}
                  placeholder="值"
                  className="w-full bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
            ))}
            <button
              onClick={() => addFilter({ column: '', operator: 'eq', value: '' })}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-white/10 text-xs text-slate-400 hover:border-cyan-500/30 hover:text-cyan-400 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              添加过滤条件
            </button>
          </div>
        )}

        {activeTab === 'sort' && (
          <div className="space-y-3">
            {sorts.map((s, i) => (
              <div key={i} className="flex items-center gap-2 p-3 rounded-lg bg-white/5 border border-white/5">
                <select
                  value={s.column}
                  onChange={(e) => {
                    removeSort(i);
                    addSort({ column: e.target.value, direction: s.direction });
                  }}
                  className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="">选择列</option>
                  {availableColumns.map((col) => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    removeSort(i);
                    addSort({ column: s.column, direction: s.direction === 'asc' ? 'desc' : 'asc' });
                  }}
                  className={`p-1.5 rounded transition-colors ${
                    s.direction === 'asc' ? 'text-cyan-400' : 'text-amber-400'
                  }`}
                >
                  {s.direction === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                <button onClick={() => removeSort(i)} className="text-slate-500 hover:text-red-400 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button
              onClick={() => addSort({ column: '', direction: 'asc' as SortDirection })}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-white/10 text-xs text-slate-400 hover:border-cyan-500/30 hover:text-cyan-400 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              添加排序规则
            </button>
          </div>
        )}

        {activeTab === 'drill' && (
          <div className="space-y-3">
            {drillDownLevels.map((level, i) => (
              <div key={i} className="space-y-2 p-3 rounded-lg bg-white/5 border border-white/5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">L{i + 1}</span>
                  <select
                    value={level.column}
                    onChange={() => {}}
                    className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500/50"
                  >
                    <option value="">选择列</option>
                    {availableColumns.map((col) => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                  <button onClick={() => removeDrillLevel(i)} className="text-slate-500 hover:text-red-400 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={level.label}
                  onChange={() => {}}
                  placeholder="层级标签"
                  className="w-full bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
            ))}
            <button
              onClick={() => addDrillLevel({ column: '', label: '' })}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-white/10 text-xs text-slate-400 hover:border-cyan-500/30 hover:text-cyan-400 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              添加下钻层级
            </button>
            {drillDownLevels.length > 0 && (
              <div className="mt-4 p-3 rounded-lg bg-white/5 border border-white/5">
                <div className="text-xs text-slate-500 mb-2">下钻路径</div>
                <div className="flex items-center gap-1 flex-wrap">
                  {drillDownLevels.map((level, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <span className="text-xs text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded">
                        {level.label || level.column || '...'}
                      </span>
                      {i < drillDownLevels.length - 1 && (
                        <ArrowRight className="w-3 h-3 text-slate-600" />
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
