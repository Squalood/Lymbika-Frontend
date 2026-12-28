import Image from "next/image";
import { BadgeCheck, Building, MapPin, Phone, Users } from "lucide-react";
import WhatsAppTrigger from "@/components/whatsapp-trigger";
import type { CirugiaRapida } from "./buscador-cirugia";
import CotizadorRapido from "./cotizador-rapido";
import { PACIENTES_ATENDIDOS, PORTADA } from "./contenido";

type PortadaProps = {
  /** WhatsApp ya con formato, para la franja de contacto en celular. */
  telefono: string;
  cirugias: CirugiaRapida[];
  buscador?: { placeholder?: string; boton?: string; sugerencias?: string[] | null };
  hospitales: number;
  satisfaccion?: string | null;
};

/**
 * Fondo claro del inicio, como el del Centro de Atención Juárez (Dr. Parra, 21-dic-2026: «el
 * header básate en este»), en los azules de lymbika.com: blanco con brillos azul (primario),
 * cielo y un toque menta.
 */
const FONDO_CLARO = {
  backgroundColor: "#fff",
  backgroundImage: [
    "radial-gradient(46rem 34rem at 82% 46%, rgba(26,61,191,.16), transparent 68%)",
    "radial-gradient(26rem 20rem at 98% 96%, rgba(15,157,138,.14), transparent 70%)",
    "radial-gradient(30rem 22rem at 0% 100%, rgba(47,111,228,.10), transparent 70%)",
  ].join(","),
};

/**
 * Inicio de la home v3, con el diseño del Centro de Atención Juárez: el navbar de la home (letra
 * blanca, encima) va sobre una franja con el azul de lymbika.com; abajo, fondo claro, el título en
 * navy, el cotizador y el Dr. Parra recortado (mismo recorte de R+C/Juárez, rehecho con Vision desde la imagen
 * original) con el isotipo detrás de la cabeza y pegado a las olas lima y blanca, que esconden el
 * corte. Único <h1> de la página.
 */
export default function Portada({ cirugias, buscador, hospitales, satisfaccion, telefono }: PortadaProps) {
  const sellos = [
    { icono: Users, valor: `+${PACIENTES_ATENDIDOS}`, texto: "pacientes atendidos", giro: "-rotate-2" },
    hospitales > 0 ? { icono: Building, valor: String(hospitales), texto: "hospitales en la red", giro: "rotate-1" } : null,
    satisfaccion ? { icono: BadgeCheck, valor: satisfaccion, texto: "de satisfacción", giro: "-rotate-1" } : null,
  ].filter((s): s is { icono: typeof Users; valor: string; texto: string; giro: string } => s !== null);

  return (
    <section className="relative overflow-hidden" style={FONDO_CLARO}>
      <style>{`
        @keyframes lym-sube{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:no-preference){
          .lym-sello{animation:lym-sube .7s cubic-bezier(.2,.8,.2,1) both}
          .lym-doc{animation:lym-sube .8s cubic-bezier(.2,.8,.2,1) .1s both}
        }
      `}</style>

      {/* Franja del navbar con el azul de lymbika.com. */}
      <div className="relative z-30 h-[6.5rem] bg-primary sm:h-[7.25rem]">
        <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary to-[#2f6fe4]" aria-hidden />
        <svg className="absolute -bottom-px left-0 h-6 w-full" viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden>
          <path d="M0 40 C360 0 1080 0 1440 40Z" className="fill-[#eef3ff] sm:fill-white" />
          {/* Línea lima sobre la curva: une la franja azul con el banner, sin franja blanca plana. */}
          <path d="M0 40 C360 0 1080 0 1440 40" fill="none" stroke="#c8f031" strokeWidth="4" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* En celular `TopContact` va oculto y su espacio sobre el navbar quedaba vacío: aquí van las
            ciudades y el WhatsApp. */}
        <div className="absolute inset-x-4 top-0 flex h-9 items-center justify-between border-b border-white/25 text-xs font-medium text-white sm:hidden">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#c8f031]" aria-hidden /> Ciudad Juárez y Delicias
          </span>
          <WhatsAppTrigger className="flex h-9 items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 text-[#c8f031]" aria-hidden /> {telefono}
          </WhatsAppTrigger>
        </div>
      </div>

      <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] px-5 sm:gap-4 sm:pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-2">
        {/* En celular el doctor va chico, a la derecha del título, y el cotizador lo tapa abajo. */}
        <div className="relative z-10 min-w-0 pb-10 sm:pb-4 lg:pb-24">
          <div className="relative min-h-[10.25rem] pt-3 sm:min-h-0 sm:pt-0">
            <Image
              src="/images/home-v3/dr-parra-juarez-limpio.webp"
              alt=""
              width={750}
              height={968}
              priority
              unoptimized
              className="pointer-events-none absolute -bottom-6 -right-4 h-[11.5rem] w-auto max-w-none object-contain object-bottom sm:hidden"
              aria-hidden
            />
            <div className="max-w-[63%] sm:max-w-none">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-primary sm:text-xs sm:tracking-[0.14em]">
                <span className="hidden h-[3px] w-6 rounded-full bg-[#c8f031] sm:block" aria-hidden />
                {PORTADA.kicker}
              </p>
              <h1 className="mt-1.5 text-[2rem] font-extrabold leading-[1.02] tracking-tight text-navy sm:mt-4 sm:text-5xl lg:text-[3.75rem]">
                Tu cirugía, <span className="bg-gradient-to-r from-primary to-[#00868a] bg-clip-text text-transparent">de principio a fin.</span>
              </h1>
              <p className="mt-2 text-sm leading-snug text-slate-700 sm:mt-4 sm:max-w-xl sm:text-lg">{PORTADA.descripcion}</p>
            </div>
          </div>
          <div id="cotizador-inicio" className="relative mt-3 max-w-xl sm:mt-6">
            <CotizadorRapido cirugias={cirugias} buscador={buscador} />
          </div>
          {/* Los sellos de escritorio, en una línea. */}
          <p className="mt-3 text-balance text-center text-xs font-semibold text-navy/80 sm:hidden">
            {sellos.map(({ valor, texto }) => `${valor} ${texto}`).join(" · ")}
          </p>
        </div>

        <figure className="relative hidden self-end sm:mx-auto sm:block sm:h-[30rem] sm:w-full sm:max-w-md lg:h-[42rem] lg:max-w-none">
          <Image
            src="/unidades/farmacia-lymbika/isotipo.svg"
            alt=""
            width={400}
            height={400}
            unoptimized
            className="pointer-events-none absolute right-[-24%] top-[-8%] aspect-square w-[112%] max-w-none opacity-[0.32]"
            aria-hidden
          />
          {/* El mismo recorte del Dr. Parra que en Juárez y R+C. */}
          <Image
            src="/images/home-v3/dr-parra-juarez-limpio.webp"
            alt="Dr. Gabriel Omar Parra Pizarro, co-fundador de Lymbika"
            width={750}
            height={968}
            priority
            unoptimized
            className="lym-doc absolute bottom-0 right-0 h-[96%] w-auto max-w-none object-contain object-bottom drop-shadow-[0_14px_24px_rgba(19,32,58,0.2)]"
          />
          <ul className="absolute bottom-28 left-0 z-20 space-y-2 lg:-left-6 lg:bottom-32">
            {sellos.map(({ icono: Icono, valor, texto, giro }, i) => (
              <li
                key={texto}
                className={`lym-sello flex w-fit items-center gap-2.5 rounded-2xl bg-white px-3 py-2 text-navy shadow-[0_12px_30px_rgba(14,24,64,0.16)] ring-1 ring-slate-100 ${giro}`}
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
          <figcaption className="absolute bottom-12 left-0 z-20 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-navy shadow-[0_10px_26px_rgba(14,24,64,0.15)]">
            Dr. Gabriel Omar Parra Pizarro · Co-fundador
          </figcaption>
        </figure>
      </div>

      {/* Olas de la marca, como en Juárez: lima y blanca (la sección siguiente es gris claro). */}
      <svg
        className="pointer-events-none relative z-10 -mt-8 block h-12 w-full sm:-mt-16 sm:h-24"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d="M0 46 C360 4 900 104 1440 34 V120 H0Z" fill="#c8f031" />
        <path d="M0 70 C380 30 920 118 1440 60 V120 H0Z" fill="#f8fafc" />
      </svg>
    </section>
  );
}
