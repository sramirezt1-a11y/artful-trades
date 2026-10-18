import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export function Stars({ value, onChange, size = "h-4 w-4" }: { value: number; onChange?: (n: number) => void; size?: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star className={cn(size, n <= Math.round(value) ? "fill-primary text-primary" : "text-muted-foreground/40")} />;
        return onChange ? (
          <button key={n} type="button" aria-label={`${n} estrellas`} onClick={() => onChange(n)}>{icon}</button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </span>
  );
}

type Line = { product_id: string | null; artisan_id: string; product_name: string };

/** "Dejar reseña" for a delivered order: one review per product of the order. */
export function ReviewButton({ orderId, lines, reviewed }: { orderId: string; lines: Line[]; reviewed: string[] }) {
  const [open, setOpen] = useState(false);
  const pending = lines.filter((l) => l.product_id && !reviewed.includes(l.product_id));
  if (!lines.some((l) => l.product_id)) return null;
  if (!pending.length) return <span className="text-xs text-muted-foreground">Reseña publicada ✓</span>;
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>Dejar reseña</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Dejar reseña</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {pending.map((l) => (
              <ReviewForm key={l.product_id} orderId={orderId} line={l} />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReviewForm({ orderId, line }: { orderId: string; line: Line }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!rating) { toast.error("Elige de 1 a 5 estrellas"); return; }
    if (comment.trim().length < 3) { toast.error("Escribe un comentario"); return; }
    setBusy(true);
    const { error } = await supabase.from("reviews").insert({
      order_id: orderId,
      product_id: line.product_id!,
      artisan_id: line.artisan_id,
      buyer_id: user!.id,
      rating,
      comment: comment.trim(),
    });
    setBusy(false);
    if (error) { toast.error("No se pudo publicar la reseña"); return; }
    toast.success("¡Gracias! Tu reseña fue publicada");
    qc.invalidateQueries({ queryKey: ["buyer-orders"] });
    qc.invalidateQueries({ queryKey: ["buyer-order", orderId] });
    qc.invalidateQueries({ queryKey: ["artisan-reviews", line.artisan_id] });
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border p-4">
      <p className="font-medium text-earth">{line.product_name}</p>
      <Stars value={rating} onChange={setRating} size="h-7 w-7" />
      <label htmlFor={`c-${line.product_id}`} className="block text-sm font-medium">Cuéntanos tu experiencia</label>
      <Textarea id={`c-${line.product_id}`} rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>{busy ? "Publicando…" : "Publicar reseña"}</Button>
      </div>
    </form>
  );
}

/** Public "Opiniones de compradores" block for an artisan profile. */
export function ArtisanReviews({ artisanId, compact = false }: { artisanId: string; compact?: boolean }) {
  const { data = [] } = useQuery({
    queryKey: ["artisan-reviews", artisanId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reviews")
        .select("id, rating, comment, created_at, buyer_display, products(name)")
        .eq("artisan_id", artisanId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const avg = data.length ? data.reduce((s, r) => s + r.rating, 0) / data.length : 0;
  return (
    <section>
      <h2 className={cn("font-display font-semibold text-earth", compact ? "text-xl" : "text-3xl")}>Opiniones de compradores</h2>
      {data.length === 0 ? (
        <p className="mt-3 text-muted-foreground">Este taller aún no tiene reseñas.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="font-display text-3xl font-semibold text-earth">{avg.toFixed(1)} <span className="text-base font-normal text-muted-foreground">de 5</span></span>
            <Stars value={avg} size="h-5 w-5" />
            <span className="text-sm text-muted-foreground">
              {data.length} {data.length === 1 ? "reseña" : "reseñas"}
            </span>
          </div>
          <div className={cn("mt-6 grid gap-4", !compact && "md:grid-cols-2")}>
            {(compact ? data.slice(0, 2) : data).map((r) => (
              <div key={r.id} className={compact ? "border-t border-border py-4" : "rounded-lg border border-border bg-card p-5"}>
                <div className="flex items-center justify-between gap-2">
                  <Stars value={r.rating} />
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" })}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm text-foreground">{r.comment}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  <span className="font-medium text-secondary">{r.buyer_display ?? "Comprador AYNI"} · Compra verificada</span>
                  {r.products?.name && <> · Compró: {r.products.name}</>}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
