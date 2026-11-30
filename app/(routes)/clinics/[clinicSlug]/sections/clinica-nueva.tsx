import type { ClinicaNuevaType } from "@/types/clinic";
import { getSiteConfig } from "@/lib/strapi/pages";
import { enlaceTelefono, enlaceWhatsapp, equipoDe, plantilla, whatsappDe } from "@/lib/clinic-catalog";
import ClinicSection from "@/components/features/clinics/clinic-section";
import ClinicTeam from "@/components/features/clinics/clinic-team";
import ClinicFaq from "@/components/features/clinics/clinic-faq";
import ClinicLegal from "@/components/features/clinics/clinic-legal";
import es from "@/locals/es.json";
import ClinicBreadcrumb from "../components/clinic-breadcrumb";
import Hero from "./hero";
import Catalogo from "./catalogo";
import Urgencias from "./urgencias";
import Ayuda from "./ayuda";

const t = es.clinicaNueva.catalogo;

/**
 * Catálogo de la clínica (diseño nuevo, clínicas con `disenoNuevo`). Cada
 * sección se oculta sola si su contenido no está capturado en Strapi.
 */
export default async function ClinicaNueva({ clinica }: { clinica: ClinicaNuevaType }) {
  const site = await getSiteConfig();
  const numero = whatsappDe(clinica, site.whatsappNumber);
  const mensaje = clinica.mensajeWhatsapp || plantilla(t.mensajeWhatsapp, { clinica: clinica.title });
  const equipo = equipoDe(clinica.service_rates ?? [], clinica.doctorPage);
  const preguntas = clinica.faq_group?.faq ?? [];

  return (
    <div className="bg-[#F3F6FD]">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 md:px-8 md:pt-6">
        <ClinicBreadcrumb
          clinicTitle={clinica.title.trim()}
          texts={es.clinics.breadcrumb}
          className="max-w-none px-0 pt-0 sm:pt-4 pb-3 md:pb-4"
        />
        <Hero clinica={clinica} textos={t} whatsapp={enlaceWhatsapp(numero, mensaje)} />
        <Catalogo clinica={clinica} textos={t} />
        <Urgencias
          clinica={clinica}
          textos={t}
          whatsapp={enlaceWhatsapp(numero, clinica.urgencia?.mensajeWhatsapp || mensaje)}
          telefono={enlaceTelefono(clinica.contactPhone, numero)}
        />
        <Ayuda clinica={clinica} titulo={t.ayuda} />
        {equipo.length > 0 && (
          <ClinicSection titulo={t.equipo}>
            <ClinicTeam doctores={equipo} nota={clinica.textoEquipo} />
          </ClinicSection>
        )}
        {preguntas.length > 0 && (
          <ClinicSection titulo={t.faq}>
            <ClinicFaq preguntas={preguntas} />
          </ClinicSection>
        )}
        <ClinicLegal textos={[clinica.avisoLegal]} privacidad={t.avisoPrivacidad} />
      </div>
    </div>
  );
}
