import { createFileRoute, Link } from "@tanstack/react-router";
import { PickupSettings } from "@/components/PickupSettings";
import { ArtisanReviews } from "@/components/Reviews";
import { SocialLinks } from "@/components/ArtisanMedia";
import { AvatarCard, CoverCard, PresenceCard, StoryCard } from "@/components/WorkshopExtras";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Clock, MapPin, Pencil } from "lucide-react";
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
import { formatPEN, productState, useImageUrls } from "@/lib/catalog";
import { workshopSchema } from "@/lib/validation";
import { canEditWorkshop } from "@/lib/workshop-permissions";

export const Route = createFileRoute("/artesano/taller")({
  head: () => ({
    meta: [
      { title: "Perfil del taller — AYNI" },
      { name: "description", content: "Edita el nombre, la descripción y la ubicación de tu taller." },
      { property: "og:title", content: "Perfil del taller — AYNI" },
      { property: "og:description", content: "Edita el nombre, la descripción y la ubicación de tu taller." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const { data: workshop, isLoading } = useMyWorkshop();
  const { data: profile } = useProfile();
  const { data: products = [] } = useMyProducts();
  const publicProducts = products.filter((p) => productState(p.status, p.stock) !== "draft");
  const { data: images } = useImageUrls(publicProducts.slice(0, 4).map((p) => p.main_image_path));
  const [v, setV] = useState<V | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof V, string>>>({});
  const [editing, setEditing] = useState(false);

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
      if (!user || !canEditWorkshop(user.id, workshop?.user_id, roles)) throw new Error("No puedes editar este taller");
      const { error } = await supabase.from("artisan_workshops").update(payload).eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perfil del taller guardado");
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["workshop", user?.id] });
      qc.invalidateQueries({ queryKey: ["public-artisan", user?.id] });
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

  if (!canEditWorkshop(user?.id, workshop?.user_id, roles)) return <p className="text-muted-foreground">No puedes editar este taller.</p>;

  const setVv = setV as React.Dispatch<React.SetStateAction<V>>;
  const published = products.filter((p) => productState(p.status, p.stock) !== "draft").length;
  const verified = workshop?.verification_status === "verified";

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Perfil del taller</h1>
      <div className="mt-8 space-y-8">
        <div className="min-w-0 space-y-8">
        <CoverCard />
        <AvatarCard integrated />
        <div className="space-y-4 px-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words font-display text-3xl font-semibold text-earth">{workshop?.workshop_name}</h2><p className="mt-2 text-lg text-muted-foreground">por {profile?.full_name}</p></div>
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing((e) => !e)}><Pencil className="mr-1 h-4 w-4" />{editing ? "Cerrar edición" : "Editar datos"}</Button></div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p className="flex items-start gap-2"><MapPin className="h-4 w-4 shrink-0 text-primary" />{locationText(workshop) ?? "Ubicación sin registrar"}</p>
            <Badge className={verified ? "bg-secondary text-secondary-foreground" : "bg-accent text-accent-foreground"}>{verified ? <BadgeCheck className="mr-1 h-3 w-3" /> : <Clock className="mr-1 h-3 w-3" />}{verificationLabel[workshop?.verification_status ?? "pending"]}</Badge>
          </div>
          <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{workshop?.bio}</p>
          {workshop?.verification_review_note && <p role="status" className="rounded-md bg-muted p-3 text-sm">Verificación rechazada: {workshop.verification_review_note}</p>}
          {workshop && <SocialLinks s={workshop} />}
        </div>
        {editing && <form onSubmit={submit} noValidate className="space-y-5 border-t border-border py-7">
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
        </form>}
        <PickupSettings />
        <StoryCard />
        <PresenceCard />
        </div>

        <section className="border-t border-border pt-7">
          <h2 className="font-display text-2xl font-semibold text-earth">Piezas del taller</h2>
          <p className="mt-2 text-sm text-muted-foreground">{published} productos publicados</p>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">{publicProducts.slice(0, 4).map((p) => <Link key={p.id} to="/producto/$id" params={{ id: p.id }} className="min-w-0">
            <div className="aspect-square overflow-hidden rounded-md bg-muted">{images?.[p.main_image_path] && <img src={images[p.main_image_path]} alt={p.name} className="h-full w-full object-cover"  loading="lazy" decoding="async" />}</div>
            <p className="mt-2 line-clamp-2 text-sm font-medium text-earth">{p.name}</p><p className="mt-1 text-sm text-primary">{formatPEN(Number(p.price))}</p>
          </Link>)}</div>
        </section>
        {user && <section className="border-t border-border pt-7"><ArtisanReviews artisanId={user.id} compact /></section>}
        {user && <Button asChild variant="outline"><Link to="/artesanos/$id" params={{ id: user.id }}>Ver mi perfil público</Link></Button>}
      </div>
    </div>
  );
}
