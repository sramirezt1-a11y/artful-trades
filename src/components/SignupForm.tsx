import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { artisanSchema, buyerSchema, fullPhone } from "@/lib/validation";
import { signupCompletion } from "@/lib/signup";
import { Field, PasswordChecklist, PasswordInput, PhoneInput, translateAuthError } from "@/components/auth-fields";

type Kind = "buyer" | "artisan";

export function SignupForm({ kind }: { kind: Kind }) {
  const navigate = useNavigate();
  const { refreshRoles } = useAuth();
  const [values, setValues] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    workshop_name: "",
    bio: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const schema = kind === "artisan" ? artisanSchema : buyerSchema;
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0]);
        if (!errs[k]) errs[k] = issue.message;
      }
      setErrors(errs as Partial<Record<keyof typeof values, string>>);
      return;
    }
    setErrors({});
    setSubmitting(true);
    const d = parsed.data as typeof values;
    const { data, error } = await supabase.auth.signUp({
      email: d.email,
      password: d.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          role: kind,
          full_name: d.full_name,
          phone: fullPhone(d.phone),
          ...(kind === "artisan" ? { workshop_name: d.workshop_name, bio: d.bio } : {}),
        },
      },
    });
    setSubmitting(false);
    if (error) {
      toast.error(translateAuthError(error.message));
      return;
    }
    if (!data.session) {
      toast.success("Revisa tu correo para confirmar tu cuenta.");
      return;
    }
    await refreshRoles();
    const completion = signupCompletion(kind);
    toast.success(completion.message);
    navigate({ to: completion.to, replace: true });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="full_name" label="Nombre completo" error={errors.full_name}>
        <Input id="full_name" value={values.full_name} onChange={set("full_name")} autoComplete="name" />
      </Field>
      <Field id="email" label="Correo electrónico" error={errors.email}>
        <Input id="email" type="email" value={values.email} onChange={set("email")} autoComplete="email" />
      </Field>
      <Field id="phone" label="Teléfono" error={errors.phone}>
        <PhoneInput id="phone" value={values.phone} onChange={set("phone")} />
      </Field>
      <Field id="password" label="Contraseña" error={errors.password}>
        <PasswordInput
          id="password"
          value={values.password}
          onChange={set("password")}
          autoComplete="new-password"
        />
        <PasswordChecklist value={values.password} />
      </Field>
      {kind === "artisan" && (
        <>
          <Field id="workshop_name" label="Nombre del taller" error={errors.workshop_name}>
            <Input id="workshop_name" value={values.workshop_name} onChange={set("workshop_name")} />
          </Field>
          <Field id="bio" label="Descripción del taller" error={errors.bio}>
            <Textarea id="bio" rows={4} value={values.bio} onChange={set("bio")} />
          </Field>
        </>
      )}
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Inicia sesión
        </Link>
      </p>
    </form>
  );
}
