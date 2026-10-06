import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AYNI Marketplace — Artesanía peruana con alma" },
      {
        name: "description",
        content: "AYNI conecta a compradores con artesanos del Perú. Crea tu cuenta como comprador o artesano.",
      },
      { property: "og:title", content: "AYNI Marketplace — Artesanía peruana con alma" },
      {
        property: "og:description",
        content: "AYNI conecta a compradores con artesanos del Perú.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-secondary">
            Reciprocidad · Comunidad · Oficio
          </p>
          <h1 className="mt-4 font-display text-5xl font-semibold leading-tight text-earth md:text-6xl">
            Artesanía peruana, de las manos que la crean a tu hogar.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            AYNI es un marketplace donde compradores y artesanos se encuentran en un intercambio justo.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/registro">Crear cuenta</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/login">Iniciar sesión</Link>
            </Button>
          </div>
        </div>
        <div className="rounded-3xl bg-earth p-10 text-earth-foreground">
          <p className="font-display text-7xl font-semibold">ayni</p>
          <p className="mt-4 text-lg opacity-90">
            En quechua: “hoy por ti, mañana por mí”. La ayuda mutua que sostiene a las comunidades andinas.
          </p>
          <div className="mt-8 flex gap-2">
            <span className="h-3 w-12 rounded-full bg-primary" />
            <span className="h-3 w-12 rounded-full bg-secondary" />
            <span className="h-3 w-12 rounded-full bg-background" />
          </div>
        </div>
      </section>
    </main>
  );
}
