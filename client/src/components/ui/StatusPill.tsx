import React from 'react';

export type StatusPillTone = 'emerald' | 'amber' | 'rose' | 'navy' | 'neutral';

interface StatusPillProps {
  label: string;
  tone?: StatusPillTone;
  dot?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<StatusPillTone, string> = {
  emerald:
    'bg-emerald-500/12 text-emerald-800 border-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/25',
  amber:
    'bg-amber-500/14 text-amber-900 border-amber-500/30 dark:bg-amber-400/16 dark:text-amber-300 dark:border-amber-400/30',
  rose:
    'bg-rose-500/13 text-rose-800 border-rose-500/28 dark:bg-rose-400/16 dark:text-rose-300 dark:border-rose-400/30',
  navy:
    'bg-[#1E3A8A]/12 text-[#0F2D6B] border-[#1E3A8A]/25 dark:bg-[#3B82F6]/18 dark:text-[#93C5FD] dark:border-[#60A5FA]/30',
  neutral:
    'bg-slate-900/8 text-[#334155] border-slate-900/12 dark:bg-white/10 dark:text-[#CBD5E1] dark:border-white/15',
};

const DOT_CLASSES: Record<StatusPillTone, string> = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  navy: 'bg-[#1D4ED8] dark:bg-[#60A5FA]',
  neutral: 'bg-[#64748B]',
};

export const StatusPill: React.FC<StatusPillProps> = ({
  label,
  tone = 'neutral',
  dot = false,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOT_CLASSES[tone]}`} aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
};
