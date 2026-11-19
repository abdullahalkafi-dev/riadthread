/**
 * A conversion ratio (0.125) as a short percentage ("12.5%"), or a dash while there is nothing to divide by.
 * Enquiries also come from visitors who declined tracking, so the ratio can pass 100%; it is shown as "100%+".
 */
export function formatRate(rate: number | null): string {
  if (rate === null) return '—';
  if (rate > 1) return '100%+';
  const pct = rate * 100;
  return `${pct >= 10 ? Math.round(pct) : Math.round(pct * 10) / 10}%`;
}

export const FOOTNOTE = 'Counts visitors who accepted tracking only, so real traffic is higher.';
