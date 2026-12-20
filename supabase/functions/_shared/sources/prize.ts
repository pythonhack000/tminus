const SUFFIX: Record<string, number> = { k: 1_000, m: 1_000_000 };

/** The largest US-dollar amount in free text: "$3,500", "$100K", "up to $1.5M", "USD 512". Null when there is none. */
export function largestUsd(text: string | null | undefined): number | null {
  if (!text) return null;
  const amounts = [...text.matchAll(/(?:\$|USD\s?)(\d[\d,]*(?:\.\d+)?)\s?([kKmM])?(?![a-zA-Z])/g)].map(([, digits, suffix]) =>
    Number(digits.replace(/,/g, '')) * (suffix ? SUFFIX[suffix.toLowerCase()] : 1),
  );
  const best = Math.max(0, ...amounts.filter(Number.isFinite));
  return best > 0 ? best : null;
}
