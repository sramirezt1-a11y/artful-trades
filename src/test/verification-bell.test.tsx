import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ read: null as string | null, filters: vi.fn(), updates: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "artisan-owner" }, roles: ["artisan"] }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, onClick, children }: { to: string; onClick: () => void; children: React.ReactNode }) => <a href={to} onClick={(e) => { e.preventDefault(); onClick(); }}>{children}</a> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const builder = {
    select: () => builder,
    eq: (key: string, value: string) => { mocks.filters(table, key, value); return builder; },
    order: () => builder,
    limit: async () => ({ data: [], error: null }),
    maybeSingle: async () => ({ data: { artisan_id: "artisan-owner", approved_at: "2026-11-21T17:00:00Z", read_at: mocks.read }, error: null }),
    update: (value: { read_at: string }) => { mocks.updates(table, value); mocks.read = value.read_at; return builder; },
    is: async () => ({ error: null }),
  };
  return builder;
} } }));
import { ArtisanOrdersBell } from "@/components/Follow";
beforeEach(() => { mocks.read = null; mocks.filters.mockClear(); mocks.updates.mockClear(); });
afterEach(cleanup);
function mountBell() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ArtisanOrdersBell /></QueryClientProvider>);
}
it("counts the approval notice and scopes its read acknowledgement to owner and approval", async () => {
  mountBell();
  const bell = await screen.findByRole("button", { name: "Notificaciones, 1 sin leer" });
  fireEvent.click(bell);
  const link = await screen.findByRole("link", { name: /Tu taller ha sido verificado/ });
  expect(link.getAttribute("href")).toBe("/artesano/taller");
  fireEvent.click(link);
  await waitFor(() => expect(mocks.updates).toHaveBeenCalledTimes(1));
  expect(mocks.updates.mock.calls[0]?.[0]).toBe("artisan_verification_notifications");
  expect(mocks.filters).toHaveBeenCalledWith("artisan_verification_notifications", "artisan_id", "artisan-owner");
  expect(mocks.filters).toHaveBeenCalledWith("artisan_verification_notifications", "approved_at", "2026-11-21T17:00:00Z");
  await screen.findByRole("button", { name: "Notificaciones, 0 sin leer" });
});
it("keeps the approval available after read and remount without unread count", async () => {
  mocks.read = "2026-11-21T17:10:00Z";
  mountBell();
  fireEvent.click(await screen.findByRole("button", { name: "Notificaciones, 0 sin leer" }));
  fireEvent.click(await screen.findByRole("link", { name: /Tu taller ha sido verificado/ }));
  expect(mocks.updates).not.toHaveBeenCalled();
});