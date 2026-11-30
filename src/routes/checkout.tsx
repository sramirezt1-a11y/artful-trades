import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CreditCard, Lock, Plus, Smartphone, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AddressForm, emptyAddress, type AddressPayload } from "@/components/AddressForm";
import { CheckoutFulfillment, usePickupWorkshops } from "@/components/CheckoutFulfillment";
import { validPickup, type FulfillmentChoice } from "@/lib/pickup";
import { OrderTotals } from "@/components/OrderTotals";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatPEN, useImageUrls } from "@/lib/catalog";
import { DemoPaymentFields, type DemoPaymentHandle } from "@/components/DemoPaymentFields";
import { CardFields, YapeFields, type PaymentFieldsHandle } from "@/components/MercadoPagoFields";
import { useCart, useMyAddresses } from "@/lib/orders";
import { getPaymentConfig, payOrder, payOrderDemo } from "@/lib/payments.functions";

export const Route = createFileRoute("/checkout")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Finalizar compra — AYNI" },
      { name: "description", content: "Elige tu dirección de envío y tu método de pago en AYNI." },
      { property: "og:title", content: "Finalizar compra — AYNI" },
      { property: "og:description", content: "Elige tu dirección de envío y tu método de pago en AYNI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const payDemo = useServerFn(payOrderDemo);
  const config = useQuery({ queryKey: ["mp-config"], queryFn: () => getPaymentConfig(), staleTime: 0, refetchOnMount: "always" });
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
  const fields = useRef<PaymentFieldsHandle>(null);
  const demoFields = useRef<DemoPaymentHandle>(null);
  const [demoValid, setDemoValid] = useState(false);
  const [successId, setSuccessId] = useState<string | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    if (!addressId && addresses.length) setAddressId((addresses.find((a) => a.is_default) ?? addresses[0])!.id);
  }, [addresses, addressId]);

  const [selections, setSelections] = useState<FulfillmentChoice[]>([]);
  const artisanIds = [...new Set(items.flatMap((i) => i.product ? [i.product.artisan_id] : []))].sort();
  const workshops = usePickupWorkshops(artisanIds);
  const choices = artisanIds.map((artisan_id) => selections.find((c) => c.artisan_id === artisan_id) ?? { artisan_id, method: "delivery" as const, pickup_at: null });
  const needsAddress = choices.some((c) => c.method === "delivery");
  const selectionsReady = choices.length > 0 && choices.every((c) => {
    if (c.method === "delivery") return !!addressId;
    const w = workshops.data?.find((w) => w.artisan_id === c.artisan_id);
    return !!w && !!c.pickup_at && validPickup({ pickup_enabled: !!w.pickup_enabled, pickup_days: w.pickup_days ?? [], pickup_open: w.pickup_open ?? "", pickup_close: w.pickup_close ?? "", pickup_preparation_hours: Number(w.pickup_preparation_hours ?? 0) }, c.pickup_at);
  });
  const cartKey = items.map((i) => `${i.id}:${i.quantity}`).join(",");
  const quote = useQuery({ queryKey: ["quote-fulfillment", addressId, cartKey, choices], enabled: !orderId && selectionsReady, queryFn: async () => {
    const { data, error } = await supabase.rpc("quote_cart_fulfillment", { _address_id: addressId ?? "00000000-0000-0000-0000-000000000000", _choices: choices });
    if (error) throw error;
    return data[0] ?? null;
  } });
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

  if (successId)
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
        <h1 className="mt-4 font-display text-3xl font-semibold text-earth">¡Compra exitosa!</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pago simulado exitoso, sin cobro real.</p>
        <Button asChild size="lg" className="mt-6"><Link to="/mi-cuenta/pedidos/$id" params={{ id: successId }}>Seguir mi pedido</Link></Button>
      </main>
    );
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
    if (submitting.current) return;
    setPayError(null);
    if (!ready && !config.data?.demoEnabled) {
      setPayError("El pago simulado no está disponible en esta dirección. Abre AYNI para confirmar sin cobro real.");
      return;
    }
    if (config.data?.demoEnabled && !ready) {
      const err = demoFields.current ? demoFields.current.validate() : "Completa el pago simulado";
      if (err) { setPayError(err); return; }
    }
    setPlacing(true);
    submitting.current = true;
    try {
      if (!orderId) {
        // Re-read the real cart so the page never charges a cart that changed in another tab.
        await qc.refetchQueries({ queryKey: ["cart", user?.id] });
        const fresh = qc.getQueryData<unknown[]>(["cart", user?.id]);
        if (Array.isArray(fresh) && fresh.length === 0) return;
      }
      const t = ready ? await fields.current?.tokenize() : null;
      if (ready && !t) throw new Error("El formulario de pago aún no está listo.");
      let id = orderId;
      if (!id) {
        // Internal "pending payment" order: needed by the gateway, never shown as a tracked order here.
        const { data, error } = await supabase.rpc("create_order_fulfillment", {
          _address_id: addressId ?? "00000000-0000-0000-0000-000000000000",
          _choices: choices,
          _card_type: method === "yape" ? "" : method,
          _payment_method: method === "yape" ? "yape" : "card",

        });
        if (error) throw new Error(error.message);
        id = data;
        setSnap(live);
        setOrderId(id);
        qc.invalidateQueries({ queryKey: ["cart", user?.id] });
      }
      if (!ready) {
        // Fictitious payment details stay local; server checks the host and order owner.
        await payDemo({ data: { orderId: id! } });
        qc.invalidateQueries({ queryKey: ["buyer-orders"] });
        qc.invalidateQueries({ queryKey: ["cart", user?.id] });
        toast.success("Pago simulado exitoso");
        qc.invalidateQueries({ queryKey: ["buyer-order", id] });
        setSuccessId(id!);
        return;
      }
      if (!t) throw new Error("No se recibieron los datos del pago.");
      const { cardType: _c, ...payload } = t;
      const res = await pay({ data: { orderId: id!, ...payload } });
      if (res.status === "approved") {
        qc.invalidateQueries({ queryKey: ["cart", user?.id] });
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
      submitting.current = false;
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
                    {i.img && <img src={i.img} alt={i.name} className="h-full w-full object-cover"  loading="lazy" decoding="async" />}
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
            <CheckoutFulfillment workshops={workshops.data ?? []} choices={choices} disabled={!!orderId || placing} onChange={(c) => setSelections((prev) => [...prev.filter((p) => p.artisan_id !== c.artisan_id), c])} />
            {workshops.isLoading && <p className="text-sm text-muted-foreground">Cargando talleres…</p>}
            {workshops.isError && <p className="text-sm text-destructive">No se pudieron cargar los talleres.</p>}
            {needsAddress && <div className="mt-4 space-y-3">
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
            </div>}

            {addr && view && needsAddress && (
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
              {config.data?.demoEnabled && !ready ? (
                <DemoPaymentFields ref={demoFields} method={method} onValidChange={setDemoValid} />
              ) : method !== "yape" ? (
                <CardFields ref={fields} kind={method} publicKey={config.data?.publicKey ?? null} amount={view?.total ?? 0} />
              ) : (
                <YapeFields ref={fields} publicKey={config.data?.publicKey ?? null} />
              )}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> {config.data?.demoEnabled && !ready ? "Compra simulada sin cobro real. Los datos ficticios no se envían ni se guardan." : "Tus datos los procesa Mercado Pago. AYNI no guarda tu tarjeta, CVV ni códigos de Yape."}
            </p>
            {!config.isLoading && !ready && (
              <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                {config.data?.demoEnabled ? "Pago de demostración: confirma con datos ficticios, sin cobro real ni guardar datos de tarjeta o Yape." : "El pago no está disponible en esta dirección."}
              </p>
            )}
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-6">
          <h2 className="font-display text-xl font-semibold text-earth">Total a pagar</h2>
          <OrderTotals subtotal={view?.subtotal ?? viewItems.reduce((s, i) => s + i.price * i.qty, 0)} shipping={view ? view.shipping : null} />
          {quote.isError && <p className="text-sm text-destructive">{quote.error.message}</p>}
          {payError && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{payError}</p>}
          <Button size="lg" className="w-full" disabled={placing || (!!config.data?.demoEnabled && !ready && !demoValid) || !view || (!orderId && !selectionsReady) || workshops.isLoading || workshops.isError || config.isLoading} onClick={confirmAndPay}>
            {placing ? "Procesando…" : config.data?.demoEnabled && !ready ? "Confirmar pedido simulado" : `Confirmar y pagar ${view ? formatPEN(view.total) : ""}`}
          </Button>
        </aside>
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle className="font-display text-2xl">Nueva dirección</DialogTitle></DialogHeader>
          <AddressForm initial={emptyAddress} saving={savingAddr} onSubmit={saveAddress} onCancel={() => setAdding(false)} />
        </DialogContent>
      </Dialog>
    </main>
  );
}
