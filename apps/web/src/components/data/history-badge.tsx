import type { HistoryQuality } from '@tech-radar/shared';
import { Badge } from '@/components/ui/badge';
import { historyBadgeLabel } from '@/lib/copy';
import { cn } from '@/lib/utils';

interface HistoryBadgeProps {
  quality: HistoryQuality;
  daysTracked: number;
  className?: string;
}

export function HistoryBadge({ quality, daysTracked, className }: HistoryBadgeProps) {
  return (
    <Badge
      variant={quality === 'FULL' ? 'default' : 'outline'}
      className={cn('font-data', className)}
    >
      {historyBadgeLabel(quality, daysTracked)}
    </Badge>
  );
}
