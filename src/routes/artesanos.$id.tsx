import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Clock, MapPin } from "lucide-react";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { WorkshopCover } from "@/components/WorkshopCover";
import { SocialLinks, VideoEmbed } from "@/components/ArtisanMedia";
import { ArtisanReviews } from "@/components/Reviews";
import { FollowArtisan } from "@/components/Follow";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { verificationLabel } from "@/lib/artisan";
import { formatPEN, productState, stateLabel, useImageUrls } from "@/lib/catalog";

export const Route = createFileRoute("/artesanos/$id")({
  head: () => ({
    meta: [
      { title: "Perfil del artesano — AYNI" },
      { name: "description", content: "Conoce al artesano peruano, su historia y sus piezas hechas a mano en AYNI." },
      { property: "og:title", content: "Perfil del artesano — AYNI" },
      { property: "og:description", content: "Conoce al artesano peruano, su historia y sus piezas hechas a mano." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PublicArtisan,
});

function PublicArtisan() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["public-artisan", id],
    queryFn: async () => {
      const [a, p] = await Promise.all([
        supabase.from("public_artisans").select("*").eq("artisan_id", id).maybeSingle(),
        supabase
          .from("products")
          .select("id, name, price, stock, status, main_image_path")
          .eq("artisan_id", id)
          .eq("status", "published")
          .order("created_at", { ascending: false }),
      ]);
      if (a.error) throw a.error;
      if (p.error) throw p.error;
      return { a: a.data, products: p.data ?? [] };
    },
  });
  const imgs = useImageUrls(data?.products.map((p) => p.main_image_path) ?? []);

  if (isLoading) return <p className="px-4 py-16 text-center text-muted-foreground">Cargando…</p>;
  const a = data?.a;
  if (!a) return <p className="px-4 py-16 text-center text-muted-foreground">No encontramos a este artesano.</p>;

  const verified = a.verification_status === "verified";
  const loc = a.district_name ? `${a.district_name}, ${a.province_name}, ${a.department_name}` : null;
  const storyBits = [
    { t: "Quiénes participan", v: a.team },
    { t: "Qué representa nuestro trabajo", v: a.work_meaning },
    { t: "Inspiración y tradición", v: a.inspiration },
  ].filter((b) => b.v);
  const hasStory = a.story || storyBits.length > 0;

  return (
    <div>
      <section className="bg-card">
        <WorkshopCover path={a.cover_image_path} name={a.workshop_name} className="max-h-80 min-h-40" />
        <div className="relative mx-auto flex max-w-5xl flex-col gap-5 px-4 pb-8 md:flex-row md:items-start">
          <ArtisanAvatar path={a.avatar_path} name={a.artisan_name} className="relative -mt-12 h-28 w-28 border-4 text-4xl md:h-36 md:w-36" />
          <div className="min-w-0 flex-1 pt-2 md:pt-6">
            <p className="text-xs font-semibold text-secondary">Hecho en Perú</p>
            <h1 className="mt-2 break-words font-display text-4xl font-semibold text-earth md:text-5xl">{a.workshop_name}</h1>
            <p className="mt-2 text-lg text-muted-foreground">por {a.artisan_name}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              {loc && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 shrink-0 text-primary" /> {loc}
                </span>
              )}
              <Badge className={verified ? "bg-secondary text-secondary-foreground hover:bg-secondary" : "bg-accent text-accent-foreground hover:bg-accent"}>
                {verified ? <BadgeCheck className="mr-1 h-3 w-3" /> : <Clock className="mr-1 h-3 w-3" />}
                {verificationLabel[a.verification_status ?? "pending"]}
              </Badge>
              {a.years_experience != null && <span>{a.years_experience} años de experiencia</span>}
            </div>
            <div className="mt-5"><FollowArtisan artisanId={id} /></div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-14 px-4 py-12">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row">
          <p className="max-w-2xl whitespace-pre-line text-lg leading-relaxed text-foreground">{a.bio}</p>
          <SocialLinks s={a} />
        </div>

        {hasStory && (
          <section>
            <h2 className="font-display text-3xl font-semibold text-earth">Conoce nuestra historia</h2>
            {a.story && <p className="mt-4 max-w-3xl whitespace-pre-line leading-relaxed text-muted-foreground">{a.story}</p>}
            {storyBits.length > 0 && (
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {storyBits.map((b) => (
                  <div key={b.t} className="border-l-2 border-primary pl-5">
                    <p className="text-sm font-semibold text-secondary">{b.t}</p>
                    <p className="mt-2 whitespace-pre-line text-sm text-foreground">{b.v}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {a.video_url && (
          <section>
            <h2 className="mb-4 font-display text-3xl font-semibold text-earth">Conoce al artesano</h2>
            <VideoEmbed url={a.video_url} />
          </section>
        )}

        <section>
          <h2 className="font-display text-3xl font-semibold text-earth">Productos publicados</h2>
          {data.products.length === 0 ? (
            <p className="mt-3 text-muted-foreground">Este taller aún no tiene productos publicados.</p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {data.products.map((p) => {
                const st = productState(p.status, p.stock);
                return (
                  <Link key={p.id} to="/producto/$id" params={{ id: p.id }} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary">
                    <div className="aspect-square bg-muted">
                      {imgs.data?.[p.main_image_path] && <img src={imgs.data[p.main_image_path]} alt={p.name} className="h-full w-full object-cover"  loading="lazy" decoding="async" />}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-1 font-medium text-earth">{p.name}</p>
                      <p className="text-sm text-primary">{formatPEN(Number(p.price))}</p>
                      {st === "soldout" && <p className="text-xs text-muted-foreground">{stateLabel.soldout}</p>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <ArtisanReviews artisanId={id} />

        <p className="border-t border-border pt-8 text-center font-display text-xl italic text-earth">
          Hecho en Perú, directamente de las manos de quienes lo crean.
        </p>
        <p className="text-center">
          <Link to="/catalogo" className="text-sm font-medium text-primary hover:underline">← Volver al catálogo</Link>
        </p>
      </div>
    </div>
  );
}
