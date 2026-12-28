import Image from "next/image";
import Link from "next/link";
import type { Video } from "@/components/video-carousel";
import { especialidadDe } from "@/lib/especialidades";
import type { DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import type { HomeMedia, HomeTestimonial } from "@/types/single-types/home";
import { PACIENTES_ATENDIDOS } from "./contenido";
import EnlaceDirectorio from "./enlace-directorio";
import VideosEspecialistas from "./videos-especialistas";

type Props = {
  doctores: DoctorUnidad[];
  galeria: { titulo?: string; fotos: (HomeMedia & { id: number })[] } | null;
  videos: { titulo?: string; lista: Video[] } | null;
  testimonio?: HomeTestimonial | null;
};

/**
 * Quién te atiende y a quién hemos acompañado. Galería, videos y frase siguen saliendo de Strapi;
 * los videos se cargan hasta que alguien los pide (eran seis reproductores en la portada).
 */
export default function Especialistas({ doctores, galeria, videos, testimonio }: Props) {
  const medicos = doctores.filter((d) => d.foto).slice(0, 6);
  const fotos = (galeria?.fotos ?? []).filter((f) => f?.url).slice(0, 4);
  const lista = (videos?.lista ?? []).filter((v) => v?.videoID);
  if (!medicos.length && !fotos.length && !lista.length && !testimonio?.text) return null;

  return (
    <section id="especialistas" className="mx-auto max-w-6xl scroll-mt-4 px-5 py-9 sm:py-20" aria-labelledby="especialistas-titulo">
      <div className="flex items-end justify-between gap-4">
        <h2 id="especialistas-titulo" className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">Especialistas que te atienden</h2>
        <EnlaceDirectorio />
      </div>

      {medicos.length > 0 && (
        <ul className="mt-5 grid grid-cols-3 gap-x-3 gap-y-5 sm:gap-6 lg:grid-cols-6">
          {medicos.map((d) => (
            <li key={d.slug}>
              <Link href={`/doctor/${encodeURIComponent(d.slug)}`} className="group block">
                <span className="relative block aspect-square overflow-hidden rounded-2xl bg-slate-100">
                  <Image src={d.foto!} alt="" fill sizes="(min-width: 1024px) 160px, 33vw" unoptimized className="object-cover object-top" style={d.encuadre ? { objectPosition: d.encuadre } : undefined} />
                </span>
                <span className="mt-2 block text-sm font-semibold leading-tight text-navy group-hover:text-primary">{d.nombre}</span>
                {d.especialidad && <span className="mt-0.5 block text-xs text-slate-600">{especialidadDe(d.especialidad)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {lista.length > 0 && <VideosEspecialistas titulo={videos?.titulo || "Conoce a nuestros especialistas"} videos={lista} />}

      <div className="mt-6 grid gap-4 sm:mt-12 lg:grid-cols-2">
        {fotos.length > 0 && (
          <div>
            <h3 className="text-xl font-bold text-navy">{galeria?.titulo || "Pacientes que hemos acompañado"}</h3>
            <p className="text-sm text-slate-600">Más de {PACIENTES_ATENDIDOS} pacientes atendidos.</p>
            <ul className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
              {fotos.map((f) => (
                <li key={f.id} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-slate-100 sm:rounded-2xl">
                  <Image src={f.url} alt="Paciente acompañado por Lymbika" fill sizes="(min-width: 1024px) 130px, 25vw" className="object-cover" />
                </li>
              ))}
            </ul>
          </div>
        )}
        {testimonio?.text && (
          <figure className="flex flex-col justify-center rounded-3xl bg-slate-50 p-5 text-navy sm:p-8">
            <blockquote className="font-semibold leading-snug sm:text-xl">“{testimonio.text}”</blockquote>
            <figcaption className="mt-2 text-sm text-slate-600">{[testimonio.name, testimonio.role].filter(Boolean).join(" · ")}</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
