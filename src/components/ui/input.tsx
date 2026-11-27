import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error, label, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-[11px] font-medium uppercase tracking-wider text-muted-text">
            {label}
          </label>
        )}
        <input
          id={inputId}
          type={type}
          ref={ref}
          className={cn(
            'flex h-10 w-full rounded-input border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted-text/50 focus:border-bronze focus:outline-none focus:ring-1 focus:ring-bronze/40 disabled:cursor-not-allowed disabled:opacity-50 transition-colors shadow-sm',
            error && 'border-status-clay focus:border-status-clay focus:ring-status-clay/30',
            className
          )}
          {...props}
        />
        {hint && !error && <p className="text-[11px] text-muted-text">{hint}</p>}
        {error && <p className="text-[11px] text-status-clay font-medium">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
