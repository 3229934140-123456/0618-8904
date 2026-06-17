import { useDroppable } from '@dnd-kit/core';
import { useSortable, SortableContext } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X, GripVertical } from 'lucide-react';
import { useDesignerStore } from '@/stores/designer.store';
import type { AggregationType } from '../../../shared/types';

const AGGREGATIONS: AggregationType[] = ['SUM', 'AVG', 'COUNT', 'MAX', 'MIN'];

function DimensionTag({ column, alias }: { column: string; alias?: string }) {
  const removeDimension = useDesignerStore((s) => s.removeDimension);
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: `dim-${column}`,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500/15 text-cyan-400 text-xs border border-cyan-500/20"
    >
      <span {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <GripVertical className="w-3 h-3 opacity-50" />
      </span>
      <span>{alias ?? column}</span>
      <button
        onClick={() => removeDimension(column)}
        className="ml-0.5 hover:text-cyan-300 transition-colors"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

function MeasureTag({ column, aggregation, alias }: { column: string; aggregation: AggregationType; alias?: string }) {
  const removeMeasure = useDesignerStore((s) => s.removeMeasure);
  const updateMeasure = useDesignerStore((s) => s.updateMeasure);
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: `mea-${column}`,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 text-xs border border-emerald-500/20"
    >
      <span {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <GripVertical className="w-3 h-3 opacity-50" />
      </span>
      <span>{alias ?? column}</span>
      <select
        value={aggregation}
        onChange={(e) => updateMeasure(column, { aggregation: e.target.value as AggregationType })}
        className="bg-transparent border-none text-[10px] text-emerald-300 focus:outline-none cursor-pointer"
      >
        {AGGREGATIONS.map((agg) => (
          <option key={agg} value={agg} className="bg-slate-900 text-slate-300">
            {agg}
          </option>
        ))}
      </select>
      <button
        onClick={() => removeMeasure(column)}
        className="ml-0.5 hover:text-emerald-300 transition-colors"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

export default function DropZone() {
  const { dimensions, measures } = useDesignerStore();

  const {
    setNodeRef: setDimRef,
    isOver: isOverDim,
  } = useDroppable({ id: 'dimension-zone' });

  const {
    setNodeRef: setMeaRef,
    isOver: isOverMea,
  } = useDroppable({ id: 'measure-zone' });

  return (
    <div className="flex gap-4">
      <div
        ref={setDimRef}
        className={`flex-1 glass-card p-3 min-h-[80px] border-2 transition-colors ${
          isOverDim
            ? 'border-cyan-500 bg-cyan-500/10'
            : 'border-cyan-500/30'
        }`}
      >
        <div className="text-xs font-medium text-cyan-400 mb-2">维度</div>
        {dimensions.length === 0 ? (
          <div className="text-xs text-slate-500 py-2">拖入维度字段</div>
        ) : (
          <SortableContext items={dimensions.map((d) => `dim-${d.column}`)}>
            <div className="flex flex-wrap gap-1.5">
              {dimensions.map((d) => (
                <DimensionTag key={d.column} column={d.column} alias={d.alias} />
              ))}
            </div>
          </SortableContext>
        )}
      </div>

      <div
        ref={setMeaRef}
        className={`flex-1 glass-card p-3 min-h-[80px] border-2 transition-colors ${
          isOverMea
            ? 'border-emerald-500 bg-emerald-500/10'
            : 'border-emerald-500/30'
        }`}
      >
        <div className="text-xs font-medium text-emerald-400 mb-2">度量</div>
        {measures.length === 0 ? (
          <div className="text-xs text-slate-500 py-2">拖入度量字段</div>
        ) : (
          <SortableContext items={measures.map((m) => `mea-${m.column}`)}>
            <div className="flex flex-wrap gap-1.5">
              {measures.map((m) => (
                <MeasureTag key={m.column} column={m.column} aggregation={m.aggregation} alias={m.alias} />
              ))}
            </div>
          </SortableContext>
        )}
      </div>
    </div>
  );
}
