import { EMPTY_STATE_COPY, type EmptyStateVariant } from '@/lib/copy';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  variant: EmptyStateVariant;
  className?: string;
}

/**
 * DESIGN.md § 3: Trending e Hidden Gems podem voltar vazios — isso é o
 * estado de lançamento, não um erro. O texto sempre explica o *porquê*.
 */
export function EmptyState({ variant, className }: EmptyStateProps) {
  const copy = EMPTY_STATE_COPY[variant];
  return (
    <div className={cn('border border-dashed border-border px-4 py-8 text-center', className)}>
      <p className="text-sm text-foreground">{copy.title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{copy.body}</p>
    </div>
  );
}
