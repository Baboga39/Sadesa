import * as React from 'react';
import { cn } from '@/libs/utils';

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl border border-line bg-white shadow-subtle',
        className,
      )}
      {...props}
    />
  );
}
