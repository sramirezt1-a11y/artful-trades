import { describe, expect, it } from "vitest";
import { buildMakePayload, MAKE_REAL_ORDERS_ENABLED } from "@/lib/make";

describe("Make payload", () => {
  it("sends only pedido_id, fecha, monto and estado", () => {
    const p = buildMakePayload({ id: "abc", created_at: "2026-11-03T13:00:00Z", total: "107", status: "pending", buyer_id: "x", recipient_name: "Ana" } as never);
    expect(Object.keys(p).sort()).toEqual(["estado", "fecha", "monto", "pedido_id"]);
    expect(p).toEqual({ pedido_id: "abc", fecha: "2026-11-03T13:00:00.000Z", monto: 107, estado: "Esperando pago" });
  });
  it("keeps real-order sending off", () => {
    expect(MAKE_REAL_ORDERS_ENABLED).toBe(false);
  });
});
