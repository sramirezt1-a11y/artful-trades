import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AuthCard, Field, PasswordInput, translateAuthError } from "@/components/auth-fields";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { resetPasswordSchema } from "@/lib/validation";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Nueva contraseña — AYNI" },
    { name: "description", content: "Crea una nueva contraseña para recuperar el acceso a AYNI." },
    { property: "og:title", content: "Nueva contraseña — AYNI" },
    { property: "og:description", content: "Restablece de forma segura la contraseña de tu cuenta de AYNI." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: ResetPasswordPage,
});

export function ResetPasswordPage() {
  const [status, setStatus] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    // Capture before Auth consumes and removes the implicit recovery fragment.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const token = hash.get("access_token");
    const recoveryLink = hash.get("type") === "recovery" && token && hash.get("refresh_token");
    async function validateLink() {
      if (!recoveryLink) {
        if (active) setStatus("invalid");
        return;
      }
      try {
        // This only compares tokens; getUser below verifies identity with Auth.
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || data.session?.access_token !== token) {
          if (active) setStatus("invalid");
          return;
        }
        const { data: identity, error: identityError } = await supabase.auth.getUser();
        if (active) setStatus(identityError || !identity.user ? "invalid" : "ready");
      } catch {
        if (active) setStatus("invalid");
      }
    }
    void validateLink();
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current || status !== "ready") return;
    const parsed = resetPasswordSchema.safeParse({ password, confirmation });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError(undefined);
    try {
      const { error: failure } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (failure) {
        setError(translateAuthError(failure.message));
      } else {
        setPassword("");
        setConfirmation("");
        setStatus("done");
        // Finish the temporary recovery session; normal login remains unchanged.
        await supabase.auth.signOut({ scope: "local" });
      }
    } catch {
      setError("No pudimos guardar la contraseña. Inténtalo de nuevo.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return <AuthCard title="Nueva contraseña">
    {status === "checking" && <p role="status" className="text-muted-foreground">Verificando enlace…</p>}
    {status === "invalid" && <div className="space-y-4">
      <p role="alert" className="text-muted-foreground">El enlace no es válido o ha caducado. Solicita uno nuevo.</p>
      <Button asChild className="w-full"><Link to="/forgot-password">Solicitar nuevo enlace</Link></Button>
    </div>}
    {status === "ready" && <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="new-password" label="Nueva contraseña">
        <PasswordInput id="new-password" autoComplete="new-password" value={password} disabled={loading} onChange={(event) => setPassword(event.target.value)} />
      </Field>
      <Field id="confirm-password" label="Confirmar nueva contraseña">
        <PasswordInput id="confirm-password" autoComplete="new-password" value={confirmation} disabled={loading} onChange={(event) => setConfirmation(event.target.value)} />
      </Field>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>{loading ? "Guardando…" : "Guardar nueva contraseña"}</Button>
    </form>}
    {status === "done" && <div className="space-y-4">
      <p role="status" className="text-muted-foreground">Tu contraseña se actualizó correctamente.</p>
      <Button asChild className="w-full"><Link to="/login">Iniciar sesión</Link></Button>
    </div>}
  </AuthCard>;
}