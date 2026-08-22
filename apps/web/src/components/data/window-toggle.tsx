'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface WindowToggleProps {
  value: 7 | 30;
  paramName?: string;
}

/**
 * Filtro vive na URL, não em `useState` (CLAUDE.md: "Filtro de página é
 * searchParams") — compartilhável, funciona com back/forward do browser.
 */
export function WindowToggle({ value, paramName = 'window' }: WindowToggleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(paramName, next);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <Tabs value={String(value)} onValueChange={handleChange}>
      <TabsList>
        <TabsTrigger value="7">7d</TabsTrigger>
        <TabsTrigger value="30">30d</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
