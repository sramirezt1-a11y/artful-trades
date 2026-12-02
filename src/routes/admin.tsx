import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownWideNarrow,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LayoutDashboard,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Users,
  X,
  FileClock,
  RefreshCw,
  Trash2,
  RotateCcw,
  ShoppingBag,
  Package,
  HandCoins,
  BarChart3,
  UserRound,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { useState } from "react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminArtisanRows, adminStatusCounts } from "@/lib/admin-dashboard";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { getAdminCommercialData, listArtisansForReview, reviewArtisan, setWorkshopVisibility } from "@/lib/admin.functions";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminBuyers, AdminOrders, AdminProducts } from "@/components/admin/AdminManagement";
import { AdminCommissions, AdminReports, ArtisanPerformanceDialog } from "@/components/admin/AdminReports";
import {
  canReviewWorkshop,
  registrationRequirements,
  verificationLabels,
} from "@/lib/verification";
import { locationText } from "@/lib/artisan";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Administración privada — AYNI" },
      {
        name: "description",
        content: "Revisión privada de los talleres artesanales registrados en AYNI.",
      },
      { property: "og:title", content: "Administración privada — AYNI" },
      {
        property: "og:description",
        content: "Revisión de talleres por el equipo autorizado de AYNI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => (
    <ProtectedRoute role="admin">
      <AdminPanel />
    </ProtectedRoute>
  ),
});

function AdminPanel() {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const load = useServerFn(listArtisansForReview);
  const loadCommercial = useServerFn(getAdminCommercialData);
  const review = useServerFn(reviewArtisan);
  const setVisibility = useServerFn(setWorkshopVisibility);
  const [visibilityTarget, setVisibilityTarget] = useState<string | null>(null);
  const {
    data: artisans = [],
    isPending,
    isError,
    refetch,
  } = useQuery({ queryKey: ["admin-artisans", user?.id], queryFn: () => load() });
  const {
    data: commercial,
    isPending: commercialPending,
    isError: commercialError,
  } = useQuery({ queryKey: ["admin-commercial", user?.id], queryFn: () => loadCommercial(), staleTime: 30_000 });
  const [performanceId, setPerformanceId] = useState<string | null>(null);
  const performance = artisans.find((artisan) => artisan.user_id === performanceId) ?? null;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [department, setDepartment] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [section, setSection] = useState("overview");
  const setStatus = (status: string) => {
    setFilter(status);
    setPage(1);
  };
  const counts = adminStatusCounts(artisans);
  const departments = [
    ...new Set(
      artisans.filter((w) => !w.hidden_at).map((w) => w.province?.department?.name).filter((name): name is string => !!name),
    ),
  ].sort((a, b) => a.localeCompare(b, "es"));
  const states = [
    {
      key: "pending",
      label: "Pendientes",
      fullLabel: "Pendiente de verificación",
      value: counts.pending,
      color: "var(--primary)",
      tone: "text-primary",
      icon: Clock3,
    },
    {
      key: "verified",
      label: "Verificados",
      fullLabel: "Taller verificado",
      value: counts.verified,
      color: "var(--secondary)",
      tone: "text-secondary",
      icon: BadgeCheck,
    },
    {
      key: "incomplete",
      label: "Incompletos",
      fullLabel: "Registro incompleto",
      value: counts.incomplete,
      color: "var(--muted)",
      tone: "text-muted-foreground",
      icon: FileClock,
    },
  ];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const selected = artisans.find((w) => w.user_id === selectedId);
  const target = artisans.find((w) => w.user_id === visibilityTarget);
  const visibilityChange = useMutation({
    mutationFn: () => {
      if (!target || !roles.includes("admin")) throw new Error("No autorizado");
      return setVisibility({ data: { artisanId: target.user_id, hidden: !target.hidden_at } });
    },
    onSuccess: async () => {
      toast.success(target?.hidden_at ? "Taller restaurado" : "Taller retirado del listado público");
      setVisibilityTarget(null);
      await qc.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });
  const requirements = selected ? registrationRequirements(selected) : [];
  const complete = requirements.every((r) => r.complete);
  const change = useMutation({
    mutationFn: (approve: boolean) => {
      if (!selected || !user || !canReviewWorkshop(roles, user.id, selected.user_id))
        throw new Error("No autorizado");
      return review({ data: { artisanId: selected.user_id, approve, note } });
    },
    onSuccess: async (_, approve) => {
      await Promise.all(
        ["admin-artisans", "workshop", "public-artisan", "catalog", "home-artisans"].map((key) =>
          qc.invalidateQueries({ queryKey: [key] }),
        ),
      );
      toast.success(approve ? "Taller verificado" : "Verificación rechazada");
      setSelectedId(null);
      setNote("");
    },
    onError: (error) => toast.error(error.message),
  });
  const rows = adminArtisanRows(artisans, query, filter, department, sort);
  const totalPages = Math.max(1, Math.ceil(rows.length / 8));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = rows.slice((currentPage - 1) * 8, currentPage * 8);
  const openReview = (id: string) => {
    setSelectedId(id);
    setNote("");
  };
  const navigateSection = (key: string, status: string) => {
    setSection(key);
    setStatus(status);
    setQuery("");
    setDepartment("all");
  };
  return (
    <div className="min-h-[calc(100dvh-84px)] border-b border-admin-line bg-admin-canvas lg:flex">
      <aside className="shrink-0 border-b border-admin-line bg-admin-surface lg:w-60 lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col px-4 py-5 lg:sticky lg:top-24 lg:h-[calc(100dvh-110px)] lg:px-5 lg:py-8">
          <div className="mb-5 flex items-center gap-3 px-2 lg:mb-9">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-semibold text-earth">Equipo AYNI</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Administración privada</p>
            </div>
          </div>
          <p className="mb-3 hidden px-3 text-xs font-semibold uppercase text-muted-foreground lg:block">
            Gestión administrativa
          </p>
          <nav aria-label="Menú de administración" className="flex flex-wrap gap-1.5 lg:flex-col">
            {[
              { key: "overview", label: "Resumen general", icon: LayoutDashboard, status: "all", count: null },
              { key: "artisans", label: "Gestión de artesanos", icon: Users, status: "all", count: counts.all },
              { key: "buyers", label: "Compradores", icon: UserRound, status: "all", count: commercial?.buyers.length ?? null },
              { key: "orders", label: "Pedidos", icon: ShoppingBag, status: "all", count: commercial?.orders.length ?? null },
              { key: "products", label: "Productos e inventario", icon: Package, status: "all", count: commercial?.products.length ?? null },
              { key: "commissions", label: "Comisiones AYNI", icon: HandCoins, status: "all", count: null },
              { key: "reports", label: "Reportes y métricas", icon: BarChart3, status: "all", count: null },
            ].map((item) => (
              <Button
                key={item.key}
                variant="ghost"
                aria-label={item.label}
                aria-current={section === item.key || (item.key === "artisans" && ["pending", "verified"].includes(section)) ? "page" : undefined}
                onClick={() => navigateSection(item.key, item.status)}
                className={`h-11 justify-start px-3 lg:w-full ${section === item.key ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : "text-muted-foreground"}`}
              >
                <item.icon />
                <span>{item.label}</span>
                {item.count !== null && (
                  <span className="ml-auto hidden min-w-5 text-right text-xs lg:block">
                    {isPending || isError ? "—" : item.count}
                  </span>
                )}
              </Button>
            ))}
          </nav>
          <div className="mt-auto hidden border-t border-admin-line px-2 pt-5 lg:block">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-secondary/10 text-secondary">
                <ShieldCheck className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">Administradora</p>
                <p className="text-xs text-muted-foreground">Acceso autorizado</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-9 lg:py-9 xl:px-12">
        <div className="mx-auto max-w-7xl">
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Administración</span>
            <ChevronRight className="size-3" />
            <span className="text-earth">Gestión administrativa y comercial</span>
          </div>
          <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-semibold text-earth sm:text-4xl">
                Panel de administración
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Gestión privada de talleres, compradores, pedidos, inventario y reportes
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-secondary">
              <ShieldCheck className="size-4" />
              Equipo autorizado
            </div>
          </header>
          {section === "overview" && <>
          <section
            aria-label="Estadísticas de artesanos"
            className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-5"
          >
            {[
              {
                key: "all",
                label: "Artesanos registrados",
                value: counts.all,
                icon: Users,
                tone: "text-earth",
              },
              ...states.map((state) => ({ ...state, label: state.fullLabel })),
            ].map((stat) => (
              <article
                key={stat.key}
                className="relative rounded-lg border border-admin-line bg-admin-surface p-4 sm:p-5"
              >
                <div className="mb-4 flex items-start justify-between gap-2">
                  <p className="max-w-40 text-xs font-medium text-muted-foreground sm:text-sm">
                    {stat.label}
                  </p>
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-md bg-admin-canvas ${stat.tone}`}
                  >
                    <stat.icon className="size-4" />
                  </span>
                </div>
                <div className="flex items-end justify-between gap-2">
                  <p className="text-3xl font-semibold text-earth">
                    {isPending || isError ? "—" : stat.value}
                  </p>
                  <Button
                    aria-label={`Filtrar: ${stat.label}`}
                    title={`Filtrar: ${stat.label}`}
                    variant="ghost"
                    size="icon"
                    className={stat.tone}
                    onClick={() => {
                      setSection(stat.key === "all" ? "artisans" : stat.key);
                      setStatus(stat.key);
                    }}
                  >
                    <ChevronRight />
                  </Button>
                </div>
              </article>
            ))}
          </section>
          <section
            aria-label="Estado de verificación"
            className="my-7 grid grid-cols-[minmax(0,1fr)] border-y border-admin-line py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-earth">
                  Estado de los talleres
                </h2>
                <span className="text-xs text-muted-foreground">Todos los registros</span>
              </div>
              {isPending || isError ? (
                <div className="flex h-44 items-center justify-center text-sm text-muted-foreground">
                  {isPending ? "Cargando estadísticas…" : "Estadísticas no disponibles"}
                </div>
              ) : (
                <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:gap-5">
                  <div
                    className="relative h-44 w-44 shrink-0"
                    role="img"
                    aria-label={`Total ${counts.all} talleres: ${counts.pending} pendientes, ${counts.verified} verificados y ${counts.incomplete} incompletos`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={counts.all ? states : [{ value: 1, color: "var(--admin-line)" }]}
                          dataKey="value"
                          innerRadius={62}
                          outerRadius={79}
                          stroke="var(--admin-canvas)"
                          strokeWidth={3}
                          paddingAngle={counts.all ? 3 : 0}
                          isAnimationActive={false}
                        >
                          {(counts.all
                            ? states
                            : [{ key: "empty", color: "var(--admin-line)" }]
                          ).map((state) => (
                            <Cell key={state.key} fill={state.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-semibold text-earth">{counts.all}</span>
                      <span className="text-xs text-muted-foreground">talleres</span>
                    </div>
                  </div>
                  <div className="min-w-0 w-full space-y-1 sm:flex-1">
                    {states.map((state) => (
                      <Button
                        key={state.key}
                        variant="ghost"
                        className="h-10 w-full justify-start px-2 text-sm"
                        onClick={() => setStatus(state.key)}
                      >
                        <span
                          className={`size-2.5 rounded-full ${state.key === "pending" ? "bg-primary" : state.key === "verified" ? "bg-secondary" : "bg-muted"}`}
                        />
                        <span>{state.label}</span>
                        <span className="ml-auto font-semibold">{state.value}</span>
                        <span className="w-10 text-right text-xs text-muted-foreground">
                          {counts.all ? Math.round((state.value / counts.all) * 100) : 0}%
                        </span>
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-6 border-t border-admin-line pt-5 lg:mt-0 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
              <h2 className="font-display text-xl font-semibold text-earth">
                Pendientes de revisión
              </h2>
              <div className="mt-4 divide-y divide-admin-line">
                {isPending ? (
                  <p className="py-4 text-sm text-muted-foreground">Cargando talleres…</p>
                ) : isError ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    No se pudieron cargar los registros.
                  </p>
                ) : (
                  artisans
                    .filter((w) => !w.hidden_at && w.verification_status === "pending")
                    .slice(0, 3)
                    .map((w) => (
                      <div key={w.user_id} className="flex items-center gap-3 py-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Store className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {w.workshop_name || "Taller sin nombre"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {w.profile?.full_name || "Nombre sin registrar"}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-primary"
                          onClick={() => openReview(w.user_id)}
                        >
                          Revisar
                          <ChevronRight />
                        </Button>
                      </div>
                    ))
                )}
                {!isPending && !isError && counts.pending === 0 && (
                  <div className="flex items-center gap-3 py-8 text-sm text-muted-foreground">
                    <Check className="size-5 text-secondary" />
                    No hay talleres pendientes de verificación.
                  </div>
                )}
              </div>
            </div>
          </section>
          <AdminOverview data={commercial} artisans={artisans} pending={commercialPending} error={commercialError} />
          </>}
          {["artisans", "pending", "verified"].includes(section) && <section aria-labelledby="artisans-title">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 id="artisans-title" className="font-display text-2xl font-semibold text-earth">
                  Artesanos registrados
                </h2>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                  {isPending || isError ? "—" : counts.all}
                </span>
              </div>
              <Button variant="ghost" size="sm" disabled={isPending} onClick={() => void refetch()}>
                <RefreshCw />
                Actualizar
              </Button>
            </div>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_220px_180px_180px]">
              <label className="relative">
                <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                <Input
                  aria-label="Buscar artesano"
                  className="h-10 border-admin-line bg-admin-surface pl-9"
                  placeholder="Buscar nombre, taller o correo…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <Select value={filter} onValueChange={setStatus}>
                <SelectTrigger
                  aria-label="Estado de verificación"
                  className="h-10 w-full border-admin-line bg-admin-surface"
                >
                  <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los estados</SelectItem>
                  {states.map((state) => (
                    <SelectItem key={state.key} value={state.key}>
                      {state.fullLabel}
                    </SelectItem>
                  ))}
                  <SelectItem value="hidden">Retirados</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={department}
                onValueChange={(value) => {
                  setDepartment(value);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  aria-label="Filtrar por departamento"
                  className="h-10 w-full border-admin-line bg-admin-surface"
                >
                  <MapPin className="size-4 shrink-0 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las regiones</SelectItem>
                  {departments.map((name) => (
                    <SelectItem value={name} key={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={sort}
                onValueChange={(value) => {
                  setSort(value);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  aria-label="Ordenar artesanos"
                  className="h-10 w-full border-admin-line bg-admin-surface"
                >
                  <ArrowDownWideNarrow className="size-4 shrink-0 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Más recientes</SelectItem>
                  <SelectItem value="oldest">Más antiguos</SelectItem>
                  <SelectItem value="name">Nombre: A–Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(query || filter !== "all" || department !== "all") && (
              <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>
                  {rows.length} {rows.length === 1 ? "resultado" : "resultados"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                    setDepartment("all");
                  }}
                >
                  <X />
                  Limpiar filtros
                </Button>
              </div>
            )}
            {isPending ? (
              <p role="status" className="py-16 text-center text-sm text-muted-foreground">
                Cargando talleres…
              </p>
            ) : isError ? (
              <div role="alert" className="py-12 text-center">
                <p>No se pudieron cargar los talleres.</p>
                <Button variant="outline" className="mt-3" onClick={() => void refetch()}>
                  Intentar de nuevo
                </Button>
              </div>
            ) : rows.length === 0 ? (
              <div className="border-y border-admin-line py-12 text-center">
                <Users className="mx-auto mb-3 size-7 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  No hay talleres con estos criterios.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-lg border border-admin-line bg-admin-surface">
                  <table className="w-full table-fixed text-left text-sm">
                    <caption className="sr-only">
                      Talleres registrados en AYNI y su estado de verificación
                    </caption>
                    <thead className="border-b border-admin-line bg-admin-canvas text-xs text-muted-foreground">
                      <tr>
                        <th scope="col" className="w-[46%] px-3 py-4 font-medium sm:w-auto sm:px-5">
                          Taller / Artesano
                        </th>
                        <th scope="col" className="hidden px-4 py-4 font-medium xl:table-cell">
                          Correo electrónico
                        </th>
                        <th scope="col" className="hidden w-36 px-4 py-4 font-medium md:table-cell">
                          Ubicación
                        </th>
                        <th
                          scope="col"
                          className="hidden w-28 px-4 py-4 font-medium 2xl:table-cell"
                        >
                          Registro
                        </th>
                        <th scope="col" className="w-[30%] px-2 py-4 font-medium sm:w-52 sm:px-4">
                          Estado
                        </th>
                        <th
                          scope="col"
                          className="w-[24%] px-2 py-4 text-right font-medium sm:w-28 sm:px-5"
                        >
                          Acción
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-admin-line">
                      {visibleRows.map((w) => (
                        <tr key={w.user_id} className="transition-colors hover:bg-admin-canvas">
                          <td className="px-3 py-4 sm:px-5">
                            <div className="flex items-center gap-3">
                              {w.avatarUrl ? (
                                <img
                                  src={w.avatarUrl}
                                  alt=""
                                  className="hidden size-10 shrink-0 rounded-full object-cover sm:block"
                                />
                              ) : (
                                <span className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-secondary/10 text-secondary sm:flex">
                                  <Store className="size-4" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="break-words font-semibold text-earth">
                                  {w.workshop_name || "Taller sin nombre"}
                                </p>
                                <p className="mt-1 break-words text-xs text-muted-foreground">
                                  {w.profile?.full_name || "Nombre sin registrar"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="hidden break-all px-4 py-4 text-xs text-muted-foreground xl:table-cell">
                            {w.profile?.email || "Sin registrar"}
                          </td>
                          <td className="hidden break-words px-4 py-4 text-xs text-muted-foreground md:table-cell">
                            {locationText(w) || "Sin registrar"}
                          </td>
                          <td className="hidden px-4 py-4 text-xs text-muted-foreground 2xl:table-cell">
                            {new Date(w.created_at).toLocaleDateString("es-PE")}
                          </td>
                          <td className="px-2 py-4 sm:px-4">
                            {w.hidden_at && <span className="mb-1 block text-xs font-medium text-destructive">Retirado</span>}
                            <span
                              className={`inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-[10px] font-medium sm:text-xs ${w.verification_status === "verified" ? "bg-secondary/10 text-secondary" : w.verification_status === "pending" ? "bg-primary/10 text-primary" : "bg-muted/60 text-muted-foreground"}`}
                            >
                              {w.verification_status === "verified" ? (
                                <BadgeCheck className="hidden size-3.5 shrink-0 sm:block" />
                              ) : (
                                <span className="hidden size-1.5 shrink-0 rounded-full bg-current sm:block" />
                              )}
                              <span>{verificationLabels[w.verification_status]}</span>
                            </span>
                          </td>
                          <td className="px-2 py-4 text-right sm:px-5">
                            <div className="flex flex-wrap justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-secondary"
                              onClick={() => setPerformanceId(w.user_id)}
                            >
                              Ver desempeño
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 border-admin-line bg-admin-surface px-2 text-primary sm:px-3"
                              onClick={() => openReview(w.user_id)}
                            >
                              Revisar
                              <ChevronRight className="hidden sm:block" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className={w.hidden_at ? "size-8 text-secondary" : "size-8 text-destructive"}
                              aria-label={`${w.hidden_at ? "Restaurar" : "Eliminar"} taller ${w.workshop_name || "sin nombre"}`}
                              title={w.hidden_at ? "Restaurar taller" : "Eliminar del listado público"}
                              onClick={() => setVisibilityTarget(w.user_id)}
                            >
                              {w.hidden_at ? <RotateCcw /> : <Trash2 />}
                            </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                  <p>
                    Mostrando {(currentPage - 1) * 8 + 1}–{Math.min(currentPage * 8, rows.length)}{" "}
                    de {rows.length} artesanos
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8 border-admin-line bg-admin-surface"
                      aria-label="Página anterior"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      <ChevronLeft />
                    </Button>
                    <span className="px-2">
                      {currentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8 border-admin-line bg-admin-surface"
                      aria-label="Página siguiente"
                      disabled={currentPage === totalPages}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      <ChevronRight />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </section>}
          {section === "buyers" && <AdminBuyers data={commercial} pending={commercialPending} error={commercialError} />}
          {section === "orders" && <AdminOrders data={commercial} artisans={artisans} pending={commercialPending} error={commercialError} />}
          {section === "products" && <AdminProducts data={commercial} artisans={artisans} pending={commercialPending} error={commercialError} />}
          {section === "commissions" && <AdminCommissions data={commercial} artisans={artisans} pending={commercialPending} error={commercialError} />}
          {section === "reports" && <AdminReports data={commercial} artisans={artisans} pending={commercialPending} error={commercialError} />}
        </div>
        <Dialog
          open={!!selected}
          onOpenChange={(open) => {
            if (!open && !change.isPending) setSelectedId(null);
          }}
        >
          <DialogContent className="max-h-[85dvh] overflow-y-auto border-admin-line bg-admin-surface sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="break-words">{selected?.workshop_name}</DialogTitle>
              <DialogDescription>Revisión del registro del taller</DialogDescription>
            </DialogHeader>
            {selected && (
              <div className="space-y-5">
                {selected.coverUrl && (
                  <img
                    src={selected.coverUrl}
                    alt={`Portada de ${selected.workshop_name}`}
                    className="aspect-[3/1] w-full rounded-md object-cover"
                  />
                )}
                <div className="flex items-center gap-3">
                  {selected.avatarUrl && (
                    <img
                      src={selected.avatarUrl}
                      alt={selected.profile?.full_name ?? "Artesano"}
                      className="h-16 w-16 rounded-full object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{selected.profile?.full_name}</p>
                    <Badge variant="secondary">
                      {verificationLabels[selected.verification_status]}
                    </Badge>
                  </div>
                </div>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  {[
                    ["Correo", selected.profile?.email],
                    ["Teléfono", selected.profile?.phone],
                    ["Ubicación", locationText(selected)],
                    [
                      "Dirección privada",
                      [selected.address_line, selected.address_number].filter(Boolean).join(" "),
                    ],
                    ["Referencia", selected.reference],
                    ["Código postal", selected.postal_code],
                    ["Registrado", new Date(selected.created_at).toLocaleDateString("es-PE")],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="mt-1 break-words">{value || "Sin registrar"}</dd>
                    </div>
                  ))}
                </dl>
                <section className="border-t border-border pt-4">
                  <h3 className="font-semibold">Descripción</h3>
                  <p className="mt-2 whitespace-pre-line break-words text-sm">
                    {selected.bio || "Sin registrar"}
                  </p>
                </section>
                {selected.story && (
                  <section>
                    <h3 className="font-semibold">Mi historia</h3>
                    <p className="mt-2 whitespace-pre-line break-words text-sm">{selected.story}</p>
                  </section>
                )}
                {[
                  ["Experiencia (años)", selected.years_experience],
                  ["Equipo", selected.team],
                  ["Significado del trabajo", selected.work_meaning],
                  ["Inspiración", selected.inspiration],
                  ["Instagram", selected.instagram_url],
                  ["Facebook", selected.facebook_url],
                  ["TikTok", selected.tiktok_url],
                  ["Video", selected.video_url],
                ]
                  .filter(([, value]) => value !== null && value !== "")
                  .map(([label, value]) => (
                    <div key={label}>
                      <p className="text-sm font-semibold">{label}</p>
                      <p className="break-all text-sm text-muted-foreground">{value}</p>
                    </div>
                  ))}
                {selected.verification_reviewed_at && (
                  <p className="text-sm text-muted-foreground">
                    Última revisión:{" "}
                    {new Date(selected.verification_reviewed_at).toLocaleString("es-PE")}
                  </p>
                )}
                {selected.verification_review_note && (
                  <p role="status" className="rounded-md bg-muted p-3 text-sm">
                    Motivo de rechazo: {selected.verification_review_note}
                  </p>
                )}
                <section className="border-t border-border pt-4">
                  <h3 className="font-semibold">Campos obligatorios</h3>
                  <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    {requirements.map((r) => (
                      <li key={r.label} className="flex items-center gap-2">
                        {r.complete ? (
                          <Check className="h-4 w-4 shrink-0 text-secondary" />
                        ) : (
                          <X className="h-4 w-4 shrink-0 text-destructive" />
                        )}
                        <span>
                          {r.label}: {r.complete ? "Completo" : "Falta completar"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
                {user && canReviewWorkshop(roles, user.id, selected.user_id) ? (
                  <div className="space-y-3 border-t border-border pt-4">
                    <label className="block text-sm font-medium" htmlFor="review-note">
                      Motivo del rechazo
                    </label>
                    <Textarea
                      id="review-note"
                      maxLength={1000}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <div className="flex flex-wrap justify-end gap-3">
                      <Button
                        variant="outline"
                        disabled={change.isPending || !note.trim()}
                        onClick={() => change.mutate(false)}
                      >
                        <X className="h-4 w-4" />
                        Rechazar
                      </Button>
                      <Button
                        disabled={
                          change.isPending ||
                          !complete ||
                          selected.verification_status === "verified"
                        }
                        onClick={() => change.mutate(true)}
                      >
                        <Check className="h-4 w-4" />
                        {change.isPending ? "Guardando…" : "Aprobar taller"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No puedes verificar tu propio taller.
                  </p>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
        <Dialog open={!!target} onOpenChange={(open) => { if (!open && !visibilityChange.isPending) setVisibilityTarget(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{target?.hidden_at ? "Restaurar taller" : "Eliminar del listado público"}</DialogTitle>
              <DialogDescription>
                {target?.hidden_at
                  ? `«${target.workshop_name || "Taller sin nombre"}» volverá a aparecer en los perfiles e historias públicos.`
                  : `«${target?.workshop_name || "Taller sin nombre"}» dejará de aparecer en los perfiles e historias públicos. Se conservarán su cuenta, productos y pedidos.`}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={visibilityChange.isPending} onClick={() => setVisibilityTarget(null)}>Cancelar</Button>
              <Button variant={target?.hidden_at ? "default" : "destructive"} disabled={visibilityChange.isPending} onClick={() => visibilityChange.mutate()}>
                {visibilityChange.isPending ? "Guardando…" : target?.hidden_at ? "Restaurar taller" : "Eliminar del listado público"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        <ArtisanPerformanceDialog artisan={performance} data={commercial} onClose={() => setPerformanceId(null)} />
      </main>
    </div>
  );
}
