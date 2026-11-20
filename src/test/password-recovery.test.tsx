import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recoveryEmailSchema, resetPasswordSchema } from "@/lib/validation";

const auth = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(), getSession: vi.fn(), getUser: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));
import { ForgotPasswordPage } from "@/routes/forgot-password";
import { ResetPasswordPage } from "@/routes/reset-password";

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/reset-password");
  auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "test-token" } }, error: null });
  auth.getUser.mockResolvedValue({ data: { user: { id: "test-user" } }, error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
afterEach(cleanup);

function recoveryFragment() {
  window.history.replaceState(null, "", "/reset-password#type=recovery&access_token=test-token&refresh_token=test-refresh");
}

describe("password recovery rules", () => {
  it("accepts matching passwords of six characters", () => {
    expect(resetPasswordSchema.safeParse({ password: "ayniok", confirmation: "ayniok" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: "ayni", confirmation: "ayni" }).success).toBe(false);
  });
  it("requires confirmation to match", () => {
    expect(resetPasswordSchema.safeParse({ password: "ayniok", confirmation: "otroxx" }).success).toBe(false);
  });
  it("rejects invalid recovery email", () => {
    expect(recoveryEmailSchema.safeParse({ email: "not-email" }).success).toBe(false);
  });
  it("requests a Cloud link using a same-origin reset URL only once", async () => {
    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: " buyer@example.com " } });
    const button = screen.getByRole("button", { name: "Enviar enlace de recuperación" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalledTimes(1));
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("buyer@example.com", {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });
  it("blocks direct access without a recovery link even for a signed-in user", async () => {
    render(<ResetPasswordPage />);
    await screen.findByRole("alert");
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.getUser).not.toHaveBeenCalled();
  });
  it("rejects a recovery fragment when Auth did not accept its token", async () => {
    recoveryFragment();
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "different-session" } }, error: null });
    render(<ResetPasswordPage />);
    await screen.findByRole("alert");
    expect(auth.getUser).not.toHaveBeenCalled();
  });
  it("rejects an expired recovery identity", async () => {
    recoveryFragment();
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: "expired" } });
    render(<ResetPasswordPage />);
    await screen.findByRole("alert");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("updates only the password after verified recovery and prevents duplicate submissions", async () => {
    recoveryFragment();
    render(<ResetPasswordPage />);
    fireEvent.change(await screen.findByLabelText("Nueva contraseña"), { target: { value: "ayniok" } });
    fireEvent.change(screen.getByLabelText("Confirmar nueva contraseña"), { target: { value: "ayniok" } });
    const button = screen.getByRole("button", { name: "Guardar nueva contraseña" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" }));
    expect(auth.updateUser).toHaveBeenCalledExactlyOnceWith({ password: "ayniok" });
    expect(auth.getUser).toHaveBeenCalledTimes(1);
  });
  it("does not call Auth update when password confirmation differs", async () => {
    recoveryFragment();
    render(<ResetPasswordPage />);
    fireEvent.change(await screen.findByLabelText("Nueva contraseña"), { target: { value: "ayniok" } });
    fireEvent.change(screen.getByLabelText("Confirmar nueva contraseña"), { target: { value: "otherx" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar nueva contraseña" }));
    await screen.findByRole("alert");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});