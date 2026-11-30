import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Hero from "./components/hero";
import ServiceSection from "./components/service-section";
import Services from "./components/services";
import WhyUs from "./components/why-us";
import Doctor from "./components/doctor";
import Testimonials from "./components/testimonials";
import Contact from "./components/contact";
import ClinicGallery from "./components/clinic-gallery";
import VideoSection from "./components/video-section";
import ClinicBreadcrumb from "./components/clinic-breadcrumb";
import FloatingCta from "./components/floating-cta";
import ClinicaNueva from "./sections/clinica-nueva";
import { getClinicaNueva, getClinicData } from "@/lib/strapi/clinics";
import { imgUrl } from "@/lib/media";
import es from "@/locals/es.json";

// Dos diseños mientras se migran las clínicas: las que tienen `disenoNuevo` en
// Strapi usan el catálogo de paquetes (sections/); el resto, el diseño
// anterior (components/), que queda como respaldo.

const colorThemes: Record<string, { primary: string; primaryForeground: string; darkBg: string }> = {
  navy: { primary: "222 60% 12%", primaryForeground: "210 40% 98%", darkBg: "#0b1630" },
  pink: { primary: "330 81% 60%", primaryForeground: "210 40% 98%", darkBg: "#bd195e" },
  green: { primary: "142 71% 45%", primaryForeground: "210 40% 98%", darkBg: "#15803d" },
  red: { primary: "0 84% 60%", primaryForeground: "210 40% 98%", darkBg: "#b91c1c" },
};

type Props = { params: Promise<{ clinicSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { clinicSlug } = await params;

  const nueva = await getClinicaNueva(clinicSlug);
  if (nueva) {
    const description = nueva.heroSubtitle || undefined;
    return {
      title: `${nueva.title} | Lymbika Healthcare`,
      description,
      alternates: { canonical: `/clinics/${clinicSlug}` },
      openGraph: {
        title: nueva.heroTitle || nueva.title,
        description,
        ...(nueva.heroImage?.url && { images: [imgUrl(nueva.heroImage.url)] }),
      },
    };
  }

  const { clinic } = await getClinicData(clinicSlug);
  if (!clinic) return {};
  return {
    title: `${clinic.title} | Lymbika Healthcare`,
    description: clinic.heroSubtitle,
    alternates: { canonical: `/clinics/${clinicSlug}` },
  };
}

export default async function ClinicPage({ params }: Props) {
  const { clinicSlug } = await params;

  const nueva = await getClinicaNueva(clinicSlug);
  if (nueva) return <ClinicaNueva clinica={nueva} />;

  const { clinic, doctorClinic, servicesClinic } = await getClinicData(clinicSlug);

  if (!clinic) notFound();
  if (!doctorClinic?.doctor) notFound();

  const doctor = doctorClinic.doctor;
  const serviceRates = servicesClinic?.service_rates ?? [];
  const t = clinic.pageTexts ?? es.clinics;

  // Las clinicas con procedimientos muestran ServiceSection; las que no
  // tienen ninguno caen al listado legacy (Services), que solo pinta consultas.
  const hasProcedures = serviceRates.some((s) => s.medical_service?.type === "procedure");

  const theme = clinic.colorPage ? colorThemes[clinic.colorPage] : undefined;
  const themeStyle = theme
    ? ({ "--primary": theme.primary, "--primary-foreground": theme.primaryForeground, "--clinic-dark-bg": theme.darkBg } as React.CSSProperties)
    : undefined;

  return (
    <div className="relative" style={themeStyle}>
      <ClinicBreadcrumb clinicTitle={clinic.title} texts={t.breadcrumb} />
      <Hero data={clinic} serviceCount={serviceRates.length} testimonialCount={clinic.testimonials.length} texts={t.hero} />
      {hasProcedures ? (
        <ServiceSection services={serviceRates} texts={t.services} />
      ) : (
        <Services services={serviceRates} texts={t.services} />
      )}
      <WhyUs features={clinic.features} texts={t.whyUs} />
      <Doctor data={doctor} doctorPageSlug={clinic.doctorPage?.slug} texts={t.doctor} />
      <VideoSection clinic={clinic} texts={t.video} />
      <Testimonials list={clinic.testimonials} texts={t.testimonials} />
      {clinic.gallery && clinic.gallery.length > 0 && (
        <ClinicGallery clinic={clinic} texts={t.gallery} />
      )}
      <Contact data={clinic} texts={t.contact} />
      <FloatingCta
        scheduleLink={clinic.scheduleLink}
        label={t.floatingCta}
      />
    </div>
  );
}
