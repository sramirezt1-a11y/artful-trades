import { beforeEach, describe, expect, it, vi } from "vitest";

type Context = { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } };
type Handler = (input: { context: Context; data: { artisanId: string; hidden: boolean } }) => Promise<unknown>;
const captured = vi.hoisted(() => ({ handlers: [] as Handler[] }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: Handler) => { captured.handlers.push(fn); return fn; } };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import "@/lib/admin.functions";
function visibilityHandler() {
  const handler = captured.handlers[2];
  if (!handler) throw new Error("Missing visibility handler");
  return handler;
}
let context: Context;
beforeEach(() => { context = { userId: "team", supabase: { rpc: vi.fn() } }; });
describe("private workshop removal", () => {
  it("blocks an artisan before changing visibility", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: false, error: null });
    await expect(visibilityHandler()({ context, data: { artisanId: "artisan", hidden: true } })).rejects.toThrow("No autorizado");
    expect(context.supabase.rpc).toHaveBeenCalledTimes(1);
  });
  it("blocks visibility changes when role validation fails", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: { message: "failed" } });
    await expect(visibilityHandler()({ context, data: { artisanId: "artisan", hidden: true } })).rejects.toThrow("No autorizado");
    expect(context.supabase.rpc).toHaveBeenCalledTimes(1);
  });
  it("retires a workshop only through the authenticated visibility RPC", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: null });
    await expect(visibilityHandler()({ context, data: { artisanId: "artisan", hidden: true } })).resolves.toEqual({ success: true });
    expect(context.supabase.rpc).toHaveBeenLastCalledWith("set_workshop_visibility", { _artisan_id: "artisan", _hidden: true });
  });
  it("allows the administrator to restore the workshop", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: null });
    await visibilityHandler()({ context, data: { artisanId: "artisan", hidden: false } });
    expect(context.supabase.rpc).toHaveBeenLastCalledWith("set_workshop_visibility", { _artisan_id: "artisan", _hidden: false });
  });
  it("reports a failed write instead of claiming removal", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: { message: "failed" } });
    await expect(visibilityHandler()({ context, data: { artisanId: "artisan", hidden: true } })).rejects.toThrow("No se pudo cambiar");
  });
});