import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AddressForm, emptyAddress, type AddressPayload, type AddressValues } from "@/components/AddressForm";
import { PanelEmpty } from "@/components/PanelEmpty";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/mi-cuenta/direcciones")({
  head: () => ({
    meta: [
      { title: "Mis direcciones — AYNI" },
      { name: "description", content: "Administra tus direcciones de envío en AYNI." },
      { property: "og:title", content: "Mis direcciones — AYNI" },
      { property: "og:description", content: "Administra tus direcciones de envío en AYNI." },
    ],
  }),
  component: AddressesPage,
});

const SELECT =
  "*, district:ubigeo_districts!addresses_district_code_province_code_fkey(name), province:ubigeo_provinces!addresses_province_code_department_code_fkey(name, department:ubigeo_departments(name))";

function AddressesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["addresses", user?.id];
  const [editing, setEditing] = useState<{ id: string | null; values: AddressValues } | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);

  const { data: addresses, isLoading } = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("addresses")
        .select(SELECT)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const save = useMutation({
    mutationFn: async ({ id, payload }: { id: string | null; payload: AddressPayload }) => {
      const { error } = id
        ? await supabase.from("addresses").update(payload).eq("id", id)
        : await supabase.from("addresses").insert({ ...payload, user_id: user!.id });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.id ? "Dirección actualizada" : "Dirección agregada");
      setEditing(null);
      refresh();
    },
    onError: () => toast.error("No se pudo guardar la dirección"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("addresses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Dirección eliminada");
      setToDelete(null);
      refresh();
    },
    onError: () => toast.error("No se pudo eliminar la dirección"),
  });

  const makeDefault = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("set_default_address", { _address_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Dirección principal actualizada");
      refresh();
    },
    onError: () => toast.error("No se pudo actualizar"),
  });

  const openNew = () => setEditing({ id: null, values: emptyAddress });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl font-semibold text-earth">Mis direcciones</h1>
        {addresses && addresses.length > 0 && (
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> Agregar dirección
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="mt-8 text-muted-foreground">Cargando…</p>
      ) : !addresses || addresses.length === 0 ? (
        <PanelEmpty
          icon={MapPin}
          message="Aún no tienes direcciones guardadas."
          hint="Agrega una dirección para recibir tus pedidos."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Agregar mi primera dirección
            </Button>
          }
        />
      ) : (
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          {addresses.map((a) => (
            <article
              key={a.id}
              data-testid="address-card"
              className={`flex flex-col rounded-2xl border bg-card p-5 ${a.is_default ? "border-primary shadow-sm" : "border-border"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-earth">{a.label || "Dirección"}</h2>
                {a.is_default && (
                  <Badge className="bg-primary text-primary-foreground hover:bg-primary">Principal</Badge>
                )}
              </div>
              <p className="mt-2 font-medium">
                {a.address_line}
                {a.address_number ? `, ${a.address_number}` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {a.district?.name}, {a.province?.name}, {a.province?.department?.name}
              </p>
              {a.postal_code && <p className="text-sm text-muted-foreground">Código postal: {a.postal_code}</p>}
              {a.reference && <p className="mt-1 text-sm italic text-muted-foreground">Ref.: {a.reference}</p>}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setEditing({
                      id: a.id,
                      values: {
                        label: a.label ?? "",
                        department_code: a.department_code,
                        province_code: a.province_code,
                        district_code: a.district_code,
                        address_line: a.address_line,
                        address_number: a.address_number ?? "",
                        postal_code: a.postal_code ?? "",
                        reference: a.reference ?? "",
                      },
                    })
                  }
                >
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setToDelete(a.id)}>
                  <Trash2 className="h-3.5 w-3.5" /> Eliminar
                </Button>
                {!a.is_default && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-secondary"
                    disabled={makeDefault.isPending}
                    onClick={() => makeDefault.mutate(a.id)}
                  >
                    <Star className="h-3.5 w-3.5" /> Establecer como principal
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-earth">
              {editing?.id ? "Editar dirección" : "Nueva dirección"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <AddressForm
              key={editing.id ?? "new"}
              initial={editing.values}
              saving={save.isPending}
              onCancel={() => setEditing(null)}
              onSubmit={(payload) => save.mutate({ id: editing.id, payload })}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta dirección?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Si es tu dirección principal, otra pasará a serlo.
            </AlertDialogDescription>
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
