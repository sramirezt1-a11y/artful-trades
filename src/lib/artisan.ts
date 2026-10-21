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

export { orderStatusLabel } from "@/lib/orders";

/** Real order lines for the signed-in artisan (RLS limits rows to their own items). */
export function useMyOrderItems() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-order-items", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("order_items")
        .select(
          "id, order_id, product_name, unit_price, quantity, created_at, fulfillment_method, fulfillment_status, pickup_at, pickup_workshop_name, pickup_location, pickup_address, order:orders(order_number, status, created_at, shipping_cost, delivery_district_code, recipient_name, recipient_phone, ship_address_line, ship_address_number, ship_reference)",
        )
        .eq("artisan_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const codes = [...new Set(data.map((d) => d.order?.delivery_district_code).filter(Boolean))] as string[];
      const locs = new Map<string, string>();
      if (codes.length) {
        const { data: ds } = await supabase
          .from("ubigeo_districts")
          .select("code, name, province:ubigeo_provinces(name, department:ubigeo_departments(name))")
          .in("code", codes);
        ds?.forEach((d) => locs.set(d.code, `${d.name}, ${d.province?.name}, ${d.province?.department?.name}`));
      }
      return data.map((d) => ({
        ...d,
        status: d.fulfillment_status ?? d.order?.status ?? "pending",
        order_number: d.order?.order_number,
        shipping_cost: Number(d.order?.shipping_cost ?? 0),
        order_date: d.order?.created_at ?? d.created_at,
        location: d.order?.delivery_district_code ? (locs.get(d.order.delivery_district_code) ?? null) : null,
      }));
    },
  });
}

export function initials(name?: string | null) {
  return (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "A";
}
