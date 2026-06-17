import type { QueryResult } from '../../../shared/types';

interface DataTableProps {
  data: QueryResult | null;
}

export default function DataTable({ data }: DataTableProps) {
  if (!data || !data.rows.length) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 text-sm">
        暂无数据
      </div>
    );
  }

  return (
    <div className="overflow-auto max-h-[500px] rounded-lg border border-white/10">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-900/95 backdrop-blur-sm z-10">
          <tr>
            {data.columns.map((col) => (
              <th
                key={col}
                className="text-left px-4 py-3 text-slate-400 font-medium border-b border-white/10 whitespace-nowrap"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr
              key={i}
              className={`border-b border-white/5 hover:bg-white/5 transition-colors ${
                i % 2 === 0 ? 'bg-slate-900/50' : ''
              }`}
            >
              {data.columns.map((col) => {
                const val = row[col];
                return (
                  <td key={col} className="px-4 py-2.5 text-slate-300 whitespace-nowrap">
                    {typeof val === 'number'
                      ? val.toLocaleString()
                      : String(val ?? '')}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
