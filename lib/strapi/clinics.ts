import { ClinicType, ClinicaNuevaType } from "@/types/clinic";
import { ServiceRateType } from "@/types/medical-service";
import { CAMPOS_CLINICA } from "@/lib/clinic-fields";
import { strapiLista, strapiPrimero } from "./client";
import { getFaqGroup } from "./pages";

export function getClinics() {
  return strapiLista<ClinicType>(`clinics?${CAMPOS_CLINICA}&pagination[pageSize]=100`, "clinics");
}

/**
 * Ficha de clínica del diseño anterior (respaldo de las clínicas sin
 * `disenoNuevo`). Se arma con tres consultas a la misma clínica: el doctor y
 * las tarifas llevan populates profundos que no conviene mezclar con el
 * populate=* de la ficha.
 */
export async function getClinicData(slug: string) {
  const s = encodeURIComponent(slug);
  const [clinic, doctorClinic, servicesClinic] = await Promise.all([
    strapiPrimero<ClinicType>(`clinics?filters[slug][$eq]=${s}&populate=*`, "clinic"),
    strapiPrimero<ClinicType>(
      `clinics?filters[slug][$eq]=${s}&populate[doctor][populate]=*`,
      "clinic-doctor"
    ),
    strapiPrimero<{ service_rates: ServiceRateType[] }>(
      `clinics?filters[slug][$eq]=${s}&populate[service_rates][populate][medical_service][populate][image]=true&populate[service_rates][populate][medical_service][populate][specialty]=true&populate[service_rates][populate][doctor]=true`,
      "clinic-services"
    ),
  ]);

  return { clinic, doctorClinic, servicesClinic };
}

/** Campos del doctor para "Quién te atiende" (DoctorEquipoType), bajo `base`. */
export const camposDoctorEquipo = (base: string) =>
  [
    `${base}[fields][0]=doctorName`,
    `${base}[fields][1]=slug`,
    `${base}[fields][2]=credentials`,
    `${base}[fields][3]=review`,
    `${base}[populate][image][fields][0]=url`,
    `${base}[populate][mainImage][fields][0]=url`,
  ].join("&");

const MS = "populate[service_rates][populate][medical_service]";

/**
 * El catálogo de la clínica en una sola consulta con populate explícito (Next
 * deduplica la petición entre generateMetadata y la página). De cada servicio
 * solo trae lo necesario para la tarjeta y su enlace a /specialty; el
 * contenido del procedimiento lo pide getProcedimiento().
 */
const QUERY_CLINICA_NUEVA = [
  "fields[0]=title",
  "fields[1]=slug",
  "fields[2]=disenoNuevo",
  "fields[3]=heroEyebrow",
  "fields[4]=heroTitle",
  "fields[5]=heroSubtitle",
  "fields[6]=contactPhone",
  "fields[7]=contactWhatsappLink",
  "fields[8]=mensajeWhatsapp",
  "fields[9]=textoEquipo",
  "fields[10]=avisoLegal",
  "populate[heroImage][fields][0]=url",
  "populate[heroImageMobile][fields][0]=url",
  "populate[heroPills]=true",
  "populate[features]=true",
  "populate[urgencia][populate][imagen][fields][0]=url",
  "populate[hospitals][fields][0]=hospitalName",
  "populate[faq_group][populate][faq]=true",
  camposDoctorEquipo("populate[doctorPage]"),
  "populate[service_rates][populate][items]=true",
  "populate[service_rates][populate][noIncluye]=true",
  camposDoctorEquipo("populate[service_rates][populate][doctor]"),
  `${MS}[fields][0]=name`,
  `${MS}[fields][1]=slug`,
  `${MS}[fields][2]=type`,
  `${MS}[populate][specialty][fields][0]=slug`,
].join("&");

/**
 * Clínica con el diseño nuevo, o null si no existe, si no tiene `disenoNuevo`
 * o si Strapi aún no tiene los campos nuevos (la consulta da 400 y la página
 * cae al diseño anterior).
 *
 * FAQ de la clínica: la relación `faq_group`; si está vacía, el grupo con slug
 * `faq-<slug de la clínica>` (así se creó `faq-clinica-renal`).
 */
export async function getClinicaNueva(slug: string): Promise<ClinicaNuevaType | null> {
  const clinica = await strapiPrimero<ClinicaNuevaType>(
    `clinics?filters[slug][$eq]=${encodeURIComponent(slug)}&${QUERY_CLINICA_NUEVA}`,
    "clinica-nueva"
  );
  if (!clinica?.disenoNuevo) return null;

  if (!clinica.faq_group?.faq?.length) {
    clinica.faq_group = await getFaqGroup(`faq-${clinica.slug}`);
  }
  return clinica;
}
