import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';
import { forget, KEPT } from '../life/kept';

const SHAPE = 10;
let from = 0;
/** When the remembered screen was kept, 0 when nothing was. */
export const rememberedAt = (): number => from;
const SAVE_MS = 1200, TOO_OLD_MS = 7 * 864e5;
/** Whose session is saved here, or null. */
const owner = (): string | null => {
  const key = Object.keys(localStorage).find((k) => /^sb-.+-auth-token$/.test(k));
  return key ? JSON.parse(localStorage.getItem(key)!).user?.id ?? null : null;
};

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
    const who = owner();
    if (!who) { forget(); return false; }
    if (!kept) return false;
    if (kept.who !== who || kept.shape !== SHAPE || Date.now() - kept.at > TOO_OLD_MS) { forget(); return false; }
    // Marked as old, so that every query asks again even when he comes back a second later.
    hydrate(qc, { ...kept.state, queries: kept.state.queries.map((q: { state: object }) => ({ ...q, state: { ...q.state, dataUpdatedAt: 0 } })) });
    from = kept.at;
    return true;
  } catch (e) {
    console.warn('last screen not recalled', e instanceof Error ? e.message : e);
    forget();
    return false;
  }
}

/** Keeps every answer of the server for next time. Returns the way to stop. */
export function keep(qc: QueryClient): () => void {
  let timer = 0;
  const save = () => {
    timer = 0;
    try {
      const who = owner();
      if (!who) return;
      const state = dehydrate(qc, { shouldDehydrateMutation: () => false });
      localStorage.setItem(KEPT, JSON.stringify({ shape: SHAPE, who, at: Date.now(), state }, pack));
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
