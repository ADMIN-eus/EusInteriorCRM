import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'bronze-glow';
  size?: 'sm' | 'md' | 'lg' | 'icon' | 'touch';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, disabled, children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40 active:scale-[0.98] select-none';

    const variants = {
      primary:
        'bg-ink text-background hover:bg-ink/90 shadow-sm border border-transparent dark:bg-ink dark:text-background',
      secondary:
        'bg-surface-subtle text-ink hover:bg-border/50 border border-border/80 shadow-hairline',
      outline:
        'bg-transparent text-ink border border-border hover:bg-surface-subtle hover:border-muted-text/30',
      ghost: 'bg-transparent text-muted-text hover:text-ink hover:bg-surface-subtle',
      destructive:
        'bg-status-clay text-white hover:bg-status-clay/90 shadow-sm border border-transparent',
      'bronze-glow':
        'bg-bronze text-white hover:bg-bronze-dark shadow-[0_2px_12px_rgba(164,117,81,0.25)] border border-bronze/30',
    };

    const sizes = {
      sm: 'h-8 px-3 text-xs rounded-input',
      md: 'h-9 px-4 text-xs tracking-wide rounded-input',
      lg: 'h-11 px-6 text-sm tracking-wide rounded-input font-medium',
      icon: 'h-9 w-9 rounded-input p-0',
      touch: 'h-11 px-5 text-sm rounded-input min-w-[44px] min-h-[44px]', // Mobile thumb friendly
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
