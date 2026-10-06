import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CreditCard, Plus, Smartphone, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AddressForm, emptyAddress, type AddressPayload } from "@/components/AddressForm";
import { OrderTotals } from "@/components/OrderTotals";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatPEN } from "@/lib/catalog";
import { paymentLabel, useCart, useMyAddresses, useQuote } from "@/lib/orders";
import { startPayment } from "@/lib/payments.functions";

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

const STEPS = ["Dirección", "Pago", "Confirmación"];

function Checkout() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const pay = useServerFn(startPayment);
  const { data: items = [], isLoading } = useCart();
  const { data: addresses = [] } = useMyAddresses();
  const [step, setStep] = useState(0);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [method, setMethod] = useState<"card" | "yape" | "other">("card");
  const [cardType, setCardType] = useState<"credit" | "debit">("credit");
  const [adding, setAdding] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!addressId && addresses.length) setAddressId((addresses.find((a) => a.is_default) ?? addresses[0])!.id);
  }, [addresses, addressId]);

  const cartKey = items.map((i) => `${i.id}:${i.quantity}`).join(",");
  const quote = useQuote(addressId, cartKey);
  const subtotal = items.reduce((s, i) => s + Number(i.product!.price) * i.quantity, 0);
  const addr = addresses.find((a) => a.id === addressId);

  if (isLoading) return <p className="px-4 py-16 text-center text-muted-foreground">Cargando…</p>;
  if (!items.length)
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

  async function placeOrder() {
    setPlacing(true);
    try {
      const { data: orderId, error } = await supabase.rpc("create_order", {
        _address_id: addressId!,
        _payment_method: method,
        ...(method === "card" ? { _card_type: cardType } : {}),
      });
      if (error) throw new Error(error.message);
      qc.invalidateQueries({ queryKey: ["cart", user?.id] });
      const res = await pay({ data: { orderId, origin: window.location.origin } });
      if (res.configured) {
        window.location.href = res.url;
        return;
      }
      navigate({ to: "/mi-cuenta/pedidos/$id", params: { id: orderId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el pedido");
      setPlacing(false);
    }
  }

  const methods = [
    { k: "card", label: "Tarjeta de crédito o débito", Icon: CreditCard },
    { k: "yape", label: "Yape", Icon: Smartphone },
    { k: "other", label: "Otros métodos disponibles en la pasarela", Icon: Wallet },
  ] as const;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-4xl font-semibold text-earth">Finalizar compra</h1>
      <ol className="mt-6 flex items-center gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${i < step ? "bg-secondary text-secondary-foreground" : i === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={i === step ? "font-semibold text-earth" : "text-muted-foreground"}>{s}</span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-border sm:w-12" />}
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {step === 0 && (
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-2xl font-semibold text-earth">¿A dónde lo enviamos?</h2>
              <div className="mt-4 space-y-3">
                {addresses.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${a.id === addressId ? "border-primary bg-primary/5" : "border-border"}`}>
                    <input type="radio" name="address" className="mt-1 accent-[var(--primary)]" checked={a.id === addressId} onChange={() => setAddressId(a.id)} />
                    <span className="text-sm">
                      <span className="font-semibold text-earth">{a.label || "Dirección"}</span>
                      {a.is_default && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">Principal</span>}
                      <span className="block">{a.address_line}{a.address_number ? ` ${a.address_number}` : ""}</span>
                      <span className="block text-muted-foreground">{a.district?.name}, {a.province?.name}, {a.province?.department?.name}</span>
                      {a.reference && <span className="block text-xs text-muted-foreground">Ref.: {a.reference}</span>}
                    </span>
                  </label>
                ))}
                <Button variant="outline" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" /> Agregar nueva dirección</Button>
              </div>
              <div className="mt-6 flex justify-end">
                <Button disabled={!addressId} onClick={() => setStep(1)}>Continuar al pago</Button>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-2xl font-semibold text-earth">¿Cómo quieres pagar?</h2>
              <div className="mt-4 space-y-3">
                {methods.map(({ k, label, Icon }) => (
                  <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${method === k ? "border-primary bg-primary/5" : "border-border"}`}>
                    <input type="radio" name="method" className="accent-[var(--primary)]" checked={method === k} onChange={() => setMethod(k)} />
                    <Icon className="h-5 w-5 text-primary" />
                    <span className="text-sm font-medium">{label}</span>
                  </label>
                ))}
              </div>
              {method === "card" && (
                <div className="mt-4 flex gap-2">
                  {(["credit", "debit"] as const).map((t) => (
                    <Button key={t} type="button" size="sm" variant={cardType === t ? "default" : "outline"} onClick={() => setCardType(t)}>
                      {t === "credit" ? "Crédito" : "Débito"}
                    </Button>
                  ))}
                </div>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                Pagarás en la página segura de Mercado Pago. Allí verás las cuotas disponibles para tu tarjeta o podrás pagar con Yape.
                AYNI nunca guarda los datos de tu tarjeta.
              </p>
              <div className="mt-6 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(0)}>Volver</Button>
                <Button onClick={() => setStep(2)}>Revisar pedido</Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-2xl font-semibold text-earth">Revisa tu pedido</h2>
              <ul className="divide-y divide-border text-sm">
                {items.map((i) => (
                  <li key={i.id} className="flex justify-between py-2">
                    <span>{i.product!.name} × {i.quantity}</span>
                    <span>{formatPEN(Number(i.product!.price) * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Enviar a</p>
                  <p>{addr?.address_line}{addr?.address_number ? ` ${addr.address_number}` : ""}</p>
                  <p className="text-muted-foreground">{addr?.district?.name}, {addr?.province?.name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Pago</p>
                  <p>{paymentLabel(method, cardType)}</p>
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={() => setStep(1)}>Volver</Button>
                <Button size="lg" disabled={placing || !quote.data} onClick={placeOrder}>
                  {placing ? "Procesando…" : `Ir a pagar ${quote.data ? formatPEN(Number(quote.data.total)) : ""}`}
                </Button>
              </div>
            </section>
          )}
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 font-display text-xl font-semibold text-earth">Tu compra</h2>
          <OrderTotals subtotal={subtotal} shipping={quote.data ? Number(quote.data.shipping) : null} note={quote.data?.eta ?? null} />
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
