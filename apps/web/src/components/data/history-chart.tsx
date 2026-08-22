'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RepositoryHistory } from '@tech-radar/shared';
import { toChartPoints } from '@/lib/history-chart-data';
import { formatDate, formatNumber } from '@/lib/format';

interface HistoryChartProps {
  history: RepositoryHistory;
}

/**
 * Recharts só entra aqui — página de detalhe (DESIGN.md § 4). Sem motion:
 * `isAnimationActive={false}` explícito, porque o componente é listado como
 * "sem motion própria" em § 9 e Recharts anima o mount por padrão.
 */
export function HistoryChart({ history }: HistoryChartProps) {
  if (history.points.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center border border-dashed border-border text-sm text-muted-foreground">
        No snapshots in this window yet.
      </div>
    );
  }

  const data = toChartPoints(history.points);
  const allStars = history.points.map((p) => p.stars);
  const min = Math.min(...allStars);
  const max = Math.max(...allStars);
  // Eixo Y não começa em zero (DESIGN.md § 4) — perto do mínimo real da janela.
  const padding = Math.max(1, Math.round((max - min) * 0.1));

  return (
    <div>
      <ResponsiveContainer width="100%" height={256}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => formatDate(d)}
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis
            domain={[min - padding, max + padding]}
            tickFormatter={(v: number) => formatNumber(v)}
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            formatter={(value) => formatNumber(Number(value))}
            labelFormatter={(label) => formatDate(String(label))}
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 2 }}
            labelStyle={{ color: 'var(--text-muted)' }}
          />
          {/* Trecho reconstruído de timestamps de stargazer — traço pontilhado, nunca apresentado como medido (ADR-0003). */}
          <Line
            type="monotone"
            dataKey="starsBackfill"
            stroke="var(--text-muted)"
            strokeDasharray="3 3"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="starsLive"
            stroke="var(--signal-amber)"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
      {history.hasBackfill && (
        <p className="mt-2 text-xs text-muted-foreground">
          Dotted segment reconstructed from stargazer timestamps, not measured daily.
        </p>
      )}
    </div>
  );
}
