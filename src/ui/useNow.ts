import { useSyncExternalStore } from 'react';

// One shared 1 s ticker for every clock on screen.
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) timer = setInterval(() => { now = Date.now(); listeners.forEach((l) => l()); }, 1000);
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) { clearInterval(timer); timer = null; }
  };
}

export function useNow(fixed?: Date): Date {
  const ms = useSyncExternalStore(subscribe, () => now, () => now);
  return fixed ?? new Date(ms);
}
