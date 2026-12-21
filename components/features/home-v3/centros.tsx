import Image from "next/image";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import type { Farmacia } from "@/lib/unidades/farmacias";
import { CARRUSEL_CELULAR, FONDO_RED, PROXIMA_CIUDAD, type Sede } from "./contenido";

type Tarjeta = {
  clave: string;
  nombre: string;
  ciudad: string;
  lema?: string;
  horario?: string;
  direccion?: string;
  precio?: string;
  foto?: { src: string; alt: string } | null;
  logo?: string;
  color: string;
  acento: string;
  href: string;
  externo?: boolean;
  accion: string;
};

/**
 * Espacios Lymbika: las páginas de farmacia y centro de atención (`FARMACIAS`, sin cambiarlo) y
 * las sedes de `SEDES` (consultorios en Star Médica y UME, Wiebe en Janos). Enlaces con <a>: los
 * subsitios son route handlers fuera del layout de Next. No importa su CSS ni sus scripts.
 */
export default function Centros({
  farmacias,
  sedes,
  fotosHospital,
}: {
  farmacias: Farmacia[];
  sedes: Sede[];
  /** Foto de Strapi por slug de hospital, para las sedes con `fotoHospital`. */
  fotosHospital: Record<string, string>;
}) {
  const tarjetas: Tarjeta[] = [
    ...farmacias.map((c) => ({
      clave: c.clave,
      nombre: c.nombre,
      ciudad: c.ciudadCompleta,
      // «Tu salud, en un solo lugar» (lema del centro de Juárez) ya está muy visto: en la home va
      // el subtítulo del centro, que dice qué hay ahí.
      lema: c.centro?.subtitulo ?? c.lema,
      horario: c.horario,
      direccion: c.direccion,
      precio: c.precioConsulta != null ? `Consulta ${c.consultaDesde ? "desde " : ""}$${c.precioConsulta}` : undefined,
      foto: c.foto ? { src: `${c.foto.base}-640.webp`, alt: c.foto.alt } : null,
      color: c.colores.marca,
      acento: c.colores.acento,
      href: c.ruta,
      accion: "Ver centro y agendar",
    })),
    ...sedes.map((s) => {
      const src = s.foto ?? (s.fotoHospital ? fotosHospital[s.fotoHospital] : undefined);
      return {
        clave: s.clave,
        nombre: s.nombre,
        ciudad: s.ciudad,
        lema: s.detalle,
        foto: src ? { src, alt: s.nombre } : null,
        logo: s.logo,
        color: s.color,
        acento: s.color,
        href: s.href,
        externo: s.externo,
        accion: s.accion,
      };
    }),
  ];
  if (tarjetas.length === 0) return null;

  return (
    <section id="centros" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-14 sm:py-20" aria-labelledby="centros-titulo">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Espacios Lymbika</p>
      <h2 id="centros-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
        Centros de atención, consultorios y red
      </h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        Entra por el que te quede cerca: desde cualquiera te coordinamos con toda la red.
      </p>
      <ul className={`mt-8 ${CARRUSEL_CELULAR} sm:gap-5 md:grid-cols-2`}>
        {tarjetas.map((c) => (
          <li key={c.clave} className="w-[84%] shrink-0 snap-start sm:w-auto">
            <a
              href={c.href}
              {...(c.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group flex h-full flex-col overflow-hidden rounded-3xl border bg-white transition hover:shadow-xl sm:grid sm:grid-cols-[0.9fr_1.1fr]"
            >
              <div className="relative flex aspect-[16/10] items-center justify-center sm:aspect-auto" style={{ backgroundColor: c.color }}>
                {c.foto ? (
                  <Image src={c.foto.src} alt={c.foto.alt} fill sizes="(min-width: 768px) 260px, 100vw" className="object-cover" />
                ) : c.logo ? (
                  <Image src={c.logo} alt={c.nombre} width={140} height={140} unoptimized className="h-28 w-28 rounded-full bg-white object-contain p-1" />
                ) : null}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.acento }}>
                  {c.ciudad}
                </p>
                <h3 className="mt-1 text-xl font-bold text-navy">{c.nombre}</h3>
                {c.lema && <p className="text-sm text-muted-foreground">{c.lema}</p>}
                {c.horario && (
                  <p className="mt-3 flex items-start gap-2 text-sm text-navy/80">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {c.horario}
                  </p>
                )}
                {c.direccion && (
                  <p className="mt-1 flex items-start gap-2 text-sm text-navy/80">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span className="line-clamp-2">{c.direccion}</span>
                  </p>
                )}
                {c.precio && <p className="mt-3 text-sm font-semibold text-navy">{c.precio}</p>}
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">
                  {c.accion} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                </span>
              </div>
            </a>
          </li>
        ))}
        <li className="w-[84%] shrink-0 snap-start sm:w-auto">
          <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-dashed border-primary/40 bg-white sm:grid sm:grid-cols-[0.9fr_1.1fr]">
            <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden sm:aspect-auto sm:min-h-[12rem]" style={FONDO_RED}>
              {PROXIMA_CIUDAD.foto ? (
                <Image src={PROXIMA_CIUDAD.foto} alt={PROXIMA_CIUDAD.nombre} fill sizes="(min-width: 768px) 260px, 84vw" className="object-cover" />
              ) : (
                <MapPin className="h-14 w-14 text-white/90" aria-hidden />
              )}
              <span className="absolute left-3 top-3 rounded-full bg-[#c8f031] px-3 py-1 text-xs font-bold text-navy">Próximamente</span>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">{PROXIMA_CIUDAD.ciudad}</p>
              <h3 className="mt-1 text-xl font-bold text-navy">{PROXIMA_CIUDAD.nombre}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{PROXIMA_CIUDAD.detalle}</p>
            </div>
          </article>
        </li>
      </ul>
    </section>
  );
}
