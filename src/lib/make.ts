// Legacy test payload; confirmed deliveries use the narrowly authorized artisan fields below.
export type MakeOrderPayload = { pedido_id: string; fecha: string; monto: number; estado: string };

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Esperando pago",
  confirmed: "Pagado",
  paid: "Pagado",
  received: "Recibido",
  preparing: "En preparación",
  ready: "Listo",
  shipped: "Enviado",
  in_transit: "En camino",
  delivered: "Entregado",
  completed: "Completado",
  cancelled: "Cancelado",
};

export function buildMakePayload(order: { id: string; created_at: string; total: number | string; status: string }): MakeOrderPayload {
  return {
    pedido_id: order.id,
    fecha: new Date(order.created_at).toISOString(),
    monto: Math.round(Number(order.total) * 100) / 100,
    estado: ORDER_STATUS_LABEL[order.status] ?? order.status,
  };
}

export const MAKE_MAX_ATTEMPTS = 5;
// Activation and the cutoff are enforced by private database settings.
export type MakeArtisanPayload = { pedido_id: string; evento_id: string; artesano_id: string; fecha: string; estado: string; artesano_nombre: string; artesano_correo: string; comprador_correo?: string };

export function buildMakeArtisanPayload(order: { pedido_id: string; artesano_id: string; fecha: string; estado: string; artesano_nombre: string; artesano_correo: string; comprador_correo?: string }): MakeArtisanPayload {
  return { pedido_id: order.pedido_id, evento_id: `${order.pedido_id}:${order.artesano_id}`, artesano_id: order.artesano_id,
    fecha: new Date(order.fecha).toISOString(), estado: ORDER_STATUS_LABEL[order.estado] ?? order.estado,
    artesano_nombre: order.artesano_nombre, artesano_correo: order.artesano_correo,
    ...(order.comprador_correo ? { comprador_correo: order.comprador_correo } : {}) };
}

export function isNewConfirmedMakeOrder(createdAt: string, paidAt: string | null, status: string, enabledAt: string): boolean {
  return status === "paid" && paidAt !== null && Date.parse(createdAt) >= Date.parse(enabledAt) && Date.parse(paidAt) >= Date.parse(enabledAt);
}

export function reminderEligibility(fecha: string, unmanaged: boolean, hours: 24 | 48, now = Date.now()): boolean {
  return unmanaged && now - new Date(fecha).getTime() >= hours * 60 * 60 * 1000;
}
