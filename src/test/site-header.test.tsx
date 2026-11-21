import { QueryClient } from "@tanstack/react-query";
import {
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

type AuthShape = {
  user: null | { id: string };
  roles: ("admin" | "artisan" | "buyer")[];
  loading: boolean;
  signOut: () => Promise<void>;
};

// The header decides what to show from the signed-in user and their roles, so the
// auth state is fed in per case through a global the mock below reads.
vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    useAuth: () => (globalThis as unknown as { __auth: AuthShape }).__auth,
  };
});

// One cart line of 2 units, so the badge should read 2.
vi.mock("@/lib/orders", () => ({
  useCart: () => ({ data: [{ product_id: "p1", quantity: 2 }] }),
}));

vi.mock("@/components/Follow", () => ({
  NotificationsBell: () => <span data-testid="bell" />,
  ArtisanOrdersBell: () => <span data-testid="artisan-bell" />,
}));

const { SiteHeader } = await import("@/components/SiteHeader");

function setAuth(next: Partial<AuthShape>) {
  (globalThis as unknown as { __auth: AuthShape }).__auth = {
    user: null,
    roles: [],
    loading: false,
    signOut: async () => {},
    ...next,
  };
}

async function renderHeader() {
  const root = createRootRoute({ component: () => <Outlet /> });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: SiteHeader });
  const router = createRouter({
    routeTree: root.addChildren([home]),
    context: { queryClient: new QueryClient() },
  } as never);
  await router.load();
  return render(<RouterProvider router={router} />);
}

const cart = () => screen.queryByRole("link", { name: /carrito/i });

describe("SiteHeader visibility by user type", () => {
  afterEach(() => {
    cleanup();
    setAuth({});
  });

  it("hides the cart for visitors and offers login and sign-up", async () => {
    setAuth({});
    await renderHeader();

    expect(cart()).toBeNull();
    expect(screen.queryByText("Mi panel")).toBeNull();
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Catálogo" }).length).toBeGreaterThan(0);
  });

  it("shows the cart with its item count to a signed-in buyer", async () => {
    setAuth({ user: { id: "buyer-1" }, roles: ["buyer"] });
    await renderHeader();

    expect(cart()?.getAttribute("href")).toBe("/carrito");
    expect(cart()?.textContent).toContain("2");
    expect(screen.getByRole("link", { name: "Mi panel" }).getAttribute("href")).toBe("/mi-cuenta");
    expect(screen.queryByRole("link", { name: "Iniciar sesión" })).toBeNull();
    expect(screen.queryByTestId("artisan-bell")).toBeNull();
  });

  it("hides the cart from an artisan but keeps the panel link", async () => {
    setAuth({ user: { id: "artisan-1" }, roles: ["artisan"] });
    await renderHeader();

    expect(cart()).toBeNull();
    expect(screen.queryByTestId("bell")).toBeNull();
    expect(screen.getByTestId("artisan-bell")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mi panel" }).getAttribute("href")).toBe("/artesano");
  });
  it("sends the admin-only account to admin with no buyer or artisan bell", async () => {
    setAuth({ user: { id: "admin-1" }, roles: ["admin"] });
    await renderHeader();
    expect(cart()).toBeNull();
    expect(screen.queryByTestId("bell")).toBeNull();
    expect(screen.queryByTestId("artisan-bell")).toBeNull();
    expect(screen.getByRole("link", { name: "Mi panel" }).getAttribute("href")).toBe("/admin");
  });
});
