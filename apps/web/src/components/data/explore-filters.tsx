'use client';

import { useEffect, useState } from 'react';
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
}

const ANY = '__any__';
const DEBOUNCE_MS = 400;

/**
 * Filtro vive em `searchParams`, nunca `useState` como autoridade (CLAUDE.md)
 * — o estado local aqui é só buffer de digitação até o debounce commitar na
 * URL. Busca usa `Input` puro (não `Command`): não há lista client-side pra
 * filtrar, é uma query de texto livre contra a API paginada — `Command` é
 * pensado pra paleta de comando/combobox sobre uma lista já em memória.
 */
export function ExploreFilters({ languages, search, language, category, minStars }: ExploreFiltersProps) {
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

  function updateParams(next: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  }

  useEffect(() => {
    if (searchInput === search) return;
    const timeout = setTimeout(() => updateParams({ search: searchInput || undefined }), DEBOUNCE_MS);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    if (minStarsInput === minStars) return;
    const timeout = setTimeout(() => updateParams({ minStars: minStarsInput || undefined }), DEBOUNCE_MS);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minStarsInput]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        placeholder="Search repositories…"
        className="w-full sm:w-56"
      />
      <Select value={language || ANY} onValueChange={(v) => updateParams({ language: v === ANY ? undefined : v })}>
        <SelectTrigger size="sm">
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
        <SelectTrigger size="sm">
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
      <Input
        type="number"
        min={0}
        value={minStarsInput}
        onChange={(e) => setMinStarsInput(e.target.value)}
        placeholder="Min stars"
        className="w-28"
      />
    </div>
  );
}
