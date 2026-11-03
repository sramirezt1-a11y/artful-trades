// Payload sent to Make: only these four fields, never personal or payment data.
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
// Real-order sending stays off until the owner confirms Make + Sheets work.
export const MAKE_REAL_ORDERS_ENABLED = false;
