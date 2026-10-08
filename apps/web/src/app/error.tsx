'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="mx-auto max-w-2xl px-4 py-16">
      <p className="font-data text-xs uppercase tracking-widest text-signal-amber">Connection interrupted</p>
      <h1 className="mt-4 font-display text-4xl">Let&apos;s try that again.</h1>
      <p className="mt-3 text-sm text-muted-foreground">The repository view could not be loaded. Your filters are preserved in the address.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={reset} className="min-h-11 border border-signal-amber bg-signal-amber px-4 text-sm text-primary-foreground">Retry</button>
        <Link href="/" className="inline-flex min-h-11 items-center border border-border px-4 text-sm">Back to radar</Link>
      </div>
    </section>
  );
}
