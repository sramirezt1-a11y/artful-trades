import { describe, expect, it } from "vitest";
import { fulfillmentNext, pickupSettingsSchema, pickupSlots, validPickup, type PickupSettings } from "@/lib/pickup";
import { commissionTotals } from "@/lib/sales";

const settings: PickupSettings = { pickup_enabled: true, pickup_days: [1, 2, 3, 4, 5, 6], pickup_open: "10:00", pickup_close: "18:00", pickup_preparation_hours: 2 };
const now = new Date("2026-10-20T10:00:00-05:00");
describe("recojo en taller", () => {
  it("acepta lunes a sábado de 10 a 18 respetando preparación", () => expect(validPickup(settings, "2026-10-20T12:00:00-05:00", now)).toBe(true));
  it("rechaza días cerrados", () => expect(validPickup(settings, "2026-10-25T12:00:00-05:00", now)).toBe(false));
  it("rechaza antes de abrir", () => expect(validPickup(settings, "2026-10-21T09:59:00-05:00", now)).toBe(false));
  it("rechaza después de cerrar", () => expect(validPickup(settings, "2026-10-21T18:01:00-05:00", now)).toBe(false));
  it("rechaza el pasado incluso sin preparación", () => expect(validPickup({ ...settings, pickup_preparation_hours: 0 }, "2026-10-19T12:00:00-05:00", now)).toBe(false));
  it("rechaza preparación insuficiente", () => expect(validPickup(settings, "2026-10-20T11:59:00-05:00", now)).toBe(false));
  it("desactivar recojo invalida cualquier horario", () => expect(validPickup({ ...settings, pickup_enabled: false }, "2026-10-21T12:00:00-05:00", now)).toBe(false));
  it("cada artesano conserva su propio tiempo de preparación", () => {
    expect(pickupSlots(settings, "2026-10-20", now)[0]).toBe("2026-10-20T12:00:00-05:00");
    expect(pickupSlots({ ...settings, pickup_preparation_hours: 4 }, "2026-10-20", now)[0]).toBe("2026-10-20T14:00:00-05:00");
  });
  it("recojo listo pasa a entregado sin estados de envío", () => expect(fulfillmentNext("ready", "pickup")).toEqual(["delivered"]));
  it("no entrega recojo antes de estar listo", () => expect(fulfillmentNext("preparing", "pickup")).toEqual(["ready"]));
  it("valida cierre posterior y días al activar", () => expect(pickupSettingsSchema.safeParse({ ...settings, pickup_days: [] }).success).toBe(false));
  it("mantiene comisión 10% sobre productos y no envío", () => expect(commissionTotals([{ unit_price: 100, quantity: 1 }, { unit_price: 50, quantity: 2 }])).toEqual({ subtotal: 200, commission: 20, earnings: 180 }));
});