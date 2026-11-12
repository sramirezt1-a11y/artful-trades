import { describe, it, expect } from "vitest";
import { validateDemoCard, validateDemoYape } from "@/lib/demo-payment";
const now = new Date("2026-11-12");
const ok = { number: "4111 1111 1111 1111", expiry: "12/28", cvv: "123", confirmed: true };
describe("demo payment", () => {
  it("accepts test card", () => expect(validateDemoCard(ok, now)).toBeNull());
  it("rejects non-test card", () => expect(validateDemoCard({ ...ok, number: "4242424242424242" }, now)).not.toBeNull());
  it("rejects expired", () => expect(validateDemoCard({ ...ok, expiry: "10/26" }, now)).not.toBeNull());
  it("requires 3-digit cvv", () => expect(validateDemoCard({ ...ok, cvv: "12" }, now)).not.toBeNull());
  it("requires confirmation", () => expect(validateDemoCard({ ...ok, confirmed: false }, now)).not.toBeNull());
  it("yape 9 digits + 6-digit code", () => {
    expect(validateDemoYape({ phone: "912345678", code: "123456" })).toBeNull();
    expect(validateDemoYape({ phone: "91234567", code: "123456" })).not.toBeNull();
    expect(validateDemoYape({ phone: "912345678", code: "12345" })).not.toBeNull();
  });
});
