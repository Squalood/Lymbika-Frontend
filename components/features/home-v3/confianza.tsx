import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Quote } from "lucide-react";
import VideoCarousel, { type Video } from "@/components/video-carousel";
import { CARRUSEL_CELULAR } from "./contenido";
import type { HomeMedia, HomeTestimonial } from "@/types/single-types/home";

type ConfianzaProps = {
  galeria: { titulo?: string; fotos: (HomeMedia & { id: number })[] } | null;
  videos: { titulo?: string; lista: Video[] } | null;
  testimonio?: HomeTestimonial | null;
};

// 9 llena la cuadrícula: la grande ocupa 2×2 y quedan 8 chicas (4 columnas en escritorio, 2 en celular).
const MAX_FOTOS = 9;

/** Pacientes acompañados (galería de Strapi), un testimonio y los videos de especialistas. */
export default function Confianza({ galeria, videos, testimonio }: ConfianzaProps) {
  const fotos = (galeria?.fotos ?? []).filter((f) => f?.url).slice(0, MAX_FOTOS);
  const listaVideos = (videos?.lista ?? []).filter((v) => v?.videoID);
  if (fotos.length === 0 && listaVideos.length === 0 && !testimonio?.text) return null;

  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:py-20" aria-labelledby="confianza-titulo">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Historias reales</p>
      <h2 id="confianza-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
        {galeria?.titulo || "Pacientes que hemos acompañado"}
      </h2>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        {fotos.length > 0 && (
          <ul className={`${CARRUSEL_CELULAR} sm:grid-cols-4 sm:gap-3`}>
            {fotos.map((f, i) => (
              <li
                key={f.id}
                className={`relative aspect-[4/5] w-[68%] shrink-0 snap-start overflow-hidden rounded-3xl bg-slate-100 sm:aspect-square sm:w-auto sm:rounded-2xl ${i === 0 ? "sm:col-span-2 sm:row-span-2" : ""}`}
              >
                <Image
                  src={f.url}
                  alt="Paciente acompañado por Lymbika"
                  fill
                  sizes={i === 0 ? "(min-width: 1024px) 360px, 70vw" : "(min-width: 1024px) 180px, 70vw"}
                  className="object-cover"
                />
              </li>
            ))}
          </ul>
        )}
        {testimonio?.text && (
          <figure className="flex flex-col justify-between rounded-3xl bg-navy p-6 text-white">
            <Quote className="h-8 w-8 text-[#c8f031]" aria-hidden />
            <blockquote className="mt-4 text-lg leading-relaxed">“{testimonio.text}”</blockquote>
            {(testimonio.name || testimonio.role) && (
              <figcaption className="mt-6 text-sm text-blue-200">
                <span className="font-semibold text-white">{testimonio.name}</span>
                {testimonio.role ? ` · ${testimonio.role}` : ""}
              </figcaption>
            )}
          </figure>
        )}
      </div>

      {listaVideos.length > 0 && (
        <div className="mt-14">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <h3 className="text-2xl font-bold text-navy">{videos?.titulo || "Conoce a nuestros especialistas"}</h3>
            <Link href="/doctor-catalog" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
              Ver directorio <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="-mx-4 mt-6">
            <VideoCarousel videos={listaVideos} />
          </div>
        </div>
      )}
    </section>
  );
}
