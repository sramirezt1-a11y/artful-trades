import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Check, ChevronRight, Search, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { listArtisansForReview, reviewArtisan } from "@/lib/admin.functions";
import { canReviewWorkshop, registrationRequirements, verificationLabels } from "@/lib/verification";
import { locationText } from "@/lib/artisan";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Administración privada — AYNI" },
    { name: "description", content: "Revisión privada de los talleres artesanales registrados en AYNI." },
    { property: "og:title", content: "Administración privada — AYNI" },
    { property: "og:description", content: "Revisión de talleres por el equipo autorizado de AYNI." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: () => <ProtectedRoute role="admin"><AdminPanel /></ProtectedRoute>,
});

function AdminPanel() {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const load = useServerFn(listArtisansForReview);
  const review = useServerFn(reviewArtisan);
  const { data: artisans = [], isPending, isError, refetch } = useQuery({ queryKey: ["admin-artisans", user?.id], queryFn: () => load() });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const selected = artisans.find((w) => w.user_id === selectedId);
  const requirements = selected ? registrationRequirements(selected) : [];
  const complete = requirements.every((r) => r.complete);
  const change = useMutation({
    mutationFn: (approve: boolean) => {
      if (!selected || !user || !canReviewWorkshop(roles, user.id, selected.user_id)) throw new Error("No autorizado");
      return review({ data: { artisanId: selected.user_id, approve, note } });
    },
    onSuccess: async (_, approve) => {
      await Promise.all(["admin-artisans", "workshop", "public-artisan", "catalog", "home-artisans"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success(approve ? "Taller verificado" : "Verificación rechazada");
      setSelectedId(null);
      setNote("");
    },
    onError: (error) => toast.error(error.message),
  });
  const rows = artisans.filter((w) => (filter === "all" || w.verification_status === filter) &&
    `${w.workshop_name} ${w.profile?.full_name ?? ""} ${w.profile?.email ?? ""}`.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")));
  return <main className="mx-auto max-w-6xl px-4 py-10">
    <p className="flex items-center gap-2 text-sm font-semibold text-secondary"><ShieldCheck className="h-4 w-4" />Equipo AYNI</p>
    <h1 className="mt-2 font-display text-4xl font-semibold text-earth">Verificación de talleres</h1>
    <div className="mt-8 flex flex-wrap items-end gap-6 border-y border-border py-5">
      {(["all", "incomplete", "pending", "verified"] as const).map((status) => <div key={status}><p className="text-2xl font-semibold text-earth">{artisans.filter((w) => status === "all" || w.verification_status === status).length}</p><p className="text-sm text-muted-foreground">{status === "all" ? "Artesanos registrados" : verificationLabels[status]}</p></div>)}
    </div>
    <div className="mt-6 flex flex-col gap-4 sm:flex-row">
      <label className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar artesano" className="pl-9" placeholder="Nombre, taller o correo" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <label className="sm:w-64"><span className="sr-only">Estado de verificación</span><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">Todos los estados</option>{["incomplete", "pending", "verified"].map((status) => <option key={status} value={status}>{verificationLabels[status]}</option>)}</select></label>
    </div>
    {isPending ? <p className="py-10 text-muted-foreground">Cargando talleres…</p> : isError ? <div role="alert" className="py-10"><p>No se pudieron cargar los talleres.</p><Button variant="outline" className="mt-3" onClick={() => void refetch()}>Intentar de nuevo</Button></div> : rows.length === 0 ? <p className="py-10 text-muted-foreground">No hay talleres con estos criterios.</p> :
      <div className="mt-5 divide-y divide-border">{rows.map((w) => <article key={w.user_id} className="flex flex-wrap items-center gap-4 py-5">
        <div className="min-w-0 flex-1"><h2 className="break-words font-display text-xl font-semibold text-earth">{w.workshop_name || "Taller sin nombre"}</h2><p className="break-words text-sm">{w.profile?.full_name}</p><p className="mt-1 break-all text-sm text-muted-foreground">{w.profile?.email}</p></div>
        <Badge variant={w.verification_status === "verified" ? "default" : "secondary"}>{w.verification_status === "verified" && <BadgeCheck className="mr-1 h-3 w-3" />}{verificationLabels[w.verification_status]}</Badge>
        <Button variant="outline" onClick={() => { setSelectedId(w.user_id); setNote(""); }}>Revisar <ChevronRight className="h-4 w-4" /></Button>
      </article>)}</div>}
    <Dialog open={!!selected} onOpenChange={(open) => { if (!open && !change.isPending) setSelectedId(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle className="break-words">{selected?.workshop_name}</DialogTitle><DialogDescription>Revisión del registro del taller</DialogDescription></DialogHeader>
        {selected && <div className="space-y-5">
          {selected.coverUrl && <img src={selected.coverUrl} alt={`Portada de ${selected.workshop_name}`} className="aspect-[3/1] w-full rounded-md object-cover" />}
          <div className="flex items-center gap-3">{selected.avatarUrl && <img src={selected.avatarUrl} alt={selected.profile?.full_name ?? "Artesano"} className="h-16 w-16 rounded-full object-cover" />}<div className="min-w-0"><p className="break-words font-semibold">{selected.profile?.full_name}</p><Badge variant="secondary">{verificationLabels[selected.verification_status]}</Badge></div></div>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">{[
            ["Correo", selected.profile?.email], ["Teléfono", selected.profile?.phone],
            ["Ubicación", locationText(selected)], ["Dirección privada", [selected.address_line, selected.address_number].filter(Boolean).join(" ")],
            ["Referencia", selected.reference], ["Código postal", selected.postal_code], ["Registrado", new Date(selected.created_at).toLocaleDateString("es-PE")],
          ].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value || "Sin registrar"}</dd></div>)}</dl>
          <section className="border-t border-border pt-4"><h3 className="font-semibold">Descripción</h3><p className="mt-2 whitespace-pre-line break-words text-sm">{selected.bio || "Sin registrar"}</p></section>
          {selected.story && <section><h3 className="font-semibold">Mi historia</h3><p className="mt-2 whitespace-pre-line break-words text-sm">{selected.story}</p></section>}
          {[ ["Experiencia (años)", selected.years_experience], ["Equipo", selected.team], ["Significado del trabajo", selected.work_meaning], ["Inspiración", selected.inspiration], ["Instagram", selected.instagram_url], ["Facebook", selected.facebook_url], ["TikTok", selected.tiktok_url], ["Video", selected.video_url] ].filter(([, value]) => value !== null && value !== "").map(([label, value]) => <div key={label}><p className="text-sm font-semibold">{label}</p><p className="break-all text-sm text-muted-foreground">{value}</p></div>)}
          {selected.verification_reviewed_at && <p className="text-sm text-muted-foreground">Última revisión: {new Date(selected.verification_reviewed_at).toLocaleString("es-PE")}</p>}
          {selected.verification_review_note && <p role="status" className="rounded-md bg-muted p-3 text-sm">Motivo de rechazo: {selected.verification_review_note}</p>}
          <section className="border-t border-border pt-4"><h3 className="font-semibold">Campos obligatorios</h3><ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{requirements.map((r) => <li key={r.label} className="flex items-center gap-2">{r.complete ? <Check className="h-4 w-4 shrink-0 text-secondary" /> : <X className="h-4 w-4 shrink-0 text-destructive" />}<span>{r.label}: {r.complete ? "Completo" : "Falta completar"}</span></li>)}</ul></section>
          {user && canReviewWorkshop(roles, user.id, selected.user_id) ? <div className="space-y-3 border-t border-border pt-4">
            <label className="block text-sm font-medium" htmlFor="review-note">Motivo del rechazo</label><Textarea id="review-note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex flex-wrap justify-end gap-3"><Button variant="outline" disabled={change.isPending || !note.trim()} onClick={() => change.mutate(false)}><X className="h-4 w-4" />Rechazar</Button><Button disabled={change.isPending || !complete || selected.verification_status === "verified"} onClick={() => change.mutate(true)}><Check className="h-4 w-4" />{change.isPending ? "Guardando…" : "Aprobar taller"}</Button></div>
          </div> : <p className="text-sm text-muted-foreground">No puedes verificar tu propio taller.</p>}
        </div>}
      </DialogContent>
    </Dialog>
  </main>;
}