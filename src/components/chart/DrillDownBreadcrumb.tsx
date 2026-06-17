import { ChevronRight } from 'lucide-react';

interface BreadcrumbSegment {
  level: string;
  label: string;
  value?: string | number;
}

interface DrillDownBreadcrumbProps {
  path: BreadcrumbSegment[];
  onNavigate: (index: number) => void;
}

export default function DrillDownBreadcrumb({ path, onNavigate }: DrillDownBreadcrumbProps) {
  if (!path.length) return null;

  return (
    <div className="flex items-center flex-wrap gap-1 text-sm">
      <button
        onClick={() => onNavigate(-1)}
        className="text-slate-400 hover:text-cyan-400 transition-colors"
      >
        顶部
      </button>
      {path.map((segment, i) => {
        const isLast = i === path.length - 1;
        return (
          <span key={i} className="flex items-center gap-1">
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            {isLast ? (
              <span className="text-cyan-400 font-medium">
                {segment.label}{segment.value !== undefined ? `: ${segment.value}` : ''}
              </span>
            ) : (
              <button
                onClick={() => onNavigate(i)}
                className="text-slate-400 hover:text-cyan-400 transition-colors"
              >
                {segment.label}{segment.value !== undefined ? `: ${segment.value}` : ''}
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}
