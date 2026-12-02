import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { AdminCommercialData } from "@/lib/admin-commerce";

const PAGE_SIZE = 1000;

async function fetchAll<T>(
  loadPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + PAGE_SIZE - 1);
    if (error) throw new Error("No se pudo cargar la información administrativa");
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/** Runs only after the caller has been verified as an administrator. */
export async function getAdminCommercialData(): Promise<AdminCommercialData> {
  const [roles, profiles, orders, products] = await Promise.all([
    fetchAll((from, to) => supabaseAdmin.from("user_roles").select("user_id, role").range(from, to)),
    fetchAll((from, to) => supabaseAdmin.from("profiles").select("id, full_name, email, created_at").range(from, to)),
    fetchAll((from, to) =>
      supabaseAdmin
        .from("orders")
        .select("id, order_number, buyer_id, status, created_at, subtotal, shipping_cost, total, payment_method, card_type, payment_provider, order_items(id, product_id, artisan_id, product_name, unit_price, quantity, fulfillment_method, fulfillment_status)")
        .order("created_at", { ascending: false })
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabaseAdmin
        .from("products")
        .select("id, artisan_id, name, price, stock, status, created_at, category:categories(name)")
        .order("created_at", { ascending: false })
        .range(from, to),
    ),
  ]);

  const buyerIds = new Set(roles.filter((row) => row.role === "buyer").map((row) => row.user_id));
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  return {
    generatedAt: new Date().toISOString(),
    buyers: profiles
      .filter((profile) => buyerIds.has(profile.id))
      .map((profile) => ({
        id: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        createdAt: profile.created_at,
      })),
    orders: orders.map((order) => {
      const buyer = profileById.get(order.buyer_id);
      return {
        id: order.id,
        orderNumber: order.order_number,
        buyerId: order.buyer_id,
        buyerName: buyer?.full_name ?? "Comprador no disponible",
        buyerEmail: buyer?.email ?? "",
        status: order.status,
        createdAt: order.created_at,
        subtotal: Number(order.subtotal),
        shippingCost: Number(order.shipping_cost),
        total: Number(order.total),
        paymentMethod: order.payment_method,
        cardType: order.card_type,
        paymentProvider: order.payment_provider,
        items: order.order_items.map((item) => ({
          id: item.id,
          productId: item.product_id,
          artisanId: item.artisan_id,
          productName: item.product_name,
          unitPrice: Number(item.unit_price),
          quantity: item.quantity,
          fulfillmentMethod: item.fulfillment_method,
          fulfillmentStatus: item.fulfillment_status,
        })),
      };
    }),
    products: products.map((product) => ({
      id: product.id,
      artisanId: product.artisan_id,
      name: product.name,
      category: product.category?.name ?? "Sin categoría",
      price: Number(product.price),
      stock: product.stock,
      status: product.status,
      createdAt: product.created_at,
    })),
  };
}
