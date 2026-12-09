import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ProductForm, type ProductPayload } from "@/components/ProductForm";
import { supabase } from "@/integrations/supabase/client";
import { publishErrorMessage } from "@/lib/publishing";

export const Route = createFileRoute("/artesano/productos/$id")({
  head: () => ({
    meta: [
      { title: "Editar producto — AYNI" },
      { name: "description", content: "Edita una pieza de tu taller en AYNI." },
      { property: "og:title", content: "Editar producto — AYNI" },
      { property: "og:description", content: "Edita una pieza de tu taller en AYNI." },
    ],
  }),
  component: EditarProducto,
});

function EditarProducto() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const update = useMutation({
    mutationFn: async (p: ProductPayload) => {
      const { error } = await supabase.from("products").update(p).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Producto actualizado");
      qc.invalidateQueries({ queryKey: ["my-products"] });
      qc.invalidateQueries({ queryKey: ["product", id] });
      navigate({ to: "/artesano/productos" });
    },
    onError: (error) => toast.error(publishErrorMessage(error, "No se pudo actualizar el producto")),
  });

  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!data) return <p className="text-muted-foreground">Producto no encontrado.</p>;

  return (
    <div>
      <h1 className="mb-6 font-display text-4xl font-semibold text-earth">Editar producto</h1>
      <ProductForm
        currentStatus={data.status}
        initial={{
          name: data.name,
          description: data.description,
          category_id: String(data.category_id),
          subcategory_id: String(data.subcategory_id),
          price: String(data.price),
          stock: String(data.stock),
          materials: data.materials?.length ? data.materials : [data.material],
          size: data.size ?? "",
          technique: data.technique ?? "",
          dimensions: data.dimensions ?? "",
          weight_kg: data.weight_kg != null ? String(data.weight_kg) : "",
          main_image_path: data.main_image_path,
          image_paths: data.image_paths,
          origin_uses_workshop: data.origin_uses_workshop,
          origin_department_code: data.origin_uses_workshop ? "" : (data.origin_department_code ?? ""),
          origin_province_code: data.origin_uses_workshop ? "" : (data.origin_province_code ?? ""),
          origin_district_code: data.origin_uses_workshop ? "" : (data.origin_district_code ?? ""),
        }}
        saving={update.isPending}
        onSubmit={(p) => update.mutate(p)}
        onCancel={() => navigate({ to: "/artesano/productos" })}
      />
    </div>
  );
}
