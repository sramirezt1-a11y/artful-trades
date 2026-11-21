import { beforeEach, describe, expect, it, vi } from "vitest";

type Context = { userId: string; supabase: { rpc: ReturnType<typeof vi.fn>; from: ReturnType<typeof vi.fn> } };
type Handler = (input: { context: Context; data: { artisanId: string; approve: boolean; note: string } }) => Promise<unknown>;
const captured = vi.hoisted(() => ({ handlers: [] as Handler[] }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: Handler) => { captured.handlers.push(fn); return fn; } };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import "@/lib/admin.functions";

function reviewHandler() {
  const handler = captured.handlers[1];
  if (!handler) throw new Error("Missing handler");
  return handler;
}
let context: Context;
beforeEach(() => { context = { userId: "team", supabase: { rpc: vi.fn(), from: vi.fn() } }; });

describe("server-enforced administrator review", () => {
  it("rejects non-administrators before any workshop mutation", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: false, error: null });
    await expect(reviewHandler()({ context, data: { artisanId: "artisan", approve: true, note: "" } })).rejects.toThrow("No autorizado");
    expect(context.supabase.rpc).toHaveBeenCalledTimes(1);
    expect(context.supabase.from).not.toHaveBeenCalled();
  });
  it("rejects self-verification even with administrator role", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: null });
    await expect(reviewHandler()({ context, data: { artisanId: "team", approve: true, note: "" } })).rejects.toThrow("No autorizado");
    expect(context.supabase.rpc).toHaveBeenCalledTimes(1);
  });
  it("approves only through the authenticated review operation", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: null });
    await expect(reviewHandler()({ context, data: { artisanId: "artisan", approve: true, note: "" } })).resolves.toEqual({ success: true });
    expect(context.supabase.rpc).toHaveBeenLastCalledWith("review_artisan_workshop", { _artisan_id: "artisan", _approve: true, _note: "" });
  });
  it("passes the rejection reason without updating artisan details", async () => {
    context.supabase.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: null });
    await reviewHandler()({ context, data: { artisanId: "artisan", approve: false, note: "Falta confirmar la dirección" } });
    expect(context.supabase.rpc).toHaveBeenLastCalledWith("review_artisan_workshop", { _artisan_id: "artisan", _approve: false, _note: "Falta confirmar la dirección" });
    expect(context.supabase.from).not.toHaveBeenCalled();
  });
});