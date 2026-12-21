import Image from "next/image";
import { BadgeCheck, Building, Users } from "lucide-react";
import CotizadorRapido, { type CirugiaRapida } from "./cotizador-rapido";
import { FONDO_RED, PACIENTES_ATENDIDOS, PORTADA } from "./contenido";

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
 * Inicio de la home v3: el Dr. Parra recortado como en R+C y Juárez (pegado abajo sobre las olas
 * de la marca, que esconden el corte), con el isotipo esquinado detrás de la cabeza, y el
 * cotizador al frente. El navbar de la home va encima con letra blanca. Único <h1> de la página.
 */
export default function Portada({ cirugias, buscador, hospitales, centros, satisfaccion }: PortadaProps) {
  const sellos = [
    { icono: Users, valor: `+${PACIENTES_ATENDIDOS}`, texto: "pacientes atendidos", giro: "-rotate-2" },
    hospitales > 0 ? { icono: Building, valor: String(hospitales), texto: "hospitales en la red", giro: "rotate-1" } : null,
    satisfaccion ? { icono: BadgeCheck, valor: satisfaccion, texto: "de satisfacción", giro: "-rotate-1" } : null,
  ].filter((s): s is { icono: typeof Users; valor: string; texto: string; giro: string } => s !== null);

  return (
    <section className="relative overflow-hidden text-white" style={FONDO_RED}>
      <style>{`
        @keyframes lym-flota{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-3%,4%) scale(1.08)}}
        @keyframes lym-sube{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:no-preference){
          .lym-mancha{animation:lym-flota 16s ease-in-out infinite}
          .lym-sello{animation:lym-sube .7s cubic-bezier(.2,.8,.2,1) both}
        }
      `}</style>
      <div className="lym-mancha absolute -right-24 top-10 h-[26rem] w-[26rem] rounded-full bg-[#2f6fe4]/30 blur-3xl" aria-hidden />
      <div
        className="lym-mancha absolute -left-20 bottom-24 h-[20rem] w-[20rem] rounded-full bg-[#0f9d8a]/30 blur-3xl [animation-delay:-6s]"
        aria-hidden
      />

      <div className="relative mx-auto grid max-w-6xl gap-6 px-5 pt-40 sm:pt-44 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4">
        <div className="relative z-10 pb-4 lg:pb-28">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#c8f031] ring-1 ring-white/20">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c8f031]" aria-hidden />
            {PORTADA.kicker}
          </p>
          <h1 className="mt-5 text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl lg:text-[3.6rem]">
            Tu cirugía, <span className="text-[#c8f031]">coordinada</span> de principio a fin.
          </h1>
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

        <figure className="relative mx-auto h-[25rem] w-full max-w-md self-end sm:h-[32rem] lg:h-[41rem] lg:max-w-none">
          {/* Isotipo esquinado detrás de la cabeza, en lima como en Juárez. */}
          <span
            className="absolute right-[-12%] top-[-4%] aspect-square w-[82%] bg-[#c8f031]/25 lg:right-[-14%] lg:top-[-2%] lg:w-[86%]"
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
            className="absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 object-contain object-bottom"
          />
          <ul className="absolute bottom-24 left-0 z-20 space-y-2 sm:bottom-32 lg:-left-8 lg:bottom-44">
            {sellos.map(({ icono: Icono, valor, texto, giro }, i) => (
              <li
                key={texto}
                className={`lym-sello flex w-fit items-center gap-2.5 rounded-2xl bg-white px-3 py-2 text-navy shadow-xl ${giro}`}
                style={{ animationDelay: `${0.25 + i * 0.12}s` }}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#c8f031] text-navy">
                  <Icono className="h-4 w-4" aria-hidden />
                </span>
                <span className="leading-tight">
                  <span className="block text-base font-bold">{valor}</span>
                  <span className="text-xs text-navy/70">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
          <figcaption className="absolute bottom-16 right-0 z-20 rounded-xl bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-navy sm:hidden">
            Dr. Gabriel Omar Parra Pizarro · Fundador
          </figcaption>
        </figure>
      </div>

      {/* Olas de la marca (como las de R+C y Juárez): lima, azul y el gris claro de la sección
          siguiente. Tapan el corte del recorte y unen el inicio con la página. */}
      <svg
        className="pointer-events-none relative z-10 -mt-16 block h-24 w-full sm:-mt-20 sm:h-28"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d="M0 40 C320 0 640 80 960 36 C1180 6 1320 30 1440 18 V120 H0Z" fill="#c8f031" />
        <path d="M0 62 C300 30 660 96 980 60 C1200 36 1340 56 1440 46 V120 H0Z" fill="#1f4fd8" />
        <path d="M0 86 C360 62 700 112 1040 84 C1240 68 1360 82 1440 76 V120 H0Z" fill="#f8fafc" />
      </svg>
      <p className="absolute bottom-3 right-5 z-20 hidden text-right sm:block text-[11px] font-semibold text-navy/70 sm:right-8">
        Dr. Gabriel Omar Parra Pizarro · Fundador de Lymbika · {centros} espacios en Chihuahua
      </p>
    </section>
  );
}
