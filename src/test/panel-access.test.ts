import { describe, expect, it } from "vitest";
import { canAccessPanel } from "@/lib/panel-access";

describe("exclusive administrator access", () => {
  it("allows admins only in the admin panel", () => {
    expect(canAccessPanel(["admin"], "admin")).toBe(true);
    expect(canAccessPanel(["admin"], "buyer")).toBe(false);
    expect(canAccessPanel(["admin"], "artisan")).toBe(false);
  });
  it("does not admit buyers or artisans to admin", () => {
    expect(canAccessPanel(["buyer"], "admin")).toBe(false);
    expect(canAccessPanel(["artisan"], "admin")).toBe(false);
    expect(canAccessPanel([], "admin")).toBe(false);
  });
  it("preserves buyer and artisan panel permissions", () => {
    expect(canAccessPanel(["buyer"], "buyer")).toBe(true);
    expect(canAccessPanel(["artisan"], "artisan")).toBe(true);
  });
  it("reserves the admin panel even with stale mixed roles", () => {
    expect(canAccessPanel(["admin", "buyer"], "buyer")).toBe(false);
    expect(canAccessPanel(["admin", "artisan"], "artisan")).toBe(false);
  });
});