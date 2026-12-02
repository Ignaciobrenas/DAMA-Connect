import React from 'react';
import { motion } from 'framer-motion';
import { AnimatedCounter } from '../ui/AnimatedCounter';

export interface KpiStatCardProps {
  label: string;
  value: number;
  formatter?: (val: number) => string;
  badgeText: string;
  badgeTone?: 'emerald' | 'rose' | 'navy';
  subLabel?: string;
  accentColor: string;
  iconBgClass: string;
  icon: React.ReactNode;
  sparklinePoints: number[];
  onClick?: () => void;
}

export const KpiStatCard: React.FC<KpiStatCardProps> = ({
  label,
  value,
  formatter,
  badgeText,
  badgeTone = 'navy',
  subLabel,
  accentColor,
  iconBgClass,
  icon,
  sparklinePoints,
  onClick,
}) => {
  const safePoints = sparklinePoints.length > 0 ? sparklinePoints : [0, 0];
  const minVal = Math.min(...safePoints);
  const maxVal = Math.max(...safePoints);
  const range = maxVal - minVal;
  const width = 180;
  const height = 34;

  const coords = safePoints.map((pt, idx) => {
    const x = safePoints.length > 1 ? (idx / (safePoints.length - 1)) * width : width / 2;
    const y =
      range > 0
        ? height - 5 - ((pt - minVal) / range) * (height - 10)
        : height / 2;
    return { x, y };
  });

  const polylineStr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const lastPoint = coords[coords.length - 1] || { x: width, y: height / 2 };

  const badgeStyles =
    badgeTone === 'emerald'
      ? 'bg-emerald-500/12 text-emerald-800 border-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/25'
      : badgeTone === 'rose'
      ? 'bg-rose-500/13 text-rose-800 border-rose-500/28 dark:bg-rose-400/16 dark:text-rose-300 dark:border-rose-400/30'
      : 'bg-[#1E3A8A]/10 text-[#0F2D6B] border-[#1E3A8A]/22 dark:bg-[#3B82F6]/16 dark:text-[#93C5FD] dark:border-[#60A5FA]/28';

  return (
    <motion.div
      whileHover={{ y: -2, transition: { duration: 0.16 } }}
      onClick={onClick}
      className={`glass-card rounded-2xl p-5 flex flex-col justify-between gap-3.5 h-full spotlight-card transition-all ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      {/* Top Row: Tinted Icon Chip + DB Metric Pill */}
      <div className="flex items-center justify-between gap-2">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBgClass}`}
        >
          {icon}
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono tabular-nums font-semibold border truncate max-w-[160px] ${badgeStyles}`}
        >
          <span className="truncate">{badgeText}</span>
        </span>
      </div>

      {/* Label + Big Tabular Mono Number */}
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] truncate">
          {label}
        </div>
        <div className="mt-1 text-2xl sm:text-[26px] leading-tight font-bold font-mono tabular-nums tracking-tight text-[#0A1730] dark:text-[#F8FAFC] truncate">
          <AnimatedCounter to={value} formatter={formatter} />
        </div>
        {subLabel && (
          <div className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
            {subLabel}
          </div>
        )}
      </div>

      {/* Thin Full-Width Inline-SVG DB Trend Sparkline */}
      <div className="w-full pt-1 border-t border-[var(--glass-divider)]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="w-full h-8 overflow-visible block"
          aria-hidden="true"
        >
          <polyline
            fill="none"
            stroke={accentColor}
            strokeOpacity="0.22"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylineStr}
          />
          <polyline
            fill="none"
            stroke={accentColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylineStr}
          />
          <circle cx={lastPoint.x} cy={lastPoint.y} r="3" fill={accentColor} />
        </svg>
      </div>
    </motion.div>
  );
};
