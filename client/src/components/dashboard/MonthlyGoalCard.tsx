import React, { useId } from 'react';

export interface GoalBreakdownBar {
  label: string;
  percent: number;
  detailLabel?: string;
}

interface MonthlyGoalCardProps {
  achievedAmountLabel: string;
  targetAmountLabel: string;
  goalPercent: number;
  bars: GoalBreakdownBar[];
  title?: string;
}

export const MonthlyGoalCard: React.FC<MonthlyGoalCardProps> = ({
  achievedAmountLabel,
  targetAmountLabel,
  goalPercent,
  bars,
  title = 'Ratio de cobro y eficiencia',
}) => {
  const gradId = useId().replace(/:/g, '');
  const clampedPercent = Math.max(0, Math.min(100, Math.round(goalPercent)));

  const size = 160;
  const strokeWidth = 15;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedPercent / 100) * circumference;

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 h-full">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#0A1730] dark:text-[#F8FAFC] tracking-tight truncate">
            {title}
          </h3>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono tabular-nums font-bold bg-[#1E3A8A]/12 text-[#0F2D6B] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD] border border-[#1E3A8A]/25 dark:border-[#60A5FA]/30 shrink-0">
            {clampedPercent}%
          </span>
        </div>
        <p className="font-mono tabular-nums text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
          {achievedAmountLabel} cobrados de {targetAmountLabel} facturados
        </p>
      </div>

      {/* Centred SVG Radial Progress Ring */}
      <div className="relative mx-auto flex items-center justify-center" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
          role="img"
          aria-label={`${title}: ${clampedPercent}%`}
        >
          <defs>
            <linearGradient id={`navyGoalArc-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0A1730" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>

          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-[#0F2D6B]/10 dark:text-white/10"
          />

          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#navyGoalArc-${gradId})`}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="font-mono tabular-nums text-3xl font-bold text-[#0A1730] dark:text-[#F8FAFC] leading-none">
            {clampedPercent}%
          </span>
          <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-1">
            tasa de cobro
          </span>
        </div>
      </div>

      {/* Real DB Labelled Breakdown Bars */}
      <div className="space-y-3">
        {bars.map((bar) => {
          const pct = Math.max(0, Math.min(100, Math.round(bar.percent)));
          return (
            <div key={bar.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-[#334155] dark:text-[#CBD5E1] truncate">
                  {bar.label}
                </span>
                <span className="font-mono tabular-nums font-bold text-[#0A1730] dark:text-[#F8FAFC] shrink-0">
                  {bar.detailLabel ? `${bar.detailLabel} · ${pct}%` : `${pct}%`}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#0F2D6B]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full brand-gradient transition-all duration-500"
                  style={{ width: `${pct > 0 ? Math.max(pct, 3) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
