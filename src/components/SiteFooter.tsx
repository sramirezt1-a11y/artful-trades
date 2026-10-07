import { Link } from "@tanstack/react-router";

const Soon = ({ children }: { children: string }) => (
  <li className="opacity-60" title="Próximamente">{children}</li>
);

export function SiteFooter() {
  return (
    <footer className="bg-earth text-earth-foreground">
      <div className="h-1.5 andean-band" aria-hidden />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <p className="font-display text-3xl font-semibold">AYNI</p>
          <p className="mt-3 text-sm opacity-80">Artesanía peruana con comercio justo.</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">Explora</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link to="/catalogo" className="hover:underline">Catálogo</Link></li>
            <li><Link to="/" hash="categorias" className="hover:underline">Categorías</Link></li>
            <li><Link to="/" hash="artesanos" className="hover:underline">Artesanos</Link></li>
            <li><Link to="/" hash="como-funciona" className="hover:underline">Cómo funciona</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">Vende con AYNI</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link to="/registro/artesano" className="hover:underline">Ser artesano</Link></li>
            <li><Link to="/artesano/taller" className="hover:underline">Registrar taller</Link></li>
            <li><Link to="/artesano/productos/nuevo" className="hover:underline">Publicar productos</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">Ayuda</p>
          <ul className="mt-4 space-y-2 text-sm">
            <Soon>Preguntas frecuentes</Soon>
            <Soon>Contacto</Soon>
            <li><Link to="/mi-cuenta/pedidos" className="hover:underline">Seguimiento de pedidos</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">Legal</p>
          <ul className="mt-4 space-y-2 text-sm">
            <Soon>Términos y condiciones</Soon>
            <Soon>Política de privacidad</Soon>
            <Soon>Libro de Reclamaciones</Soon>
          </ul>
        </div>
      </div>
      <p className="border-t border-earth-foreground/15 py-5 text-center text-xs opacity-70">© 2026 AYNI · Hecho en Perú</p>
    </footer>
  );
}
