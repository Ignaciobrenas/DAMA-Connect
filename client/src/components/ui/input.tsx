import React from 'react';
import { clsx } from 'clsx';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={clsx(
        'flex h-10 w-full rounded-xl border border-[#0F2D6B]/18 dark:border-[#93C5FD]/18 bg-white/85 dark:bg-[#0B162E]/80 px-3.5 py-2 text-sm text-[#0A1730] dark:text-[#F8FAFC] shadow-glass-soft',
        'placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]/25 focus-visible:border-[#1E3A8A] dark:focus-visible:border-[#60A5FA]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';
