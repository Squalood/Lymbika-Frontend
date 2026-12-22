import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import ClinicFaq from "@/components/features/clinics/clinic-faq";
import { Separator } from "@/components/ui/separator";
import { accionDeCaso, fotosDoctor, historiasDoctor, serviciosDoctor } from "@/lib/doctor-perfil";
import { formatPrice } from "@/lib/format-price";
import { SITE_URL } from "@/lib/seo";
import { getDoctorReviews, getPerfilDoctor } from "@/lib/strapi/doctors";
import { getSchedulesPage } from "@/lib/strapi/pages";
import { clean } from "@/lib/utils";
import type { DoctorPerfilType } from "@/types/doctor";
import type { DatosCita } from "./components/boton-cita";
import DoctorAbout from "./components/doctor-about";
import DoctorBarra from "./components/doctor-barra";
import DoctorBeneficios from "./components/doctor-beneficios";
import DoctorCasos, { type CasoPerfil } from "./components/doctor-casos";
import DoctorCierre from "./components/doctor-cierre";
import DoctorConsulta from "./components/doctor-consulta";
import DoctorGallery from "./components/doctor-gallery";
import DoctorHistorias from "./components/doctor-historias";
import DoctorReviews from "./components/doctor-reviews";
import DoctorServicios from "./components/doctor-servicios";
import DoctorTop from "./components/doctor-top";
import Seccion from "./components/seccion";

type Props = { params: Promise<{ doctorSlug: string }> };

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

function casosDoctor(d: DoctorPerfilType): CasoPerfil[] {
  const consulta = Number(d.priceCon) > 0 ? formatPrice(Number(d.priceCon), 0) : undefined;
  return (d.landingCasos ?? [])
    .filter((c) => clean(c.chip))
    .map((c) => {
      const principal = accionDeCaso(c.destino, d.service_rates);
      const secundario = accionDeCaso(c.destinoSecundario, d.service_rates);
      const repetido = principal.tipo === "pagina" && secundario.tipo === "pagina" && principal.href === secundario.href;
      return {
        id: c.id,
        chip: c.chip.trim(),
        titulo: clean(c.titulo) ?? c.chip.trim(),
        frase: clean(c.frase)?.replace(/^[“"]+|[”"]+$/g, ""),
        oferta: clean(c.oferta),
        incluye: (c.incluye ?? []).map((i) => clean(i.text)).filter((t): t is string => !!t),
        // Sin precio propio, el de la consulta solo si el caso se resuelve agendando una consulta.
        precio: clean(c.precioTexto) ?? (principal.tipo === "cita" ? consulta : undefined),
        nota: clean(c.nota),
        motivo: clean(c.motivo),
        principal: { texto: clean(c.boton) ?? "Solicitar cita", accion: principal },
        secundario:
          clean(c.botonSecundario) && !repetido ? { texto: c.botonSecundario!.trim(), accion: secundario } : undefined,
      };
    });
}

export default async function Page({ params }: Props) {
  const { doctorSlug } = await params;
  const [doctor, reviews, user, schedules] = await Promise.all([
    getPerfilDoctor(doctorSlug),
    getDoctorReviews(doctorSlug),
    getUserMeLoader(),
    getSchedulesPage(),
  ]);

  if (!doctor) notFound();

  const cita: DatosCita = {
    nombre: doctor.doctorName.trim(),
    contactButton: doctor.contactButton,
    // Si consulta en la sucursal (ligado en schedules-page), "Solicitar cita"
    // lleva a su variante de la landing en lugar del calendario/WhatsApp propio.
    agendaHref: schedules?.doctors?.some((d) => d.slug === doctorSlug)
      ? `/schedules/${encodeURIComponent(doctorSlug)}`
      : undefined,
  };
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
        foto={doctor.image?.[0]?.url}
        cita={cita}
      >
        <DoctorTop doctor={doctor} cita={cita} />
      </DoctorBarra>
      <Separator />
      <DoctorHistorias historias={historiasDoctor(doctor, comentarios)} cita={cita} />
      <DoctorConsulta doctor={doctor} cita={cita} />
      <DoctorCasos casos={casosDoctor(doctor)} cita={cita} />
      <DoctorServicios servicios={serviciosDoctor(doctor)} />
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
    </main>
  );
}
