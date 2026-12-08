import { afterEach, describe, expect, it, vi } from "vitest";
import { buildArtisanOrderNotice } from "@/lib/artisan-order-notice";
import { dispatchArtisanOrderNotices, notifyArtisansOfConfirmedOrder } from "@/lib/artisan-order-notice.server";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), auth: { admin: { getUserById: vi.fn() } } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));

const order = "22222222-2222-4222-8222-222222222222";
const pickupRow = { id: "11111111-1111-4111-8111-111111111111", order_id: order, artisan_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  order_number: 51, artisan_name: "María Quispe", buyer_name: "Sol Vidal", products: [{ nombre: "Manta", cantidad: 2 }], subtotal: "180.00",
  fulfillment_method: "pickup", pickup_at: "2026-12-12T20:30:00+00:00", ship_address: null, ship_reference: null };
const deliveryRow = { id: "33333333-3333-4333-8333-333333333333", order_id: order, artisan_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  order_number: 51, artisan_name: "Juan Mamani", buyer_name: "Sol Vidal", products: [{ nombre: "Vasija", cantidad: 1 }, { nombre: "Plato", cantidad: 3 }], subtotal: 95.5,
  fulfillment_method: "delivery", pickup_at: null, ship_address: "Av. Larco 123, Trujillo, Trujillo, La Libertad", ship_reference: "Frente al parque" };

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetAllMocks(); });
function setup() {
  vi.stubEnv("MAKE_ARTISAN_ORDER_WEBHOOK_URL", "https://hook.us1.make.com/test-only");
  vi.stubEnv("MAKE_API_KEY_NEW", "shared-test-only");
  db.auth.admin.getUserById.mockImplementation(async (id: string) => ({ data: { user: { email: `${id.slice(0, 4)}@example.com` } }, error: null }));
  const update = vi.fn();
  db.from.mockImplementation((table: string) => {
    expect(table).toBe("make_artisan_order_notices");
    const chain: Record<string, unknown> = {};
    chain["update"] = update.mockImplementation(() => chain);
    chain["eq"] = vi.fn(() => chain);
    chain["then"] = (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve);
    return chain;
  });
  return update;
}

describe("artisan notice for a confirmed order", () => {
  it("pickup sends the pickup date and time in Peru time and no address", () => {
    expect(buildArtisanOrderNotice(pickupRow, "maria@example.com")).toEqual({
      evento_id: pickupRow.id, pedido_id: order, numero_pedido: 51, artesano_nombre: "María Quispe", artesano_correo: "maria@example.com",
      comprador_nombre: "Sol Vidal", productos: [{ nombre: "Manta", cantidad: 2 }], subtotal: 180, modalidad_entrega: "Recojo en taller",
      fecha_recojo: "12/12/2026", hora_recojo: "15:30", direccion_envio: null, referencia: null,
    });
  });
  it("delivery sends the address with its optional reference and no pickup time", () => {
    const sent = buildArtisanOrderNotice(deliveryRow, "juan@example.com");
    expect(sent).toMatchObject({ modalidad_entrega: "Envío a domicilio", direccion_envio: deliveryRow.ship_address, referencia: "Frente al parque",
      fecha_recojo: null, hora_recojo: null, subtotal: 95.5, productos: deliveryRow.products });
    expect(buildArtisanOrderNotice({ ...deliveryRow, ship_reference: null }, "juan@example.com").referencia).toBeNull();
  });
  it("refuses a pickup without a time and a delivery without an address", () => {
    expect(() => buildArtisanOrderNotice({ ...pickupRow, pickup_at: null }, "maria@example.com")).toThrow();
    expect(() => buildArtisanOrderNotice({ ...deliveryRow, ship_address: null }, "juan@example.com")).toThrow();
  });
  it("sends one separate notice to each artisan with only their products, using the shared key header", async () => {
    setup();
    db.rpc.mockResolvedValueOnce({ data: [pickupRow, deliveryRow], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const send = vi.fn(async (_url: URL, _init: RequestInit) => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", send);
    expect(await dispatchArtisanOrderNotices(order)).toEqual({ status: "done", sent: 2, pending_review: 0 });
    // A second run finds nothing left to claim: no duplicates.
    expect(await dispatchArtisanOrderNotices(order)).toEqual({ status: "done", sent: 0, pending_review: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    const bodies = send.mock.calls.map((c) => JSON.parse(String(c[1].body)) as { artesano_correo: string; productos: unknown });
    expect(bodies.find((b) => b.artesano_correo === "aaaa@example.com")?.productos).toEqual(pickupRow.products);
    expect(bodies.find((b) => b.artesano_correo === "bbbb@example.com")?.productos).toEqual(deliveryRow.products);
    const headers = send.mock.calls.map((c) => c[1].headers);
    expect(headers).toContainEqual({ "content-type": "application/json", "x-make-apikey": "shared-test-only", "x-idempotency-key": pickupRow.id });
    expect(headers).toContainEqual({ "content-type": "application/json", "x-make-apikey": "shared-test-only", "x-idempotency-key": deliveryRow.id });
    expect(send.mock.calls[0]?.[1].redirect).toBe("manual");
  });
  it("does not resend after an unanswered request", async () => {
    const update = setup();
    db.rpc.mockResolvedValueOnce({ data: [deliveryRow], error: null }).mockResolvedValueOnce({ data: [], error: null });
    const send = vi.fn(async () => { throw new Error("Lost response"); }); vi.stubGlobal("fetch", send);
    expect(await dispatchArtisanOrderNotices(order)).toEqual({ status: "done", sent: 0, pending_review: 1 });
    await dispatchArtisanOrderNotices(order);
    expect(send).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "unknown", sent_at: null }));
  });
  it("sends nothing without the webhook address or with an address outside Make", async () => {
    const send = vi.fn(); vi.stubGlobal("fetch", send);
    vi.stubEnv("MAKE_API_KEY_NEW", "shared-test-only");
    expect(await dispatchArtisanOrderNotices(order)).toEqual({ status: "unconfigured" });
    vi.stubEnv("MAKE_ARTISAN_ORDER_WEBHOOK_URL", "https://evil.example/hook");
    expect(await dispatchArtisanOrderNotices(order)).toEqual({ status: "unconfigured" });
    expect(send).not.toHaveBeenCalled(); expect(db.rpc).not.toHaveBeenCalled();
  });
  it("never breaks the confirmed purchase when the notice fails", async () => {
    setup(); vi.spyOn(console, "error").mockImplementation(() => {});
    db.rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    await expect(notifyArtisansOfConfirmedOrder(order)).resolves.toBeUndefined();
  });
});
