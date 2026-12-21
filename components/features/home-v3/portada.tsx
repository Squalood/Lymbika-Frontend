import Image from "next/image";
import { BadgeCheck, Building, Users } from "lucide-react";
import CotizadorRapido, { type CirugiaRapida } from "./cotizador-rapido";
import { PACIENTES_ATENDIDOS, PORTADA } from "./contenido";

type PortadaProps = {
  cirugias: CirugiaRapida[];
  buscador?: { placeholder?: string; boton?: string; sugerencias?: string[] | null };
  hospitales: number;
  centros: number;
  satisfaccion?: string | null;
};

const MASCARA_ISOTIPO = {
  WebkitMaskImage: "url(/logos/isotipo-lymbika.svg)",
  maskImage: "url(/logos/isotipo-lymbika.svg)",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
  WebkitMaskSize: "contain",
  maskSize: "contain",
} as const;

/**
 * Inicio de la home v3. Azul primario del sitio (el mismo `bg-primary` del hero anterior y de
 * los botones de Adrián), el Dr. Parra recortado con el isotipo de Lymbika esquinado detrás de la
 * cabeza (como en la página de Juárez) y el cotizador al frente: el paciente ve precio y botón
 * sin bajar. El navbar de la home va encima con letra blanca. Único <h1> de la página.
 */
export default function Portada({ cirugias, buscador, hospitales, centros, satisfaccion }: PortadaProps) {
  const sellos = [
    { icono: Users, valor: `+${PACIENTES_ATENDIDOS}`, texto: "pacientes atendidos" },
    hospitales > 0 ? { icono: Building, valor: String(hospitales), texto: "hospitales en la red" } : null,
    satisfaccion ? { icono: BadgeCheck, valor: satisfaccion, texto: "de satisfacción" } : null,
  ].filter((s): s is { icono: typeof Users; valor: string; texto: string } => s !== null);

  return (
    <section className="relative overflow-hidden bg-primary text-white">
      <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-[#132a8a]" aria-hidden />
      <div className="absolute -left-40 top-1/3 h-[30rem] w-[30rem] rounded-full bg-white/10 blur-3xl" aria-hidden />

      <div className="relative mx-auto grid max-w-6xl gap-6 px-5 pt-40 sm:pt-44 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4">
        <div className="pb-2 lg:pb-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#c8f031] ring-1 ring-white/20">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c8f031]" aria-hidden />
            {PORTADA.kicker}
          </p>
          <h1 className="mt-5 text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl lg:text-[3.6rem]">{PORTADA.titulo}</h1>
          <p className="mt-4 max-w-xl text-base text-blue-50/90 sm:text-lg">{PORTADA.descripcion}</p>
          <div className="mt-7 max-w-xl">
            <CotizadorRapido cirugias={cirugias} buscador={buscador} />
          </div>
          <p className="mt-4 text-sm text-blue-50/80">
            ¿Eres empresa o institución?{" "}
            <a href="#organizaciones" className="font-semibold text-[#c8f031] underline-offset-4 hover:underline">
              {PORTADA.ctaOrganizacion}
            </a>
          </p>
        </div>

        <figure className="relative mx-auto h-[25rem] w-full max-w-md self-end sm:h-[32rem] lg:h-[40rem] lg:max-w-none">
          {/* Isotipo esquinado detrás de la cabeza. */}
          <span
            className="absolute right-[-14%] top-[-6%] aspect-square w-[84%] bg-white/[0.16] lg:right-[-16%] lg:top-[-4%] lg:w-[88%]"
            style={MASCARA_ISOTIPO}
            aria-hidden
          />
          <Image
            src="/unidades/rc-farma/dr-parra-recorte.webp"
            alt="Dr. Gabriel Omar Parra Pizarro, fundador de Lymbika"
            width={750}
            height={968}
            priority
            unoptimized
            className="absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 object-contain object-bottom drop-shadow-2xl"
          />
          <ul className="absolute bottom-20 left-0 space-y-2 sm:bottom-28 lg:-left-6 lg:bottom-40">
            {sellos.map(({ icono: Icono, valor, texto }) => (
              <li key={texto} className="flex items-center gap-2.5 rounded-2xl bg-white/95 px-3 py-2 text-navy shadow-xl">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icono className="h-4 w-4" aria-hidden />
                </span>
                <span className="leading-tight">
                  <span className="block text-base font-bold">{valor}</span>
                  <span className="text-xs text-navy/70">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
          <figcaption className="absolute bottom-4 right-0 rounded-2xl bg-navy/85 px-4 py-2 text-right text-xs text-blue-100 lg:bottom-8">
            <span className="block text-sm font-semibold text-white">Dr. Gabriel Omar Parra Pizarro</span>
            Fundador de Lymbika · {centros} espacios en Chihuahua
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
