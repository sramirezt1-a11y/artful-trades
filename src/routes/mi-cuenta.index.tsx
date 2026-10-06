import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, PhoneInput } from "@/components/auth-fields";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { fullPhone, profileSchema } from "@/lib/validation";

export const Route = createFileRoute("/mi-cuenta/")({
  head: () => ({
    meta: [
      { title: "Mi cuenta — AYNI" },
      { name: "description", content: "Revisa y actualiza tus datos personales en AYNI." },
      { property: "og:title", content: "Mi cuenta — AYNI" },
      { property: "og:description", content: "Revisa y actualiza tus datos personales en AYNI." },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).single();
      if (error) throw error;
      return data;
    },
  });

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ full_name?: string | undefined; phone?: string | undefined }>({});

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setPhone(profile.phone.replace(/^\+51/, ""));
    }
  }, [profile]);

  const save = useMutation({
    mutationFn: async (v: { full_name: string; phone: string }) => {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: v.full_name, phone: fullPhone(v.phone) })
        .eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cambios guardados");
      qc.invalidateQueries({ queryKey: ["profile", user?.id] });
    },
    onError: () => toast.error("No se pudieron guardar los cambios"),
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse({ full_name: fullName, phone });
    if (!parsed.success) {
      const errs: typeof errors = {};
      parsed.error.issues.forEach((i) => {
        const k = i.path[0] as keyof typeof errors;
        errs[k] ??= i.message;
      });
      setErrors(errs);
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  }

  if (!profile) return <p className="text-muted-foreground">Cargando…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-4xl font-semibold text-earth">Hola, {profile.full_name.split(" ")[0]}</h1>
        <Badge className="bg-secondary text-secondary-foreground hover:bg-secondary">Comprador</Badge>
      </div>
      <p className="mt-2 text-muted-foreground">Aquí puedes revisar y actualizar tus datos personales.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-6 md:p-8">
        <h2 className="font-display text-2xl font-semibold text-earth">Datos personales</h2>
        <Field id="email" label="Correo electrónico">
          <div className="relative">
            <Input id="email" value={profile.email} readOnly disabled className="pr-10" />
            <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <p className="text-xs text-muted-foreground">El correo electrónico no se puede modificar.</p>
        </Field>
        <Field id="full_name" label="Nombre completo" error={errors.full_name}>
          <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field id="phone" label="Teléfono" error={errors.phone}>
          <PhoneInput id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      </form>
    </div>
  );
}
