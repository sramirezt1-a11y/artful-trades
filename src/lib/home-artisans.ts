/** Fetch every public row, including datasets beyond the API's per-request cap. */
export async function collectPublicPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = 500,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

/** Public visibility is enforced by public_artisans; keep existing verification criteria. */
export function visibleHomeArtisans<T extends { artisan_id: string | null; verification_status: string | null }>(rows: T[]) {
  const seen = new Set<string>();
  return rows.filter((row): row is T & { artisan_id: string } => {
    if (!row.artisan_id || row.verification_status !== "verified" || seen.has(row.artisan_id)) return false;
    seen.add(row.artisan_id);
    return true;
  });
}

export function publishedCounts(rows: { artisan_id: string }[]) {
  return rows.reduce<Record<string, number>>((counts, row) => {
    counts[row.artisan_id] = (counts[row.artisan_id] ?? 0) + 1;
    return counts;
  }, {});
}

// Only these home queries refresh; background tabs do not poll.
export const homeArtisanRefresh = {
  staleTime: 30_000,
  refetchInterval: 30_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
} as const;