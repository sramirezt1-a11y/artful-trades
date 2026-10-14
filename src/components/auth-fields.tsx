import { Check, Eye, EyeOff, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PHONE_PREFIX } from "@/lib/validation";
import { cn } from "@/lib/utils";

export function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function PhoneInput(props: React.ComponentProps<"input">) {
  return (
    <div className="flex">
      <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-medium text-muted-foreground">
        {PHONE_PREFIX}
      </span>
      <Input
        {...props}
        type="tel"
        inputMode="numeric"
        maxLength={9}
        placeholder="987654321"
        className="rounded-l-none"
        onInput={(e) => {
          e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 9);
        }}
      />
    </div>
  );
}

export function PasswordChecklist({ value }: { value: string }) {
  const ok = value.length >= 6;
  return (
    <p className={cn("mt-2 flex items-center gap-1 text-xs", ok ? "text-secondary" : "text-muted-foreground")}>
      {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      Mínimo 6 caracteres
    </p>
  );
}

export function PasswordInput(props: Omit<React.ComponentProps<"input">, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
        <h1 className="font-display text-3xl font-semibold text-earth">{title}</h1>
        {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function translateAuthError(msg: string) {
  if (/already registered|already exists/i.test(msg)) return "Este correo ya está registrado.";
  if (/invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/pwned|leaked|compromised/i.test(msg))
    return "Esta contraseña apareció en filtraciones conocidas. Elige otra.";
  return msg;
}
