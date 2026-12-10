import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Bell, BellOff, Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { followNotificationText } from "@/lib/catalog";

export function FollowArtisan({ artisanId }: { artisanId: string }) {
  const { user, roles, loading } = useAuth();
  const qc = useQueryClient();
  const key = ["follow", artisanId, user?.id];
  const { data: follow } = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("artisan_follows").select("id, notify").eq("artisan_id", artisanId).eq("buyer_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const m = useMutation({
    mutationFn: async (action: "follow" | "unfollow" | "notify-on" | "notify-off") => {
      const base = supabase.from("artisan_follows");
      const r =
        action === "follow" ? await base.insert({ buyer_id: user!.id, artisan_id: artisanId })
        : action === "unfollow" ? await base.delete().eq("id", follow!.id)
        : await base.update({ notify: action === "notify-on" }).eq("id", follow!.id);
      if (r.error) throw r.error;
      return action;
    },
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["followed-artisans", user?.id] });
      toast.success({ follow: "Ahora sigues a este taller", unfollow: "Dejaste de seguir a este taller", "notify-on": "Notificaciones activadas", "notify-off": "Notificaciones desactivadas" }[a]);
    },
    onError: () => toast.error("No se pudo actualizar. Inténtalo de nuevo."),
  });

  if (loading || user?.id === artisanId) return null;
  if (!user || !roles.includes("buyer")) {
    if (user) return null;
    return (
      <Button asChild variant="secondary" className="rounded-full">
        <Link to="/login"><Heart className="mr-1 h-4 w-4" /> Inicia sesión para seguir</Link>
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
      <Button variant={follow ? "secondary" : "default"} className="rounded-full" disabled={m.isPending} onClick={() => m.mutate(follow ? "unfollow" : "follow")}>
        <Heart className={`mr-1 h-4 w-4 ${follow ? "fill-current" : ""}`} /> {follow ? "Siguiendo" : "Seguir"}
      </Button>
      {follow && (
        <Button variant="outline" className="rounded-full border-current bg-transparent text-inherit hover:bg-background/10 hover:text-inherit" disabled={m.isPending} onClick={() => m.mutate(follow.notify ? "notify-off" : "notify-on")}>
          {follow.notify ? <><BellOff className="mr-1 h-4 w-4" /> Desactivar notificaciones</> : <><Bell className="mr-1 h-4 w-4" /> Activar notificaciones</>}
        </Button>
      )}
    </div>
  );
}

export function NotificationsBell() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data: n, error } = await supabase.from("notifications").select("id, product_id, artisan_id, kind, read_at, created_at, products(name)").order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      const ids = [...new Set((n ?? []).map((x) => x.artisan_id))];
      const { data: a } = ids.length ? await supabase.from("public_artisans").select("artisan_id, workshop_name").in("artisan_id", ids) : { data: [] };
      const names = new Map((a ?? []).map((x) => [x.artisan_id, x.workshop_name]));
      return (n ?? []).map((x) => ({ ...x, workshop: names.get(x.artisan_id) ?? "Un taller" }));
    },
  });
  const unread = data.filter((n) => !n.read_at).length;
  const { data: pickupAlerts = [] } = useQuery({ queryKey: ["pickup-alerts", user?.id], enabled: !!user, refetchInterval: 30000, queryFn: async () => {
    const { data, error } = await supabase.rpc("pickup_alerts");
    if (error) throw error;
    return data;
  } });
  const pickupUnread = pickupAlerts.filter((n) => !n.seen).length;
  const markRead = async (open: boolean) => {
    if (!open) return;
    if (unread) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    if (pickupUnread) await supabase.rpc("mark_pickup_alerts_read");
    qc.invalidateQueries({ queryKey: ["notifications", user?.id] });
    qc.invalidateQueries({ queryKey: ["pickup-alerts", user?.id] });
  };
  return (
    <Popover onOpenChange={markRead}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-11 w-11 [&_svg]:size-6" aria-label={`Notificaciones, ${unread + pickupUnread} sin leer`}>
          <Bell className="h-6 w-6" />
          {unread + pickupUnread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-sm font-semibold leading-none text-primary-foreground">{unread + pickupUnread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <p className="border-b px-4 py-3 font-display font-semibold">Notificaciones</p>
        {pickupAlerts.length > 0 && <ul className="max-h-60 overflow-y-auto">{pickupAlerts.map((n) => <li key={n.id} className="border-b"><Link to="/mi-cuenta/pedidos/$id" params={{ id: n.order_id }} className={`block px-4 py-3 text-sm hover:bg-muted ${n.seen ? "" : "bg-accent/30"}`}><span className="font-medium">{n.message.startsWith("Pedido #") ? "Actualización de pedido" : "Recojo en taller"}</span><span className="block">{n.message}</span><span className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("es-PE", { timeZone: "America/Lima" })}</span></Link></li>)}</ul>}
        {data.length === 0 && pickupAlerts.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">Aún no tienes novedades. Sigue a un taller y activa sus notificaciones.</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto">
            {data.map((n) => (
              <li key={n.id} className="border-b last:border-0">
                <Link to="/producto/$id" params={{ id: n.product_id }} className={`block px-4 py-3 text-sm hover:bg-muted ${n.read_at ? "" : "bg-accent/30"}`}>
                  <span className="font-medium">{followNotificationText(n.kind, n.workshop, n.products?.name)}</span>
                  <span className="block text-xs text-primary">{n.kind === "restock" ? "Comprar ahora" : "Ver la pieza"}</span>
                  <span className="block text-xs text-muted-foreground">{new Date(n.created_at).toLocaleDateString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function ArtisanOrdersBell() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["artisan-order-notifications", user?.id];
  const { data = [] } = useQuery({
    queryKey: key,
    enabled: !!user,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("artisan_order_notifications")
        .select("id, order_id, order_number, product_name, quantity, created_at, read_at")
        .eq("artisan_id", user?.id ?? "")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });
  const verificationKey = ["artisan-verification-notification", user?.id];
  const { data: verification } = useQuery({
    queryKey: verificationKey,
    enabled: !!user,
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase.from("artisan_verification_notifications")
        .select("artisan_id, approved_at, read_at").eq("artisan_id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const unread = data.filter((n) => !n.read_at).length + (verification && !verification.read_at ? 1 : 0);
  const markVerificationRead = async () => {
    if (!user || !verification || verification.read_at) return;
    const { error } = await supabase.from("artisan_verification_notifications")
      .update({ read_at: new Date().toISOString() }).eq("artisan_id", user.id).eq("approved_at", verification.approved_at).is("read_at", null);
    if (error) { toast.error("No se pudo marcar el aviso como leído"); return; }
    qc.invalidateQueries({ queryKey: verificationKey });
  };
  const markRead = async (id: string) => {
    await supabase.from("artisan_order_notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
    qc.invalidateQueries({ queryKey: key });
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-11 w-11 [&_svg]:size-6" aria-label={`Notificaciones, ${unread} sin leer`}>
          <Bell className="h-6 w-6" />
          {unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-sm font-semibold leading-none text-primary-foreground">{unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <p className="border-b px-4 py-3 font-display font-semibold">Notificaciones</p>
        {verification && <Link to="/artesano/taller" onClick={() => void markVerificationRead()} className={`block border-b px-4 py-3 text-sm hover:bg-muted ${verification.read_at ? "" : "bg-accent/30"}`}>
          <span className="flex items-center gap-2 font-medium"><BadgeCheck className="h-4 w-4 text-secondary" />¡Tu taller ha sido verificado!</span>
          <span className="mt-1 block">Taller verificado</span>
          <span className="block text-xs text-muted-foreground">{new Date(verification.approved_at).toLocaleString("es-PE", { timeZone: "America/Lima" })}</span>
        </Link>}
        {data.length === 0 ? (
          !verification && <p className="px-4 py-6 text-center text-sm text-muted-foreground">Aún no tienes pedidos nuevos.</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto">
            {data.map((n) => (
              <li key={n.id} className="border-b last:border-0">
                <Link to="/artesano/pedidos" search={{ pedido: n.order_id }} onClick={() => markRead(n.id)} className={`block px-4 py-3 text-sm hover:bg-muted ${n.read_at ? "" : "bg-accent/30"}`}>
                  <span className="font-medium">¡Nuevo pedido recibido!</span>
                  <span className="block">Tienes una compra de {n.product_name} ×{n.quantity}</span>
                  <span className="block text-xs text-muted-foreground">Pedido #{n.order_number} · {new Date(n.created_at).toLocaleString("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
