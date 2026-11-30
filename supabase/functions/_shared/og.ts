type Row = { outcome: string; prize_usd: number | string | null };
export type CardText = { headline: string; detail: string | null; footer: string };

/** The words on the link preview image of the public track record. */
export function cardText(rows: Row[], ownerName: string | null): CardText {
  const footer = ownerName ? `${ownerName}, hackathon record` : 'Hackathon record';
  if (!rows.length) return { headline: 'No hackathon entries yet.', detail: null, footer };
  const wins = rows.filter((r) => r.outcome === 'won');
  const prize = wins.reduce((sum, r) => sum + Number(r.prize_usd ?? 0), 0);
  const headline = `Entered ${rows.length} ${rows.length === 1 ? 'hackathon' : 'hackathons'}.`;
  const detail = wins.length ? `Won ${wins.length}, $${prize.toLocaleString('en-US')} in prizes.` : null;
  return { headline, detail, footer };
}
