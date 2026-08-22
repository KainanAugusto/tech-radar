import type { RadarBlip } from '@/components/radar/use-radar-blips';
import { RADAR_CALIBRATING_LEGEND } from '@/lib/copy';

interface RadarStaticFallbackProps {
  blips: RadarBlip[];
  calibrating: boolean;
  variant?: 'hero' | 'ambient';
}

const RING_STEPS = [0.25, 0.5, 0.75, 1];

/**
 * SVG puro, sem dependência — usado abaixo de 768px, sob
 * `prefers-reduced-motion: reduce`, e no pré-mount do servidor (ADR-0009).
 * Mesma fórmula de posicionamento do canvas 3D, sem varredura nem ping.
 */
export function RadarStaticFallback({ blips, calibrating, variant = 'hero' }: RadarStaticFallbackProps) {
  const size = 100;
  const center = size / 2;
  const maxRadius = size / 2 - 4;

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full max-h-full w-full max-w-full" aria-hidden="true">
        {RING_STEPS.map((r) => (
          <circle
            key={r}
            cx={center}
            cy={center}
            r={r * maxRadius}
            fill="none"
            stroke="var(--border)"
            strokeWidth={0.3}
          />
        ))}
        {blips.map((b) => {
          const x = center + Math.cos(b.angle) * b.radius * maxRadius;
          const y = center + Math.sin(b.angle) * b.radius * maxRadius;
          return (
            <circle
              key={b.id}
              cx={x}
              cy={y}
              r={0.6 + b.intensity * 1.2}
              className="fill-signal-amber"
              opacity={0.4 + b.intensity * 0.6}
            />
          );
        })}
      </svg>
      {calibrating && variant === 'hero' && (
        <p className="absolute inset-x-0 bottom-2 text-center text-xs text-muted-foreground">
          {RADAR_CALIBRATING_LEGEND}
        </p>
      )}
    </div>
  );
}
