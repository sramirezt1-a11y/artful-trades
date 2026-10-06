import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const PRODUCT_BUCKET = "product-images";

/** Materials used as catalog filter (not a category). */
export const MATERIALS = [
  "Alpaca",
  "Lana de oveja",
  "Algodón nativo",
  "Arcilla / cerámica",
  "Plata",
  "Cobre",
  "Bronce",
  "Madera",
  "Cuero",
  "Totora",
  "Paja toquilla",
  "Junco",
  "Mate (calabaza)",
  "Piedra de Huamanga",
  "Semillas",
  "Yeso y pasta",
  "Otro",
] as const;

export const formatPEN = (n: number) =>
  `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export type ProductState = "published" | "draft" | "soldout";

export function productState(status: "draft" | "published", stock: number): ProductState {
  if (status === "draft") return "draft";
  return stock <= 0 ? "soldout" : "published";
}

export const stateLabel: Record<ProductState, string> = {
  published: "Publicado",
  draft: "Borrador",
  soldout: "Agotado",
};

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id,name,slug,sort_order,subcategories(id,name,sort_order)")
        .order("sort_order");
      if (error) throw error;
      return data.map((c) => ({ ...c, subcategories: [...c.subcategories].sort((a, b) => a.sort_order - b.sort_order) }));
    },
  });
}

/** Signed URLs (private bucket) for a list of storage paths. */
export function useImageUrls(paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))].sort();
  return useQuery({
    queryKey: ["img-urls", unique],
    enabled: unique.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(PRODUCT_BUCKET).createSignedUrls(unique, 60 * 60);
      if (error) throw error;
      const map: Record<string, string> = {};
      data.forEach((d) => {
        if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
      });
      return map;
    },
  });
}
