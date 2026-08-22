'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/trending', label: 'Trending' },
  { href: '/languages', label: 'Languages' },
  { href: '/explore', label: 'Explore' },
  { href: '/methodology', label: 'Methodology' },
] as const;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <Link href="/" className="font-display text-xl whitespace-nowrap text-foreground italic">
          Tech Radar
        </Link>
        <nav className="-mx-1 flex items-center gap-1 overflow-x-auto">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'border-b border-transparent px-2 py-1 text-sm text-muted-foreground transition-colors hover:border-signal-amber hover:text-foreground',
                  active && 'border-signal-amber text-foreground',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
