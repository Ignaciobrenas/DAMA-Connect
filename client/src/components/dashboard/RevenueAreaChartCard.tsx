import React, { useState, useId } from 'react';

export interface MonthlyRevenuePoint {
  month: string;
  primary: number;
  secondary: number;
}

interface RevenueAreaChartCardProps {
  data: MonthlyRevenuePoint[];
  comparisonMode: 'expenses' | 'lastYear';
  onComparisonModeChange?: (mode: 'expenses' | 'lastYear') => void;
  title?: string;
  subtitle?: string;
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const mx = ((p0.x + p1.x) / 2).toFixed(2);
    d += ` C ${mx} ${p0.y.toFixed(2)}, ${mx} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

export const RevenueAreaChartCard: React.FC<RevenueAreaChartCardProps> = ({
  data,
  comparisonMode,
  onComparisonModeChange,
  title = 'Evolución financiera mensual',
  subtitle = 'Datos reales registrados en PostgreSQL (últimos 12 meses)',
}) => {
  const gradId = useId().replace(/:/g, '');
  // Pick last non-zero point by default so tooltip lands on active DB data
  const defaultIdx = (() => {
    for (let i = data.length - 1; i >= 0; i--) {
      if (data[i].primary > 0 || data[i].secondary > 0) return i;
    }
    return Math.max(0, data.length - 1);
  })();
  const [activeIdx, setActiveIdx] = useState<number>(defaultIdx);

  const W = 720;
  const H = 220;
  const PAD_TOP = 24;
  const PAD_BOTTOM = 16;
  const chartH = H - PAD_TOP - PAD_BOTTOM;

  const rawMax = Math.max(...data.flatMap((d) => [d.primary, d.secondary]), 0);
  const maxVal = rawMax > 0 ? rawMax * 1.12 : 1000;

  const toCoord = (val: number, idx: number) => {
    const x = data.length > 1 ? (idx / (data.length - 1)) * W : W / 2;
    const y = PAD_TOP + chartH - (val / maxVal) * chartH;
    return { x, y };
  };

  const primaryCoords = data.map((d, i) => toCoord(d.primary, i));
  const secondaryCoords = data.map((d, i) => toCoord(d.secondary, i));

  const primaryLine = buildSmoothPath(primaryCoords);
  const secondaryLine = buildSmoothPath(secondaryCoords);
  const areaPath =
    primaryCoords.length > 0
      ? `${primaryLine} L ${W} ${H - PAD_BOTTOM} L 0 ${H - PAD_BOTTOM} Z`
      : '';

  const highlightIdx = Math.min(Math.max(0, activeIdx), Math.max(0, data.length - 1));
  const highlightedCoord = primaryCoords[highlightIdx] || { x: W / 2, y: H - PAD_BOTTOM };
  const endCoord = primaryCoords[primaryCoords.length - 1] || { x: W, y: H - PAD_BOTTOM };
  const activePoint = data[highlightIdx];

  const secondaryLabel = comparisonMode === 'expenses' ? 'Gastos' : 'Año anterior';

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 h-full min-h-[360px]">
      {/* Header + Mode Switcher + Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#0A1730] dark:text-[#F8FAFC] tracking-tight truncate">
            {title}
          </h3>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5 truncate">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {onComparisonModeChange && (
            <div className="flex p-0.5 rounded-xl glass-soft text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => onComparisonModeChange('expenses')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  comparisonMode === 'expenses'
                    ? 'brand-solid-gradient text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white'
                }`}
              >
                vs Gastos
              </button>
              <button
                type="button"
                onClick={() => onComparisonModeChange('lastYear')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  comparisonMode === 'lastYear'
                    ? 'brand-solid-gradient text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white'
                }`}
              >
                vs Año ant.
              </button>
            </div>
          )}

          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5 text-[#0A1730] dark:text-[#F8FAFC]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA]" aria-hidden="true" />
              <span>Ingresos</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#94A3B8]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0E7490] dark:bg-[#38BDF8]" aria-hidden="true" />
              <span>{secondaryLabel}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Inline-SVG Area Chart */}
      <div className="relative w-full h-56 select-none mt-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="w-full h-full block"
          role="img"
          aria-label="Gráfico de evolución mensual de ingresos desde base de datos"
        >
          <defs>
            <linearGradient id={`navyArea-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.30" />
              <stop offset="65%" stopColor="#0F5C87" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines */}
          {[0.2, 0.45, 0.7, 0.95].map((ratio, idx) => {
            const y = PAD_TOP + chartH * ratio;
            return (
              <line
                key={idx}
                x1="0"
                y1={y}
                x2={W}
                y2={y}
                stroke="currentColor"
                strokeWidth="1"
                className="text-[#0F2D6B]/[0.08] dark:text-white/[0.08]"
              />
            );
          })}

          {/* Secondary DB Comparison Curve */}
          {secondaryLine && (
            <path
              d={secondaryLine}
              fill="none"
              stroke="#0E7490"
              strokeWidth="2.2"
              strokeDasharray="6 6"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {/* Frosted Sapphire Area Fill */}
          {areaPath && <path d={areaPath} fill={`url(#navyArea-${gradId})`} />}

          {/* Primary Deep Blue Line */}
          {primaryLine && (
            <path
              d={primaryLine}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.8"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* Non-distorting Point Overlays + Tooltip */}
        <div className="absolute inset-0 pointer-events-none">
          <div
            style={{
              left: `${(highlightedCoord.x / W) * 100}%`,
              top: `${(highlightedCoord.y / H) * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] ring-[3px] ring-white dark:ring-[#0A1730] shadow-sm transition-all duration-150"
          />

          <div
            style={{
              left: `${(endCoord.x / W) * 100}%`,
              top: `${(endCoord.y / H) * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#0F2D6B] dark:bg-[#93C5FD]"
          />

          {activePoint && (
            <div
              style={{
                left: `${Math.min(84, Math.max(16, (highlightedCoord.x / W) * 100))}%`,
                top: `${Math.max(4, Math.min(58, (highlightedCoord.y / H) * 100 - 18))}%`,
              }}
              className="absolute -translate-x-1/2 px-3 py-1.5 rounded-xl glass-modal text-center pointer-events-none transition-all duration-150 z-10 min-w-[116px]"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                {activePoint.month}
              </div>
              <div className="font-mono tabular-nums text-xs font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                {activePoint.primary.toLocaleString('es-ES', {
                  style: 'currency',
                  currency: 'EUR',
                  maximumFractionDigits: 0,
                })}
              </div>
              <div className="font-mono tabular-nums text-[10px] text-[#0E7490] dark:text-[#38BDF8]">
                {secondaryLabel}:{' '}
                {activePoint.secondary.toLocaleString('es-ES', {
                  style: 'currency',
                  currency: 'EUR',
                  maximumFractionDigits: 0,
                })}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Month Hover Columns */}
        <div className="absolute inset-0 flex">
          {data.map((d, idx) => (
            <button
              key={d.month + idx}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              aria-label={`${d.month}: ${d.primary.toLocaleString('es-ES')} EUR`}
              className="flex-1 h-full bg-transparent cursor-crosshair focus:outline-none"
            />
          ))}
        </div>
      </div>

      {/* 12 Month Labels */}
      <div className="grid grid-cols-12 gap-1 border-t border-[var(--glass-divider)] pt-3">
        {data.map((d, idx) => (
          <button
            key={d.month + idx}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className={`text-center font-mono tabular-nums text-[10px] sm:text-[11px] transition-colors cursor-pointer ${
              idx === highlightIdx
                ? 'font-bold text-[#1E3A8A] dark:text-[#60A5FA]'
                : 'font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white'
            }`}
          >
            {d.month}
          </button>
        ))}
      </div>
    </div>
  );
};
