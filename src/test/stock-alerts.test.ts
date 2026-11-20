import { afterEach, describe, expect, it, vi } from "vitest";
import { stockAlertPayload, stockWebhookTarget } from "@/lib/stock-alerts";
import { authenticateStockRequest, dispatchStockAlerts, notifyLowStockAfterPayment } from "@/lib/stock-alerts.server";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));
const event = { id: "11111111-1111-4111-8111-111111111111", product_id: "22222222-2222-4222-8222-222222222222",
  artisan_id: "33333333-3333-4333-8333-333333333333", product_name: "Pieza de prueba", stock: 3,
  created_at: "2026-11-20T13:00:00Z" };
const payload = { tipo: "stock_bajo", evento_id: event.id, producto_id: event.product_id,
  producto_nombre: event.product_name, stock: 3, artesano_id: event.artisan_id,
  artesano_nombre: "Prueba", artesano_correo: "artisan@example.com", fecha: event.created_at };

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetAllMocks(); });
function setup() {
  vi.stubEnv("MAKE_STOCK_WEBHOOK_URL", "https://hook.us1.make.com/test-only");
  vi.stubEnv("MAKE_STOCK_API_KEY", "test-only");
  const update = vi.fn();
  mocks.from.mockImplementation((table: string) => {
    const chain: Record<string, unknown> = {};
    chain["eq"] = vi.fn(() => chain);
    chain["select"] = vi.fn(() => chain);
    chain["update"] = update.mockImplementation(() => chain);
    chain["maybeSingle"] = vi.fn(async () => ({ data: { full_name: "Prueba", email: "artisan@example.com" }, error: null }));
    chain["then"] = (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve);
    expect(["profiles", "stock_alert_deliveries"]).toContain(table);
    return chain;
  });
  return update;
}
describe("isolated stock alerts", () => {
  it.each([0, 1, 2, 3])("accepts low stock %i", (stock) => {
    expect(stockAlertPayload.safeParse({ ...payload, stock }).success).toBe(true);
  });
  it("rejects stock above 3", () => {
    expect(stockAlertPayload.safeParse({ ...payload, stock: 4 }).success).toBe(false);
  });
  it.each(["http://hook.us1.make.com/a", "https://example.com/a", "https://hook.us1.make.com.evil.test/a",
    "https://user:pass@hook.us1.make.com/a"]) ("rejects unsafe destination %s", (url) => {
    expect(stockWebhookTarget(url)).toBeNull();
  });
  it("uses the stock key exclusively and rejects anonymous access", async () => {
    vi.stubEnv("MAKE_STOCK_API_KEY", "stock-test");
    vi.stubEnv("MAKE_API_KEY", "orders-test");
    expect((await authenticateStockRequest(new Request("http://localhost")))?.status).toBe(401);
    expect((await authenticateStockRequest(new Request("http://localhost", { headers: { "x-make-apikey": "orders-test" } })))?.status).toBe(401);
    expect(await authenticateStockRequest(new Request("http://localhost", { headers: { "x-make-apikey": "stock-test" } }))).toBeNull();
  });
  it("sends a claimed event once over HTTPS with its persistent event ID", async () => {
    setup();
    mocks.rpc.mockResolvedValueOnce({ data: [event], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const send = vi.fn(async (_url: URL, _init: RequestInit) => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", send);
    expect(await dispatchStockAlerts("paid-order")).toEqual({ configured: true, sent: 1, failed: 0 });
    expect(await dispatchStockAlerts("paid-order")).toEqual({ configured: true, sent: 0, failed: 0 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("claim_stock_alerts", { _order_id: "paid-order" });
    const request = send.mock.calls[0];
    if (!request) throw new Error("No request captured");
    expect(request[0].protocol).toBe("https:");
    expect(request[1].headers).toMatchObject({ "x-make-apikey": "test-only", "x-idempotency-key": event.id });
    expect(request[1].redirect).toBe("manual");
    expect(JSON.parse(String(request[1].body))).toEqual(payload);
  });
  it("does not retry an uncertain delivery", async () => {
    const update = setup();
    mocks.rpc.mockResolvedValueOnce({ data: [event], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const send = vi.fn(async () => { throw new Error("Lost response"); });
    vi.stubGlobal("fetch", send);
    await dispatchStockAlerts("paid-order");
    await dispatchStockAlerts("paid-order");
    expect(send).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "unknown", sent_at: null }));
  });
  it("drains multiple batches for the confirmed order", async () => {
    setup();
    mocks.rpc.mockResolvedValueOnce({ data: Array.from({ length: 20 }, () => event), error: null })
      .mockResolvedValueOnce({ data: [event], error: null });
    const send = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", send);
    await notifyLowStockAfterPayment("paid-order");
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledTimes(21);
  });
  it("does not claim or send without configured HTTPS secrets", async () => {
    vi.stubEnv("MAKE_STOCK_WEBHOOK_URL", "http://hook.us1.make.com/a");
    vi.stubEnv("MAKE_STOCK_API_KEY", "test-only");
    const send = vi.fn(); vi.stubGlobal("fetch", send);
    expect(await dispatchStockAlerts()).toEqual({ configured: false, sent: 0, failed: 0 });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("never rolls back or fails the confirmed purchase when the alert fails", async () => {
    setup(); mocks.rpc.mockRejectedValue(new Error("DB unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifyLowStockAfterPayment("paid-order")).resolves.toBeUndefined();
  });
});