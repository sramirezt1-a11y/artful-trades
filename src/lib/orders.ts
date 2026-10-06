import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const orderStatusLabel: Record<string, string> = {
  pending: "Esperando pago",
  paid: "Pago confirmado",
  received: "Pedido recibido",
  preparing: "En preparación",
  ready: "Listo para envío",
  shipped: "Enviado",
  in_transit: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
  confirmed: "Pago confirmado",
  completed: "Entregado",
};

/** Buyer-facing tracking steps, in order. */
export const TRACKING_STEPS = ["paid", "received", "preparing", "ready", "shipped", "in_transit", "delivered"] as const;

/** Next status an artisan may set (payment confirmation never comes from the artisan). */
export const ARTISAN_NEXT: Record<string, string> = {
  paid: "received",
  received: "preparing",
  preparing: "ready",
  ready: "shipped",
  shipped: "in_transit",
  in_transit: "delivered",
};

/** Later statuses an artisan may jump to (forward only, never back). */
export const artisanNextOptions = (status: string): string[] => {
  const i = TRACKING_STEPS.indexOf(status as (typeof TRACKING_STEPS)[number]);
  return i < 0 ? [] : TRACKING_STEPS.slice(i + 1);
};

export const paymentLabel = (method?: string | null, card?: string | null) =>
  method === "card" ? `Tarjeta de ${card === "debit" ? "débito" : "crédito"}` : method === "yape" ? "Yape" : "Otros métodos";

export function useCart() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["cart", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cart_items")
        .select("id, quantity, product:products(id, name, price, stock, status, main_image_path, material, artisan_id)")
        .order("created_at");
      if (error) throw error;
      return data.filter((c) => c.product);
    },
  });
}

export function useCartActions() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["cart", user?.id] });
  const add = useMutation({
    mutationFn: async ({ productId, quantity }: { productId: string; quantity: number }) => {
      const { data: existing } = await supabase.from("cart_items").select("id, quantity").eq("product_id", productId).maybeSingle();
      const { error } = existing
        ? await supabase.from("cart_items").update({ quantity: Math.min(99, existing.quantity + quantity) }).eq("id", existing.id)
        : await supabase.from("cart_items").insert({ user_id: user!.id, product_id: productId, quantity });
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  const setQty = useMutation({
    mutationFn: async ({ id, quantity }: { id: string; quantity: number }) => {
      const { error } = await supabase.from("cart_items").update({ quantity }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cart_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  return { add, setQty, remove };
}

export const ADDRESS_SELECT =
  "*, district:ubigeo_districts!addresses_district_code_province_code_fkey(name), province:ubigeo_provinces!addresses_province_code_department_code_fkey(name, department:ubigeo_departments(name))";

export function useMyAddresses() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["addresses", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("addresses")
        .select(ADDRESS_SELECT)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useQuote(addressId: string | null | undefined, cartKey: unknown) {
  return useQuery({
    queryKey: ["quote", addressId, cartKey],
    enabled: !!addressId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("quote_cart", { _address_id: addressId! });
      if (error) throw error;
      return data[0] ?? null;
    },
  });
}
