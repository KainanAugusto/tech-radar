'use client';

import { useSyncExternalStore } from 'react';

function subscribe(query: string, onChange: () => void) {
  const mql = window.matchMedia(query);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

/**
 * `useSyncExternalStore` em vez de `useState` + `useEffect`: lê o
 * `matchMedia` real como snapshot, sem precisar de um `setState` síncrono
 * dentro do efeito pra evitar re-render em cascata. Snapshot do servidor é
 * sempre `false` — mesmo valor que o cliente vê antes de hidratar, então
 * nunca diverge (sem isso, componentes que ramificam neste hook sofrem
 * hydration mismatch).
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => subscribe(query, onChange),
    () => window.matchMedia(query).matches,
    () => false,
  );
}
