// Dushanbe is UTC+5 all year (no daylight saving).
const OFFSET = '+05:00';
const OFFSET_MS = 5 * 60 * 60 * 1000;

/** ISO instant -> value for <input type="datetime-local"> in Dushanbe time. */
export function toDushanbeInput(iso: string): string {
  return new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(0, 16);
}

/** <input type="datetime-local"> value in Dushanbe time -> ISO with offset, or null when empty/invalid. */
export function fromDushanbeInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  return `${value}:00${OFFSET}`;
}
