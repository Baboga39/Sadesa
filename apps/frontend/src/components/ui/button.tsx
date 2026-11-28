import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/libs/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-white shadow-subtle hover:bg-primary-hover',
        secondary:
          'bg-surface-subtle text-ink hover:bg-slate-200/70',
        outline:
          'border border-line bg-white text-ink shadow-subtle hover:bg-surface-secondary hover:border-slate-300',
        ghost:
          'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
        danger:
          'bg-sadesa-red text-white shadow-subtle hover:bg-[#C81E22]',
      },
      size: {
        sm: 'h-8 px-3 text-xs rounded-sm',
        md: 'h-9 px-4 text-sm rounded-md',
        lg: 'h-11 px-5 text-sm rounded-md',
        icon: 'h-9 w-9 rounded-md',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
