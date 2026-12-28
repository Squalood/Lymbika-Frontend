import Image from "next/image";
import { ArrowRight, MapPin } from "lucide-react";
import type { Farmacia } from "@/lib/unidades/farmacias";
import { PROXIMA_CIUDAD, type Sede } from "./contenido";

/**
 * Centros de atención propios y de la red. Las sedes dentro de hospital (Star Médica y UME) ya no
 * se repiten aquí: van en «¿Dónde quieres atenderte?». `<a>` porque son route handlers.
 */
export default function Centros({ farmacias, sedes }: { farmacias: Farmacia[]; sedes: Sede[] }) {
  const lista = [
    ...farmacias.map((c) => ({
      clave: c.clave as string,
      nombre: c.nombre,
      ciudad: c.ciudadCompleta,
      detalle: [c.precioConsulta != null && `Consulta ${c.consultaDesde ? "desde " : ""}$${c.precioConsulta}`, c.horario].filter(Boolean).join(" · "),
      foto: c.foto ? `${c.foto.base}-640.webp` : undefined,
      href: c.ruta,
      externo: false,
    })),
    ...sedes.map((s) => ({ clave: s.clave, nombre: s.nombre, ciudad: s.ciudad, detalle: s.detalle, foto: s.foto, href: s.href, externo: !!s.externo })),
  ];
  if (!lista.length) return null;

  return (
    <section id="centros" className="scroll-mt-4 bg-slate-50 py-9 sm:py-20" aria-labelledby="centros-titulo">
      <div className="mx-auto max-w-6xl px-5">
        <h2 id="centros-titulo" className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">Centros de atención</h2>
        <ul className="mt-4 grid gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-5">
          {lista.map((c) => (
            <li key={c.clave}>
              <a href={c.href} {...(c.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="group flex h-full items-center gap-3 overflow-hidden rounded-3xl border bg-white p-3 transition hover:border-primary sm:flex-col sm:items-stretch sm:p-0">
                <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-primary/10 sm:h-44 sm:w-full sm:rounded-none">
                  {c.foto ? <Image src={c.foto} alt="" fill sizes="(min-width: 640px) 33vw, 96px" unoptimized className="object-cover" /> : <MapPin className="absolute inset-0 m-auto h-8 w-8 text-primary" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 sm:p-5 sm:pt-2">
                  <span className="block font-bold leading-tight text-navy group-hover:text-primary sm:text-lg">{c.nombre}</span>
                  <span className="block text-sm text-slate-600">{c.ciudad}</span>
                  <span className="mt-1 line-clamp-2 text-xs text-slate-600 sm:line-clamp-none sm:text-sm">{c.detalle}</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-primary sm:hidden" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-600">{PROXIMA_CIUDAD.nombre}: muy pronto.</p>
      </div>
    </section>
  );
}
