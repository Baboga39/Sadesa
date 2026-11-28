import * as React from 'react';
import { cn } from '@/libs/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-md border bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150',
        'focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary',
        'disabled:cursor-not-allowed disabled:bg-surface-secondary disabled:opacity-60',
        hasError
          ? 'border-semantic-error focus:border-semantic-error focus:ring-red-500/15'
          : 'border-line hover:border-slate-300',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[84px] w-full rounded-md border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150',
        'focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary',
        'disabled:cursor-not-allowed disabled:bg-surface-secondary disabled:opacity-60',
        hasError
          ? 'border-semantic-error focus:border-semantic-error focus:ring-red-500/15'
          : 'border-line hover:border-slate-300',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
