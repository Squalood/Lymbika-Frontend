import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import type { HospitalRed } from "@/lib/strapi/home-v3";
import type { Hospital } from "@/lib/unidades/farmacias";
import { CARRUSEL_CELULAR } from "./contenido";

const NIVEL: Record<NonNullable<HospitalRed["precio"]>, string> = {
  economico: "Accesible",
  estandar: "Estándar",
  premium: "Alta gama",
};

type HospitalesProps = {
  /** Título del bloque «home.hospital-section» de Strapi. */
  titulo?: string;
  juarez: HospitalRed[];
  /** Hospitales de otras ciudades tomados de las páginas de farmacia (R+C: Delicias). */
  otras: { ciudad: string; hospitales: Hospital[] }[];
};

/**
 * Hospitales como sedes: dan confianza institucional, pero la acción es siempre coordinar con
 * Lymbika (/case/start), nunca un enlace al hospital, para que el paciente siga con nosotros.
 */
export default function Hospitales({ titulo, juarez, otras }: HospitalesProps) {
  const otrasConHospitales = otras.filter((o) => o.hospitales.length > 0);
  if (juarez.length === 0 && otrasConHospitales.length === 0) return null;

  return (
    <section id="hospitales" className="scroll-mt-24 bg-slate-50 py-14 sm:py-20" aria-labelledby="hospitales-titulo">
      <div className="mx-auto max-w-6xl px-5">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Red hospitalaria</p>
        <h2 id="hospitales-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          {titulo?.trim() || "Hospitales donde coordinamos tu procedimiento"}
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Elige la sede que te acomode. Lymbika coordina contigo el especialista, la cotización y el seguimiento.
        </p>

        {juarez.length > 0 && (
          <>
            <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-navy/70">Ciudad Juárez</h3>
            <ul className={`mt-3 ${CARRUSEL_CELULAR} sm:grid-cols-2 lg:grid-cols-4`}>
              {juarez.map((h) => (
                <li key={h.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
                  <TarjetaHospital
                    nombre={h.nombre}
                    foto={h.foto}
                    detalle={h.descripcion}
                    nivel={h.precio ? NIVEL[h.precio] : null}
                  />
                </li>
              ))}
            </ul>
          </>
        )}

        {otrasConHospitales.map((o) => (
          <div key={o.ciudad}>
            <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-navy/70">{o.ciudad}</h3>
            <ul className={`mt-3 ${CARRUSEL_CELULAR} sm:grid-cols-2 lg:grid-cols-4`}>
              {o.hospitales.map((h) => (
                <li key={h.nombre} className="w-[78%] shrink-0 snap-start sm:w-auto">
                  <TarjetaHospital
                    nombre={h.nombre}
                    foto={h.foto ? `${h.foto.base}-640.webp` : null}
                    alt={h.foto?.alt}
                    detalle={h.direccion ?? ""}
                    nivel={null}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function TarjetaHospital({
  nombre,
  foto,
  alt,
  detalle,
  nivel,
}: {
  nombre: string;
  foto: string | null;
  alt?: string;
  detalle: string;
  nivel: string | null;
}) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl border bg-white">
      <div className="relative aspect-[3/2] bg-navy">
        {foto ? (
          <Image src={foto} alt={alt ?? `Hospital ${nombre}`} fill sizes="(min-width: 1024px) 280px, 80vw" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-white/70">
            <Building2 className="h-10 w-10" aria-hidden />
          </div>
        )}
        {nivel && (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-navy">
            {nivel}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h4 className="font-semibold text-navy">{nombre}</h4>
        {detalle && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{detalle}</p>}
        <Link
          href={`/case/start?hospital=${encodeURIComponent(nombre)}`}
          className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-primary hover:underline"
        >
          Coordinar aquí <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
