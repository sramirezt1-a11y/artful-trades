import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPEN } from "@/lib/catalog";
import { DEMO_INSTALLMENTS, installmentLabel, installmentPlan } from "@/lib/installments";

/* Mercado Pago's browser SDK (loaded from its own domain). Card numbers, CVV and Yape codes
   are typed into fields controlled by Mercado Pago and turned into a one-time token; AYNI never
   receives or stores them. */
type MPInstance = {
  bricks: () => { create: (type: string, id: string, settings: unknown) => Promise<{ getFormData: () => Promise<CardFormData>; unmount: () => void }> };
  yape: (o: { otp: string; phoneNumber: string }) => { create: () => Promise<{ id: string }> };
};
declare global {
  interface Window {
    MercadoPago?: new (key: string, opts: { locale: string }) => MPInstance;
  }
}
export type CardFormData = {
  token: string;
  payment_method_id: string;
  issuer_id?: string;
  installments: number;
  payer?: { identification?: { type: string; number: string } };
};
export type PaymentToken = {
  token: string;
  paymentMethodId: string;
  issuerId?: string | undefined;
  installments: number;
  identification?: { type: string; number: string } | undefined;
  cardType?: "credit" | "debit" | undefined;
};
export type PaymentFieldsHandle = { tokenize: () => Promise<PaymentToken> };

let sdkPromise: Promise<void> | null = null;
function loadSdk() {
  if (window.MercadoPago) return Promise.resolve();
  sdkPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://sdk.mercadopago.com/js/v2";
    s.onload = () => resolve();
    s.onerror = () => {
      sdkPromise = null;
      reject(new Error("No se pudo cargar Mercado Pago"));
    };
    document.head.appendChild(s);
  });
  return sdkPromise;
}

const CARD_ID = "ayni-mp-card";

const RealCard = forwardRef<PaymentFieldsHandle, { publicKey: string; amount: number; kind: "credit" | "debit" }>(function RealCard(
  { publicKey, amount, kind },
  ref,
) {
  const ctrl = useRef<Awaited<ReturnType<ReturnType<MPInstance["bricks"]>["create"]>> | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    loadSdk()
      .then(async () => {
        const mp = new window.MercadoPago!(publicKey, { locale: "es-PE" });
        const c = await mp.bricks().create("cardPayment", CARD_ID, {
          initialization: { amount },
          customization: { visual: { hidePaymentButton: true, style: { theme: "default" } }, paymentMethods: { maxInstallments: kind === "credit" ? 12 : 1, types: { included: [kind === "credit" ? "credit_card" : "debit_card"] } } },
          callbacks: { onReady: () => !cancelled && setState("ready"), onSubmit: async () => {}, onError: () => {} },
        });
        if (cancelled) c.unmount();
        else ctrl.current = c;
      })
      .catch(() => !cancelled && setState("error"));
    return () => {
      cancelled = true;
      ctrl.current?.unmount();
      ctrl.current = null;
    };
  }, [publicKey, amount, kind]);

  useImperativeHandle(ref, () => ({
    async tokenize() {
      if (!ctrl.current) throw new Error("El formulario de tarjeta aún no está listo");
      const f = await ctrl.current.getFormData();
      if (!f?.token) throw new Error("Revisa los datos de tu tarjeta");
      return {
        token: f.token,
        paymentMethodId: f.payment_method_id,
        issuerId: f.issuer_id ? String(f.issuer_id) : undefined,
        installments: Number(f.installments) || 1,
        identification: f.payer?.identification,
        cardType: kind,
      };
    },
  }));

  return (
    <div>
      {state === "loading" && <p className="py-6 text-center text-sm text-muted-foreground">Cargando formulario seguro…</p>}
      {state === "error" && <p className="py-6 text-center text-sm text-destructive">No se pudo cargar el formulario de pago. Recarga la página.</p>}
      <div id={CARD_ID} />
    </div>
  );
});

export const CardFields = forwardRef<PaymentFieldsHandle, { publicKey: string | null; amount: number; kind: "credit" | "debit" }>(function CardFields({ publicKey, amount, kind }, ref) {
  return publicKey ? <RealCard key={kind} ref={ref} publicKey={publicKey} amount={amount} kind={kind} /> : <DemoCard key={kind} ref={ref} kind={kind} amount={amount} />;
});

/** Demo mode while Mercado Pago is not connected: values live only in this component's memory,
    are validated locally, cleared after use and never sent to AYNI or any server. */
const DemoCard = forwardRef<PaymentFieldsHandle, { kind: "credit" | "debit"; amount: number }>(function DemoCard({ kind, amount }, ref) {
  const [num, setNum] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  const [inst, setInst] = useState("1");
  const plan = installmentPlan(amount, Number(inst) || 1);
  useImperativeHandle(ref, () => ({
    async tokenize() {
      const digits = num.replace(/\D/g, "");
      if (!luhn(digits)) throw new Error("Número de tarjeta no válido");
      if (name.trim().length < 3) throw new Error("Ingresa el nombre del titular");
      const m = exp.match(/^(\d{2})\/(\d{2})$/);
      const now = new Date();
      if (!m || +m[1]! < 1 || +m[1]! > 12 || new Date(2000 + +m[2]!, +m[1]!, 0) < now) throw new Error("Fecha de vencimiento no válida");
      if (!/^\d{3,4}$/.test(cvv)) throw new Error("CVV no válido");
      const res = { token: "demo", paymentMethodId: "demo-card", installments: kind === "credit" ? Number(inst) : 1, cardType: kind };
      setNum(""); setCvv(""); setExp(""); setName("");
      return res;
    },
  }));
  return (
    <div className="space-y-3">
      <p className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3 text-xs text-muted-foreground">
        Modo demostración. Usa la tarjeta de prueba <b>{kind === "credit" ? "5031 7557 3453 0604" : "4009 1753 3280 6176"}</b>, vencimiento <b>11/30</b>, CVV <b>123</b>. No ingreses una tarjeta real. El pago real se procesará con Mercado Pago cuando se conecte.
      </p>
      <div>
        <Label htmlFor="demo-num">Número de tarjeta</Label>
        <Input id="demo-num" autoComplete="off" inputMode="numeric" placeholder="1234 5678 9012 3456" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 "))} />
      </div>
      <div>
        <Label htmlFor="demo-name">Nombre del titular</Label>
        <Input id="demo-name" autoComplete="off" placeholder="Como aparece en la tarjeta" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="demo-exp">Fecha de vencimiento</Label>
          <Input id="demo-exp" autoComplete="off" inputMode="numeric" placeholder="MM/AA" value={exp} onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 4); setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} />
        </div>
        <div>
          <Label htmlFor="demo-cvv">CVV</Label>
          <Input id="demo-cvv" type="password" autoComplete="off" inputMode="numeric" placeholder="123" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </div>
      </div>
      {kind === "credit" && <div>
        <Label htmlFor="demo-inst">Cuotas (ejemplo de demostración)</Label>
        <select id="demo-inst" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={inst} onChange={(e) => setInst(e.target.value)}>
          {DEMO_INSTALLMENTS.map((n) => <option key={n} value={String(n)}>{n} {n === 1 ? "cuota" : "cuotas"}</option>)}
        </select>
        {amount > 0 && <div className="mt-2 rounded-xl border border-border bg-muted/50 p-3">
          <p className="text-sm font-semibold text-primary">{installmentLabel(plan)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Total financiado: {formatPEN(plan.total)}</p>
          {plan.adjusted && <p className="mt-0.5 text-xs text-muted-foreground">La última cuota es de {formatPEN(plan.lastAmount)} para que la suma de las cuotas coincida con el total.</p>}
        </div>}
        <p className="mt-1 text-xs text-muted-foreground">Cálculo demostrativo: se divide el total a pagar (productos + envío) en partes iguales, sin intereses. Con Mercado Pago real, las cuotas y condiciones dependerán de tu tarjeta.</p>
      </div>}
    </div>
  );
});

function luhn(d: string) {
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = +d[d.length - 1 - i]!;
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

export const YapeFields = forwardRef<PaymentFieldsHandle, { publicKey: string | null }>(function YapeFields({ publicKey }, ref) {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");

  useImperativeHandle(ref, () => ({
    async tokenize() {
      if (!/^9\d{8}$/.test(phone)) throw new Error("Ingresa tu celular de Yape (9 dígitos)");
      if (!/^\d{6}$/.test(otp)) throw new Error("Ingresa el código de aprobación de 6 dígitos de tu app Yape");
      if (!publicKey) {
        setOtp("");
        return { token: "demo", paymentMethodId: "demo-yape", installments: 1 };
      }
      await loadSdk();
      const mp = new window.MercadoPago!(publicKey!, { locale: "es-PE" });
      const { id } = await mp.yape({ otp, phoneNumber: phone }).create();
      setOtp("");
      return { token: id, paymentMethodId: "yape", installments: 1 };
    },
  }));

  return (
    <fieldset className="space-y-3">
      {!publicKey && (
        <p className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3 text-xs text-muted-foreground">
          Modo demostración. Usa un celular de prueba como <b>911111111</b> y el código <b>123456</b>. El pago real se procesará con Mercado Pago cuando se conecte.
        </p>
      )}
      <div>
        <Label htmlFor="yape-phone">Celular de Yape</Label>
        <div className="flex">
          <span className="flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">+51</span>
          <Input id="yape-phone" className="rounded-l-none" inputMode="numeric" maxLength={9} autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="9XXXXXXXX" />
        </div>
      </div>
      <div>
        <Label htmlFor="yape-otp">Código de aprobación</Label>
        <Input id="yape-otp" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 dígitos" />
        <p className="mt-1 text-xs text-muted-foreground">Lo encuentras en tu app Yape, en «Código de aprobación».</p>
      </div>
    </fieldset>
  );
});
