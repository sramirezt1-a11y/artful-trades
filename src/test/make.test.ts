import { describe, expect, it } from "vitest";
import { buildMakePayload, buildMakeArtisanPayload, reminderEligibility, MAKE_REAL_ORDERS_ENABLED } from "@/lib/make";

describe("Make payload", () => {
  it("sends only pedido_id, fecha, monto and estado", () => {
    const p = buildMakePayload({ id: "abc", created_at: "2026-11-03T13:00:00Z", total: "107", status: "pending", buyer_id: "x", recipient_name: "Ana" } as never);
    expect(Object.keys(p).sort()).toEqual(["estado", "fecha", "monto", "pedido_id"]);
    expect(p).toEqual({ pedido_id: "abc", fecha: "2026-11-03T13:00:00.000Z", monto: 107, estado: "Esperando pago" });
  });
  it("keeps real-order sending off", () => {
    expect(MAKE_REAL_ORDERS_ENABLED).toBe(false);
  });
  it("sends only the authorized order and artisan fields", () => {
    const payload = buildMakeArtisanPayload({ pedido_id: "order", fecha: "2026-11-18T00:00:00Z", estado: "paid", artesano_nombre: "Prueba", artesano_correo: "test@example.com", buyer_email: "private@example.com" } as never);
    expect(payload).toEqual({ pedido_id: "order", fecha: "2026-11-18T00:00:00.000Z", estado: "Pagado", artesano_nombre: "Prueba", artesano_correo: "test@example.com" });
  });
  it.each([24, 48] as const)("allows the %i-hour reminder only after its deadline", (hours) => {
    const start = "2026-11-18T00:00:00Z";
    const deadline = Date.parse(start) + hours * 3600000;
    expect(reminderEligibility(start, true, hours, deadline - 1)).toBe(false);
    expect(reminderEligibility(start, true, hours, deadline)).toBe(true);
  });
  it("never reminds an artisan who has managed the order", () => {
    expect(reminderEligibility("2026-11-18T00:00:00Z", false, 48, Date.parse("2026-11-21T00:00:00Z"))).toBe(false);
  });
});
