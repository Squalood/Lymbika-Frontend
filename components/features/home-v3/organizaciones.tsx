import { Check } from "lucide-react";
import { ORGANIZACIONES } from "./contenido";
import FormularioOrganizacion from "./formulario-organizacion";

type OrganizacionesProps = {
  /** Del bloque «home.are-doctors-section» de Strapi, que ya se usa para organizaciones. */
  badge?: string;
  titulo?: string;
  descripcion?: string;
  beneficios?: string[];
};

/** Quita etiquetas: el título de Strapi trae `<br />` y aquí se pinta como texto, no como HTML. */
const textoPlano = (valor?: string) => valor?.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").trim() || undefined;

export default function Organizaciones({ badge, titulo, descripcion, beneficios }: OrganizacionesProps) {
  const lista = beneficios?.filter(Boolean).length ? beneficios.filter(Boolean) : ORGANIZACIONES.beneficios;

  return (
    <section
      id="organizaciones"
      className="scroll-mt-24 bg-navy py-14 text-white sm:py-20"
      aria-labelledby="organizaciones-titulo"
    >
      <div className="mx-auto max-w-6xl px-5">
        <p className="text-sm font-semibold uppercase tracking-wider text-[#c8f031]">
          {textoPlano(badge) ?? ORGANIZACIONES.badge}
        </p>
        <h2 id="organizaciones-titulo" className="mt-2 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          {textoPlano(titulo) ?? ORGANIZACIONES.titulo}
        </h2>
        <p className="mt-4 max-w-2xl text-blue-100">{textoPlano(descripcion) ?? ORGANIZACIONES.descripcion}</p>

        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORGANIZACIONES.segmentos.map((s) => (
            <li key={s.clave} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <h3 className="font-semibold text-white">{s.titulo}</h3>
              <p className="mt-1 text-sm text-blue-100/80">{s.detalle}</p>
            </li>
          ))}
        </ul>

        <div className="mt-10 grid gap-8 rounded-3xl bg-white p-6 text-navy sm:p-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h3 className="text-2xl font-bold">Hablemos de tu población</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Te contacta un coordinador de cuentas en menos de un día hábil.
            </p>
            <ul className="mt-5 space-y-2">
              {lista.map((b) => (
                <li key={b} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  {b}
                </li>
              ))}
            </ul>
          </div>
          <FormularioOrganizacion segmentos={ORGANIZACIONES.segmentos.map((s) => ({ clave: s.clave, titulo: s.titulo }))} />
        </div>
      </div>
    </section>
  );
}
