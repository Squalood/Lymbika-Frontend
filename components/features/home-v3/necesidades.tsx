"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { medir } from "@/lib/embudo";

/**
 * Accesos secundarios de la home. Hasta el 25-dic-2026 aquí iban también cuatro tarjetas grandes
 * (Cirugías, Especialistas, Estudios, Farmacia) que repetían las pestañas del cotizador de la
 * portada, justo arriba (Dr. Parra: «ligeramente arriba dice lo mismo, fusiónalo»). Ahora el
 * cotizador es la única entrada a esos servicios y aquí queda solo lo que no está en él.
 */
export default function Necesidades() {
  const accesos: { titulo: string; href: string; destino?: "especialistas" }[] = [
    { titulo: "Hospitales de la red", href: "#hospitales" },
    { titulo: "Pagos a meses", href: "#financiamiento" },
    { titulo: "Centros de atención", href: "#centros" },
    // Era el destino de la tarjeta «Especialistas»: se sigue midiendo igual.
    { titulo: "Directorio de especialistas", href: "/doctor-catalog", destino: "especialistas" as const },
    { titulo: "Coordinación personal", href: "/case/start" },
    { titulo: "Soy médico", href: "/for-doctors" },
  ];

  return (
    <nav aria-label="Más accesos" className="border-b bg-slate-50">
      <ul className="mx-auto flex max-w-6xl gap-x-6 gap-y-2 overflow-x-auto px-5 py-4 [scrollbar-width:none] sm:flex-wrap sm:justify-center">
        {accesos.map(({ titulo, href, destino }) => (
          <li key={titulo} className="shrink-0">
            <Link href={href} onClick={destino ? () => medir({ tipo: "acceso", destino }) : undefined} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-navy/70 transition hover:text-primary">
              {titulo} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
