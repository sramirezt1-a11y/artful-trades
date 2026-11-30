import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { demoCardErrors, validateDemoCard, validateDemoYape } from "@/lib/demo-payment";

export type DemoPaymentHandle = { validate: () => string | null };

/** Simulated card/Yape form. Values stay in this component only: never sent, logged or stored. */
export const DemoPaymentFields = forwardRef<DemoPaymentHandle, { method: "credit" | "debit" | "yape"; onValidChange?: (valid: boolean) => void }>(function DemoPaymentFields({ method, onValidChange }, ref) {
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  useImperativeHandle(ref, () => ({
    validate: () => (method === "yape" ? validateDemoYape({ phone, code }) : validateDemoCard({ number, expiry, cvv, confirmed })),
  }), [method, number, expiry, cvv, confirmed, phone, code]);
  useEffect(() => {
    onValidChange?.((method === "yape" ? validateDemoYape({ phone, code }) : validateDemoCard({ number, expiry, cvv, confirmed })) === null);
  }, [method, number, expiry, cvv, confirmed, phone, code, onValidChange]);
  const [touched, setTouched] = useState<{ number?: boolean; expiry?: boolean; cvv?: boolean; confirmed?: boolean }>({});
  const touch = (k: "number" | "expiry" | "cvv" | "confirmed") => () => setTouched((t) => ({ ...t, [k]: true }));
  const errs = demoCardErrors({ number, expiry, cvv, confirmed });
  const err = (k: keyof typeof errs) => touched[k] && errs[k] ? <p className="text-xs text-destructive">{errs[k]}</p> : null;
  const only = (v: string, n: number) => v.replace(/\D/g, "").slice(0, n);
  const off = { autoComplete: "off", inputMode: "numeric" as const };

  return (
    <div className="space-y-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
      <p className="text-sm text-muted-foreground">Pago simulado: usa solo datos ficticios. No ingreses tarjetas ni códigos reales; nada se cobra ni se guarda.</p>
      {method === "yape" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="d-phone">Celular (ficticio)</Label>
            <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">+51</span>
              <Input id="d-phone" {...off} placeholder="900000000" value={phone} onChange={(e) => setPhone(only(e.target.value, 9))} /></div></div>
          <div className="space-y-1.5"><Label htmlFor="d-code">Código de verificación (simulado)</Label>
            <Input id="d-code" {...off} placeholder="123456" value={code} onChange={(e) => setCode(only(e.target.value, 6))} /></div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-3"><Label htmlFor="d-num">Número de tarjeta de prueba</Label>
            <Input id="d-num" {...off} placeholder="4111 1111 1111 1111" value={number}
              onChange={(e) => setNumber(only(e.target.value, 16).replace(/(\d{4})(?=\d)/g, "$1 "))} onBlur={touch("number")} aria-invalid={!!(touched.number && errs.number)} />{err("number")}</div>
          <div className="space-y-1.5"><Label htmlFor="d-exp">Vencimiento</Label>
            <Input id="d-exp" {...off} placeholder="MM/AA" value={expiry}
              onChange={(e) => { const d = only(e.target.value, 4); setExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} onBlur={touch("expiry")} aria-invalid={!!(touched.expiry && errs.expiry)} />{err("expiry")}</div>
          <div className="space-y-1.5"><Label htmlFor="d-cvv">CVV</Label>
            <Input id="d-cvv" {...off} type="password" placeholder="123" value={cvv} onChange={(e) => setCvv(only(e.target.value, 3))} onBlur={touch("cvv")} aria-invalid={!!(touched.cvv && errs.cvv)} />{err("cvv")}</div>
          <label className="flex items-center gap-2 text-sm text-earth sm:col-span-3">
            <input type="checkbox" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); touch("confirmed")(); }} />
            Confirmo que uso datos ficticios de prueba
          </label>
          {touched.confirmed && errs.confirmed ? <p className="text-xs text-destructive sm:col-span-3">{errs.confirmed}</p> : null}
        </div>
      )}
    </div>
  );
});
