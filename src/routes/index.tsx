import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, Clock, Compass, HandHeart, MapPin, Package, Users } from "lucide-react";
import heroImg from "@/assets/hero-telar.jpg";
import { Button } from "@/components/ui/button";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { supabase } from "@/integrations/supabase/client";
import { formatPEN, useCategories, useImageUrls } from "@/lib/catalog";
import { verificationLabel } from "@/lib/artisan";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { collectPublicPages, homeArtisanRefresh, publishedCounts, visibleHomeArtisans } from "@/lib/home-artisans";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AYNI Marketplace — Artesanía peruana con alma" },
      { name: "description", content: "Piezas únicas hechas por artesanos peruanos. Conoce la historia detrás de cada creación y compra directo del taller." },
      { property: "og:title", content: "AYNI Marketplace — Artesanía peruana con alma" },
      { property: "og:description", content: "Piezas únicas hechas por artesanos peruanos, directo del taller a tu hogar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/** Real published products with image (newest first). */
function useHomeProducts() {
  return useQuery({
    queryKey: ["home-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, price, main_image_path, artisan_id, category_id, category:categories(name), origin_district:ubigeo_districts!products_origin_district_fk(name), origin_province:ubigeo_provinces!products_origin_province_fk(name, department:ubigeo_departments(name))")
        .eq("status", "published")
        .not("main_image_path", "is", null)
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return data;
    },
  });
}

function useHomeArtisans() {
  return useQuery({
    queryKey: ["home-artisans"],
    ...homeArtisanRefresh,
    queryFn: () => collectPublicPages((from, to) => supabase
        .from("public_artisans")
        .select("artisan_id, workshop_name, artisan_name, bio, story, avatar_path, verification_status, district_name, province_name, department_name")
        .order("artisan_id")
        .range(from, to)),
  });
}

/** Published product counts per artisan (all products, not just the home sample). */
function usePublishedCounts() {
  return useQuery({
    queryKey: ["home-published-counts"],
    ...homeArtisanRefresh,
    queryFn: async () => {
      const data = await collectPublicPages((from, to) => supabase.from("products")
        .select("artisan_id").eq("status", "published").order("id").range(from, to));
      return publishedCounts(data);
    },
  });
}

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-secondary">{children}</p>
);

function Index() {
  const products = useHomeProducts();
  const artisans = useHomeArtisans();
  const cats = useCategories();
  const all = products.data ?? [];
  const featured = all.slice(0, 4);
  const urls = useImageUrls(all.map((p) => p.main_image_path ?? ""));
  const img = (path?: string | null) => (path ? urls.data?.[path] : undefined);
  const artisanById = new Map((artisans.data ?? []).map((a) => [a.artisan_id, a]));
  const counts = usePublishedCounts();
  const countBy = counts.data ?? {};
  // public_artisans already excludes workshops retired by an admin; show every verified one.
  const shownArtisans = visibleHomeArtisans(artisans.data ?? []);

  return (
    <main className="overflow-hidden">
      {/* HERO */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-2 andean-band" aria-hidden />
        <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-16 md:grid-cols-[1fr_1fr] md:items-center md:pt-20">
          <div>
            <Eyebrow>Reciprocidad · Comunidad · Oficio</Eyebrow>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] text-earth md:text-6xl lg:text-7xl">
              Artesanía peruana <span className="italic text-primary">con historia.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Conecta con artesanos peruanos y descubre piezas hechas a mano, con identidad y origen.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full px-7">
                <Link to="/catalogo">Explorar artesanías <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full border-earth/30 px-7 text-earth">
                <Link to="/registro/artesano">Soy artesano</Link>
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md md:max-w-none">
            <div className="absolute -bottom-6 -left-6 h-full w-full rounded-[2rem] border-2 border-primary/30" aria-hidden />
            <img
              src={heroImg}
              alt="Manos de una tejedora andina trabajando en un telar tradicional"
              width={1200}
              height={1504}
              className="relative aspect-[4/5] w-full rounded-[2rem] object-cover shadow-2xl"
            />
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section id="categorias" className="mx-auto max-w-6xl px-4 py-20">
        <Eyebrow>Siete oficios, un país</Eyebrow>
        <h2 className="mt-2 font-display text-4xl font-semibold text-earth">Explora por categorías</h2>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          {cats.data?.map((c, i) => {
            const sample = all.find((p) => p.category_id === c.id);
            const src = img(sample?.main_image_path);
            const n = all.filter((p) => p.category_id === c.id).length;
            return (
              <Link key={c.id} to="/catalogo" search={{ categoria: c.id }} className={`group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-2xl p-3 transition-shadow hover:shadow-lg ${src ? "bg-earth text-earth-foreground" : "border border-border bg-card text-earth"}`} data-i={i}>
                {src && (
                  <>
                    <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-earth via-earth/30 to-transparent" aria-hidden />
                  </>
                )}
                <div className="relative">
                  <p className="font-display text-base font-semibold leading-tight">{c.name}</p>
                  <p className="text-xs opacity-80">{n === 1 ? "1 pieza" : `${n} piezas`}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* FEATURED */}
      <section className="bg-card py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Piezas destacadas</Eyebrow>
              <h2 className="mt-2 font-display text-4xl font-semibold text-earth">Descubre creaciones hechas por artesanos peruanos.</h2>
            </div>
            <Button asChild variant="ghost" className="text-primary"><Link to="/catalogo">Ver todo el catálogo <ArrowRight /></Link></Button>
          </div>
          {products.isLoading ? (
            <p className="mt-8 text-muted-foreground">Cargando piezas…</p>
          ) : featured.length === 0 ? (
            <p className="mt-8 text-muted-foreground">Pronto verás aquí las primeras piezas publicadas por nuestros artesanos.</p>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((p) => {
                const a = artisanById.get(p.artisan_id);
                return (
                  <article key={p.id} data-testid="featured-card" className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
                    <Link to="/producto/$id" params={{ id: p.id }} className="relative block aspect-square overflow-hidden bg-muted">
                      {img(p.main_image_path) && <img src={img(p.main_image_path)} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                      <span className="absolute left-3 top-3 rounded-full bg-card/90 px-2.5 py-1 text-xs font-medium text-earth">{p.category?.name}</span>
                    </Link>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-display text-lg font-semibold leading-snug text-earth">{p.name}</h3>
                      {a && <p className="mt-1 text-sm text-muted-foreground">{a.workshop_name}</p>}
                      {p.origin_district && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" /> {p.origin_district.name}, {p.origin_province?.department?.name}
                        </p>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-4">
                        <p className="font-semibold text-primary">{formatPEN(Number(p.price))}</p>
                        <Button asChild size="sm" variant="outline" className="rounded-full"><Link to="/producto/$id" params={{ id: p.id }}>Ver producto</Link></Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* BRAND */}
      <section id="sobre" className="mx-auto max-w-6xl px-4 pt-20">
        <div className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:items-center">
          <div>
            <Eyebrow>Qué es AYNI</Eyebrow>
            <h2 className="mt-2 font-display text-4xl font-semibold text-earth md:text-5xl">Más que una compra, un encuentro.</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              AYNI conecta a quienes valoran la artesanía con las personas que la crean, acercando historias, técnicas y tradiciones peruanas a nuevos hogares.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              [Users, "Del artesano a tu hogar", "Compras directo al taller que crea cada pieza."],
              [MapPin, "Origen visible", "Distrito, provincia y departamento de cada creación."],
              [HandHeart, "Comercio justo", "Tu compra apoya directamente el trabajo artesanal."],
              [BadgeCheck, "Identidad peruana", "Técnicas y tradiciones que pasan de generación en generación."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Compass;
              return (
                <div key={t as string} className="rounded-2xl border border-border bg-card p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary"><I className="h-5 w-5" /></span>
                  <p className="mt-3 font-display text-lg font-semibold text-earth">{t as string}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ARTISANS */}
      <section id="artesanos" className="mx-auto max-w-6xl px-4 py-20">
        <Eyebrow>Historias</Eyebrow>
        <h2 className="mt-2 font-display text-4xl font-semibold text-earth">Conoce a quienes crean</h2>
        {shownArtisans.length === 0 ? (
          <p className="mt-6 text-muted-foreground">Muy pronto conocerás aquí a los talleres de AYNI.</p>
        ) : (
          <Carousel opts={{ align: "start" }} className="mt-8">
            <CarouselContent className="-ml-6">
            {shownArtisans.map((a) => (
              <CarouselItem key={a.artisan_id} className="pl-6 md:basis-1/3"><article className="flex h-full flex-col rounded-3xl border border-border bg-card p-6">
                <div className="flex items-center gap-4">
                  <ArtisanAvatar path={a.avatar_path} name={a.artisan_name} />
                  <div>
                    <h3 className="font-display text-xl font-semibold text-earth">{a.workshop_name}</h3>
                    <p className="text-sm text-muted-foreground">{a.artisan_name}</p>
                  </div>
                </div>
                {a.district_name && (
                  <p className="mt-4 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{a.district_name}, {a.province_name}, {a.department_name}</p>
                )}
                {(a.bio || a.story) && <p className="mt-3 line-clamp-3 text-sm text-foreground/80">{a.bio || a.story}</p>}
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><Package className="h-3 w-3" />{countBy[a.artisan_id] ?? 0} publicadas</span>
                  <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${a.verification_status === "verified" ? "bg-secondary/15 text-secondary" : "bg-muted text-muted-foreground"}`}>{a.verification_status === "verified" ? <BadgeCheck className="h-3 w-3" /> : <Clock className="h-3 w-3" />}{verificationLabel[a.verification_status ?? ""] ?? a.verification_status}</span>
                </div>
                <Button asChild variant="outline" className="mt-6 self-start rounded-full">
                  <Link to="/artesanos/$id" params={{ id: a.artisan_id }}>Conocer taller <ArrowRight /></Link>
                </Button>
              </article></CarouselItem>
            ))}
            </CarouselContent>
            {shownArtisans.length > 3 && (
              <div className="mt-6 flex justify-end gap-3">
                <CarouselPrevious className="static translate-y-0" aria-label="Talleres anteriores" />
                <CarouselNext className="static translate-y-0" aria-label="Talleres siguientes" />
              </div>
            )}
          </Carousel>
        )}
      </section>

      {/* HOW */}
      <section id="como-funciona" className="bg-earth py-20 text-earth-foreground">
        <div className="mx-auto max-w-6xl px-4">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] opacity-70">Cómo funciona AYNI</p>
          <h2 className="mt-2 font-display text-4xl font-semibold">Tres pasos, de taller a hogar</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              ["01", "Descubre", "Explora artesanías peruanas por categoría, ubicación, material y técnica."],
              ["02", "Conoce", "Conoce al artesano, su taller y el origen de cada pieza."],
              ["03", "Compra", "Compra desde AYNI y realiza seguimiento de tu pedido."],
            ].map(([n, t, d]) => (
              <li key={n} className="border-t border-earth-foreground/25 pt-6">
                <p className="font-display text-5xl font-semibold text-primary">{n}</p>
                <p className="mt-3 text-sm font-semibold uppercase tracking-[0.2em]">{t}</p>
                <p className="mt-2 opacity-80">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* BANNER */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-border bg-card px-8 py-10 md:flex-row md:items-center md:px-12">
          <div>
            <h2 className="font-display text-3xl font-semibold text-earth md:text-4xl">Compra conociendo su origen.</h2>
            <p className="mt-2 max-w-xl text-muted-foreground">Descubre quién creó cada pieza, dónde nació y qué tradición hay detrás.</p>
          </div>
          <Button asChild size="lg" className="shrink-0 rounded-full px-7">
            <Link to="/catalogo">Explorar artesanías <ArrowRight /></Link>
          </Button>
        </div>
      </section>
    </main>
  );
}

