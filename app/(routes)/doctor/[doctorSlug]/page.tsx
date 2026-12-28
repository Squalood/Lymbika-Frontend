import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import ClinicFaq from "@/components/features/clinics/clinic-faq";
import { Separator } from "@/components/ui/separator";
import { casosDoctor, fotosDoctor, historiasDoctor, serviciosDoctor, whatsappDoctor } from "@/lib/doctor-perfil";
import { hospitalDeConceptos } from "@/lib/case/opciones";
import { getPackageItems } from "@/lib/package-items";
import { formatPrice } from "@/lib/format-price";
import { SITE_URL } from "@/lib/seo";
import { getDoctorReviews, getPerfilDoctor, tieneAgendaEnLinea } from "@/lib/strapi/doctors";
import { getSchedulesPage, getSiteConfig } from "@/lib/strapi/pages";
import { clean } from "@/lib/utils";
import type { DoctorPerfilType } from "@/types/doctor";
import type { DatosCita } from "./components/boton-cita";
import CitaAlVolver from "./components/cita-al-volver";
import DoctorAbout from "./components/doctor-about";
import DoctorBarra from "./components/doctor-barra";
import DoctorBeneficios from "./components/doctor-beneficios";
import DoctorCasos from "./components/doctor-casos";
import DoctorCierre from "./components/doctor-cierre";
import DoctorConsulta from "./components/doctor-consulta";
import DoctorGallery from "./components/doctor-gallery";
import DoctorHistorias from "./components/doctor-historias";
import DoctorReviews from "./components/doctor-reviews";
import DoctorServicios from "./components/doctor-servicios";
import DoctorTop from "./components/doctor-top";
import Seccion from "./components/seccion";

type Props = { params: Promise<{ doctorSlug: string }>; searchParams: Promise<{ cita?: string }> };

const especialidades = (d: DoctorPerfilType) =>
  (d.services ?? []).map((s) => clean(s.serviceName)).filter(Boolean).join(", ");

const descripcion = (d: DoctorPerfilType) =>
  clean(d.about) ??
  `${d.doctorName.trim()}${especialidades(d) ? `, ${especialidades(d)}` : ""}. Consulta precio, horario y servicios, y solicita tu cita en Lymbika.`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { doctorSlug } = await params;
  const doctor = await getPerfilDoctor(doctorSlug);
  if (!doctor) return {};
  return {
    title: `${doctor.doctorName.trim()} | Lymbika`,
    description: descripcion(doctor),
    alternates: { canonical: `/doctor/${doctorSlug}` },
  };
}

/** Datos estructurados de médico, solo con lo capturado en Strapi. */
function datosMedico(d: DoctorPerfilType) {
  return {
    "@context": "https://schema.org",
    "@type": "Physician",
    name: d.doctorName.trim(),
    url: `${SITE_URL}/doctor/${d.slug}`,
    description: descripcion(d),
    image: d.image?.[0]?.url,
    priceRange: Number(d.priceCon) > 0 ? formatPrice(Number(d.priceCon), 0) : undefined,
    sameAs: [d.web, d.instagram, d.facebook, d.tiktok].map(clean).filter(Boolean),
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ doctorSlug }, q] = await Promise.all([params, searchParams]);
  const [doctor, reviews, user, schedules, sitio, agenda] = await Promise.all([
    getPerfilDoctor(doctorSlug),
    getDoctorReviews(doctorSlug),
    getUserMeLoader(),
    getSchedulesPage(),
    getSiteConfig(),
    tieneAgendaEnLinea(doctorSlug),
  ]);

  if (!doctor) notFound();

  const cita: DatosCita = {
    slug: doctorSlug,
    nombre: doctor.doctorName.trim(),
    foto: doctor.image?.[0]?.url,
    precio: Number(doctor.priceCon) > 0 ? formatPrice(Number(doctor.priceCon), 0) : undefined,
    mapsUrl: clean(doctor.landing?.mapsUrl),
    whatsapp: whatsappDoctor(doctor.contactButton, sitio.whatsappNumber),
    agenda,
    sesion: user.ok,
    schedulesHref: schedules?.doctors?.some((d) => d.slug === doctorSlug)
      ? `/schedules/${encodeURIComponent(doctorSlug)}`
      : undefined,
  };
  const servicios = serviciosDoctor(doctor).map(servicio => {
    const sedes = (doctor.service_rates ?? [])
      .filter(t => t.medical_service?.id === servicio.id)
      .map(t => hospitalDeConceptos(getPackageItems(t)))
      .filter((nombre): nombre is string => typeof nombre === "string" && !!nombre);
    return { ...servicio, sedes: [...new Set(sedes)] };
  });
  const comentarios = reviews.map((r) => clean(r.comment)).filter((t): t is string => !!t);
  const preguntas = (doctor.landingFaq?.faq ?? []).filter((f) => clean(f.question) && clean(f.answer));

  return (
    <main className="mx-auto max-w-6xl pb-4 sm:px-8 sm:pb-20 lg:px-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datosMedico(doctor)).replace(/</g, "\\u003c") }}
      />
      <DoctorBarra
        nombre={cita.nombre}
        detalle={clean(doctor.landing?.especialidad) ?? (especialidades(doctor) || undefined)}
        foto={cita.foto}
        cita={cita}
      >
        <DoctorTop doctor={doctor} cita={cita} />
      </DoctorBarra>
      <Separator />
      <DoctorServicios servicios={servicios} doctorSlug={doctorSlug} />
      <DoctorConsulta doctor={doctor} cita={cita} />
      <DoctorHistorias historias={historiasDoctor(doctor, comentarios)} cita={cita} />
      <DoctorCasos casos={casosDoctor(doctor)} cita={cita} />
      <DoctorBeneficios beneficios={doctor.landing?.beneficios} />
      <DoctorAbout doctor={doctor} />
      <DoctorGallery nombre={cita.nombre} fotos={fotosDoctor(doctor)} videos={(doctor.videos ?? []).filter((v) => v.videoID)} />
      <DoctorReviews doctor={doctor} reviews={reviews} userData={user?.data} />
      {preguntas.length > 0 && (
        <Seccion id="preguntas" kicker="Preguntas" titulo="Lo que más preguntan">
          <ClinicFaq preguntas={preguntas} />
        </Seccion>
      )}
      <DoctorCierre cita={cita} urgencias={clean(doctor.landing?.textoUrgencias)} />
      {agenda && q.cita === "1" && <CitaAlVolver cita={cita} />}
    </main>
  );
}
