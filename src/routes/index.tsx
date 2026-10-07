import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, Compass, HandHeart, MapPin, Package, ScrollText, ShoppingBag, Store, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { supabase } from "@/integrations/supabase/client";
import { formatPEN, useCategories, useImageUrls } from "@/lib/catalog";
import { verificationLabel } from "@/lib/artisan";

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
    queryFn: async () => {
      const { data, error } = await supabase
        .from("public_artisans")
        .select("artisan_id, workshop_name, artisan_name, bio, story, avatar_path, verification_status, district_name, province_name, department_name");
      if (error) throw error;
      return data;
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
  const countBy = all.reduce<Record<string, number>>((m, p) => ((m[p.artisan_id] = (m[p.artisan_id] ?? 0) + 1), m), {});
  const shownArtisans = (artisans.data ?? []).filter((a) => a.artisan_id && countBy[a.artisan_id]).slice(0, 3);
  const heroMain = featured[0];
  const heroSide = featured[1];

  return (
    <main className="overflow-hidden">
      {/* HERO */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-2 andean-band" aria-hidden />
        <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-16 md:grid-cols-[1.1fr_1fr] md:items-center md:pt-20">
          <div>
            <Eyebrow>Reciprocidad · Comunidad · Oficio</Eyebrow>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] text-earth md:text-6xl lg:text-7xl">
              Artesanía peruana, <span className="italic text-primary">de las manos</span> que la crean a tu hogar.
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground">
              Descubre piezas únicas hechas por artesanos peruanos y conoce la historia detrás de cada creación.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full px-7">
                <Link to="/catalogo">Explorar artesanías <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full border-earth/30 px-7 text-earth">
                <Link to="/registro/artesano">Soy artesano</Link>
              </Button>
            </div>
            <dl className="mt-10 flex gap-8 border-t border-border pt-6 text-sm">
              <div><dt className="text-muted-foreground">Piezas publicadas</dt><dd className="font-display text-2xl font-semibold text-earth">{products.data ? all.length : "—"}</dd></div>
              <div><dt className="text-muted-foreground">Talleres</dt><dd className="font-display text-2xl font-semibold text-earth">{artisans.data ? Object.keys(countBy).length : "—"}</dd></div>
              <div><dt className="text-muted-foreground">Categorías</dt><dd className="font-display text-2xl font-semibold text-earth">{cats.data?.length ?? "—"}</dd></div>
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-md md:max-w-none">
            <div className="absolute -right-6 -top-6 h-40 w-40 rounded-full bg-secondary/20 blur-2xl" aria-hidden />
            <div className="absolute -bottom-8 -left-8 h-48 w-48 rounded-full bg-primary/20 blur-2xl" aria-hidden />
            {heroMain ? (
              <Link to="/producto/$id" params={{ id: heroMain.id }} className="group relative block aspect-[4/5] overflow-hidden rounded-[2rem] bg-muted shadow-2xl ring-1 ring-earth/10">
                {img(heroMain.main_image_path) && <img src={img(heroMain.main_image_path)} alt={heroMain.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
                <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-card/90 p-4 backdrop-blur">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">{heroMain.category?.name}</p>
                  <p className="font-display text-lg font-semibold text-earth">{heroMain.name}</p>
                  <p className="text-sm font-semibold text-primary">{formatPEN(Number(heroMain.price))}</p>
                </div>
              </Link>
            ) : (
              <div className="flex aspect-[4/5] flex-col justify-end rounded-[2rem] bg-earth p-10 text-earth-foreground shadow-2xl">
                <p className="font-display text-7xl font-semibold">ayni</p>
                <p className="mt-4 opacity-90">En quechua: “hoy por ti, mañana por mí”.</p>
              </div>
            )}
            {heroSide && img(heroSide.main_image_path) && (
              <Link to="/producto/$id" params={{ id: heroSide.id }} className="absolute -left-6 top-10 hidden h-36 w-28 overflow-hidden rounded-2xl border-4 border-background shadow-xl sm:block md:-left-12">
                <img src={img(heroSide.main_image_path)} alt={heroSide.name} className="h-full w-full object-cover" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* BUYER / ARTISAN */}
      <section className="mx-auto grid max-w-6xl gap-5 px-4 md:grid-cols-2">
        <div className="rounded-3xl bg-primary p-8 text-primary-foreground md:p-10">
          <ShoppingBag className="h-8 w-8 opacity-90" />
          <h2 className="mt-4 font-display text-3xl font-semibold">Quiero comprar</h2>
          <p className="mt-2 max-w-sm opacity-90">Explora artesanías peruanas y apoya directamente a los artesanos.</p>
          <Button asChild variant="secondary" className="mt-6 rounded-full bg-background text-earth hover:bg-background/90">
            <Link to="/catalogo">Explorar artesanías <ArrowRight /></Link>
          </Button>
        </div>
        <div className="rounded-3xl bg-secondary p-8 text-secondary-foreground md:p-10">
          <Store className="h-8 w-8 opacity-90" />
          <h2 className="mt-4 font-display text-3xl font-semibold">Soy artesano</h2>
          <p className="mt-2 max-w-sm opacity-90">Publica tus productos y conecta con nuevos compradores.</p>
          <Button asChild className="mt-6 rounded-full bg-background text-earth hover:bg-background/90">
            <Link to="/registro/artesano">Quiero vender <ArrowRight /></Link>
          </Button>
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
              <Link key={c.id} to="/catalogo" search={{ categoria: c.id }} className="group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-2xl bg-earth p-3 text-earth-foreground">
                {src ? (
                  <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-110" />
                ) : (
                  <div className={`absolute inset-0 andean-pattern ${i % 2 ? "opacity-40" : "opacity-25"}`} aria-hidden />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-earth via-earth/30 to-transparent" aria-hidden />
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
              <h2 className="mt-2 font-display text-4xl font-semibold text-earth">Artesanías únicas hechas por manos peruanas.</h2>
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

      {/* ARTISANS */}
      <section id="artesanos" className="mx-auto max-w-6xl px-4 py-20">
        <Eyebrow>Historias</Eyebrow>
        <h2 className="mt-2 font-display text-4xl font-semibold text-earth">Conoce a quienes crean</h2>
        {shownArtisans.length === 0 ? (
          <p className="mt-6 text-muted-foreground">Muy pronto conocerás aquí a los talleres de AYNI.</p>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {shownArtisans.map((a) => (
              <article key={a.artisan_id} className="flex flex-col rounded-3xl border border-border bg-card p-6">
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
                  <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><Package className="h-3 w-3" />{countBy[a.artisan_id!]} publicadas</span>
                  <span className="flex items-center gap-1 rounded-full bg-secondary/15 px-2.5 py-1 text-secondary"><BadgeCheck className="h-3 w-3" />{verificationLabel[a.verification_status ?? ""] ?? a.verification_status}</span>
                </div>
                <Button asChild variant="outline" className="mt-6 self-start rounded-full">
                  <Link to="/artesanos/$id" params={{ id: a.artisan_id! }}>Conocer taller <ArrowRight /></Link>
                </Button>
              </article>
            ))}
          </div>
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

      {/* VALUES */}
      <section id="sobre" className="mx-auto max-w-6xl px-4 py-20">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [MapPinIcon, "Hecho en Perú", "Cada pieza nace en un taller peruano."],
            [BadgeCheck, "Artesanos verificados", "Revisamos cada taller que vende en AYNI."],
            [HandHeart, "Compra con propósito", "Tu compra apoya directamente al artesano."],
            [ScrollText, "Conoce el origen", "Distrito, provincia y departamento de cada pieza."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Compass;
            return (
              <div key={t as string} className="rounded-2xl border border-border p-6">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><I className="h-6 w-6" /></span>
                <p className="mt-4 font-display text-lg font-semibold text-earth">{t as string}</p>
                <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* BANNER */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-primary px-8 py-16 text-center text-primary-foreground md:px-16">
          <div className="absolute inset-0 andean-pattern opacity-15" aria-hidden />
          <div className="relative">
            <Users className="mx-auto h-8 w-8 opacity-80" />
            <h2 className="mt-4 font-display text-4xl font-semibold md:text-5xl">Más que productos, historias.</h2>
            <p className="mx-auto mt-4 max-w-xl opacity-90">Cada pieza representa el trabajo, conocimiento y tradición de un artesano peruano.</p>
            <Button asChild size="lg" className="mt-8 rounded-full bg-background px-8 text-earth hover:bg-background/90">
              <Link to="/catalogo">Explorar catálogo <ArrowRight /></Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}

const MapPinIcon = MapPin;
