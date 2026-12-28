import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import AccionesHospital from "@/components/features/hospitals/acciones-hospital";
import type { FichaHospital } from "@/lib/hospitales-directorio";
import { nombreCiudad } from "@/lib/hospitales-directorio";
import { rutaCotizar } from "@/lib/hospitales-red";

/**
 * Hospitales de la portada: los que tienen unidad digital, con «Explorar hospital» y «Cotizar
 * aquí»; los demás, en una lista corta que cotiza con su sede. Cambia la regla anterior de mandar
 * todo al cotizador (Dr. Parra, 27-dic-2026). El detalle completo vive en `/hospitals`.
 */
export default function Hospitales({ hospitales }: { hospitales: FichaHospital[] }) {
  if (!hospitales.length) return null;
  const conUnidad = hospitales.filter((h) => h.unidad);
  const demas = hospitales.filter((h) => !h.unidad);

  return (
    <section id="hospitales" className="scroll-mt-4 bg-slate-50 pb-9 pt-5 sm:py-20" aria-labelledby="hospitales-titulo">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex items-end justify-between gap-4">
          <h2 id="hospitales-titulo" className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">¿Dónde quieres atenderte?</h2>
          <Link href="/hospitals" className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline sm:text-base">
            Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <ul className="mt-4 grid gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-5">
          {conUnidad.map((h) => (
            <li key={h.clave} className="overflow-hidden rounded-3xl border bg-white">
              <div className="relative aspect-[3/1] bg-navy sm:aspect-[2/1]">
                {h.foto && <Image src={h.foto} alt={`Fachada de ${h.nombre} en ${nombreCiudad(h)}`} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />}
              </div>
              <div className="p-3.5 sm:p-5">
                <h3 className="text-lg font-bold leading-tight text-navy sm:text-xl">{h.nombre}</h3>
                <p className="mb-3 text-sm text-slate-600">
                  {nombreCiudad(h)}{h.cirugias.length > 0 && ` · ${h.cirugias.length} cirugías con precio`}
                </p>
                <AccionesHospital nombre={h.nombre} ciudad={h.ciudad} unidad={h.unidad} />
              </div>
            </li>
          ))}
        </ul>

        <ul className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:mt-5 sm:grid sm:grid-cols-2 sm:gap-3 sm:px-0 lg:grid-cols-4">
          {demas.map((h) => (
            <li key={h.clave} className="w-[46%] shrink-0 snap-start sm:w-auto">
              <Link href={rutaCotizar({ hospital: h.nombre, ciudad: h.ciudad })} aria-label={`Cotizar en ${h.nombre}`} className="flex h-full min-h-16 items-center gap-2.5 rounded-2xl border bg-white p-2 pr-3 transition hover:border-primary">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-primary/10">
                  {h.foto ? <Image src={h.foto} alt="" fill sizes="48px" className="object-cover" /> : <Building2 className="absolute inset-0 m-auto h-5 w-5 text-primary" aria-hidden />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight text-navy">{h.nombre}</span>
                  <span className="block text-xs text-slate-600">{nombreCiudad(h)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
