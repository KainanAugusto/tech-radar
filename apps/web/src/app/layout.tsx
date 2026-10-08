import type { Metadata } from 'next';
import { connection } from 'next/server';
import { isPortfolioDemo } from '@/lib/demo-mode';
import { IBM_Plex_Mono, Instrument_Serif, Public_Sans } from 'next/font/google';
import { cn } from '@/lib/utils';
import { TooltipProvider } from '@/components/ui/tooltip';
import { InstrumentBar } from '@/components/layout/instrument-bar';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import './globals.css';

// Instrument Serif só existe em weight 400 (verificado via Google Fonts CSS2
// API) — display/heading, usado com moderação (DESIGN.md § 5).
const fontDisplay = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  // Nome distinto do token `--font-display` usado no @theme (globals.css) —
  // usar o MESMO nome nos dois lados vira auto-referência e o valor nunca
  // resolve (bug real, pego via getComputedStyle no browser).
  variable: '--display-font-family',
});

// Corpo/prosa — parágrafos, descrições, /methodology.
const fontBody = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--body-font-family',
});

// Todo número e dado bruto — tabular figures nativas (DESIGN.md § 1: mono +
// font-variant-numeric: tabular-nums em qualquer coluna de ranking).
const fontMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--mono-font-family',
});

export const metadata: Metadata = {
  title: 'Tech Radar',
  description: "Discover what's growing in the developer ecosystem.",
};

// InstrumentBar busca dado ao vivo em todo request. Sem isto, `next build`
// tenta pré-renderizar estaticamente (inclusive a rota /_not-found
// automática) e falha com ECONNREFUSED — o build da imagem Docker não tem
// a API rodando ainda. Cache continua vindo do `revalidate` do fetch
// (docs/API.md), não de geração estática.
// O modo normal aguarda o request; o export lê apenas o snapshot local.

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  if (!isPortfolioDemo) await connection();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      // Dark é a experiência primária e totalmente desenhada, não um toggle
      // — a metáfora (fósforo no escuro) é inerentemente noturna (ADR-0009).
      className={cn('dark', fontDisplay.variable, fontBody.variable, fontMono.variable)}
    >
      <body>
        <TooltipProvider>
          <div className="flex min-h-screen flex-col">
            {isPortfolioDemo && (
              <aside className="border-b border-border px-4 py-2 text-center font-data text-xs text-signal-amber">
                Historical read-only demo · no live collection or external API calls.
              </aside>
            )}
            <InstrumentBar />
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
