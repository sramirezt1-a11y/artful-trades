import { materialsText } from "@/lib/materials";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Minus, Plus, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { SocialLinks, VideoEmbed } from "@/components/ArtisanMedia";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatPEN, useImageUrls } from "@/lib/catalog";
import { useCartActions } from "@/lib/orders";

export const Route = createFileRoute("/producto/$id")({
  head: () => ({
    meta: [
      { title: "Pieza artesanal — AYNI" },
      { name: "description", content: "Pieza hecha a mano en el Perú. Conoce a quien la creó y cómprala en AYNI." },
      { property: "og:title", content: "Pieza artesanal — AYNI" },
      { property: "og:description", content: "Pieza hecha a mano en el Perú, directamente de su artesano." },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { add } = useCartActions();
  const [qty, setQty] = useState(1);
  const [active, setActive] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: async () => {
      const { data: p, error } = await supabase
        .from("products")
        .select(
          "*, category:categories(name), subcategory:subcategories!products_subcategory_id_category_id_fkey(name), origin_district:ubigeo_districts!products_origin_district_fk(name), origin_province:ubigeo_provinces!products_origin_province_fk(name, department:ubigeo_departments(name))",
        )
        .eq("id", id)
        .eq("status", "published")
        .maybeSingle();
      if (error) throw error;
      if (!p) return null;
      const { data: a } = await supabase.from("public_artisans").select("*").eq("artisan_id", p.artisan_id).maybeSingle();
      return { p, a };
    },
  });
  const paths = data?.p ? [data.p.main_image_path, ...data.p.image_paths] : [];
  const imgs = useImageUrls(paths);

  if (isLoading) return <p className="px-4 py-16 text-center text-muted-foreground">Cargando…</p>;
  if (!data) return <p className="px-4 py-16 text-center text-muted-foreground">Este producto no está disponible.</p>;
  const { p, a } = data;
  const origin = p.origin_district
    ? `${p.origin_district.name}, ${p.origin_province?.name}, ${p.origin_province?.department?.name}`
    : null;
  const soldOut = p.stock <= 0;
  const details = [
    ["Categoría", p.category?.name],
    ["Subcategoría", p.subcategory?.name],
    ["Material", materialsText(p)],
    ["Técnica", p.technique],
    ["Talla", p.size],
    ["Dimensiones", p.dimensions],
    ["Peso", p.weight_kg ? `${Number(p.weight_kg)} kg` : null],
    ["Disponibles", soldOut ? "Agotado" : `${p.stock}`],
  ].filter(([, v]) => v) as [string, string][];

  async function addToCart() {
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    try {
      await add.mutateAsync({ productId: p.id, quantity: qty });
      toast.success("Agregado al carrito", {
        action: { label: "Ver carrito", onClick: () => navigate({ to: "/carrito" }) },
      });
    } catch {
      toast.error("No se pudo agregar al carrito");
    }
  }

  const current = paths[active] ? imgs.data?.[paths[active]!] : undefined;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <Link to="/catalogo" className="text-sm text-muted-foreground hover:text-primary">← Catálogo</Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="aspect-square overflow-hidden rounded-3xl bg-muted">
            {current && <img src={current} alt={p.name} className="h-full w-full object-cover" />}
          </div>
          {paths.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {paths.map((path, i) => (
                <button
                  key={path}
                  onClick={() => setActive(i)}
                  aria-label={`Foto ${i + 1}`}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${i === active ? "border-primary" : "border-transparent"}`}
                >
                  {imgs.data?.[path] && <img src={imgs.data[path]} alt="" className="h-full w-full object-cover"  loading="lazy" decoding="async" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-secondary">Hecho en Perú</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-earth">{p.name}</h1>
          <p className="mt-3 font-display text-3xl text-primary">{formatPEN(Number(p.price))}</p>
          {origin && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-primary" /> {origin}</p>
          )}
          {a && (
            <p className="mt-1 text-sm text-muted-foreground">
              por{" "}
              <Link to="/artesanos/$id" params={{ id: a.artisan_id ?? "" }} className="font-medium text-earth hover:text-primary">
                {a.artisan_name}
              </Link>{" "}
              · {a.workshop_name}
            </p>
          )}
          <p className="mt-6 whitespace-pre-line leading-relaxed">{p.description}</p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-border bg-card">
              <Button variant="ghost" size="icon" className="rounded-full" aria-label="Menos" disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus className="h-4 w-4" /></Button>
              <span className="w-8 text-center font-semibold" aria-label="Cantidad">{qty}</span>
              <Button variant="ghost" size="icon" className="rounded-full" aria-label="Más" disabled={qty >= p.stock} onClick={() => setQty(qty + 1)}><Plus className="h-4 w-4" /></Button>
            </div>
            <Button size="lg" className="rounded-full" disabled={soldOut || add.isPending} onClick={addToCart}>
              <ShoppingCart className="mr-2 h-4 w-4" />
              {soldOut ? "Agotado" : "Agregar al carrito"}
            </Button>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-6 text-sm">
            {details.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-medium text-earth">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {a && (
        <section className="mt-16 rounded-3xl bg-accent/50 p-6 md:p-10">
          <h2 className="font-display text-3xl font-semibold text-earth">Conoce al artesano</h2>
          <div className="mt-6 flex flex-col gap-6 md:flex-row">
            <ArtisanAvatar path={a.avatar_path} name={a.artisan_name} className="h-24 w-24 text-3xl" />
            <div className="flex-1 space-y-3">
              <div>
                <p className="font-display text-xl font-semibold text-earth">{a.artisan_name}</p>
                <p className="text-sm text-muted-foreground">
                  {a.workshop_name}
                  {a.district_name && ` · ${a.district_name}, ${a.province_name}, ${a.department_name}`}
                </p>
              </div>
              {(a.story || a.bio) && <p className="line-clamp-5 max-w-3xl whitespace-pre-line text-sm leading-relaxed">{a.story || a.bio}</p>}
              <SocialLinks s={a} />
              <Link to="/artesanos/$id" params={{ id: a.artisan_id ?? "" }} className="inline-block text-sm font-medium text-primary hover:underline">Ver perfil completo →</Link>
            </div>
          </div>
          {a.video_url && <div className="mt-6 max-w-3xl"><VideoEmbed url={a.video_url} /></div>}
        </section>
      )}
    </main>
  );
}
