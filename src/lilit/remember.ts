import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';

const KEPT = 'ebatoria.data', SHAPE = 1;
const SAVE_MS = 1200, TOO_OLD_MS = 7 * 864e5;
const signedIn = () => Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));

const pack = (_: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v);
const unpack = (_: string, v: unknown) => {
  const entries = (v as { $map?: [unknown, unknown][] } | null)?.$map;
  return entries ? new Map(entries) : v;
};

/**
 * What the screens showed last time, so that the next opening starts from it and the fresh rows come in behind.
 * Without a saved session there is nobody to show it to, and requests sent before signing in would wipe it.
 */
export function recall(qc: QueryClient): boolean {
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT) ?? 'null', unpack);
    if (!signedIn() || kept?.shape !== SHAPE || Date.now() - kept.at > TOO_OLD_MS) return false;
    // Marked as old, so that every query asks again even when he comes back a second later.
    hydrate(qc, { ...kept.state, queries: kept.state.queries.map((q: { state: object }) => ({ ...q, state: { ...q.state, dataUpdatedAt: 0 } })) });
    return true;
  } catch (e) {
    console.warn('last screen not recalled', e instanceof Error ? e.message : e);
    localStorage.removeItem(KEPT);
    return false;
  }
}

/** Keeps every answer of the server for next time. Returns the way to stop. */
export function keep(qc: QueryClient): () => void {
  let timer = 0;
  const save = () => {
    timer = 0;
    try {
      const state = dehydrate(qc, { shouldDehydrateMutation: () => false });
      localStorage.setItem(KEPT, JSON.stringify({ shape: SHAPE, at: Date.now(), state }, pack));
    } catch (e) {
      // Full storage: the app only opens slower next time.
      console.warn('last screen not kept', e instanceof Error ? e.message : e);
    }
  };
  const off = qc.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success') timer ||= window.setTimeout(save, SAVE_MS);
  });
  return () => { off(); clearTimeout(timer); };
}
