import Image from "next/image";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import type { Farmacia } from "@/lib/unidades/farmacias";

/**
 * Centros de atención Lymbika: las páginas de farmacia (R+C Delicias, Farmacia Lymbika Juárez).
 * Lee `FARMACIAS` sin cambiarlo y enlaza a su página; no importa su CSS ni sus scripts.
 */
export default function Centros({ centros }: { centros: Farmacia[] }) {
  if (centros.length === 0) return null;

  return (
    <section id="centros" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-14 sm:py-20" aria-labelledby="centros-titulo">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Centros de atención</p>
      <h2 id="centros-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
        Consulta, farmacia y estudios cerca de ti
      </h2>
      <ul className="mt-8 grid gap-5 md:grid-cols-2">
        {centros.map((c) => (
          <li key={c.clave}>
            <a
              href={c.ruta}
              className="group grid h-full overflow-hidden rounded-3xl border bg-white transition hover:shadow-xl sm:grid-cols-[0.9fr_1.1fr]"
            >
              <div className="relative aspect-[16/10] sm:aspect-auto" style={{ backgroundColor: c.colores.marca }}>
                {c.foto && (
                  <Image
                    src={`${c.foto.base}-640.webp`}
                    alt={c.foto.alt}
                    fill
                    sizes="(min-width: 768px) 260px, 100vw"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="flex flex-col p-5">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.colores.acento }}>
                  {c.ciudadCompleta}
                </p>
                <h3 className="mt-1 text-xl font-bold text-navy">{c.nombre}</h3>
                <p className="text-sm text-muted-foreground">{c.lema}</p>
                <p className="mt-3 flex items-start gap-2 text-sm text-navy/80">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {c.horario}
                </p>
                <p className="mt-1 flex items-start gap-2 text-sm text-navy/80">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span className="line-clamp-2">{c.direccion}</span>
                </p>
                {c.precioConsulta != null && (
                  <p className="mt-3 text-sm font-semibold text-navy">
                    Consulta {c.consultaDesde ? "desde " : ""}${c.precioConsulta}
                  </p>
                )}
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">
                  Ver centro y agendar <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                </span>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
