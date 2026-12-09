import { materialsText } from "@/lib/materials";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PanelEmpty } from "@/components/PanelEmpty";
import { supabase } from "@/integrations/supabase/client";
import { useMyProducts, useMyWorkshop } from "@/lib/artisan";
import { canPublishProduct, publishErrorMessage } from "@/lib/publishing";
import { formatPEN, PRODUCT_BUCKET, productState, stateLabel, useImageUrls, type ProductState } from "@/lib/catalog";

export const Route = createFileRoute("/artesano/productos/")({
  head: () => ({
    meta: [
      { title: "Mis productos — AYNI" },
      { name: "description", content: "Administra las piezas de tu taller en AYNI." },
      { property: "og:title", content: "Mis productos — AYNI" },
      { property: "og:description", content: "Administra las piezas de tu taller en AYNI." },
    ],
  }),
  component: MisProductos,
});

const stateTone: Record<ProductState, string> = {
  published: "bg-secondary text-secondary-foreground hover:bg-secondary",
  draft: "bg-muted text-muted-foreground hover:bg-muted",
  soldout: "bg-primary text-primary-foreground hover:bg-primary",
};

function MisProductos() {
  const qc = useQueryClient();
  const { data: products, isLoading } = useMyProducts();
  const { data: workshop } = useMyWorkshop();
  const urls = useImageUrls((products ?? []).map((p) => p.main_image_path));
  const [toDelete, setToDelete] = useState<{ id: string; paths: string[] } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-products"] });

  const toggle = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "draft" | "published" }) => {
      const { error } = await supabase.from("products").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.status === "published" ? "Producto publicado" : "Producto despublicado");
      refresh();
    },
    onError: (error) => toast.error(publishErrorMessage(error, "No se pudo cambiar el estado")),
  });

  const remove = useMutation({
    mutationFn: async ({ id, paths }: { id: string; paths: string[] }) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
      await supabase.storage.from(PRODUCT_BUCKET).remove(paths);
    },
    onSuccess: () => {
      toast.success("Producto eliminado");
      setToDelete(null);
      refresh();
    },
    onError: () => toast.error("No se pudo eliminar el producto"),
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl font-semibold text-earth">Mis productos</h1>
        <Button asChild>
          <Link to="/artesano/productos/nuevo">
            <Plus className="h-4 w-4" /> Agregar producto
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <p className="mt-8 text-muted-foreground">Cargando…</p>
      ) : !products?.length ? (
        <PanelEmpty
          icon={Package}
          message="Aún no tienes productos."
          hint="Publica tu primera pieza para que los compradores la descubran."
          action={
            <Button asChild>
              <Link to="/artesano/productos/nuevo">Agregar mi primer producto</Link>
            </Button>
          }
        />
      ) : (
        <div className="mt-8 space-y-3">
          {products.map((p) => {
            const st = productState(p.status, p.stock);
            return (
              <article
                key={p.id}
                data-testid="product-row"
                className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center"
              >
                {urls.data?.[p.main_image_path] ? (
                  <img src={urls.data[p.main_image_path]} alt={p.name} className="h-20 w-20 shrink-0 rounded-xl object-cover"  loading="lazy" decoding="async" />
                ) : (
                  <div className="h-20 w-20 shrink-0 rounded-xl bg-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-earth">{p.name}</h2>
                    <Badge className={stateTone[st]}>{stateLabel[st]}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {p.category?.name} · {p.subcategory?.name}
                  </p>
                  <p className="mt-1 text-sm">
                    <span className="font-semibold">{formatPEN(Number(p.price))}</span> · Stock: {p.stock} · {materialsText(p)}
                    {p.technique ? ` · ${p.technique}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link to="/artesano/productos/$id" params={{ id: p.id }}>
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-secondary"
                    disabled={toggle.isPending || !canPublishProduct(workshop?.verification_status, p.status)}
                    title={canPublishProduct(workshop?.verification_status, p.status) ? undefined : "Disponible cuando tu taller esté verificado"}
                    onClick={() => toggle.mutate({ id: p.id, status: p.status === "published" ? "draft" : "published" })}
                  >
                    {p.status === "published" ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Despublicar
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Publicar
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setToDelete({ id: p.id, paths: [p.main_image_path, ...p.image_paths] })}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Eliminar
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este producto?</AlertDialogTitle>
            <AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) remove.mutate(toDelete);
              }}
            >
              Sí, eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
