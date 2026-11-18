import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authenticateMakeRequest } from "@/lib/make.server";

beforeEach(() => {
  vi.stubEnv("MAKE_API_KEY_NEW", "");
  vi.stubEnv("MAKE_API_KEY", "");
});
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
  it("accepts the original credential when the new key is absent", async () => {
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect(await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "test-only-key" } }))).toBeNull();
  });
  it("accepts MAKE_API_KEY_NEW through x-make-apikey", async () => {
    vi.stubEnv("MAKE_API_KEY_NEW", "new-test-only-key");
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect(await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "new-test-only-key" } }))).toBeNull();
  });
  it("keeps MAKE_API_KEY as fallback when both keys are configured", async () => {
    vi.stubEnv("MAKE_API_KEY_NEW", "new-test-only-key");
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect(await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "test-only-key" } }))).toBeNull();
  });
  it("accepts the new key without the original key", async () => {
    vi.stubEnv("MAKE_API_KEY_NEW", "new-test-only-key");
    expect(await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "new-test-only-key" } }))).toBeNull();
  });
  it("rejects unknown keys when both are configured", async () => {
    vi.stubEnv("MAKE_API_KEY_NEW", "new-test-only-key");
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    expect((await authenticateMakeRequest(new Request("https://example.com", { headers: { "x-make-apikey": "incorrect-test-key" } })))?.status).toBe(401);
  });
  it("fails closed when neither key is configured", async () => {
    expect((await authenticateMakeRequest(new Request("https://example.com")))?.status).toBe(503);
  });
});