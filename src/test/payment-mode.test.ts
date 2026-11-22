import { describe, expect, it } from "vitest";
import { isDemoPaymentHost, isDemoPreviewHost } from "@/lib/payment-mode";

describe("demo checkout availability", () => {
  it("allows simulated payment on the explicitly authorized published AYNI site", () => {
    expect(isDemoPaymentHost("artful-trades.lovable.app")).toBe(true);
    expect(isDemoPaymentHost("localhost")).toBe(true);
    expect(isDemoPaymentHost("id-preview--c163266b-af8c-4bb9-b522-1bfcd30e6d7d.lovable.app")).toBe(true);
  });
  it("does not allow other published sites or lookalikes", () => {
    expect(isDemoPaymentHost("another-site.lovable.app")).toBe(false);
    expect(isDemoPaymentHost("artful-trades.lovable.app.attacker.com")).toBe(false);
    expect(isDemoPaymentHost("attacker.com")).toBe(false);
  });
  it("allows demo purchases only on local and Lovable preview hosts", () => {
    expect(isDemoPreviewHost("localhost")).toBe(true);
    expect(isDemoPreviewHost("127.0.0.1")).toBe(true);
    expect(isDemoPreviewHost("id-preview--c163266b-af8c-4bb9-b522-1bfcd30e6d7d.lovable.app")).toBe(true);
    expect(isDemoPreviewHost("artful-trades.lovable.app")).toBe(false);
    expect(isDemoPreviewHost("attacker-id-preview--c163266b.lovable.app")).toBe(false);
  });
  it("allows numbered and commit demo previews", () => {
    expect(isDemoPreviewHost("id-preview-6--c163266b-af8c-4bb9-b522-1bfcd30e6d7d.lovable.app")).toBe(true);
    expect(isDemoPreviewHost("id-preview-abc123--c163266b-af8c-4bb9-b522-1bfcd30e6d7d.lovable.app")).toBe(true);
    expect(isDemoPreviewHost("preview--artful-trades.lovable.app")).toBe(true);
  });
  it("rejects lookalike and published hosts", () => {
    expect(isDemoPreviewHost("id-preview--ayni.lovable.app.attacker.com")).toBe(false);
    expect(isDemoPreviewHost("artful-trades.lovable.app")).toBe(false);
    expect(isDemoPreviewHost("project--c163266b-af8c-4bb9-b522-1bfcd30e6d7d.lovable.app")).toBe(false);
  });
});