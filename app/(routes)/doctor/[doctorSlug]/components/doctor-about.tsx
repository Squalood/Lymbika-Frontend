import { ChevronDown, ExternalLink, Quote } from "lucide-react";
import RichTextRenderer from "@/components/rich-text-renderer";
import { clean } from "@/lib/utils";
import type { DoctorPerfilType } from "@/types/doctor";
import Seccion from "./seccion";

/**
 * Trayectoria, credenciales capturadas y reseña destacada. Aquí no va ninguna certificación fija
 * en código: antes salía "Consejo Mexicano de Especialidades Médicas" en casi todos los perfiles
 * sin un dato que la respaldara.
 */
export default function DoctorAbout({ doctor }: { doctor: DoctorPerfilType }) {
  const { landing } = doctor;
  const about = clean(doctor.about);
  const tieneExperiencia = (doctor.experience?.length ?? 0) > 0;
  const credenciales = (landing?.credenciales ?? []).map((c) => clean(c.text)).filter((t): t is string => !!t);
  const resena = clean(landing?.resenaDestacada)?.replace(/^[“"«]+|[”"»]+$/g, "");
  if (!about && !tieneExperiencia && credenciales.length === 0 && !resena) return null;

  return (
    <Seccion id="sobre" kicker="Trayectoria" titulo={`Conoce a ${clean(landing?.nombreCorto)?.replace(/\.$/, "") ?? doctor.doctorName.trim()}`}>
      <div className={resena ? "grid gap-6 md:grid-cols-[1.3fr_0.7fr]" : ""}>
        <div>
          {about && <p className="whitespace-pre-line leading-relaxed text-navy/85">{about}</p>}
          {credenciales.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {credenciales.map((t) => (
                <li key={t} className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-primary">
                  {t}
                </li>
              ))}
            </ul>
          )}
          {tieneExperiencia && (
            <details className="group mt-5 rounded-3xl border bg-white" open={!about}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-semibold text-navy [&::-webkit-details-marker]:hidden">
                Formación y experiencia
                <ChevronDown className="h-5 w-5 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="px-5 pb-5 text-[15px] text-navy/85">
                <RichTextRenderer content={doctor.experience} />
              </div>
            </details>
          )}
        </div>
        {resena && (
          <figure className="flex flex-col justify-between rounded-3xl bg-navy p-6 text-white">
            <Quote className="h-8 w-8 text-[#c8f031]" aria-hidden />
            <blockquote className="mt-4 text-lg leading-relaxed">“{resena}”</blockquote>
            <figcaption className="mt-5 text-sm text-blue-200">
              {clean(landing?.googleResenasUrl) ? (
                <a
                  href={landing!.googleResenasUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:underline"
                >
                  Ver opiniones en Google <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              ) : (
                "Opinión de paciente"
              )}
            </figcaption>
          </figure>
        )}
      </div>
    </Seccion>
  );
}
