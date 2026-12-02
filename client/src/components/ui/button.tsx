import React from 'react';
import { clsx } from 'clsx';

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'destructive' | 'link' | 'secondary';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  default: 'brand-solid-gradient text-white hover:opacity-95 shadow-brand',
  outline: 'glass-soft text-[#0A1730] dark:text-[#F8FAFC] hover:bg-white/85 dark:hover:bg-white/10',
  ghost: 'text-[#334155] dark:text-[#CBD5E1] hover:bg-white/65 dark:hover:bg-white/10 hover:text-[#0A1730] dark:hover:text-white',
  destructive: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
  link: 'text-[#1E3A8A] dark:text-[#60A5FA] underline-offset-4 hover:underline',
  secondary: 'glass-soft text-[#0A1730] dark:text-[#F8FAFC] hover:bg-white/85 dark:hover:bg-white/10',
};

const sizeClasses: Record<ButtonSize, string> = {
  default: 'min-h-[40px] px-4 py-2 text-sm',
  sm: 'min-h-[34px] px-3 text-xs',
  lg: 'min-h-[44px] px-8 text-sm',
  icon: 'h-10 w-10',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', asChild: _asChild, children, ...props }, ref) => (
    <button
      ref={ref}
      className={clsx(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-all cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] dark:focus-visible:ring-[#60A5FA]',
        'disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
);
Button.displayName = 'Button';
