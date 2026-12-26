import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import MedicalServiceDoctors from "./sections/medical-service-doctors";
import { getMedicalServiceBySlug, getProcedimiento } from "@/lib/strapi/medical-services";
import { getSiteConfig } from "@/lib/strapi/pages";
import { paquetesDelProcedimiento, usaPaginaNueva } from "@/lib/clinic-catalog";
import { imgUrl } from "@/lib/media";
import PaginaProcedimiento from "./sections/procedimiento/pagina";
import SedesCirugia from "./sections/sedes-cirugia";
import { tieneSedes } from "./sections/sedes";
import Hero from "./sections/hero";
import StatsBar from "./sections/stats-bar";
import Benefits from "./sections/benefits";
import Package from "./sections/package";
import Financing from "./sections/financing";
import Gallery from "./sections/gallery";
import Doctors from "./sections/doctors";
import Hospitals from "./sections/hospitals";
import Faq from "./sections/faq";
import Cta from "./sections/cta";
import { MedirVistaProcedimiento } from "@/components/features/caso/medir-embudo";
import { getPackageItems } from "@/lib/package-items";

type Props = {
  params: Promise<{ specialtySlug: string; medicalServiceSlug: string }>;
  /** `paquete`: lo manda la tarjeta del catálogo de la clínica (página nueva). */
  searchParams: Promise<{ paquete?: string; medico?: string }>;
};

/*
 * Tres vistas según el servicio, una sola URL por procedimiento:
 * 1. Con has_landing_page → la landing (sections/).
 * 2. Sin landing y ofrecido por una clínica con disenoNuevo → la página de
 *    procedimiento nueva (sections/procedimiento/).
 * 3. Si no → la lista de doctores disponibles (vista anterior).
 */

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { specialtySlug, medicalServiceSlug } = await params;
  const service = await getMedicalServiceBySlug(medicalServiceSlug);
  if (!service) return {};

  const description = service.landingHero?.subtitle || service.description || undefined;
  const image = service.landingHero?.hero_image?.url ?? service.image?.url;
  return {
    title: `${service.name} | Lymbika`,
    description,
    alternates: { canonical: `/specialty/${specialtySlug}/${medicalServiceSlug}` },
    openGraph: {
      title: service.name,
      description,
      ...(image && { images: [imgUrl(image)] }),
    },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { specialtySlug, medicalServiceSlug } = await params;
  const medicalService = await getMedicalServiceBySlug(medicalServiceSlug);

  if (!medicalService) notFound();
  const { medico, paquete } = await searchParams;
  // Por hospital solo si Strapi trae hospitales del servicio (`tieneSedes`); si no, la vista de siempre.
  const cirugia = tieneSedes(medicalService);
  const preferencia = typeof medico === "string" ? medico : undefined;
  const sedes = cirugia ? <SedesCirugia service={medicalService} medico={preferencia} /> : null;

  // Landing: cada sección decide si se muestra según los datos del servicio.
  if (medicalService.has_landing_page) {
    // Precio del paquete más barato (el mismo «desde» del hero), para la medición del embudo.
    const precios = (medicalService.service_rates ?? []).filter((r) => getPackageItems(r).length > 0 && r.price > 0).map((r) => r.price);
    return (
      <div className="min-h-screen bg-background">
        <MedirVistaProcedimiento
          item={{ slug: medicalService.slug, nombre: medicalService.name.trim(), precio: precios.length ? Math.min(...precios) : null }}
        />
        <Hero service={medicalService} conSedes={cirugia} />
        {sedes}
        <StatsBar service={medicalService} />

        {/* ─── VIDEO TESTIMONIAL (desactivado) ──────────────────────── */}
        {/* {video?.videoID && (
          <section className="w-full py-4 px-4 md:px-8 max-w-6xl mx-auto space-y-6">
            <div className="space-y-3 text-center">
              <span className="text-xs font-bold tracking-widest uppercase text-primary">
                {t?.video_label ?? "Testimonios reales"}
              </span>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground leading-snug">
                {video.title ?? "Resultados reales, pacientes reales"}
              </h2>
            </div>
            <div className="rounded-2xl overflow-hidden border aspect-video bg-muted max-w-4xl mx-auto">
              <iframe
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${video.videoID}`}
                title={video.title ?? "Testimonio"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>
        )} */}

        <Benefits service={medicalService} />
        {!cirugia && <Package service={medicalService} />}
        <Financing service={medicalService} />
        <Gallery service={medicalService} />
        {!cirugia && <Doctors service={medicalService} />}
        {!cirugia && <Hospitals service={medicalService} />}
        <Faq service={medicalService} />
        <Cta service={medicalService} />
      </div>
    );
  }

  const procedimiento = await getProcedimiento(medicalServiceSlug);
  const paquetes = procedimiento ? paquetesDelProcedimiento(procedimiento) : [];
  if (procedimiento && usaPaginaNueva(procedimiento, paquetes)) {
    const site = await getSiteConfig();
    return (
      <PaginaProcedimiento
        servicio={procedimiento}
        paquetes={paquetes}
        specialtySlug={specialtySlug}
        paqueteInicial={paquete || (preferencia ? paquetes.find(p => p.doctor?.slug === preferencia)?.id.toString() : undefined)}
        whatsappGlobal={site.whatsappNumber}
      />
    );
  }

  return (
    <div className="max-w-6xl py-4 mx-auto sm:py-16 px-4 sm:px-6">
      <Link
        href={`/specialty/${specialtySlug}`}
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Volver a la especialidad
      </Link>
      {cirugia ? <>
        <h1 className="mt-4 text-3xl font-bold text-navy">{medicalService.name}</h1>
        {sedes}
      </> : <MedicalServiceDoctors />}

    </div>
  );
}
