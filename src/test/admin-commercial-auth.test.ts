import { beforeEach, describe, expect, it, vi } from "vitest";

type Context = { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } };
type Handler = (input: { context: Context }) => Promise<unknown>;
const captured = vi.hoisted(() => ({ handlers: [] as Handler[] }));
const loadData = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: Handler) => { captured.handlers.push(fn); return fn; } };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/admin-data.server", () => ({ getAdminCommercialData: loadData }));
import "@/lib/admin.functions";

function handler() {
  const found = captured.handlers[3];
  if (!found) throw new Error("Missing commercial handler");
  return found;
}

describe("private commercial administration", () => {
  beforeEach(() => loadData.mockReset());
  it("rejects non-administrators before reading commercial data", async () => {
    const context: Context = { userId: "buyer", supabase: { rpc: vi.fn().mockResolvedValue({ data: false, error: null }) } };
    await expect(handler()({ context })).rejects.toThrow("No autorizado");
    expect(loadData).not.toHaveBeenCalled();
  });
  it("rejects role-validation failures before reading commercial data", async () => {
    const context: Context = { userId: "buyer", supabase: { rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "failed" } }) } };
    await expect(handler()({ context })).rejects.toThrow("No autorizado");
    expect(loadData).not.toHaveBeenCalled();
  });
});
