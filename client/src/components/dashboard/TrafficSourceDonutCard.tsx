import React, { useState } from 'react';

export interface TrafficSourceItem {
  label: string;
  value: number;
  percent: number;
  color: string;
}

interface TrafficSourceDonutCardProps {
  sources: TrafficSourceItem[];
  totalLabel: string;
  captionLabel?: string;
  title?: string;
  subtitle?: string;
  mode?: 'invoices' | 'pipeline';
  onModeChange?: (mode: 'invoices' | 'pipeline') => void;
}

export const TrafficSourceDonutCard: React.FC<TrafficSourceDonutCardProps> = ({
  sources,
  totalLabel,
  captionLabel = 'registros',
  title = 'Distribución en BD',
  subtitle = 'Datos reales agrupados de la base de datos',
  mode,
  onModeChange,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const size = 188;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const totalPercent = sources.reduce((acc, s) => acc + s.percent, 0) || 100;
  let accumulated = 0;

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 h-full min-h-[360px]">
      {/* Header */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm sm:text-base font-bold text-[#0A1730] dark:text-[#F8FAFC] tracking-tight leading-snug">
            {title}
          </h3>

          {mode && onModeChange && (
            <div className="flex p-0.5 rounded-xl glass-soft text-[10px] font-semibold shrink-0">
              <button
                type="button"
                onClick={() => onModeChange('invoices')}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  mode === 'invoices'
                    ? 'brand-solid-gradient text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                Facturas
              </button>
              <button
                type="button"
                onClick={() => onModeChange('pipeline')}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  mode === 'pipeline'
                    ? 'brand-solid-gradient text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                Pipeline
              </button>
            </div>
          )}
        </div>
        <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
          {subtitle}
        </p>
      </div>

      {/* Centred SVG Donut Ring */}
      {sources.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Sin registros en PostgreSQL para este criterio.
          </p>
        </div>
      ) : (
        <>
          <div className="relative mx-auto flex items-center justify-center" style={{ width: size, height: size }}>
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="-rotate-90 overflow-visible"
              role="img"
              aria-label={`${title}: ${totalLabel} ${captionLabel}`}
            >
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-[#0F2D6B]/10 dark:text-white/10"
              />

              {sources.map((seg, idx) => {
                const fraction = seg.percent / totalPercent;
                const dashLength = Math.max(0, circumference * fraction - (sources.length > 1 ? 4 : 0));
                const dashArray = `${dashLength} ${Math.max(0, circumference - dashLength)}`;
                const dashOffset = -circumference * accumulated;
                accumulated += fraction;
                const isHovered = hoveredIdx === idx;

                return (
                  <circle
                    key={seg.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="transition-all duration-200 cursor-pointer"
                    style={{
                      opacity: hoveredIdx !== null && !isHovered ? 0.5 : 1,
                    }}
                  />
                );
              })}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
              <span className="font-mono tabular-nums text-2xl font-bold text-[#0A1730] dark:text-[#F8FAFC] tracking-tight leading-none">
                {totalLabel}
              </span>
              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-1">
                {captionLabel}
              </span>
            </div>
          </div>

          {/* Legend List */}
          <div className="space-y-1.5">
            {sources.map((seg, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={seg.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                    isHovered
                      ? 'bg-[#1E3A8A]/8 dark:bg-white/10 font-semibold'
                      : 'hover:bg-[#1E3A8A]/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-[#334155] dark:text-[#CBD5E1] font-medium truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[#0A1730] dark:text-[#F8FAFC]">
                      {seg.label} ({seg.value})
                    </span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#0A1730] dark:text-[#F8FAFC] ml-2">
                    {seg.percent}%
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
