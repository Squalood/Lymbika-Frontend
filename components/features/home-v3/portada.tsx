import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2, Check, ShieldCheck } from "lucide-react";
import HeroSearchBar from "@/components/hero-search-bar";
import { ETAPAS, PACIENTES_ATENDIDOS, PORTADA } from "./contenido";

type PortadaProps = {
  imagen?: string | null;
  buscador?: { placeholder?: string; boton?: string; sugerencias?: string[] | null };
  hospitales: number;
  centros: number;
  satisfaccion?: string | null;
};

/**
 * Hero de la home v3. Fondo navy porque el navbar de la home va encima, con letra blanca
 * (`components/navbar.tsx`, `pathname === "/"`). Único <h1> de la página.
 */
export default function Portada({ imagen, buscador, hospitales, centros, satisfaccion }: PortadaProps) {
  const cifras = [
    { valor: `+${PACIENTES_ATENDIDOS}`, texto: "pacientes atendidos" },
    hospitales > 0 ? { valor: String(hospitales), texto: "hospitales en la red" } : null,
    centros > 0 ? { valor: String(centros), texto: "espacios Lymbika" } : null,
    satisfaccion ? { valor: satisfaccion, texto: "de satisfacción" } : null,
  ].filter((c): c is { valor: string; texto: string } => c !== null);

  return (
    <section className="relative overflow-hidden bg-navy text-white">
      {imagen && (
        <Image
          src={imagen}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-20 object-[80%_50%]"
        />
      )}
      {/* Azul de marca a navy (el hero de siempre era bg-primary) y el isotipo de Lymbika grande,
          en blanco translúcido, como sello de fondo. */}
      <div className="absolute inset-0 bg-gradient-to-br from-navy via-navy/85 to-primary/80" aria-hidden />
      <div
        className="pointer-events-none absolute -right-24 top-24 h-[34rem] w-[34rem] bg-white/[0.06] sm:-right-10 lg:top-10 lg:h-[44rem] lg:w-[44rem]"
        style={{
          WebkitMaskImage: "url(/logos/isotipo-lymbika.svg)",
          maskImage: "url(/logos/isotipo-lymbika.svg)",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          WebkitMaskSize: "contain",
          maskSize: "contain",
        }}
        aria-hidden
      />
      <div
        className="absolute -left-32 bottom-0 h-[24rem] w-[24rem] rounded-full bg-[#c8f031]/10 blur-3xl"
        aria-hidden
      />

      <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-44 sm:pt-48 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pb-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-wider text-[#c8f031]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c8f031]" aria-hidden />
            {PORTADA.kicker}
          </p>
          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            {PORTADA.titulo}
          </h1>
          <p className="mt-5 max-w-xl text-base text-blue-100 sm:text-lg">{PORTADA.descripcion}</p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/case/start"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#c8f031] px-6 py-3.5 font-semibold text-navy shadow-lg shadow-[#c8f031]/20 transition hover:brightness-95"
            >
              {PORTADA.ctaPaciente}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href="#organizaciones"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
            >
              <Building2 className="h-4 w-4" aria-hidden />
              {PORTADA.ctaOrganizacion}
            </a>
          </div>

          <HeroSearchBar
            className="mt-6 max-w-xl"
            placeholder={buscador?.placeholder}
            buttonText={buscador?.boton}
            suggestions={buscador?.sugerencias ?? undefined}
          />
        </div>

        <TarjetaCaso />
      </div>

      {cifras.length > 0 && (
        <div className="relative border-t border-white/10 bg-white/[0.03]">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-4 px-5 py-6 sm:grid-cols-4">
            {cifras.map((c) => (
              <div key={c.texto} className="text-center sm:text-left">
                <dt className="sr-only">{c.texto}</dt>
                <dd>
                  <span className="block text-2xl font-bold text-white sm:text-3xl">{c.valor}</span>
                  <span className="text-sm text-blue-200">{c.texto}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}

/**
 * Cómo se ve un caso coordinado: las etapas con la primera hecha. Ilustra el producto
 * (seguimiento del caso) sin burbujas de chat ni «IA» decorativa.
 */
function TarjetaCaso() {
  return (
    <div className="hidden rounded-3xl border border-white/10 bg-white/[0.06] p-6 shadow-2xl backdrop-blur lg:block">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold text-white">
          <span
            className="h-6 w-6 bg-[#c8f031]"
            style={{
              WebkitMaskImage: "url(/logos/isotipo-lymbika.svg)",
              maskImage: "url(/logos/isotipo-lymbika.svg)",
              WebkitMaskSize: "contain",
              maskSize: "contain",
              WebkitMaskRepeat: "no-repeat",
              maskRepeat: "no-repeat",
            }}
            aria-hidden
          />
          Tu caso Lymbika
        </p>
        <span className="rounded-full bg-[#c8f031] px-2.5 py-0.5 text-xs font-semibold text-navy">En coordinación</span>
      </div>
      <ol className="mt-5 space-y-4">
        {ETAPAS.map((etapa, i) => (
          <li key={etapa.titulo} className="flex gap-3">
            <span
              className={
                i === 0
                  ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#c8f031] text-navy"
                  : i === 1
                    ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#c8f031] text-xs font-bold text-[#c8f031]"
                    : "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/20 text-xs text-white/60"
              }
            >
              {i === 0 ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
            </span>
            <div>
              <p className={i < 2 ? "text-sm font-semibold text-white" : "text-sm font-semibold text-white/60"}>
                {etapa.titulo}
              </p>
              <p className="text-xs text-blue-200/80">{etapa.detalle}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex items-center gap-2 rounded-2xl bg-white/5 p-3 text-xs text-blue-100">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#c8f031]" aria-hidden />
        Un coordinador humano revisa cada caso; la IA ordena tus estudios, precios y citas.
      </div>
    </div>
  );
}
