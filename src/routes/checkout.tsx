import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Lock, Plus, Smartphone, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AddressForm, emptyAddress, type AddressPayload } from "@/components/AddressForm";
import { OrderTotals } from "@/components/OrderTotals";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatPEN, useImageUrls } from "@/lib/catalog";
import { CardFields, YapeFields, type PaymentFieldsHandle } from "@/components/MercadoPagoFields";
import { useCart, useMyAddresses, useQuote } from "@/lib/orders";
import { getPaymentConfig, payOrder } from "@/lib/payments.functions";

export const Route = createFileRoute("/checkout")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Finalizar compra — AYNI" },
      { name: "description", content: "Elige tu dirección de envío y tu método de pago en AYNI." },
      { property: "og:title", content: "Finalizar compra — AYNI" },
      { property: "og:description", content: "Elige tu dirección de envío y tu método de pago en AYNI." },
    ],
  }),
  component: () => (
    <ProtectedRoute role="buyer">
      <Checkout />
    </ProtectedRoute>
  ),
});

type Snapshot = {
  items: { id: string; name: string; qty: number; price: number; img: string }[];
  subtotal: number;
  shipping: number;
  total: number;
  eta: string | null;
};

function Checkout() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const pay = useServerFn(payOrder);
  const config = useQuery({ queryKey: ["mp-config"], queryFn: () => getPaymentConfig(), staleTime: Infinity });
  const { data: items = [], isLoading } = useCart();
  const { data: addresses = [] } = useMyAddresses();
  const [addressId, setAddressId] = useState<string | null>(null);
  const [method, setMethod] = useState<"credit" | "debit" | "yape">("credit");
  const [adding, setAdding] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [demoDone, setDemoDone] = useState<{ method: string; installments: number } | null>(null);
  const fields = useRef<PaymentFieldsHandle>(null);

  useEffect(() => {
    if (!addressId && addresses.length) setAddressId((addresses.find((a) => a.is_default) ?? addresses[0])!.id);
  }, [addresses, addressId]);

  const cartKey = items.map((i) => `${i.id}:${i.quantity}`).join(",");
  const quote = useQuote(orderId ? null : addressId, cartKey);
  const imgs = useImageUrls(items.map((i) => i.product!.main_image_path));
  const addr = addresses.find((a) => a.id === addressId);
  const ready = !!config.data?.ready;

  const live: Snapshot | null = quote.data
    ? {
        items: items.map((i) => ({ id: i.id, name: i.product!.name, qty: i.quantity, price: Number(i.product!.price), img: imgs.data?.[i.product!.main_image_path] ?? "" })),
        subtotal: Number(quote.data.subtotal),
        shipping: Number(quote.data.shipping),
        total: Number(quote.data.total),
        eta: quote.data.eta,
      }
    : null;
  const view = snap ?? live;
  const viewItems = view?.items ?? items.map((i) => ({ id: i.id, name: i.product!.name, qty: i.quantity, price: Number(i.product!.price), img: imgs.data?.[i.product!.main_image_path] ?? "" }));

  if (isLoading) return <p className="px-4 py-16 text-center text-muted-foreground">Cargando…</p>;
  if (!items.length && !snap)
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-muted-foreground">Tu carrito está vacío.</p>
        <Button asChild className="mt-4"><Link to="/catalogo">Ir al catálogo</Link></Button>
      </div>
    );

  async function saveAddress(payload: AddressPayload): Promise<void> {
    setSavingAddr(true);
    const { data, error } = await supabase.from("addresses").insert({ ...payload, user_id: user!.id }).select("id").single();
    setSavingAddr(false);
    if (error) {
      toast.error("No se pudo guardar la dirección");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["addresses", user?.id] });
    setAddressId(data.id);
    setAdding(false);
  }

  async function confirmAndPay() {
    setPayError(null);
    setPlacing(true);
    try {
      const t = await fields.current!.tokenize();
      if (!ready) {
        // Demo mode: nothing is sent, no order is created and nothing is marked as paid.
        setDemoDone({ method, installments: t.installments });
        return;
      }
      let id = orderId;
      if (!id) {
        // Internal "pending payment" order: needed by the gateway, never shown as a tracked order here.
        const { data, error } = await supabase.rpc("create_order", {
          _address_id: addressId!,
          _payment_method: method === "yape" ? "yape" : "card",
          ...(method !== "yape" ? { _card_type: method } : {}),
        });
        if (error) throw new Error(error.message);
        id = data;
        setSnap(live);
        setOrderId(id);
        qc.invalidateQueries({ queryKey: ["cart", user?.id] });
      }
      const { cardType: _c, ...payload } = t;
      const res = await pay({ data: { orderId: id!, ...payload } });
      if (res.status === "approved") {
        navigate({ to: "/compra-confirmada/$id", params: { id: id! }, replace: true });
        return;
      }
      setPayError(
        res.status === "in_process"
          ? "Tu pago está en revisión. Te avisaremos en Mis pedidos cuando Mercado Pago lo confirme."
          : "El pago no fue aprobado. Revisa los datos o prueba con otro medio de pago.",
      );
    } catch (e) {
      setPayError(e instanceof Error ? e.message : "No se pudo procesar el pago");
    } finally {
      setPlacing(false);
    }
  }

  const methods = [
    { k: "credit", label: "Tarjeta de crédito", hint: "Paga en cuotas", Icon: CreditCard },
    { k: "debit", label: "Tarjeta de débito", hint: "Pago en una sola vez", Icon: Wallet },
    { k: "yape", label: "Yape", hint: "Con tu celular", Icon: Smartphone },
  ] as const;
  const box = "rounded-2xl border border-border bg-card p-6";

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-4xl font-semibold text-earth">Finalizar compra</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className={box}>
            <h2 className="font-display text-2xl font-semibold text-earth">1. Tus productos</h2>
            <ul className="mt-4 divide-y divide-border">
              {viewItems.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                    {i.img && <img src={i.img} alt={i.name} className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-earth">{i.name}</p>
                    <p className="text-sm text-muted-foreground">Cantidad: {i.qty} · {formatPEN(i.price)} c/u</p>
                  </div>
                  <p className="font-semibold text-earth">{formatPEN(i.price * i.qty)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className={box}>
            <h2 className="font-display text-2xl font-semibold text-earth">2. Envío</h2>
            <div className="mt-4 space-y-3">
              {addresses.map((a) => (
                <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${a.id === addressId ? "border-primary bg-primary/5" : "border-border"} ${orderId ? "pointer-events-none opacity-60" : ""}`}>
                  <input type="radio" name="address" className="mt-1 accent-[var(--primary)]" checked={a.id === addressId} disabled={!!orderId} onChange={() => setAddressId(a.id)} />
                  <span className="text-sm">
                    <span className="font-semibold text-earth">{a.label || "Dirección"}</span>
                    {a.is_default && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">Principal</span>}
                    <span className="block">{a.address_line}{a.address_number ? ` ${a.address_number}` : ""}</span>
                    <span className="block text-muted-foreground">{a.district?.name}, {a.province?.name}, {a.province?.department?.name}</span>
                    {a.reference && <span className="block text-xs text-muted-foreground">Ref.: {a.reference}</span>}
                  </span>
                </label>
              ))}
              {!orderId && <Button variant="outline" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" /> Agregar nueva dirección</Button>}
            </div>
            {addr && view && (
              <p className="mt-4 text-sm">
                Costo de envío: <span className="font-semibold text-earth">{formatPEN(view.shipping)}</span>
                {view.eta && <span className="text-muted-foreground"> · llega en {view.eta}</span>}
              </p>
            )}
          </section>

          <section className={box}>
            <h2 className="font-display text-2xl font-semibold text-earth">3. Método de pago</h2>
            <p className="mt-1 text-sm text-muted-foreground">¿Cómo quieres pagar? Elige una opción.</p>
            <div role="radiogroup" className="mt-4 grid gap-3 sm:grid-cols-3">
              {methods.map(({ k, label, hint, Icon }) => (
                <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition-colors sm:flex-col sm:items-start sm:gap-2 ${method === k ? "border-primary bg-primary/10 shadow-sm" : "border-border hover:border-primary/40"}`}>
                  <input type="radio" name="method" className="sr-only" checked={method === k} disabled={placing} onChange={() => { setMethod(k); setPayError(null); }} />
                  <Icon className={`h-6 w-6 shrink-0 ${method === k ? "text-primary" : "text-muted-foreground"}`} />
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${method === k ? "text-primary" : "text-earth"}`}>{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-5">
              {method !== "yape" ? (
                <CardFields ref={fields} kind={method} publicKey={config.data?.publicKey ?? null} amount={view?.total ?? 0} />
              ) : (
                <YapeFields ref={fields} publicKey={config.data?.publicKey ?? null} />
              )}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Tus datos los procesa Mercado Pago. AYNI no guarda tu tarjeta, CVV ni códigos de Yape.
            </p>
            {!config.isLoading && !ready && (
              <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                El pago real aún no está activado en AYNI. Puedes probar el formulario en modo demostración: no se cobra, no se crea ningún pedido y no se guarda ningún dato.
              </p>
            )}
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-6">
          <h2 className="font-display text-xl font-semibold text-earth">Total a pagar</h2>
          <OrderTotals subtotal={view?.subtotal ?? viewItems.reduce((s, i) => s + i.price * i.qty, 0)} shipping={view ? view.shipping : null} />
          {payError && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{payError}</p>}
          <Button size="lg" className="w-full" disabled={placing || !view || !addressId || config.isLoading} onClick={confirmAndPay}>
            {placing ? "Procesando pago…" : `${ready ? "Confirmar y pagar" : "Probar pago (demo)"} ${view ? formatPEN(view.total) : ""}`}
          </Button>
        </aside>
      </div>

      <Dialog open={!!demoDone} onOpenChange={(o) => !o && setDemoDone(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-display text-2xl">Prueba completada</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Los datos de {demoDone?.method === "yape" ? "Yape" : demoDone?.method === "debit" ? "la tarjeta de débito" : `la tarjeta de crédito (${demoDone?.installments} ${demoDone?.installments === 1 ? "cuota" : "cuotas"})`} tienen un formato válido.
            Esto fue una demostración: no se realizó ningún cobro, no se creó ningún pedido y no se guardó ningún dato. Tu carrito sigue igual.
          </p>
          <p className="text-sm">Total que se cobraría: <b>{view ? formatPEN(view.total) : ""}</b></p>
          <Button onClick={() => setDemoDone(null)}>Entendido</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle className="font-display text-2xl">Nueva dirección</DialogTitle></DialogHeader>
          <AddressForm initial={emptyAddress} saving={savingAddr} onSubmit={saveAddress} onCancel={() => setAdding(false)} />
        </DialogContent>
      </Dialog>
    </main>
  );
}
