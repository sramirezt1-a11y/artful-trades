import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { abandonedCartsQuerySchema, cartReminderSchema, handleCartReminderRequest } from "@/lib/abandoned-cart-reminders";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));
const usuario_id = "11111111-1111-4111-8111-111111111111";
const reserva_id = "22222222-2222-4222-8222-222222222222";
const ultima_actividad = "2026-11-17T09:00:00+00:00";
const request = (body: unknown, authorized = true) => new Request("https://example.com/api/public/make-abandoned-carts-reminder", {
  method: "POST", headers: authorized ? { "x-make-apikey": "test-only-key" } : {}, body: JSON.stringify(body),
});
beforeEach(() => { rpc.mockReset(); vi.stubEnv("MAKE_API_KEY", "test-only-key"); vi.stubEnv("MAKE_API_KEY_NEW", ""); });
afterEach(() => vi.unstubAllEnvs());

describe("Abandoned cart reminders", () => {
  it("defaults to 24 hours of inactivity", () => {
    expect(abandonedCartsQuerySchema.parse({})._inactive_hours).toBe(24);
  });
  it("rejects inactivity below 24 hours while preserving 48-hour queries", () => {
    expect(abandonedCartsQuerySchema.safeParse({ _inactive_hours: 23 }).success).toBe(false);
    expect(abandonedCartsQuerySchema.parse({ _inactive_hours: 48 })._inactive_hours).toBe(48);
  });
  it("requires a user UUID and activity version to reserve", () => {
    expect(cartReminderSchema.safeParse({ accion: "reservar", usuario_id }).success).toBe(false);
    expect(cartReminderSchema.safeParse({ accion: "reservar", usuario_id: "invalid", ultima_actividad }).success).toBe(false);
  });
  it("rejects unauthenticated requests before accessing private data", async () => {
    expect((await handleCartReminderRequest(request({}, false))).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("reserves only the specified user and activity and returns a single token", async () => {
    rpc.mockResolvedValue({ data: [{ usuario_id, reserva_id }], error: null });
    const res = await handleCartReminderRequest(request({ accion: "reservar", usuario_id, ultima_actividad }));
    expect(await res.json()).toEqual({ reservado: true, usuario_id, reserva_id });
    expect(rpc).toHaveBeenCalledWith("reserve_abandoned_cart_reminder", {
      _usuario_id: usuario_id, _ultima_actividad: ultima_actividad, _reserva_id: expect.any(String),
    });
  });
  it("does not authorize sending when the atomic reservation is unavailable", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const res = await handleCartReminderRequest(request({ accion: "reservar", usuario_id, ultima_actividad }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ reservado: false });
  });
  it("confirms using the reservation token with a server-provided date", async () => {
    rpc.mockResolvedValue({ data: [{ usuario_id, recordatorio_enviado_at: "2026-11-18T14:00:00Z" }], error: null });
    const res = await handleCartReminderRequest(request({ accion: "confirmar", usuario_id, reserva_id }));
    expect((await res.json()).recordatorio_enviado_at).toBe("2026-11-18T14:00:00Z");
    expect(rpc).toHaveBeenCalledWith("confirm_abandoned_cart_reminder", { _usuario_id: usuario_id, _reserva_id: reserva_id });
  });
  it("rejects confirmation without the token", async () => {
    expect((await handleCartReminderRequest(request({ accion: "confirmar", usuario_id }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("rejects confirmation of a stale or different reservation", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect((await handleCartReminderRequest(request({ accion: "confirmar", usuario_id, reserva_id }))).status).toBe(409);
  });
});
import { pendingCartsActionSchema as pendingSchema } from "@/lib/abandoned-cart-reminders";
describe("carritos temporalmente con 2 minutos de inactividad", () => {
  it("consulta por defecto a los 2 minutos y no acepta menos", () => {
    const r = pendingSchema.parse({ accion: "consultar" });
    expect(r.accion === "consultar" && r.horas * 3600).toBe(120);
    expect(pendingSchema.safeParse({ accion: "consultar", horas: 1 / 60 }).success).toBe(false);
    expect(pendingSchema.parse({ accion: "consultar", horas: 2 })).toEqual({ accion: "consultar", horas: 2 });
  });
  it("marcar enviado exige carrito y última actividad", () => {
    expect(pendingSchema.safeParse({ accion: "marcar_enviado", carrito_id: "x" }).success).toBe(false);
  });
});
