import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { Wrench, Play, Save, X } from 'lucide-react';
import { useDesignerStore } from '@/stores/designer.store';
import FieldPanel from '@/components/designer/FieldPanel';
import DropZone from '@/components/designer/DropZone';
import ChartPreview from '@/components/designer/ChartPreview';
import ConfigPanel from '@/components/designer/ConfigPanel';

export default function ReportDesignerPage() {
  const { id } = useParams<{ id: string }>();
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [reportTitle, setReportTitle] = useState('');

  const {
    addDimension,
    addMeasure,
    saveReport,
    previewQuery,
    loading,
    reset,
  } = useDesignerStore();

  useEffect(() => {
    if (id) {
      fetch(`/api/reports/${id}`)
        .then((res) => res.json())
        .then((json) => {
          const report = json.data ?? json;
          const store = useDesignerStore.getState();
          store.setEditingReportId(report.id);
          store.setDataSource(report.dataSourceId);
          store.setTable(report.tableName);
          store.setChartType(report.chartType);
          report.config.dimensions.forEach((d: Parameters<typeof addDimension>[0]) => store.addDimension(d));
          report.config.measures.forEach((m: Parameters<typeof addMeasure>[0]) => store.addMeasure(m));
          report.config.filters.forEach((f: Parameters<typeof store.addFilter>[0]) => store.addFilter(f));
          report.config.sorts.forEach((s: Parameters<typeof store.addSort>[0]) => store.addSort(s));
          report.config.drillDown.levels.forEach((l: Parameters<typeof store.addDrillLevel>[0]) => store.addDrillLevel(l));
          setReportTitle(report.title);
        })
        .catch(() => {});
    }
    return () => reset();
  }, [id]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const column = active.data.current?.column;
    if (!column) return;

    if (over.id === 'dimension-zone') {
      addDimension({ column: column.columnName });
    } else if (over.id === 'measure-zone') {
      addMeasure({ column: column.columnName, aggregation: 'SUM' });
    }
  };

  const handleSave = async () => {
    if (!reportTitle.trim()) return;
    const savedId = await saveReport(reportTitle);
    if (savedId) {
      setShowSaveModal(false);
    }
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex flex-col h-[calc(100vh-7rem)] gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Wrench className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-semibold">报表设计器</h2>
            {id && <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded">编辑模式</span>}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="报表标题"
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 w-48"
            />
            <button onClick={() => previewQuery()} disabled={loading} className="btn-secondary text-xs disabled:opacity-40">
              <Play className="w-3.5 h-3.5" />
              预览
            </button>
            <button onClick={() => setShowSaveModal(true)} disabled={loading} className="btn-primary text-xs disabled:opacity-40">
              <Save className="w-3.5 h-3.5" />
              保存
            </button>
          </div>
        </div>

        <div className="flex gap-4 flex-1 min-h-0">
          <div className="w-72 flex-shrink-0">
            <FieldPanel />
          </div>

          <div className="flex-1 flex flex-col gap-4 min-h-0 min-w-0">
            <DropZone />
            <ChartPreview />
          </div>

          <div className="w-80 flex-shrink-0">
            <ConfigPanel />
          </div>
        </div>
      </div>

      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass-card p-6 w-96 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">保存报表</h3>
              <button onClick={() => setShowSaveModal(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="输入报表标题"
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
            />
            <div className="flex items-center justify-end gap-2">
              <button onClick={() => setShowSaveModal(false)} className="btn-secondary text-xs">取消</button>
              <button onClick={handleSave} disabled={!reportTitle.trim() || loading} className="btn-primary text-xs disabled:opacity-40">
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </DndContext>
  );
}
