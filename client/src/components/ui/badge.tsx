import React from 'react';
import { clsx } from 'clsx';

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-[#1E3A8A]/12 text-[#0F2D6B] border border-[#1E3A8A]/25 dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]',
  secondary: 'bg-[#0E7490]/12 text-[#0E486C] border border-[#0E7490]/25 dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]',
  destructive: 'bg-rose-500/14 text-rose-800 border border-rose-500/28 dark:bg-rose-400/20 dark:text-rose-300',
  outline: 'border border-[#0F2D6B]/18 dark:border-white/20 text-[#334155] dark:text-[#CBD5E1] bg-white/55 dark:bg-white/5',
};

export const Badge: React.FC<BadgeProps> = ({ className, variant = 'default', ...props }) => (
  <span
    className={clsx(
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
      variantClasses[variant],
      className
    )}
    {...props}
  />
);
