import Image from "next/image";
import Link from "next/link";
import { Building2, MoveRight, Star } from "lucide-react";
import { MedicalServiceType } from "@/types/medical-service";
import { imgUrl } from "@/lib/media";

const NIVEL: Record<string, string> = { economico: "$", estandar: "$$", premium: "$$$" };

/**
 * Hospitales donde se hace, como tarjetas de la compra: foto, nombre, calificación, nivel de
 * precio y «Cotizar aquí». Antes usaba la tarjeta genérica de hospitales, que en celular salía
 * como un recuadro blanco vacío con «Ver más»; esa tarjeta (compartida) no se toca.
 */
export default function Hospitals({ service }: { service: MedicalServiceType }) {
  const hospitals = service.hospitals ?? [];
  if (hospitals.length === 0) return null;

  return (
    <section id="hospitales" className="mx-auto w-full max-w-6xl space-y-6 px-4 py-4 md:px-8">
      <div className="space-y-3 text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-primary">
          {hospitals.length === 1 ? "Tu hospital" : "Nuestros hospitales"}
        </span>
        <h2 className="text-2xl font-bold leading-snug text-foreground md:text-3xl">
          {hospitals.length === 1 ? "Dónde se realiza" : "Dónde puedes realizarlo"}
        </h2>
      </div>

      <ul className={`mx-auto grid gap-4 ${hospitals.length === 1 ? "max-w-sm" : hospitals.length === 2 ? "max-w-3xl sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
        {hospitals.map((h) => {
          const calificacion = [h.infraestructura, h.servicio, h.review].filter((v) => typeof v === "number" && v > 0);
          const promedio = calificacion.length ? calificacion.reduce((a, b) => a + b, 0) / calificacion.length : null;
          return (
            <li key={h.id} className="overflow-hidden rounded-3xl border bg-white shadow-sm">
              <div className="relative aspect-[3/2] bg-primary/10">
                {h.imagen?.url ? (
                  <Image src={imgUrl(h.imagen.url)} alt={h.hospitalName} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
                ) : (
                  <Building2 className="absolute inset-0 m-auto h-10 w-10 text-primary" aria-hidden />
                )}
              </div>
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold text-navy">{h.hospitalName}</h3>
                  {NIVEL[h.precio] && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-navy">{NIVEL[h.precio]}</span>}
                </div>
                {promedio != null && (
                  <p className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Star className="h-4 w-4 fill-yellow-400 stroke-yellow-400" aria-hidden /> {promedio.toFixed(1)}
                  </p>
                )}
                {/* Cotizar la cirugía en este hospital, sin salir de Lymbika. */}
                <Link
                  href={`/case/start?servicio=${encodeURIComponent(service.slug)}&hospital=${encodeURIComponent(h.hospitalName)}`}
                  className="flex min-h-12 items-center justify-center gap-1 rounded-full bg-[#c8f031] px-4 font-bold text-navy hover:brightness-95"
                >
                  Cotizar aquí <MoveRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
