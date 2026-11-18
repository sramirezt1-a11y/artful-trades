import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticateMakeRequest } from "@/lib/make.server";

afterEach(() => vi.unstubAllEnvs());
describe("Make state request authentication", () => {
  it("rejects missing credentials", async () => {
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect((await authenticateMakeRequest(new Request("https://example.com")))?.status).toBe(401);
  });
  it("rejects an incorrect credential", async () => {
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect((await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "incorrect-test-key" } })))?.status).toBe(401);
  });
  it("accepts only the configured credential", async () => {
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect(await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "test-only-key" } }))).toBeNull();
  });
});