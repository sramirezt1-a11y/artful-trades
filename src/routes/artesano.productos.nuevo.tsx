import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { emptyProduct, ProductForm, type ProductPayload } from "@/components/ProductForm";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { publishErrorMessage } from "@/lib/publishing";

export const Route = createFileRoute("/artesano/productos/nuevo")({
  head: () => ({
    meta: [
      { title: "Nuevo producto — AYNI" },
      { name: "description", content: "Publica una nueva pieza artesanal en AYNI." },
      { property: "og:title", content: "Nuevo producto — AYNI" },
      { property: "og:description", content: "Publica una nueva pieza artesanal en AYNI." },
    ],
  }),
  component: NuevoProducto,
});

function NuevoProducto() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: async (p: ProductPayload) => {
      const { error } = await supabase.from("products").insert({ ...p, artisan_id: user!.id });
      if (error) throw error;
    },
    onSuccess: (_d, p) => {
      toast.success(p.status === "published" ? "Producto publicado" : "Borrador guardado");
      qc.invalidateQueries({ queryKey: ["my-products"] });
      navigate({ to: "/artesano/productos" });
    },
    onError: (error) => toast.error(publishErrorMessage(error, "No se pudo guardar el producto")),
  });
  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Nuevo producto</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Define tú mismo el precio en soles de tu pieza.</p>
      <ProductForm
        initial={emptyProduct}
        saving={create.isPending}
        onSubmit={(p) => create.mutate(p)}
        onCancel={() => navigate({ to: "/artesano/productos" })}
      />
    </div>
  );
}
