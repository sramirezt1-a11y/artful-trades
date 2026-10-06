import { createFileRoute, Link } from "@tanstack/react-router";
import { Hammer, ShoppingBag } from "lucide-react";

export const Route = createFileRoute("/registro/")({
  head: () => ({
    meta: [
      { title: "Crear cuenta — AYNI" },
      { name: "description", content: "Elige cómo quieres unirte a AYNI: como comprador o como artesano." },
      { property: "og:title", content: "Crear cuenta — AYNI" },
      { property: "og:description", content: "Únete a AYNI como comprador o artesano." },
    ],
  }),
  component: RegistroChoice,
});

function RegistroChoice() {
  const options = [
    {
      to: "/registro/comprador" as const,
      icon: ShoppingBag,
      title: "Soy comprador",
      text: "Descubre y compra piezas únicas hechas a mano.",
      tone: "bg-primary text-primary-foreground",
    },
    {
      to: "/registro/artesano" as const,
      icon: Hammer,
      title: "Soy artesano",
      text: "Registra tu taller y comparte tu oficio con el mundo.",
      tone: "bg-secondary text-secondary-foreground",
    },
  ];
  return (
    <main className="mx-auto max-w-4xl px-4 py-16">
      <h1 className="text-center font-display text-4xl font-semibold text-earth">¿Cómo quieres unirte?</h1>
      <p className="mt-3 text-center text-muted-foreground">Elige el tipo de cuenta que deseas crear.</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {options.map((o) => (
          <Link
            key={o.to}
            to={o.to}
            className="group rounded-2xl border border-border bg-card p-8 transition hover:-translate-y-1 hover:shadow-md"
          >
            <span className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${o.tone}`}>
              <o.icon className="h-6 w-6" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-semibold text-earth">{o.title}</h2>
            <p className="mt-2 text-muted-foreground">{o.text}</p>
            <span className="mt-4 inline-block font-medium text-primary group-hover:underline">Continuar →</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
