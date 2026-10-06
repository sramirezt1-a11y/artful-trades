import { createFileRoute, Link } from "@tanstack/react-router";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { SocialLinks } from "@/components/ArtisanMedia";
import { AvatarCard, PresenceCard, StoryCard } from "@/components/WorkshopExtras";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Clock, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/auth-fields";
import { LocationDetailFields } from "@/components/AddressForm";
import { useProfile } from "@/components/ProfileForm";
import { UbigeoSelects } from "@/components/UbigeoSelects";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { locationText, useMyProducts, useMyWorkshop, verificationLabel } from "@/lib/artisan";
import { productState } from "@/lib/catalog";
import { workshopSchema } from "@/lib/validation";

export const Route = createFileRoute("/artesano/taller")({
  head: () => ({
    meta: [
      { title: "Perfil del taller — AYNI" },
      { name: "description", content: "Edita el nombre, la descripción y la ubicación de tu taller." },
      { property: "og:title", content: "Perfil del taller — AYNI" },
      { property: "og:description", content: "Edita el nombre, la descripción y la ubicación de tu taller." },
    ],
  }),
  component: TallerPage,
});

type V = {
  workshop_name: string;
  bio: string;
  department_code: string;
  province_code: string;
  district_code: string;
  address_line: string;
  address_number: string;
  postal_code: string;
  reference: string;
};

function TallerPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: workshop, isLoading } = useMyWorkshop();
  const { data: profile } = useProfile();
  const { data: products = [] } = useMyProducts();
  const [v, setV] = useState<V | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof V, string>>>({});

  useEffect(() => {
    if (workshop && !v)
      setV({
        workshop_name: workshop.workshop_name,
        bio: workshop.bio,
        department_code: workshop.department_code ?? "",
        province_code: workshop.province_code ?? "",
        district_code: workshop.district_code ?? "",
        address_line: workshop.address_line ?? "",
        address_number: workshop.address_number ?? "",
        postal_code: workshop.postal_code ?? "",
        reference: workshop.reference ?? "",
      });
  }, [workshop, v]);

  const save = useMutation({
    mutationFn: async (payload: ReturnType<typeof workshopSchema.parse>) => {
      const { error } = await supabase.from("artisan_workshops").update(payload).eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perfil del taller guardado");
      qc.invalidateQueries({ queryKey: ["workshop", user?.id] });
    },
    onError: () => toast.error("No se pudo guardar el perfil del taller"),
  });

  if (isLoading || !v) return <p className="text-muted-foreground">Cargando…</p>;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = workshopSchema.safeParse(v);
    if (!parsed.success) {
      const errs: typeof errors = {};
      parsed.error.issues.forEach((i) => {
        const k = i.path[0] as keyof V;
        errs[k] ??= i.message;
      });
      setErrors(errs);
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  }

  const setVv = setV as React.Dispatch<React.SetStateAction<V>>;
  const published = products.filter((p) => productState(p.status, p.stock) !== "draft").length;
  const verified = workshop?.verification_status === "verified";

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Perfil del taller</h1>
      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_320px]">
        <div className="space-y-8">
        <AvatarCard />
        <form onSubmit={submit} noValidate className="space-y-5 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-2xl font-semibold text-earth">Información del taller</h2>
          <Field id="workshop_name" label="Nombre del taller *" error={errors.workshop_name}>
            <Input
              id="workshop_name"
              value={v.workshop_name}
              onChange={(e) => setVv((p) => ({ ...p, workshop_name: e.target.value }))}
            />
          </Field>
          <Field id="bio" label="Descripción *" error={errors.bio}>
            <Textarea id="bio" rows={4} value={v.bio} onChange={(e) => setVv((p) => ({ ...p, bio: e.target.value }))} />
          </Field>
          <h3 className="pt-2 font-display text-xl font-semibold text-earth">Ubicación del taller</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <UbigeoSelects value={v} errors={errors} onChange={(u) => setVv((p) => ({ ...p, ...u }))} />
          </div>
          <LocationDetailFields v={v} setV={setVv} errors={errors} streetLabel="Dirección del taller *" />
          <p className="text-xs text-muted-foreground">
            La dirección exacta, el número y la referencia no se muestran públicamente; solo distrito, provincia y
            departamento.
          </p>
          <div className="flex justify-end">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Guardando…" : "Guardar cambios"}
            </Button>
          </div>
        </form>
        <StoryCard />
        <PresenceCard />
        </div>

        <aside className="xl:sticky xl:top-6 xl:self-start">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-secondary">Así te verán en AYNI</p>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm" data-testid="public-preview">
            <div className="bg-earth px-5 py-6 text-earth-foreground">
              <ArtisanAvatar path={profile?.avatar_url} name={profile?.full_name} className="mb-3 h-14 w-14 text-lg" />
              <p className="text-xs uppercase tracking-widest opacity-80">Hecho en Perú</p>
              <p className="mt-1 font-display text-2xl font-semibold">{workshop?.workshop_name}</p>
              <p className="text-sm opacity-90">por {profile?.full_name}</p>
            </div>
            <div className="space-y-3 p-5 text-sm">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                {locationText(workshop) ?? <span className="text-muted-foreground">Ubicación sin registrar</span>}
              </p>
              <p className="line-clamp-4 text-muted-foreground">{workshop?.bio}</p>
              {workshop && <SocialLinks s={workshop} />}
              <div className="flex items-center justify-between border-t border-border pt-3">
                <Badge
                  className={
                    verified
                      ? "bg-secondary text-secondary-foreground hover:bg-secondary"
                      : "bg-accent text-accent-foreground hover:bg-accent"
                  }
                >
                  {verified ? <BadgeCheck className="mr-1 h-3 w-3" /> : <Clock className="mr-1 h-3 w-3" />}
                  {verificationLabel[workshop?.verification_status ?? "pending"]}
                </Badge>
                <span className="text-muted-foreground">{published} productos publicados</span>
              </div>
            </div>
          </div>
          {user && (
            <Button asChild variant="outline" className="mt-3 w-full">
              <Link to="/artesanos/$id" params={{ id: user.id }}>Ver mi perfil público</Link>
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}
