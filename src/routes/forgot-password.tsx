import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { AuthCard, Field } from "@/components/auth-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { recoveryEmailSchema } from "@/lib/validation";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [
    { title: "Recuperar contraseña — AYNI" },
    { name: "description", content: "Recupera el acceso a tu cuenta de AYNI mediante un enlace seguro." },
    { property: "og:title", content: "Recuperar contraseña — AYNI" },
    { property: "og:description", content: "Solicita un enlace seguro para recuperar tu cuenta de AYNI." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ForgotPasswordPage,
});

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current || sent) return;
    const parsed = recoveryEmailSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError(undefined);
    try {
      const { error: failure } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (failure) {
        setError(failure.status === 429
          ? "Demasiadas solicitudes. Espera unos minutos antes de intentarlo de nuevo."
          : "No pudimos solicitar el enlace. Inténtalo de nuevo más tarde.");
      } else {
        setSent(true);
        setEmail("");
      }
    } catch {
      setError("No pudimos solicitar el enlace. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return <AuthCard title="Recuperar contraseña">
    {sent ? <p role="status" className="text-muted-foreground">
      Si el correo corresponde a una cuenta de AYNI, recibirás un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.
    </p> : <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="recovery-email" label="Correo electrónico" error={error}>
        <Input id="recovery-email" type="email" autoComplete="email" value={email} disabled={loading} onChange={(event) => setEmail(event.target.value)} />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Enviando…" : "Enviar enlace de recuperación"}
      </Button>
    </form>}
    <Button asChild variant="link" className="mt-4 px-0"><Link to="/login">Volver a iniciar sesión</Link></Button>
  </AuthCard>;
}