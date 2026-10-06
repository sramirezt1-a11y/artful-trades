import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export function useMyWorkshop() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["workshop", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("artisan_workshops")
        .select(
          "*, province:ubigeo_provinces!workshop_province_fk(name, department:ubigeo_departments(name)), district:ubigeo_districts!workshop_district_fk(name)",
        )
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useMyProducts() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-products", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, category:categories(name), subcategory:subcategories!products_subcategory_id_category_id_fkey(name)")
        .eq("artisan_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export const verificationLabel: Record<string, string> = {
  pending: "Pendiente de verificación",
  verified: "Verificado",
  rejected: "Rechazado",
};

export function locationText(w: {
  district?: { name: string } | null;
  province?: { name: string; department?: { name: string } | null } | null;
} | null | undefined) {
  if (!w?.district) return null;
  return `${w.district.name}, ${w.province?.name}, ${w.province?.department?.name}`;
}
