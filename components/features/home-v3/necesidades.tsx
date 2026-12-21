import Link from "next/link";
import { Building, CreditCard, Headset, HeartPulse, MapPin, Microscope, ShieldCheck, Stethoscope } from "lucide-react";
import { whatsappLink } from "@/lib/site-config";

/**
 * Accesos del paciente en una sola fila (deslizable en celular). Antes era una cuadrícula de
 * tarjetas tipo folleto; el cotizador del inicio ya resuelve lo principal y esto solo lleva al
 * resto. Todos dejan al paciente dentro de Lymbika.
 */
export default function Necesidades({ whatsapp }: { whatsapp: string }) {
  const accesos = [
    { icono: HeartPulse, titulo: "Cirugías con precio", href: "#cirugias" },
    { icono: Stethoscope, titulo: "Especialistas", href: "/doctor-catalog" },
    { icono: Building, titulo: "Hospitales", href: "#hospitales" },
    { icono: ShieldCheck, titulo: "Seguros", href: "#seguros" },
    { icono: Microscope, titulo: "Estudios", href: whatsappLink(whatsapp, "Hola, quiero cotizar unos estudios."), externo: true },
    { icono: CreditCard, titulo: "Pagos a meses", href: "#financiamiento" },
    { icono: MapPin, titulo: "Centros de atención", href: "#centros" },
    { icono: Headset, titulo: "Coordinación personal", href: "/case/start" },
  ];
  const clase =
    "flex shrink-0 items-center gap-2 rounded-full border bg-white px-3.5 py-2 text-sm font-semibold text-navy transition hover:border-primary hover:text-primary";

  return (
    <nav aria-label="Accesos para pacientes" className="border-b bg-slate-50">
      <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-4 [scrollbar-width:none] lg:justify-center">
        {accesos.map(({ icono: Icono, titulo, href, externo }) => (
          <li key={titulo} className="shrink-0">
            {externo ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className={clase}>
                <Icono className="h-4 w-4 text-primary" aria-hidden /> {titulo}
              </a>
            ) : (
              <Link href={href} className={clase}>
                <Icono className="h-4 w-4 text-primary" aria-hidden /> {titulo}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
