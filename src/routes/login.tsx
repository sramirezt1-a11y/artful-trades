import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { homeForRoles, useAuth } from "@/hooks/useAuth";
import { loginSchema } from "@/lib/validation";
import { AuthCard, Field, translateAuthError } from "@/components/auth-fields";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Iniciar sesión — AYNI" },
      { name: "description", content: "Ingresa a tu cuenta de AYNI Marketplace." },
      { property: "og:title", content: "Iniciar sesión — AYNI" },
      { property: "og:description", content: "Ingresa a tu cuenta de AYNI Marketplace." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { refreshRoles } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"email" | "password", string>>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] ??= i.message));
      setErrors(errs as Partial<Record<"email" | "password", string>>);
      return;
    }
    setErrors({});
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error || !data.user) {
      setLoading(false);
      toast.error(translateAuthError(error?.message ?? "Error al iniciar sesión"));
      return;
    }
    const roles = await refreshRoles();
    setLoading(false);
    navigate({ to: homeForRoles(roles), replace: true });
  }

  return (
    <AuthCard title="Bienvenido de vuelta" subtitle="Ingresa con tu correo y contraseña.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field id="email" label="Correo electrónico" error={errors.email}>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
        <Field id="password" label="Contraseña" error={errors.password}>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </Field>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Ingresando…" : "Iniciar sesión"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          ¿No tienes cuenta?{" "}
          <Link to="/registro" className="font-medium text-primary hover:underline">
            Regístrate
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
