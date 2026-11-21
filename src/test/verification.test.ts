import { describe, expect, it } from "vitest";
import { canReviewWorkshop } from "@/lib/verification";

describe("workshop review permissions", () => {
  it("allows an authorized administrator to review another artisan", () => {
    expect(canReviewWorkshop(["admin"], "team", "artisan")).toBe(true);
  });
  it("does not allow an artisan or buyer to review workshops", () => {
    expect(canReviewWorkshop(["artisan"], "artisan", "other")).toBe(false);
    expect(canReviewWorkshop(["buyer"], "buyer", "artisan")).toBe(false);
    expect(canReviewWorkshop([], "visitor", "artisan")).toBe(false);
  });
  it("never permits self-verification, including an admin artisan", () => {
    expect(canReviewWorkshop(["artisan", "admin"], "artisan", "artisan")).toBe(false);
  });
});