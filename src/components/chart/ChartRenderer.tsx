import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
} from 'recharts';
import type { ChartType, QueryResult } from '../../../shared/types';

const COLORS = ['#06B6D4', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];

interface ChartRendererProps {
  chartType: ChartType;
  data: QueryResult | null;
  onDrillDown?: (column: string, value: string | number) => void;
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-white/10 rounded-lg px-3 py-2 shadow-xl">
      {label && <p className="text-xs text-slate-400 mb-1">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} className="text-sm text-white">
          <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: entry.color }} />
          {entry.name}: {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
        </p>
      ))}
    </div>
  );
}

function getChartRows(data: QueryResult) {
  return data.rows.map((row) => {
    const item: Record<string, unknown> = {};
    data.columns.forEach((col) => {
      item[col] = row[col];
    });
    return item;
  });
}

function getDimensionColumn(data: QueryResult): string {
  return data.columns[0] ?? '';
}

function getMeasureColumns(data: QueryResult): string[] {
  return data.columns.slice(1);
}

export default function ChartRenderer({ chartType, data, onDrillDown }: ChartRendererProps) {
  if (!data || !data.rows.length) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 text-sm">
        暂无数据
      </div>
    );
  }

  const rows = getChartRows(data);
  const dimension = getDimensionColumn(data);
  const measures = getMeasureColumns(data);

  if (chartType === 'table') {
    return (
      <div className="overflow-auto max-h-[500px]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-900/90 backdrop-blur-sm z-10">
            <tr>
              {data.columns.map((col) => (
                <th key={col} className="text-left px-4 py-3 text-slate-400 font-medium border-b border-white/10">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, i) => (
              <tr key={i} className={i % 2 === 0 ? 'bg-slate-900/50' : ''}>
                {data.columns.map((col) => (
                  <td key={col} className="px-4 py-2.5 text-slate-300 border-b border-white/5">
                    {typeof row[col] === 'number' ? (row[col] as number).toLocaleString() : String(row[col] ?? '')}
                  </td>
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
      <ResponsiveContainer width="100%" height={400}>
        <PieChart>
          <Pie
            data={rows}
            dataKey={measures[0]}
            nameKey={dimension}
            cx="50%"
            cy="50%"
            outerRadius={150}
            label={({ name, percent }: { name: string; percent: number }) => `${name} ${(percent * 100).toFixed(0)}%`}
          >
            {rows.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ color: '#94a3b8' }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (chartType === 'line') {
    return (
      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={rows} onClick={(e) => {
          if (onDrillDown && e?.activeLabel !== undefined) {
            onDrillDown(dimension, e.activeLabel as string | number);
          }
        }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey={dimension} tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ color: '#94a3b8' }} />
          {measures.map((m, i) => (
            <Line key={m} type="monotone" dataKey={m} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 4 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (chartType === 'area') {
    return (
      <ResponsiveContainer width="100%" height={400}>
        <AreaChart data={rows} onClick={(e) => {
          if (onDrillDown && e?.activeLabel !== undefined) {
            onDrillDown(dimension, e.activeLabel as string | number);
          }
        }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey={dimension} tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ color: '#94a3b8' }} />
          {measures.map((m, i) => (
            <Area key={m} type="monotone" dataKey={m} stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.2} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (chartType === 'scatter') {
    const xCol = measures[0] ?? dimension;
    const yCol = measures[1] ?? measures[0] ?? dimension;
    return (
      <ResponsiveContainer width="100%" height={400}>
        <ScatterChart>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey={xCol} tick={{ fill: '#94a3b8', fontSize: 12 }} name={xCol} />
          <YAxis dataKey={yCol} tick={{ fill: '#94a3b8', fontSize: 12 }} name={yCol} />
          <Tooltip content={<CustomTooltip />} />
          <Scatter data={rows} fill="#06B6D4" />
        </ScatterChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={rows} onClick={(e) => {
        if (onDrillDown && e?.activeLabel !== undefined) {
          onDrillDown(dimension, e.activeLabel as string | number);
        }
      }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis dataKey={dimension} tick={{ fill: '#94a3b8', fontSize: 12 }} />
        <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ color: '#94a3b8' }} />
        {measures.map((m, i) => (
          <Bar key={m} dataKey={m} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} cursor={onDrillDown ? 'pointer' : undefined} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
