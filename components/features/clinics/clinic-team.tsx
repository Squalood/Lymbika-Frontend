import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import type { DoctorEquipoType } from "@/types/clinic";
import { imgUrl } from "@/lib/media";

const iniciales = (nombre: string) =>
  nombre
    .replace(/^(dra?\.?|dr\.?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

/** "Quién te atiende" / "Quién lo realiza": tarjeta por doctor con enlace a su perfil. */
export default function ClinicTeam({
  doctores,
  nota,
}: {
  doctores: DoctorEquipoType[];
  nota?: string | null;
}) {
  if (doctores.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {doctores.map((d) => {
          const calificacion = Number(d.review);
          // El retrato (image) es la cara; mainImage suele ser una portada.
          const foto = d.image?.[0]?.url || d.mainImage?.url;
          return (
            <Link
              key={d.slug}
              href={`/doctor/${d.slug}`}
              className="flex items-center gap-3 rounded-3xl border bg-white p-4 shadow-sm transition-colors hover:border-primary/40"
            >
              <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary/15 to-primary/5 font-bold text-primary">
                {foto ? (
                  <Image src={imgUrl(foto)} alt={d.doctorName} fill sizes="56px" className="object-cover" />
                ) : (
                  iniciales(d.doctorName)
                )}
              </span>
              <span className="flex min-w-0 flex-col leading-snug">
                <b className="text-[15px] font-bold text-navy">{d.doctorName.trim()}</b>
                {d.credentials && <small className="text-sm text-muted-foreground">{d.credentials}</small>}
                {calificacion > 0 && (
                  <small className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-medium">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                    {calificacion.toFixed(1)}
                  </small>
                )}
              </span>
            </Link>
          );
        })}
      </div>
      {nota && <p className="text-sm text-muted-foreground">{nota}</p>}
    </div>
  );
}
