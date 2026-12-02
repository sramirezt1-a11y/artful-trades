import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { formatPEN } from "@/lib/catalog";

export const adminMoney = formatPEN;
export const adminDate = (value: string) => new Date(value).toLocaleDateString("es-PE", { timeZone: "America/Lima" });
export const adminDateTime = (value: string) => new Date(value).toLocaleString("es-PE", { timeZone: "America/Lima" });

export function AdminSectionHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl font-semibold text-earth sm:text-3xl">{title}</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function AdminStat({ label, value, helper }: { label: string; value: string | number; helper?: string }) {
  return (
    <article className="min-w-0 rounded-lg border border-admin-line bg-admin-surface p-4 sm:p-5">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
      <p className="mt-3 break-words text-2xl font-semibold text-earth sm:text-3xl">{value}</p>
      {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}
    </article>
  );
}

export function AdminDataState({ pending, error, empty, children }: { pending: boolean; error: boolean; empty?: boolean; children: ReactNode }) {
  if (pending) return <p role="status" className="rounded-lg border border-admin-line bg-admin-surface py-16 text-center text-sm text-muted-foreground">Cargando información…</p>;
  if (error) return <div role="alert" className="flex items-center justify-center gap-2 rounded-lg border border-admin-line bg-admin-surface py-16 text-sm text-destructive"><AlertCircle className="size-4" />No se pudo cargar la información.</div>;
  if (empty) return <p className="rounded-lg border border-admin-line bg-admin-surface py-16 text-center text-sm text-muted-foreground">No hay datos para estos criterios.</p>;
  return <>{children}</>;
}

export function AdminTable({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="max-w-full overflow-x-auto rounded-lg border border-admin-line bg-admin-surface">
      <table aria-label={label} className="w-full min-w-[760px] text-left text-sm">{children}</table>
    </div>
  );
}

export const adminTh = "whitespace-nowrap border-b border-admin-line bg-admin-canvas px-4 py-3 text-xs font-medium text-muted-foreground";
export const adminTd = "border-b border-admin-line px-4 py-3 align-top last:border-b-0";
