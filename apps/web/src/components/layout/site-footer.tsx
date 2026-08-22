export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-muted-foreground">
        <p>
          Signal, not noise — growth scores are ranked within the tracked set, not absolute. See{' '}
          <a href="/methodology" className="underline hover:text-foreground">
            methodology
          </a>
          .
        </p>
        <p className="font-display italic">Instrument Serif. Yes, really.</p>
      </div>
    </footer>
  );
}
