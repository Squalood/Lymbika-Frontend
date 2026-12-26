import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, Stethoscope } from "lucide-react";
import type { ServicioPerfil } from "@/lib/doctor-perfil";
import { formatPrice } from "@/lib/format-price";
import Seccion from "./seccion";

const TIPOS: Record<string, string> = {
  consultation: "Consulta",
  procedure: "Procedimiento",
  surgery: "Cirugía",
  study: "Estudio",
};

export default function DoctorServicios({ servicios, doctorSlug }: { servicios: (ServicioPerfil & { sedes: string[] })[]; doctorSlug: string }) {
  if (servicios.length === 0) return null;
  return (
    <Seccion id="servicios" kicker="Servicios" titulo={servicios.some((s) => s.precio != null) ? "Qué atiende y cuánto cuesta" : "Qué atiende"}>
      <ul className="grid gap-3 md:grid-cols-2">
        {servicios.map((s) => {
          const cirugia = ["procedure", "surgery"].includes(s.tipo);
          const destino = cirugia && s.href ? s.href + "?medico=" + encodeURIComponent(doctorSlug) : s.href;
          const contenido = (
            <>
              <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-50 text-primary">
                {s.imagen ? (
                  <Image src={s.imagen} alt="" fill sizes="128px" className="object-cover" />
                ) : (
                  <Stethoscope className="h-7 w-7" aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold uppercase tracking-wider text-primary">{TIPOS[s.tipo] ?? "Servicio"}</span>
                <span className="block font-bold leading-snug text-navy">{s.nombre}</span>
                {s.descripcion && <span className="line-clamp-2 text-sm text-muted-foreground">{s.descripcion}</span>}
                {s.notas && <span className="mt-1 block text-xs text-navy/80">{s.notas}</span>}
                {(s.precio != null || s.duracion) && (
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                    {s.precio != null && (
                      <span className="font-bold text-navy">
                        {s.desde ? "Desde " : ""}
                        {formatPrice(s.precio, 0)}
                      </span>
                    )}
                    {s.duracion && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" aria-hidden /> {s.duracion} min
                      </span>
                    )}
                  </span>
                )}
                {cirugia && s.sedes.length > 0 && <span className="mt-1 block text-sm text-slate-600">{s.sedes.join(" · ")}</span>}
                {cirugia && destino && s.sedes.length > 0 && <span className="mt-1 block text-sm font-bold text-primary">Ver sedes y opciones</span>}
              </span>
              {s.href && <ArrowRight className="h-4 w-4 shrink-0 text-primary transition group-hover:translate-x-0.5" aria-hidden />}
            </>
          );
          const clase = "flex h-full items-center gap-4 rounded-3xl border bg-white p-3 pr-4";
          return (
            <li key={s.id}>
              {destino ? (
                <Link href={destino} className={`group transition hover:shadow-lg ${clase}`}>
                  {contenido}
                </Link>
              ) : (
                <div className={clase}>{contenido}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}
