"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { IconoCapsula, IconoEstetoscopio, IconoLampara, IconoMatraz } from "@/components/features/marca/iconos-red";
import { whatsappLink } from "@/lib/site-config";
import { medir } from "@/lib/embudo";
import { MENSAJE_ESTUDIOS } from "./cotizador-rapido";

type Destino = "cirugias" | "especialistas" | "estudios" | "farmacia";

/**
 * Accesos de la home (23-dic-2026, «A+»): los cuatro principales con los íconos 3D del entorno del
 * médico (`components/features/marca/iconos-red.tsx`) y, abajo y más chicos, el resto de accesos
 * de siempre (hospitales, pagos a meses, centros, coordinación, empresas y médicos). Todo lleva a
 * contenido con precio o a coordinación; ninguno obliga a conversar.
 */
export default function Necesidades({ whatsapp }: { whatsapp: string }) {
  const principales: { destino: Destino; titulo: string; detalle: string; href: string; externo?: boolean; Icono: typeof IconoLampara }[] = [
    { destino: "cirugias", titulo: "Cirugías", detalle: "Precio cerrado y mensualidades", href: "#cirugias", Icono: IconoLampara },
    { destino: "especialistas", titulo: "Especialistas", detalle: "Por especialidad o necesidad", href: "/doctor-catalog", Icono: IconoEstetoscopio },
    { destino: "estudios", titulo: "Estudios", detalle: "Cotiza con tu orden", href: whatsappLink(whatsapp, MENSAJE_ESTUDIOS), externo: true, Icono: IconoMatraz },
    { destino: "farmacia", titulo: "Farmacia", detalle: "Medicamentos en línea", href: "/shop", Icono: IconoCapsula },
  ];
  const secundarios = [
    { titulo: "Hospitales", href: "#hospitales" },
    { titulo: "Pagos a meses", href: "#financiamiento" },
    { titulo: "Centros de atención", href: "#centros" },
    { titulo: "Coordinación personal", href: "/case/start" },
    { titulo: "Empresas e instituciones", href: "#organizaciones" },
    { titulo: "Soy médico", href: "/for-doctors" },
  ];
  const tarjeta =
    "group flex h-full flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center outline-none transition focus-visible:ring-4 focus-visible:ring-primary/15 sm:flex-row sm:gap-4 sm:px-4 sm:text-left";

  return (
    <nav aria-label="Accesos para pacientes" className="border-b bg-slate-50">
      <div className="mx-auto max-w-6xl px-5 py-6 sm:py-8">
        <ul className="grid grid-cols-4 rounded-[1.75rem] bg-white py-2 shadow-[0_1px_0_rgba(16,36,67,0.04),0_18px_40px_-28px_rgba(36,89,232,0.35)] ring-1 ring-slate-200/60 sm:py-3">
          {principales.map(({ destino, titulo, detalle, href, externo, Icono }, i) => {
            const contenido = (
              <>
                <span className="relative grid place-items-center">
                  <span aria-hidden className="absolute inset-2 rounded-full bg-[#00B7AD]/0 blur-xl transition duration-500 group-hover:bg-[#00B7AD]/25" />
                  <Icono tam={56} className="relative h-12 w-12 transition duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-105 motion-reduce:transition-none sm:h-16 sm:w-16" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold leading-tight text-navy sm:text-base">{titulo}</span>
                  <span className="mt-0.5 hidden text-xs leading-snug text-slate-500 md:block">{detalle}</span>
                </span>
              </>
            );
            return (
              <li key={destino} className={i ? "border-l border-slate-200/70" : ""}>
                {externo ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className={tarjeta} onClick={() => medir({ tipo: "acceso", destino })}>
                    {contenido}
                  </a>
                ) : (
                  <Link href={href} className={tarjeta} onClick={() => medir({ tipo: "acceso", destino })}>
                    {contenido}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        <ul className="mt-4 flex gap-x-5 gap-y-2 overflow-x-auto px-1 [scrollbar-width:none] sm:flex-wrap sm:justify-center">
          {secundarios.map(({ titulo, href }) => (
            <li key={titulo} className="shrink-0">
              <Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-navy/70 transition hover:text-primary">
                {titulo} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
