'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CATEGORIES, CATEGORY_LABELS } from '@tech-radar/shared';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface ExploreFiltersProps {
  languages: string[];
  search: string;
  language: string;
  category: string;
  minStars: string;
  sort?: string;
}

const ANY = '__any__';
const DEBOUNCE_MS = 400;

/**
 * Filtro vive em `searchParams`, nunca `useState` como autoridade (ver docs/DESIGN.md)
 * — o estado local aqui é só buffer de digitação até o debounce commitar na
 * URL. Busca usa `Input` puro (não `Command`): não há lista client-side pra
 * filtrar, é uma query de texto livre contra a API paginada — `Command` é
 * pensado pra paleta de comando/combobox sobre uma lista já em memória.
 */
export function ExploreFilters({
  languages,
  search,
  language,
  category,
  minStars,
  sort = 'growth',
}: ExploreFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(search);
  const [minStarsInput, setMinStarsInput] = useState(minStars);

  // Reajusta o buffer local quando o prop muda por fora (ex.: navegação via
  // back/forward) — feito durante o render, não num efeito, pra evitar o
  // re-render em cascata que `setState` síncrono dentro de `useEffect`
  // causa (react-hooks/set-state-in-effect). Padrão oficial do React pra
  // "resetar estado quando uma prop muda".
  const [prevSearchProp, setPrevSearchProp] = useState(search);
  if (search !== prevSearchProp) {
    setPrevSearchProp(search);
    setSearchInput(search);
  }
  const [prevMinStarsProp, setPrevMinStarsProp] = useState(minStars);
  if (minStars !== prevMinStarsProp) {
    setPrevMinStarsProp(minStars);
    setMinStarsInput(minStars);
  }

  const currentQuery = searchParams.toString();
  const updateParams = useCallback(
    (next: Record<string, string | undefined>) => {
      const params = new URLSearchParams(currentQuery);
      for (const [key, value] of Object.entries(next)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      params.delete('page');
      router.push(`${pathname}?${params.toString()}`);
    },
    [currentQuery, pathname, router],
  );

  useEffect(() => {
    if (searchInput === search && minStarsInput === minStars) return;
    const timeout = setTimeout(
      () => updateParams({ search: searchInput || undefined, minStars: minStarsInput || undefined }),
      DEBOUNCE_MS,
    );
    return () => clearTimeout(timeout);
  }, [searchInput, minStarsInput, search, minStars, updateParams]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        aria-label="Search repositories"
        placeholder="Search repositories…"
        className="w-full sm:w-56"
      />
      <Select value={language || ANY} onValueChange={(v) => updateParams({ language: v === ANY ? undefined : v })}>
        <SelectTrigger size="sm" aria-label="Language">
          <SelectValue placeholder="Language" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Any language</SelectItem>
          {languages.map((l) => (
            <SelectItem key={l} value={l}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={category || ANY} onValueChange={(v) => updateParams({ category: v === ANY ? undefined : v })}>
        <SelectTrigger size="sm" aria-label="Category">
          <SelectValue placeholder="Category" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Any category</SelectItem>
          {CATEGORIES.map((c) => (
            <SelectItem key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        Sort
        <select
          className="h-8 border border-border bg-background px-2 text-foreground"
          value={sort}
          onChange={(event) => updateParams({ sort: event.target.value })}
        >
          <option value="growth">Growth score</option>
          <option value="stars">Stars</option>
          <option value="starsDelta">30d star change</option>
          <option value="momentum">Momentum</option>
          <option value="name">Name</option>
        </select>
      </label>
      <Input
        type="number"
        min={0}
        value={minStarsInput}
        onChange={(e) => setMinStarsInput(e.target.value)}
        aria-label="Minimum stars"
        placeholder="Min stars"
        className="w-28"
      />
    </div>
  );
}
