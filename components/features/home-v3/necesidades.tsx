import Link from "next/link";
import {
  ArrowUpRight,
  Building,
  CreditCard,
  Headset,
  HeartPulse,
  MapPin,
  Microscope,
  Stethoscope,
} from "lucide-react";
import { whatsappLink } from "@/lib/site-config";

/** «¿Qué necesitas?»: los accesos del paciente. Todos dejan al paciente dentro de Lymbika. */
export default function Necesidades({ whatsapp }: { whatsapp: string }) {
  const accesos = [
    { icono: HeartPulse, titulo: "Cirugías", detalle: "Precio desde y paquete", href: "#cirugias" },
    { icono: Stethoscope, titulo: "Especialistas", detalle: "Directorio de la red", href: "/doctor-catalog" },
    { icono: Building, titulo: "Hospitales", detalle: "Sedes donde coordinamos", href: "#hospitales" },
    {
      icono: Microscope,
      titulo: "Estudios",
      detalle: "Laboratorio e imagen",
      href: whatsappLink(whatsapp, "Hola, quiero cotizar unos estudios."),
      externo: true,
    },
    { icono: CreditCard, titulo: "Financiamiento", detalle: "Paga a meses", href: "#financiamiento" },
    { icono: MapPin, titulo: "Centros de atención", detalle: "Consulta y farmacia", href: "#centros" },
    { icono: Headset, titulo: "Coordinación personal", detalle: "Un coordinador para tu caso", href: "/case/start" },
  ];

  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:py-20" aria-labelledby="necesidades-titulo">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Pacientes</p>
      <h2 id="necesidades-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
        ¿Qué necesitas hoy?
      </h2>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {accesos.map(({ icono: Icono, titulo, detalle, href, externo }) => {
          const contenido = (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary transition group-hover:bg-navy group-hover:text-[#c8f031]">
                <Icono className="h-5 w-5" aria-hidden />
              </span>
              <span className="mt-4 flex items-center gap-1 font-semibold text-navy">
                {titulo}
                <ArrowUpRight className="h-4 w-4 opacity-0 transition group-hover:opacity-100" aria-hidden />
              </span>
              <span className="text-sm text-muted-foreground">{detalle}</span>
            </>
          );
          const clase =
            "group flex flex-col rounded-2xl border bg-white p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg sm:p-5";
          return externo ? (
            <a key={titulo} href={href} target="_blank" rel="noopener noreferrer" className={clase}>
              {contenido}
            </a>
          ) : (
            <Link key={titulo} href={href} className={clase}>
              {contenido}
            </Link>
          );
        })}
        <Link
          href="/case/start"
          className="flex flex-col justify-between rounded-2xl bg-navy p-4 text-white transition hover:brightness-110 sm:p-5"
        >
          <span className="text-sm text-blue-200">¿No sabes por dónde empezar?</span>
          <span className="mt-4 flex items-center gap-1 font-semibold text-[#c8f031]">
            Cuéntanos tu caso <ArrowUpRight className="h-4 w-4" aria-hidden />
          </span>
        </Link>
      </div>
    </section>
  );
}
