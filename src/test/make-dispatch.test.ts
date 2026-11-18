import { afterEach, describe, expect, it, vi } from "vitest";
import { dispatchConfirmedOrders } from "@/lib/make.server";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), auth: { admin: { getUserById: vi.fn() } } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));
function query(result: unknown) {
  const chain: Record<string, unknown> = {};
  for (const key of ["select", "eq", "in", "lt", "gte", "order", "update"])
    chain[key] = vi.fn(() => chain);
  chain["maybeSingle"] = vi.fn(async () => result);
  chain["limit"] = vi.fn(async () => result);
  chain["then"] = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); });

describe("automatic Make dispatch", () => {
  it("never fetches the webhook for an old order", async () => {
    vi.stubEnv("MAKE_WEBHOOK_URL", "https://hook.us1.make.com/test-only");
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mocks.from.mockImplementation((table: string) => query({ data: table === "make_sync_settings"
      ? { enabled: true, enabled_at: "2026-11-18T05:30:00Z" }
      : table === "orders" ? { created_at: "2026-11-17T00:00:00Z", paid_at: "2026-11-18T06:00:00Z", status: "paid" }
      : [{ event_key: "order:artisan", order_id: "order", artisan_id: "artisan" }], error: null }));
    expect(await dispatchConfirmedOrders()).toEqual({ enabled: true, sent: 0, failed: 0 });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("adds the authenticated buyer email to all seven fields and preserves deduplication", async () => {
    vi.stubEnv("MAKE_WEBHOOK_URL", "https://hook.us1.make.com/test-only");
    vi.stubEnv("MAKE_API_KEY", "test-only-key");
    const fetchMock = vi.fn(async () => new Response("Accepted", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    mocks.from.mockImplementation((table: string) => query({ data: table === "make_sync_settings"
      ? { enabled: true, enabled_at: "2026-11-18T05:30:00Z" }
      : table === "orders" ? { created_at: "2026-11-18T06:00:00Z", paid_at: "2026-11-18T06:01:00Z", status: "paid", buyer_id: "buyer-account" }
      : [{ event_key: "order:artisan", order_id: "order", artisan_id: "artisan" }], error: null }));
    mocks.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: "buyer@example.com" } }, error: null });
    mocks.rpc.mockResolvedValueOnce({ data: [{ payload: { pedido_id: "order", fecha: "2026-11-18T06:01:00Z", estado: "Pago confirmado", artesano_nombre: "Prueba", artesano_correo: "test@example.com", comprador_correo: "untrusted@example.com" } }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await dispatchConfirmedOrders()).toEqual({ enabled: true, sent: 1, failed: 0 });
    expect(await dispatchConfirmedOrders()).toEqual({ enabled: true, sent: 0, failed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const request = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(mocks.auth.admin.getUserById).toHaveBeenCalledWith("buyer-account");
    expect(JSON.parse(String(request[1].body))).toEqual({ pedido_id: "order", evento_id: "order:artisan", artesano_id: "artisan", artesano_nombre: "Prueba", artesano_correo: "test@example.com", comprador_correo: "buyer@example.com", fecha: "2026-11-18T06:01:00.000Z", estado: "Pago confirmado" });
    expect(request[1].headers).toMatchObject({ "x-idempotency-key": "order:artisan" });
  });
});