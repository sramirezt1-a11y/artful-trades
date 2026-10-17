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

// What the header shows depends on who is signed in, so the auth state is fed in
// per case. The cart query is stubbed with one line of 2 units (count = 2).
const state = vi.hoisted(() => ({
  current: {
    user: null as null | { id: string },
    roles: [] as ("admin" | "artisan" | "buyer")[],
    loading: false,
    signOut: async () => {},
  },
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return { ...actual, useAuth: () => { console.log("MOCK USEAUTH:", JSON.stringify(state.current)); return state.current; } };
});

vi.mock("@/lib/orders", () => ({
  useCart: () => ({ data: [{ product_id: "p1", quantity: 2 }] }),
}));

vi.mock("@/components/Follow", () => ({
  NotificationsBell: () => <span data-testid="bell" />,
}));

const { SiteHeader } = await import("@/components/SiteHeader");

async function renderHeader() {
  const root = createRootRoute({ component: () => <Outlet /> });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: SiteHeader });
  const router = createRouter({
    routeTree: root.addChildren([home]),
    context: { queryClient: new QueryClient() },
    onCatch: (err: unknown) => console.log("ROUTER ERROR:", err),
  } as never);
  console.log("BEFORE RENDER:", JSON.stringify(state.current));
  await router.load();
  const res = render(<RouterProvider router={router} />);
  console.log("LINKS:", JSON.stringify([...document.querySelectorAll("a")].map((a) => `${a.getAttribute("href")}|${a.textContent}|${a.getAttribute("aria-label")}`)));
  return res;
}

const cart = () => screen.queryByRole("link", { name: /carrito/i });

describe("SiteHeader visibility by user type", () => {
  afterEach(() => {
    cleanup();
    state.current = {
      user: null,
      roles: [],
      loading: false,
      signOut: async () => {},
    };
  });

  it("hides the cart for visitors and offers login and sign-up", () => {
    renderHeader();

    expect(cart()).toBeNull();
    expect(screen.queryByText("Mi panel")).toBeNull();
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Catálogo" }).length).toBeGreaterThan(0);
  });

  it("shows the cart with its item count to a signed-in buyer", () => {
    state.current = { ...state.current, user: { id: "buyer-1" }, roles: ["buyer"] };
    renderHeader();

    expect(cart()?.getAttribute("href")).toBe("/carrito");
    expect(cart()?.textContent).toContain("2");
    expect(screen.getByRole("link", { name: "Mi panel" }).getAttribute("href")).toBe("/mi-cuenta");
    expect(screen.queryByRole("link", { name: "Iniciar sesión" })).toBeNull();
  });

  it("hides the cart from an artisan but keeps the panel link", () => {
    state.current = { ...state.current, user: { id: "artisan-1" }, roles: ["artisan"] };
    renderHeader();

    expect(cart()).toBeNull();
    expect(screen.queryByTestId("bell")).toBeNull();
    expect(screen.getByRole("link", { name: "Mi panel" }).getAttribute("href")).toBe("/artesano");
  });
});
