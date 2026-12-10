import { materialsText } from "@/lib/materials";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, ChevronDown, Heart, MapPin, PackageSearch, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/auth-fields";
import { PanelEmpty } from "@/components/PanelEmpty";
import { selectCls, UbigeoSelects } from "@/components/UbigeoSelects";
import { CatalogCartButton } from "@/components/CatalogCartButton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { availableFirst, formatPEN, MATERIAL_GROUPS, productState, useCategories, useImageUrls } from "@/lib/catalog";

export const Route = createFileRoute("/catalogo")({
  head: () => ({
    meta: [
      { title: "Catálogo — Artesanía hecha en Perú | AYNI" },
      {
        name: "description",
        content: "Descubre piezas artesanales hechas en Perú. Filtra por ubicación del artesano, material, técnica y precio.",
      },
      { property: "og:title", content: "Catálogo — Artesanía hecha en Perú | AYNI" },
      { property: "og:description", content: "Piezas artesanales hechas en Perú, directo de los talleres." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { categoria?: number | undefined; q?: string | undefined; siguiendo?: boolean | undefined } => ({
    categoria: Number(s["categoria"]) > 0 ? Number(s["categoria"]) : undefined,
    q: typeof s["q"] === "string" && s["q"].trim() ? s["q"].trim().slice(0, 80) : undefined,
    siguiendo: s["siguiendo"] === true || s["siguiendo"] === "true" || s["siguiendo"] === 1 ? true : undefined,
  }),
  component: Catalogo,
});

type Filters = {
  department_code: string;
  province_code: string;
  district_code: string;
  material: string;
  category_id: string;
  subcategory_id: string;
  technique: string;
  min: string;
  max: string;
};
const empty: Filters = {
  department_code: "",
  province_code: "",
  district_code: "",
  material: "",
  category_id: "",
  subcategory_id: "",
  technique: "",
  min: "",
  max: "",
};

function Catalogo() {
  const search = Route.useSearch();
  const { user, roles } = useAuth();
  const isBuyer = !!user && roles.includes("buyer");
  const onlyFollowed = isBuyer && search.siguiendo === true;
  const followed = useQuery({
    queryKey: ["followed-artisans", user?.id],
    enabled: isBuyer,
    queryFn: async () => {
      const { data, error } = await supabase.from("artisan_follows").select("artisan_id").eq("buyer_id", user!.id);
      if (error) throw error;
      return data.map((r) => r.artisan_id);
    },
  });
  const followedIds = onlyFollowed ? followed.data : undefined;
  const [f, setF] = useState<Filters>({ ...empty, category_id: search.categoria ? String(search.categoria) : "" });
  const [text, setText] = useState(search.q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    setF((p) => ({ ...p, category_id: search.categoria ? String(search.categoria) : "", subcategory_id: "" }));
  }, [search.categoria]);
  useEffect(() => setText(search.q ?? ""), [search.q]);
  const cats = useCategories();
  const subs = cats.data?.find((c) => String(c.id) === f.category_id)?.subcategories ?? [];

  const { data: rows, isLoading: rowsLoading } = useQuery({
    queryKey: ["catalog", f, followedIds ?? null],
    enabled: !onlyFollowed || followed.isSuccess,
    queryFn: async () => {
      if (followedIds && followedIds.length === 0) return [];
      let artisanQ = supabase
        .from("public_artisans")
        .select("artisan_id, workshop_name, artisan_name, verification_status, district_name, province_name, department_name");
      const { data: artisans, error: aErr } = await artisanQ;
      if (aErr) throw aErr;
      const byId = new Map(artisans.map((a) => [a.artisan_id, a]));

      // Dos lecturas (disponibles y agotados) para que el límite nunca deje fuera piezas con stock.
      const read = async (available: boolean) => {
      let q = supabase
        .from("products")
        .select("id, name, price, stock, status, material, materials, technique, main_image_path, artisan_id, origin_district:ubigeo_districts!products_origin_district_fk(name), origin_province:ubigeo_provinces!products_origin_province_fk(name, department:ubigeo_departments(name)), category:categories(name), subcategory:subcategories!products_subcategory_id_category_id_fkey(name)")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(60);
      q = available ? q.gt("stock", 0) : q.lte("stock", 0);
      if (followedIds) q = q.in("artisan_id", followedIds);
      if (f.district_code) q = q.eq("origin_district_code", f.district_code);
      else if (f.province_code) q = q.eq("origin_province_code", f.province_code);
      else if (f.department_code) q = q.eq("origin_department_code", f.department_code);
      if (f.material) q = q.contains("materials", [f.material]);
      if (f.category_id) q = q.eq("category_id", Number(f.category_id));
      if (f.subcategory_id) q = q.eq("subcategory_id", Number(f.subcategory_id));
      if (f.technique.trim()) q = q.ilike("technique", `%${f.technique.trim().replace(/[%_]/g, "")}%`);
      if (f.min && Number(f.min) > 0) q = q.gte("price", Number(f.min));
      if (f.max && Number(f.max) > 0) q = q.lte("price", Number(f.max));
      const { data: products, error } = await q;
      if (error) throw error;
      return products;
      };
      const [inStock, soldOut] = await Promise.all([read(true), read(false)]);
      return availableFirst([...inStock, ...soldOut]).slice(0, 60).map((p) => ({ ...p, artisan: byId.get(p.artisan_id) }));
    },
  });
  const isLoading = rowsLoading || (onlyFollowed && followed.isLoading);
  const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const needle = norm(text.trim());
  const data = !needle
    ? rows
    : rows?.filter((p) =>
        norm(
          [p.name, p.artisan?.workshop_name, p.artisan?.artisan_name, p.origin_district?.name, p.origin_province?.name, p.origin_province?.department?.name]
            .filter(Boolean)
            .join(" "),
        ).includes(needle),
      );
  const urls = useImageUrls((data ?? []).map((p) => p.main_image_path));

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-secondary">Hecho en Perú</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-earth md:text-5xl">Catálogo</h1>
      <p className="mt-2 text-muted-foreground">Piezas únicas, directo de los talleres artesanales del Perú.</p>

      {isBuyer && (
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Vista del catálogo">
          <Button asChild variant={onlyFollowed ? "outline" : "default"} className="h-11 rounded-full">
            <Link to="/catalogo" search={(prev) => ({ ...prev, siguiendo: undefined })} aria-current={onlyFollowed ? undefined : "page"}>Todos</Link>
          </Button>
          <Button asChild variant={onlyFollowed ? "default" : "outline"} className="h-11 rounded-full">
            <Link to="/catalogo" search={(prev) => ({ ...prev, siguiendo: true })} aria-current={onlyFollowed ? "page" : undefined}>
              <Heart className={`h-4 w-4 ${onlyFollowed ? "fill-current" : ""}`} />Artesanos que sigo
            </Link>
          </Button>
        </div>
      )}

      <div className={`${isBuyer ? "mt-6" : "mt-8"} grid gap-8 md:grid-cols-[260px_1fr]`}>
        <aside className="space-y-4 rounded-2xl border border-border bg-card p-5 md:self-start">
          <p className="hidden font-display text-xl font-semibold text-earth md:block">Filtros</p>
          <Field id="f-q" label="Buscar">
            <Input id="f-q" value={text} placeholder="Producto, artesano o lugar" onChange={(e) => setText(e.target.value)} />
          </Field>
          <Button
            variant="outline"
            className="h-11 w-full justify-between gap-2 md:hidden"
            aria-expanded={filtersOpen}
            aria-controls="catalog-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <span className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" />Filtrar y buscar</span>
            <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
          </Button>
          <div id="catalog-filters" className={`${filtersOpen ? "block" : "hidden"} space-y-4 md:block`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Lugar de origen</p>
          <UbigeoSelects value={f} required={false} allLabel="Todos" onChange={(u) => setF((p) => ({ ...p, ...u }))} />
          <Field id="f-category" label="Categoría">
            <select
              id="f-category"
              className={selectCls}
              value={f.category_id}
              onChange={(e) => setF((p) => ({ ...p, category_id: e.target.value, subcategory_id: "" }))}
            >
              <option value="">Todas</option>
              {cats.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="f-sub" label="Subcategoría">
            <select
              id="f-sub"
              className={selectCls}
              value={f.subcategory_id}
              disabled={!f.category_id}
              onChange={(e) => setF((p) => ({ ...p, subcategory_id: e.target.value }))}
            >
              <option value="">Todas</option>
              {subs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="f-material" label="Material">
            <select id="f-material" className={selectCls} value={f.material} onChange={(e) => setF((p) => ({ ...p, material: e.target.value }))}>
              <option value="">Todos</option>
              {MATERIAL_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field id="f-tech" label="Técnica">
            <Input id="f-tech" value={f.technique} placeholder="Ej. telar" onChange={(e) => setF((p) => ({ ...p, technique: e.target.value }))} />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium">Precio (S/)</p>
            <div className="flex gap-2">
              <Input aria-label="Precio mínimo" inputMode="numeric" placeholder="Mín" value={f.min} onChange={(e) => setF((p) => ({ ...p, min: e.target.value.replace(/[^\d.]/g, "") }))} />
              <Input aria-label="Precio máximo" inputMode="numeric" placeholder="Máx" value={f.max} onChange={(e) => setF((p) => ({ ...p, max: e.target.value.replace(/[^\d.]/g, "") }))} />
            </div>
          </div>
          <Button variant="outline" className="w-full" onClick={() => { setF(empty); setText(""); }}>
            Limpiar filtros
          </Button>
          </div>
        </aside>

        <section>
          {isLoading ? (
            <p className="text-muted-foreground">Cargando…</p>
          ) : !data?.length ? (
            <PanelEmpty
              icon={PackageSearch}
              message={onlyFollowed && followed.data?.length === 0 ? "Aún no sigues a ningún taller." : onlyFollowed ? "Los talleres que sigues no tienen productos con estos filtros." : "Aún no hay productos con estos filtros."}
              hint={onlyFollowed && followed.data?.length === 0 ? "Entra al perfil de un taller y pulsa «Seguir» para ver aquí sus piezas." : "Los artesanos de AYNI están preparando sus piezas. Vuelve pronto."}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((p) => {
                const soldout = productState(p.status, p.stock) === "soldout";
                return (
                  <article key={p.id} className="overflow-hidden rounded-2xl border border-border bg-card" data-testid="catalog-card">
                    <Link to="/producto/$id" params={{ id: p.id }} className="relative block aspect-square bg-muted">
                      {urls.data?.[p.main_image_path] && (
                        <img src={urls.data[p.main_image_path]} alt={p.name} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                      )}
                      <Badge className="absolute left-3 top-3 bg-earth text-earth-foreground hover:bg-earth">Hecho en Perú</Badge>
                      {soldout && <Badge className="absolute right-3 top-3 bg-primary text-primary-foreground hover:bg-primary">Agotado</Badge>}
                    </Link>
                    <div className="p-4">
                      <p className="text-xs text-muted-foreground">
                        {p.category?.name} · {p.subcategory?.name}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold text-earth"><Link to="/producto/$id" params={{ id: p.id }} className="hover:text-primary">{p.name}</Link></h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {materialsText(p)}
                        {p.technique ? ` · ${p.technique}` : ""}
                      </p>
                      <p className="mt-2 font-semibold text-primary">{formatPEN(Number(p.price))}</p>
                      {p.origin_district && (
                        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {p.origin_district.name}, {p.origin_province?.name}, {p.origin_province?.department?.name}
                        </p>
                      )}
                      {p.artisan && (
                        <Link to="/artesanos/$id" params={{ id: p.artisan.artisan_id ?? "" }} className="mt-1 block text-xs text-muted-foreground hover:text-primary hover:underline">
                          {p.artisan.workshop_name}
                          {p.artisan.verification_status === "verified" && <span className="mt-1 flex items-center gap-1 text-secondary"><BadgeCheck className="h-3 w-3" />Taller verificado</span>}
                        </Link>
                      )}
                      <CatalogCartButton productId={p.id} stock={p.stock} />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
