import { describe, expect, it } from "vitest";
import { adminArtisanRows, adminStatusCounts } from "@/lib/admin-dashboard";

const items = [
  {
    user_id: "1",
    workshop_name: "Tejidos",
    verification_status: "pending",
    created_at: "2026-11-01",
    profile: { full_name: "Ana", email: "ana@example.test" },
    province: { department: { name: "Lima" } },
  },
  {
    user_id: "2",
    workshop_name: "Cerámica",
    verification_status: "verified",
    created_at: "2026-11-02",
    profile: null,
    province: { department: { name: "Cusco" } },
  },
  {
    user_id: "3",
    workshop_name: "Bordados",
    verification_status: "rejected",
    created_at: "2026-11-03",
    profile: null,
    province: null,
  },
  {
    user_id: "4",
    workshop_name: "Madera",
    verification_status: "incomplete",
    created_at: "2026-11-04",
    profile: null,
    province: null,
  },
];

describe("admin dashboard derives existing workshop data", () => {
  it("excludes removed workshops from the main list after refreshed data arrives", () => {
    const refreshed = items.map((item) => ({ ...item, hidden_at: item.user_id === "1" ? "2026-11-21T18:38:00Z" : null }));
    expect(adminArtisanRows(refreshed, "", "all", "all", "newest").map((item) => item.user_id)).toEqual(["4", "3", "2"]);
    expect(adminArtisanRows(refreshed, "Tejidos", "pending", "all", "newest")).toEqual([]);
  });
  it("excludes removed workshops from active statistics", () => {
    const refreshed = items.map((item) => ({ ...item, hidden_at: item.user_id === "1" ? "2026-11-21T18:38:00Z" : null }));
    expect(adminStatusCounts(refreshed)).toEqual({ all: 3, pending: 0, verified: 1, incomplete: 2 });
  });
  it("shows removed workshops only when explicitly filtering for removed records", () => {
    const refreshed = items.map((item) => ({ ...item, hidden_at: item.user_id === "1" ? "2026-11-21T18:38:00Z" : null }));
    expect(adminArtisanRows(refreshed, "", "hidden", "all", "newest").map((item) => item.user_id)).toEqual(["1"]);
  });
  it("counts all real rows and groups rejected registrations as incomplete", () => {
    expect(adminStatusCounts(items)).toEqual({ all: 4, pending: 1, verified: 1, incomplete: 2 });
  });
  it("combines search, state and department filters", () => {
    expect(
      adminArtisanRows(items, "ANA@", "pending", "Lima", "newest").map((item) => item.user_id),
    ).toEqual(["1"]);
    expect(adminArtisanRows(items, "ANA@", "pending", "Cusco", "newest")).toEqual([]);
  });
  it("includes rejected registrations in incomplete without duplicating rows", () => {
    expect(
      adminArtisanRows(items, "", "incomplete", "all", "newest").map((item) => item.user_id),
    ).toEqual(["4", "3"]);
  });
  it("sorts without mutating the original records", () => {
    expect(adminArtisanRows(items, "", "all", "all", "name").map((item) => item.user_id)).toEqual([
      "3",
      "2",
      "4",
      "1",
    ]);
    expect(adminArtisanRows(items, "", "all", "all", "oldest")[0]?.user_id).toBe("1");
    expect(items.map((item) => item.user_id)).toEqual(["1", "2", "3", "4"]);
  });
});
