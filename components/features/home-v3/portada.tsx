import Image from "next/image";
import { BadgeCheck, Building, MapPin, Phone, Users } from "lucide-react";
import WhatsAppTrigger from "@/components/whatsapp-trigger";
import CotizadorRapido, { type CirugiaRapida } from "./cotizador-rapido";
import { PACIENTES_ATENDIDOS, PORTADA } from "./contenido";

type PortadaProps = {
  /** WhatsApp ya con formato, para la franja de contacto en celular. */
  telefono: string;
  cirugias: CirugiaRapida[];
  /** Título y descripción del bloque «hero.hero» de Strapi; vacíos, el texto de `PORTADA`. */
  titulo?: string;
  descripcion?: string;
  buscador?: { placeholder?: string; boton?: string; sugerencias?: string[] | null };
  hospitales: number;
  centros: number;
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
 * navy y el Dr. Parra recortado (mismo recorte de R+C/Juárez, rehecho con Vision desde la imagen
 * original) con el isotipo detrás de la cabeza y pegado a las olas lima y blanca, que esconden el
 * corte. Único <h1> de la página.
 */
export default function Portada({ cirugias, titulo, descripcion, buscador, hospitales, centros, satisfaccion, telefono }: PortadaProps) {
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

      <div className="relative mx-auto grid max-w-6xl gap-4 px-5 pt-0 sm:pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-2">
        <div className="relative z-10 pb-14 sm:pb-4 lg:pb-24">
          {/* En celular funde el blanco de las olas del doctor con el fondo azulado, sin corte. */}
          <div className="absolute -inset-x-5 -top-4 -z-10 h-56 bg-gradient-to-b from-white to-transparent sm:hidden" aria-hidden />
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
            <span className="h-[3px] w-6 rounded-full bg-[#c8f031]" aria-hidden />
            {PORTADA.kicker}
          </p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.02] tracking-tight text-navy sm:text-5xl lg:text-[3.75rem]">
            {titulo?.trim() || (
              <>
                Tu cirugía, <span className="text-primary">coordinada</span> de principio a fin.
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-base text-slate-600 sm:text-lg">{descripcion?.trim() || PORTADA.descripcion}</p>
          <div className="mt-6 max-w-xl">
            <CotizadorRapido cirugias={cirugias} buscador={buscador} />
          </div>
          <p className="mt-4 text-sm text-slate-600">
            ¿Eres empresa o institución?{" "}
            <a href="#organizaciones" className="font-semibold text-primary underline-offset-4 hover:underline">
              {PORTADA.ctaOrganizacion} →
            </a>
          </p>
        </div>

        {/* En celular el doctor va primero, de orilla a orilla y con sus olas (como el banner de
            Juárez); luego el título y el cotizador. En escritorio, a la derecha. */}
        <figure className="relative -mx-5 -mt-6 order-first h-[27rem] sm:mt-0 self-end overflow-hidden sm:mx-auto sm:h-[30rem] sm:w-full sm:max-w-md sm:overflow-visible lg:order-none lg:h-[36rem] lg:max-w-none">
          {/* Fondo del banner en celular, el mismo del Centro de Atención Juárez: brillo azul detrás
              del doctor sobre blanco a durazno claro. */}
          <span
            className="absolute inset-0 sm:hidden"
            style={{
              background:
                "radial-gradient(48% 75% at 80% 72%, #b7c7f3 0, transparent 70%), linear-gradient(180deg, #eef3ff 0, #fff7f1 48%, #ffe8d8 100%)",
            }}
            aria-hidden
          />
          {/* Isotipo de color detrás de la cabeza: el mismo archivo y la misma posición que en Juárez
              (.hb-isotipo de farmacia.css). */}
          <Image
            src="/unidades/farmacia-lymbika/isotipo.svg"
            alt=""
            width={400}
            height={400}
            unoptimized
            className="pointer-events-none absolute right-[-42%] top-[-22%] aspect-square w-[128%] max-w-none opacity-[0.32] sm:right-[-24%] sm:top-[-8%] sm:w-[112%]"
            aria-hidden
          />
          {/* El mismo recorte del Dr. Parra que en Juárez y R+C. */}
          <Image
            src="/images/home-v3/dr-parra-juarez-limpio.webp"
            alt="Dr. Gabriel Omar Parra Pizarro, fundador de Lymbika"
            width={750}
            height={968}
            priority
            unoptimized
            className="lym-doc absolute bottom-8 right-[-6%] h-[82%] w-auto max-w-none object-contain object-bottom drop-shadow-[0_14px_24px_rgba(19,32,58,0.2)] sm:bottom-0 sm:right-0 sm:h-[96%]"
          />
          {/* Título del banner en celular, como «Somos tu familia médica» de Juárez. */}
          <p className="absolute left-5 top-10 z-20 text-[1.6rem] font-extrabold uppercase leading-[1.02] tracking-tight text-navy sm:hidden" aria-hidden>
            <span className="mb-2 block h-1 w-12 rounded-full bg-primary" />
            Somos tu
            <span className="block text-primary">familia</span>
            <span className="block text-primary">médica</span>
          </p>
          <ul className="absolute bottom-20 left-4 z-20 space-y-1.5 max-sm:scale-[0.8] max-sm:origin-bottom-left sm:left-0 sm:space-y-2 sm:bottom-28 lg:-left-6 lg:bottom-32">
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
          <svg className="absolute inset-x-0 bottom-0 z-10 h-16 w-full sm:hidden" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden>
            <path d="M0 18 C120 -4 250 40 400 6 V90 H0Z" fill="#c8f031" />
            <path d="M0 30 C130 10 260 50 400 20 V90 H0Z" fill="#fff" />
            <path d="M0 85 C140 77 270 92 400 81 V90 H0Z" fill="#0e1840" />
          </svg>
          <figcaption className="absolute bottom-4 left-0 right-0 z-20 text-center text-[11px] font-semibold text-navy sm:bottom-12 sm:left-auto sm:right-0 sm:rounded-xl sm:bg-white sm:px-3 sm:py-1.5 sm:text-xs sm:shadow-[0_10px_26px_rgba(14,24,64,0.15)]">
            Dr. Gabriel Omar Parra Pizarro · Fundador
            <span className="hidden font-normal text-navy/60 sm:inline"> · {centros} espacios en el estado de Chihuahua</span>
          </figcaption>
        </figure>
      </div>

      {/* Olas de la marca, como en Juárez: lima y blanca (la sección siguiente es gris claro). */}
      <svg
        className="pointer-events-none relative z-10 -mt-14 block h-20 w-full sm:-mt-16 sm:h-24"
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
