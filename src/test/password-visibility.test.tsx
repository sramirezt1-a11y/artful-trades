import { QueryClient } from "@tanstack/react-query";
import {
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The forms only need a session hook and the auth client; neither is exercised here,
// the point of the test is what the password field looks like before and after the click.
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    roles: [],
    loading: false,
    refreshRoles: async () => [],
    signOut: async () => {},
  }),
  homeForRoles: () => "/",
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: async () => ({ data: null, error: { message: "no usado" } }),
      signUp: async () => ({ data: null, error: { message: "no usado" } }),
    },
  },
}));

const { Route: LoginRoute } = await import("@/routes/login");
const { SignupForm } = await import("@/components/SignupForm");

const LoginComponent = LoginRoute.options.component as unknown as () => ReactNode;

async function renderInRouter(node: ReactNode) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const page = createRoute({ getParentRoute: () => root, path: "/", component: () => node });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    context: { queryClient: new QueryClient() },
  } as never);
  await router.load();
  return render(<RouterProvider router={router} />);
}

const passwordField = () => screen.getByLabelText("Contraseña");

async function expectHiddenThenVisibleThenHidden() {
  expect(passwordField().getAttribute("type")).toBe("password");

  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(passwordField().getAttribute("type")).toBe("text");

  fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(passwordField().getAttribute("type")).toBe("password");
}

describe("password visibility toggle", () => {
  afterEach(() => cleanup());

  it("keeps the login password hidden and reveals it with the eye button", async () => {
    await renderInRouter(<LoginComponent />);
    await expectHiddenThenVisibleThenHidden();
  });

  it("keeps the buyer sign-up password hidden and reveals it with the eye button", async () => {
    await renderInRouter(<SignupForm kind="buyer" />);
    await expectHiddenThenVisibleThenHidden();
  });

  it("keeps the artisan sign-up password hidden and reveals it with the eye button", async () => {
    await renderInRouter(<SignupForm kind="artisan" />);
    await expectHiddenThenVisibleThenHidden();
  });

  it("does not submit the form when the eye button is pressed", async () => {
    await renderInRouter(<LoginComponent />);
    expect(screen.getByRole("button", { name: "Mostrar contraseña" }).getAttribute("type")).toBe("button");
  });
});
