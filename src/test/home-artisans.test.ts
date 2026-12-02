import { describe, expect, it, vi } from "vitest";
import { collectPublicPages, homeArtisanRefresh, publishedCounts, visibleHomeArtisans } from "@/lib/home-artisans";

describe("home artisan data", () => {
  it("keeps every verified public artisan, not just three", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ artisan_id: `artisan-${i}`, verification_status: "verified" }));
    expect(visibleHomeArtisans(rows)).toEqual(rows);
  });

  it("preserves verification criteria and removes duplicate or missing IDs", () => {
    const verified = { artisan_id: "a", verification_status: "verified" };
    expect(visibleHomeArtisans([verified, verified, { artisan_id: "b", verification_status: "pending" }, { artisan_id: "c", verification_status: "incomplete" }, { artisan_id: null, verification_status: "verified" }])).toEqual([verified]);
  });

  it("collects rows beyond one API page", async () => {
    const rows = Array.from({ length: 1201 }, (_, id) => ({ id }));
    const fetchPage = vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }));
    expect(await collectPublicPages(fetchPage)).toEqual(rows);
    expect(fetchPage.mock.calls).toEqual([[0, 499], [500, 999], [1000, 1499]]);
  });

  it("does not silently return incomplete results on a failed page", async () => {
    await expect(collectPublicPages(async () => ({ data: null, error: new Error("query failed") }))).rejects.toThrow("query failed");
  });

  it("counts every published product for its actual artisan", () => {
    expect(publishedCounts([{ artisan_id: "a" }, { artisan_id: "b" }, { artisan_id: "a" }])).toEqual({ a: 2, b: 1 });
  });

  it("refreshes this section every 30 seconds without background polling", () => {
    expect(homeArtisanRefresh.refetchInterval).toBe(30_000);
    expect(homeArtisanRefresh.refetchIntervalInBackground).toBe(false);
    expect(homeArtisanRefresh.refetchOnWindowFocus).toBe(true);
  });
});