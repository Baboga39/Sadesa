import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/libs/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-md border bg-white px-3.5 py-2 text-base text-ink placeholder:text-ink-muted transition-colors duration-150 sm:text-sm',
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

/** Password input with a built-in show/hide visibility toggle. */
export const PasswordInput = React.forwardRef<
  HTMLInputElement,
  Omit<InputProps, 'type'>
>(({ className, ...props }, ref) => {
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="relative">
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        className={cn('pr-10', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});
PasswordInput.displayName = 'PasswordInput';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[84px] w-full rounded-md border bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted transition-colors duration-150 sm:text-sm',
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
