export type Trouble = 'refused' | 'door' | 'server' | 'offline';

const TAKES_MS = 180_000; // a long voice note over a bad network; after that the connection is dead, whatever the browser thinks

type Failed = { context?: { status?: number }; statusCode?: string | number; status?: number };

/**
 * Why a note did not go. Only a refused one is thrown away: the server looked at it and will never take it.
 * Storage answers 400 to everything and says what it meant in statusCode.
 */
export function troubleOf(e: unknown): Trouble {
  const { context, statusCode, status } = (e ?? {}) as Failed;
  const code = Number(context?.status ?? statusCode ?? status) || 0;
  if (code === 401 || code === 403) return 'door';
  if ([400, 413, 415, 422].includes(code)) return 'refused';
  return code >= 500 || code === 429 ? 'server' : 'offline';
}

/** A request that never ends would hold up every note behind it. */
export const inTime = <T>(sent: Promise<T>, ms = TAKES_MS): Promise<T> => {
  let id: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { id = setTimeout(() => reject(new Error('no answer in time')), ms); });
  return Promise.race([sent, late]).finally(() => clearTimeout(id));
};
