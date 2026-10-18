import { createFileRoute, Link } from "@tanstack/react-router";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { WorkshopCover } from "@/components/WorkshopCover";
import { ArtisanReviews } from "@/components/Reviews";
import { SocialLinks } from "@/components/ArtisanMedia";
import { AvatarCard, CoverCard, PresenceCard, StoryCard } from "@/components/WorkshopExtras";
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
import { formatPEN, productState, useImageUrls } from "@/lib/catalog";
import { workshopSchema } from "@/lib/validation";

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
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: workshop, isLoading } = useMyWorkshop();
  const { data: profile } = useProfile();
  const { data: products = [] } = useMyProducts();
  const publicProducts = products.filter((p) => productState(p.status, p.stock) !== "draft");
  const { data: images } = useImageUrls(publicProducts.slice(0, 4).map((p) => p.main_image_path));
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
      if (!user) throw new Error("Inicia sesión");
      const { error } = await supabase.from("artisan_workshops").update(payload).eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perfil del taller guardado");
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

  const setVv = setV as React.Dispatch<React.SetStateAction<V>>;
  const published = products.filter((p) => productState(p.status, p.stock) !== "draft").length;
  const verified = workshop?.verification_status === "verified";

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Perfil del taller</h1>
      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
        <CoverCard />
        <AvatarCard />
        <form onSubmit={submit} noValidate className="space-y-5 border-t border-border py-7">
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

        <aside className="min-w-0 xl:sticky xl:top-6 xl:self-start">
          <p className="mb-3 text-sm font-semibold text-secondary">Tu perfil público</p>
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm" data-testid="public-preview">
            <WorkshopCover path={workshop?.cover_image_path} name={workshop?.workshop_name} />
            <div className="relative px-5 pb-4">
              <ArtisanAvatar path={profile?.avatar_url} name={profile?.full_name} className="relative -mt-8 mb-3 h-20 w-20 border-4 text-2xl" />
              <p className="text-xs font-semibold text-secondary">Hecho en Perú</p>
              <p className="mt-1 break-words font-display text-2xl font-semibold text-earth">{workshop?.workshop_name}</p>
              <p className="mt-1 text-sm text-muted-foreground">por {profile?.full_name}</p>
            </div>
            <div className="space-y-3 p-5 text-sm">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {locationText(workshop) ?? <span className="text-muted-foreground">Ubicación sin registrar</span>}
              </p>
              <p className="line-clamp-4 text-muted-foreground">{workshop?.bio}</p>
              {workshop?.story && <div className="border-l-2 border-primary pl-3"><h3 className="font-display text-lg text-earth">Nuestra historia</h3><p className="mt-1 line-clamp-4 text-muted-foreground">{workshop.story}</p></div>}
              {workshop && <SocialLinks s={workshop} />}
              <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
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
              {publicProducts.length > 0 && <div className="border-t border-border pt-4">
                <h3 className="mb-3 font-display text-xl text-earth">Piezas del taller</h3>
                <div className="grid grid-cols-2 gap-3">{publicProducts.slice(0, 4).map((p) => <Link key={p.id} to="/producto/$id" params={{ id: p.id }} className="min-w-0">
                  <div className="aspect-square overflow-hidden rounded-md bg-muted">{images?.[p.main_image_path] && <img src={images[p.main_image_path]} alt={p.name} className="h-full w-full object-cover" />}</div>
                  <p className="mt-2 line-clamp-2 text-xs font-medium text-earth">{p.name}</p><p className="mt-1 text-xs text-primary">{formatPEN(Number(p.price))}</p>
                </Link>)}</div>
              </div>}
              {user && <div className="border-t border-border pt-4"><ArtisanReviews artisanId={user.id} compact /></div>}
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
