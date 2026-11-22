import { afterEach, describe, expect, it, vi } from "vitest";
import { purchaseConfirmationPayload, purchaseWebhookTarget } from "@/lib/purchase-confirmation";
import { dispatchPurchaseConfirmation, notifySimulatedPurchase } from "@/lib/purchase-confirmation.server";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), auth: { admin: { getUserById: vi.fn() } } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
const event = { id: "11111111-1111-4111-8111-111111111111", order_id: "22222222-2222-4222-8222-222222222222",
  buyer_id: "33333333-3333-4333-8333-333333333333", order_number: 45,
  products: [{ nombre: "Manta", cantidad: 2 }, { nombre: "Vasija", cantidad: 1 }], confirmed_at: "2026-11-22T02:19:00Z" };
const payload = { evento_id: event.id, pedido_id: event.order_id, numero_pedido: 45,
  comprador_correo: "buyer@example.com", productos: event.products, fecha: event.confirmed_at };

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetAllMocks(); });
function setup() {
  vi.stubEnv("MAKE_PURCHASE_WEBHOOK_URL", "https://hook.us1.make.com/test-only");
  vi.stubEnv("MAKE_PURCHASE_API_KEY", "purchase-test-only");
  db.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: "buyer@example.com" } }, error: null });
  const update = vi.fn();
  db.from.mockImplementation((table: string) => {
    expect(table).toBe("make_purchase_confirmations");
    const chain: Record<string, unknown> = {};
    chain["update"] = update.mockImplementation(() => chain);
    chain["eq"] = vi.fn(() => chain);
    chain["then"] = (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve);
    return chain;
  });
  return update;
}

describe("independent simulated purchase confirmation", () => {
  it("includes precisely the requested six fields with order product quantities", () => {
    expect(purchaseConfirmationPayload.parse(payload)).toEqual(payload);
    expect(purchaseConfirmationPayload.safeParse({ ...payload, productos: [{ nombre: "Manta", cantidad: 0 }] }).success).toBe(false);
  });
  it.each(["http://hook.us1.make.com/a", "https://evil.example/a", "https://user:pass@hook.us1.make.com/a"])("rejects unsafe target %s", (url) => {
    expect(purchaseWebhookTarget(url)).toBeNull();
  });
  it("sends one claimed confirmation using only dedicated secrets and the order owner's Auth email", async () => {
    setup();
    db.rpc.mockResolvedValueOnce({ data: [event], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const send = vi.fn(async (_url: URL, _init: RequestInit) => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", send);
    expect(await dispatchPurchaseConfirmation(event.order_id)).toEqual({ status: "sent" });
    expect(await dispatchPurchaseConfirmation(event.order_id)).toEqual({ status: "skipped" });
    expect(db.auth.admin.getUserById).toHaveBeenCalledWith(event.buyer_id);
    expect(send).toHaveBeenCalledTimes(1);
    const request = send.mock.calls[0];
    if (!request) throw new Error("Request missing");
    expect(request[0].protocol).toBe("https:");
    expect(request[1].headers).toEqual({ "content-type": "application/json", "x-make-apikey": "purchase-test-only", "x-idempotency-key": event.id });
    expect(request[1].redirect).toBe("manual");
    expect(JSON.parse(String(request[1].body))).toEqual(payload);
  });
  it("does not send again after an ambiguous response", async () => {
    const update = setup();
    db.rpc.mockResolvedValueOnce({ data: [event], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const send = vi.fn(async () => { throw new Error("Lost response"); }); vi.stubGlobal("fetch", send);
    expect(await dispatchPurchaseConfirmation(event.order_id)).toEqual({ status: "unknown" });
    await dispatchPurchaseConfirmation(event.order_id);
    expect(send).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "unknown", sent_at: null }));
  });
  it("never sends if the authenticated buyer contact cannot be resolved", async () => {
    setup(); db.rpc.mockResolvedValue({ data: [event], error: null });
    db.auth.admin.getUserById.mockResolvedValue({ data: { user: null }, error: null });
    const send = vi.fn(); vi.stubGlobal("fetch", send);
    expect(await dispatchPurchaseConfirmation(event.order_id)).toEqual({ status: "failed" });
    expect(send).not.toHaveBeenCalled();
  });
  it("does not use existing order or inventory webhook credentials as fallback", async () => {
    vi.stubEnv("MAKE_PURCHASE_WEBHOOK_URL", ""); vi.stubEnv("MAKE_PURCHASE_API_KEY", "");
    vi.stubEnv("MAKE_API_KEY", "orders-only");
    expect(await dispatchPurchaseConfirmation(event.order_id)).toEqual({ status: "unconfigured" });
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("does not change a successful purchase result when delivery fails", async () => {
    setup(); db.rpc.mockRejectedValue(new Error("Unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifySimulatedPurchase(event.order_id)).resolves.toBeUndefined();
  });
});