import { describe, expect, it } from "vitest";
import { isDemoPreviewHost } from "@/lib/payment-mode";

describe("demo checkout availability", () => {
  it("allows demo purchases only on local and Lovable preview hosts", () => {
    expect(isDemoPreviewHost("localhost")).toBe(true);
    expect(isDemoPreviewHost("127.0.0.1")).toBe(true);
    expect(isDemoPreviewHost("id-preview--c163266b-af8c-4bb9-b522-1bfcd30e6d7d.lovable.app")).toBe(true);
    expect(isDemoPreviewHost("artful-trades.lovable.app")).toBe(false);
    expect(isDemoPreviewHost("attacker-id-preview--c163266b.lovable.app")).toBe(false);
  });
});