import { beforeEach, describe, expect, it, vi } from "vitest";

type Context = { userId: string; supabase: { from: ReturnType<typeof vi.fn> } };
type Handler = (args: { data: { orderId: string }; context: Context }) => Promise<unknown>;
const mocks = vi.hoisted(() => ({ handlers: [] as Handler[], url: "https://artful-trades.lovable.app/_serverFn/demo", rpc: vi.fn(), stock: vi.fn(), confirmation: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: Handler) => { mocks.handlers.push(fn); return fn; } };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request(mocks.url) }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
vi.mock("@/lib/stock-alerts.server", () => ({ notifyLowStockAfterPayment: mocks.stock }));
vi.mock("@/lib/purchase-confirmation.server", () => ({ notifySimulatedPurchase: mocks.confirmation }));
import "@/lib/payments.functions";

function handler(index: number) {
  const fn = mocks.handlers[index];
  if (!fn) throw new Error("Missing payment handler");
  return fn;
}
function input(buyerId = "buyer", status = "pending") {
  const single = vi.fn().mockResolvedValue({ data: { id: "order", buyer_id: buyerId, status }, error: null });
  const eq = vi.fn(() => ({ single }));
  const select = vi.fn(() => ({ eq }));
  return { data: { orderId: "order" }, context: { userId: "buyer", supabase: { from: vi.fn(() => ({ select })) } } };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "");
  vi.stubEnv("MERCADOPAGO_PUBLIC_KEY", "");
  mocks.url = "https://artful-trades.lovable.app/_serverFn/demo";
  mocks.rpc.mockResolvedValue({ error: null });
});
describe("published AYNI simulated payment", () => {
  it("offers simulation on the published site without gateway keys", async () => {
    await expect(handler(1)(input())).resolves.toEqual({ ready: false, publicKey: null, demoEnabled: true });
  });
  it("confirms an owned pending order with the demo provider, without a real charge", async () => {
    await expect(handler(3)(input())).resolves.toEqual({ status: "approved" });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("mark_order_paid", { _order_id: "order", _provider: "demo", _payment_id: "demo-order" });
  });
  it("never confirms another buyer's order", async () => {
    await expect(handler(3)(input("other-buyer"))).rejects.toThrow("Pedido no encontrado");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("does not reconfirm or send notifications again for a paid order", async () => {
    await expect(handler(3)(input("buyer", "paid"))).resolves.toEqual({ status: "approved" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.confirmation).not.toHaveBeenCalled();
  });
  it("rejects unrelated hosts before reading an order", async () => {
    mocks.url = "https://other-site.lovable.app/_serverFn/demo";
    const args = input();
    await expect(handler(3)(args)).rejects.toThrow("El pago simulado no está disponible");
    expect(args.context.supabase.from).not.toHaveBeenCalled();
  });
  it("disables simulation when a real gateway is configured", async () => {
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "test-only");
    await expect(handler(3)(input())).rejects.toThrow("El modo demostración está desactivado");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});