import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { ALIADOS, ORGANIZACIONES } from "./contenido";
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

/** Empresas, instituciones y médicos: propuesta corta; segmentos y formulario se despliegan. */
export default function Organizaciones({ badge, titulo, descripcion, beneficios }: OrganizacionesProps) {
  const lista = beneficios?.filter(Boolean).length ? beneficios.filter(Boolean) : ORGANIZACIONES.beneficios;

  return (
    <section id="organizaciones" className="scroll-mt-4 bg-navy py-9 text-white sm:py-20" aria-labelledby="organizaciones-titulo">
      <div className="mx-auto max-w-6xl px-5">
        <p className="text-sm font-semibold text-[#c8f031]">{textoPlano(badge) ?? ORGANIZACIONES.badge}</p>
        <h2 id="organizaciones-titulo" className="mt-1 max-w-3xl text-2xl font-bold tracking-tight sm:text-4xl">{textoPlano(titulo) ?? ORGANIZACIONES.titulo}</h2>
        <p className="mt-2 max-w-2xl text-sm text-blue-100 sm:text-base">{textoPlano(descripcion) ?? ORGANIZACIONES.descripcion}</p>

        <details className="group mt-5">
          <summary className="flex min-h-12 w-full cursor-pointer list-none items-center justify-center gap-2 rounded-full bg-white px-6 font-semibold text-navy hover:bg-blue-50 sm:w-fit [&::-webkit-details-marker]:hidden">
            Solicitar una propuesta <ChevronDown className="h-5 w-5 transition group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="mt-6 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {ORGANIZACIONES.segmentos.map((s) => (
              <li key={s.clave}><h3 className="font-semibold">{s.titulo}</h3><p className="text-blue-100">{s.detalle}</p></li>
            ))}
          </ul>
          <div className="mt-6 grid gap-6 rounded-3xl bg-white p-5 text-navy sm:p-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h3 className="text-2xl font-bold">Hablemos de tu población</h3>
              <p className="mt-2 text-sm text-slate-600">Te contacta un coordinador de cuentas en menos de un día hábil.</p>
              <ul className="mt-4 space-y-2">
                {lista.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {b}</li>
                ))}
              </ul>
            </div>
            <FormularioOrganizacion segmentos={ORGANIZACIONES.segmentos.map((s) => ({ clave: s.clave, titulo: s.titulo }))} />
          </div>
        </details>

        <Link href="/for-doctors" className="mt-2 inline-flex min-h-12 items-center gap-1 font-semibold text-white hover:underline">
          Soy médico y quiero unirme a la red <ArrowRight className="h-4 w-4 text-[#c8f031]" aria-hidden />
        </Link>

        <ul className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Con quién trabajamos">
          {ALIADOS.map((a) => (
            <li key={a.nombre} className="flex h-14 items-center justify-center rounded-xl bg-white px-3 sm:h-16">
              {a.emblema ? (
                <span className="flex h-8 items-center gap-1.5" title={a.nombre}>
                  <Image src={a.emblema} alt="" width={240} height={240} unoptimized className="h-full w-auto rounded-md" />
                  <span className="font-serif text-2xl font-semibold lowercase leading-none text-[#3b2a22]" aria-hidden>{a.texto ?? a.nombre}</span>
                  <span className="sr-only">{a.nombre}</span>
                </span>
              ) : a.logo ? (
                <Image src={a.logo} alt={a.nombre} width={a.ancho ?? 240} height={a.alto ?? 120} unoptimized className="max-h-10 w-auto max-w-full object-contain" />
              ) : (
                <span className="text-center text-sm font-bold text-navy">{a.nombre}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
