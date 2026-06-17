import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell,
  AreaChart, Area, ScatterChart, Scatter,
} from 'recharts';
import { ChartBar, ChartLine, ChartPie, ChartArea, ChartScatter, Table2, Play } from 'lucide-react';
import { useDesignerStore } from '@/stores/designer.store';
import type { ChartType } from '../../../shared/types';

const COLORS = ['#06B6D4', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];

const CHART_ICONS: { type: ChartType; Icon: typeof ChartBar; label: string }[] = [
  { type: 'bar', Icon: ChartBar, label: '柱状图' },
  { type: 'line', Icon: ChartLine, label: '折线图' },
  { type: 'pie', Icon: ChartPie, label: '饼图' },
  { type: 'area', Icon: ChartArea, label: '面积图' },
  { type: 'scatter', Icon: ChartScatter, label: '散点图' },
  { type: 'table', Icon: Table2, label: '表格' },
];

function ChartRenderer({ chartType, data, dimensions, measures }: {
  chartType: ChartType;
  data: Record<string, unknown>[];
  dimensions: string[];
  measures: string[];
}) {
  const dimKey = dimensions[0] ?? 'name';

  if (chartType === 'table') {
    if (data.length === 0) return null;
    const cols = Object.keys(data[0]);
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-white/10">
              {cols.map((c) => (
                <th key={c} className="px-3 py-2 text-left text-slate-400 font-medium">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-b border-white/5 hover:bg-white/5">
                {cols.map((c) => (
                  <td key={c} className="px-3 py-1.5 text-slate-300">{String(row[c] ?? '')}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (chartType === 'pie') {
    return (
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie data={data} dataKey={measures[0] ?? 'value'} nameKey={dimKey} cx="50%" cy="50%" outerRadius={100}>
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (chartType === 'line') {
    return (
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey={dimKey} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
          <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {measures.map((m, i) => (
            <Line key={m} type="monotone" dataKey={m} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (chartType === 'area') {
    return (
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey={dimKey} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
          <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {measures.map((m, i) => (
            <Area key={m} type="monotone" dataKey={m} stroke={COLORS[i % COLORS.length]} fill={`${COLORS[i % COLORS.length]}20`} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (chartType === 'scatter') {
    return (
      <ResponsiveContainer width="100%" height={300}>
        <ScatterChart>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey={dimensions[0] ?? 'x'} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} name={dimensions[0] ?? 'x'} />
          <YAxis dataKey={measures[0] ?? 'y'} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} name={measures[0] ?? 'y'} />
          <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
          <Scatter data={data} fill={COLORS[0]} />
        </ScatterChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
        <XAxis dataKey={dimKey} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
        <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
        <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {measures.map((m, i) => (
          <Bar key={m} dataKey={m} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function ChartPreview() {
  const { chartType, setChartType, previewResult, loading, previewQuery, dimensions, measures } = useDesignerStore();

  const data = previewResult?.rows ?? [];
  const dimKeys = dimensions.map((d) => d.column);
  const meaKeys = measures.map((m) => m.column);

  return (
    <div className="glass-card p-4 flex flex-col gap-4 flex-1 min-h-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          {CHART_ICONS.map(({ type, Icon, label }) => (
            <button
              key={type}
              onClick={() => setChartType(type)}
              title={label}
              className={`p-2 rounded-lg transition-colors ${
                chartType === type
                  ? 'bg-cyan-500/15 text-cyan-400'
                  : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
        <button
          onClick={previewQuery}
          disabled={loading || dimensions.length + measures.length === 0}
          className="btn-primary text-xs disabled:opacity-40"
        >
          <Play className="w-3.5 h-3.5" />
          预览
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="skeleton w-full h-64 rounded-lg" />
          </div>
        ) : data.length > 0 ? (
          <ChartRenderer chartType={chartType} data={data} dimensions={dimKeys} measures={meaKeys} />
        ) : (
          <div className="flex items-center justify-center h-64 text-sm text-slate-500">
            配置维度和度量后点击预览
          </div>
        )}
      </div>

      {data.length > 0 && (
        <div className="border-t border-white/10 pt-3 max-h-40 overflow-y-auto">
          <div className="text-xs text-slate-500 mb-2">
            数据预览 ({previewResult?.rows.length ?? 0} 行 · {previewResult?.elapsed ?? 0}ms)
          </div>
          <ChartRenderer chartType="table" data={data.slice(0, 10)} dimensions={dimKeys} measures={meaKeys} />
        </div>
      )}
    </div>
  );
}
