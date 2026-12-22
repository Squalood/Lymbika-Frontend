import { MedicalServiceType } from "@/types/medical-service";
import { FONDO_RED } from "@/components/features/home-v3/contenido";

/** Cifras del procedimiento en el degradado de la marca; cada cifra en una sola línea («30-60» ya no se parte). */
export default function StatsBar({ service }: { service: MedicalServiceType }) {
  const stats = service.landingStat ?? [];
  if (stats.length === 0) return null;

  return (
    <div className="px-5 py-8 text-white sm:py-10" style={FONDO_RED}>
      {/* En celular, con 4 cifras van de 2 en 2 (en una fila la cuarta se salía de la pantalla). */}
      <dl className={`mx-auto grid max-w-5xl gap-y-6 ${stats.length === 4 ? "grid-cols-2 sm:grid-cols-4" : stats.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {stats.map((stat, i) => (
          <div key={i} className="min-w-0 px-2 text-center sm:border-l sm:border-white/20 sm:px-6 sm:first:border-l-0">
            <dt className="sr-only">{stat.label}</dt>
            <dd className={`font-extrabold tracking-tight ${(stat.number?.length ?? 0) > 8 ? "text-lg leading-tight sm:text-xl" : "text-2xl leading-none sm:text-4xl"}`}>{stat.number}</dd>
            <dd className="mt-2 text-xs leading-snug text-blue-100 sm:text-sm">{stat.label}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
