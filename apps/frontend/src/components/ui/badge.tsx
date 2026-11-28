import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/libs/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium tracking-tight border',
  {
    variants: {
      variant: {
        default: 'bg-surface-subtle text-ink-secondary border-line',
        primary: 'bg-primary-soft text-[#C85A00] border-[#F47A00]/25',
        gold: 'bg-[#FEF7E6] text-[#9A6B00] border-[#F7B52C]/35',
        success: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        warning: 'bg-amber-50 text-amber-800 border-amber-200/80',
        danger: 'bg-red-50 text-[#C81E22] border-red-200/80',
        outline: 'bg-white text-ink-secondary border-line',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
