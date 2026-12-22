import Image from "next/image";
import Link from "next/link";
import { CalendarCheck, Check, Clock, Languages, MapPin, Star } from "lucide-react";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { horarioDoctor, sinBarras } from "@/lib/doctor-perfil";
import { formatPrice } from "@/lib/format-price";
import { clean } from "@/lib/utils";
import type { DoctorPerfilType } from "@/types/doctor";
import BotonCita, { type DatosCita } from "./boton-cita";
import { BOTON_LIMA } from "./estilos";

/** "**Plan por escrito** en 30 min" → la parte entre ** en negritas. */
const conNegritas = (texto: string) =>
  texto.split("**").map((parte, i) => (i % 2 ? <strong key={i}>{parte}</strong> : parte));

/** Lo que el paciente necesita para decidir la cita: precio, horario, lugar e idiomas. */
export default function DoctorConsulta({ doctor, cita }: { doctor: DoctorPerfilType; cita: DatosCita }) {
  const { landing } = doctor;
  const precio = Number(doctor.priceCon) || 0;
  const horario = horarioDoctor(doctor);
  const beneficios = (landing?.beneficiosPortada ?? []).map((b) => clean(b.text)).filter((t): t is string => !!t);
  const lugar =
    [clean(landing?.consultorio), clean(landing?.hospital?.hospitalName), clean(landing?.hospital?.direccion)]
      .filter(Boolean)
      .join(" · ") || sinBarras(doctor.location);
  const idiomas = sinBarras(doctor.languagesSpoken);
  const calificacion = Number(landing?.googleCalificacion) || 0;

  // Una ficha casi vacía dejaría una tarjeta con solo el botón, que ya está en el encabezado.
  if (!precio && !horario && !lugar && !idiomas && !doctor.mainImage?.url) return null;

  return (
    <section aria-label="Consulta" className="px-4 pt-6 sm:px-0">
      <div className="relative overflow-hidden rounded-[2rem] text-white" style={FONDO_RED}>
        <div className={doctor.mainImage?.url ? "grid md:grid-cols-[1.25fr_0.75fr]" : ""}>
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              {precio > 0 && (
                <div>
                  <p className="text-sm font-medium text-blue-100">Consulta</p>
                  <p className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                    {formatPrice(precio, 0)} <span className="text-base font-semibold">MXN</span>
                  </p>
                </div>
              )}
              {calificacion > 0 && (
                <p className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold">
                  <Star className="h-4 w-4 fill-[#c8f031] stroke-[#c8f031]" aria-hidden />
                  {calificacion.toFixed(1)} en Google
                  {landing?.googleOpiniones ? ` · ${landing.googleOpiniones} opiniones` : ""}
                </p>
              )}
            </div>

            {beneficios.length > 0 && (
              <ul className="mt-5 space-y-2">
                {beneficios.map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-[#c8f031]" aria-hidden />
                    <span>{conNegritas(t)}</span>
                  </li>
                ))}
              </ul>
            )}

            <dl className="mt-5 space-y-3 text-[15px]">
              {horario && (
                <div className="flex items-start gap-3">
                  <dt>
                    <Clock className="mt-0.5 h-5 w-5 text-[#c8f031]" aria-hidden />
                    <span className="sr-only">Horario</span>
                  </dt>
                  <dd>
                    {horario.dias && <span className="block font-semibold">{horario.dias}</span>}
                    {horario.horas}
                  </dd>
                </div>
              )}
              {lugar && (
                <div className="flex items-start gap-3">
                  <dt>
                    <MapPin className="mt-0.5 h-5 w-5 text-[#c8f031]" aria-hidden />
                    <span className="sr-only">Ubicación</span>
                  </dt>
                  <dd>
                    {lugar}
                    {clean(landing?.mapsUrl) && (
                      <a
                        href={landing!.mapsUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block font-semibold text-[#c8f031] hover:underline"
                      >
                        Cómo llegar
                      </a>
                    )}
                  </dd>
                </div>
              )}
              {idiomas && (
                <div className="flex items-start gap-3">
                  <dt>
                    <Languages className="mt-0.5 h-5 w-5 text-[#c8f031]" aria-hidden />
                    <span className="sr-only">Idiomas</span>
                  </dt>
                  <dd>{idiomas}</dd>
                </div>
              )}
            </dl>

            <BotonCita cita={cita} className={`mt-6 w-full sm:w-auto ${BOTON_LIMA}`}>
              <CalendarCheck aria-hidden /> Solicitar cita
            </BotonCita>
            {doctor.clinic?.slug && (
              <Link
                href={`/clinics/${encodeURIComponent(doctor.clinic.slug)}`}
                className="mt-4 block text-sm font-semibold text-white underline-offset-4 hover:underline sm:ml-5 sm:mt-0 sm:inline-block"
              >
                Ver su clínica
              </Link>
            )}
          </div>

          {doctor.mainImage?.url && (
            <div className="relative order-first aspect-[16/11] md:order-none md:aspect-auto">
              <Image
                src={doctor.mainImage.url}
                alt={`${doctor.doctorName.trim()} en consulta`}
                fill
                sizes="(min-width: 768px) 380px, 100vw"
                className="object-cover object-[64%_30%]"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
