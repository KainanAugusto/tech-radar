'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `true` só depois de montar no client. Servidor e a primeira renderização
 * do cliente sempre veem `false` (mesmo snapshot dos dois), então nunca
 * diverge — é o padrão recomendado pra gate de hidratação, sem precisar de
 * `setState` síncrono dentro de um `useEffect` (`react-hooks/set-state-in-effect`).
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
