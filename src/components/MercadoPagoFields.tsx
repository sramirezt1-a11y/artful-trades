import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

export const CardFields = forwardRef<PaymentFieldsHandle, { publicKey: string | null; amount: number }>(function CardFields(
  { publicKey, amount },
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
          customization: { visual: { hidePaymentButton: true, style: { theme: "default" } }, paymentMethods: { maxInstallments: 12 } },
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
  }, [publicKey, amount]);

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
        cardType: f.payment_method_id.startsWith("deb") ? "debit" : "credit",
      };
    },
  }));

  if (!publicKey) return <CardPreview />;
  return (
    <div>
      {state === "loading" && <p className="py-6 text-center text-sm text-muted-foreground">Cargando formulario seguro…</p>}
      {state === "error" && <p className="py-6 text-center text-sm text-destructive">No se pudo cargar el formulario de pago. Recarga la página.</p>}
      <div id={CARD_ID} />
    </div>
  );
});

/** Shown while Mercado Pago is not connected: same fields, disabled, nothing is sent anywhere. */
function CardPreview() {
  return (
    <fieldset disabled className="space-y-3 opacity-70">
      <div>
        <Label>Número de tarjeta</Label>
        <Input placeholder="1234 5678 9012 3456" autoComplete="off" />
      </div>
      <div>
        <Label>Nombre del titular</Label>
        <Input placeholder="Como aparece en la tarjeta" autoComplete="off" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Fecha de vencimiento</Label>
          <Input placeholder="MM / AA" autoComplete="off" />
        </div>
        <div>
          <Label>CVV</Label>
          <Input placeholder="123" autoComplete="off" />
        </div>
      </div>
      <div>
        <Label>Cuotas</Label>
        <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option>Según tu tarjeta</option>
        </select>
      </div>
    </fieldset>
  );
}

export const YapeFields = forwardRef<PaymentFieldsHandle, { publicKey: string | null }>(function YapeFields({ publicKey }, ref) {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");

  useImperativeHandle(ref, () => ({
    async tokenize() {
      if (!/^9\d{8}$/.test(phone)) throw new Error("Ingresa tu celular de Yape (9 dígitos)");
      if (!/^\d{6}$/.test(otp)) throw new Error("Ingresa el código de aprobación de 6 dígitos de tu app Yape");
      await loadSdk();
      const mp = new window.MercadoPago!(publicKey!, { locale: "es-PE" });
      const { id } = await mp.yape({ otp, phoneNumber: phone }).create();
      setOtp("");
      return { token: id, paymentMethodId: "yape", installments: 1 };
    },
  }));

  return (
    <fieldset disabled={!publicKey} className={`space-y-3 ${publicKey ? "" : "opacity-70"}`}>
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
