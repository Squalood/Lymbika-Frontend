import { DoctorPerfilType, DoctorType } from "@/types/doctor";
import { ReviewType } from "@/types/review";
import { strapiGet, strapiLista, strapiPrimero } from "./client";

// Sin caché: reseñas y datos del doctor deben verse en cuanto se publican.

export function getDoctorBySlug(slug: string) {
  return strapiPrimero<DoctorType>(
    `doctors?filters[slug][$eq]=${encodeURIComponent(slug)}&populate=*`,
    "doctor",
    { revalidate: false }
  );
}

/**
 * `populate=*` solo llena el primer nivel y el perfil necesita componentes dentro de componentes
 * (casos → incluye, historias → cuadros) y la especialidad del servicio de cada tarifa.
 */
const CAMPOS_PERFIL = [
  ...["image", "bannerImage", "mainImage", "gallery", "services", "videos"].map((c) => `populate[${c}]=true`),
  "populate[landingCasos][populate][incluye]=true",
  "populate[clinic][fields][0]=title",
  "populate[clinic][fields][1]=slug",
  ...["credenciales", "beneficiosPortada", "beneficios"].map((c) => `populate[landing][populate][${c}]=true`),
  ...["hospitalName", "slug", "direccion"].map((c, i) => `populate[landing][populate][hospital][fields][${i}]=${c}`),
  "populate[landingHistorias][populate][miniatura][fields][0]=url",
  "populate[landingHistorias][populate][cuadros][populate][archivo][fields][0]=url",
  "populate[landingHistorias][populate][cuadros][populate][archivo][fields][1]=mime",
  "populate[landingFaq][populate][faq]=true",
  ...["name", "slug", "type", "description"].map(
    (c, i) => `populate[service_rates][populate][medical_service][fields][${i}]=${c}`
  ),
  "populate[service_rates][populate][medical_service][populate][image][fields][0]=url",
  "populate[service_rates][populate][medical_service][populate][specialty][fields][0]=slug",
].join("&");

/** Doctor con todo lo de su perfil público: landing, casos, historias, preguntas y tarifas. */
export function getPerfilDoctor(slug: string) {
  return strapiPrimero<DoctorPerfilType>(
    `doctors?filters[slug][$eq]=${encodeURIComponent(slug)}&${CAMPOS_PERFIL}`,
    "doctor-perfil",
    { revalidate: false }
  );
}

export function getDoctorReviews(doctorSlug: string) {
  return strapiLista<ReviewType>(
    `reviews?filters[doctor][slug][$eq]=${encodeURIComponent(doctorSlug)}&populate=*`,
    "doctor-reviews",
    { revalidate: false }
  );
}

/** Un bloque de consulta; `dia`: 0 = domingo … 6 = sábado, horas "HH:MM". */
export type BloqueHorario = { dia: number; inicio: string; fin: string };

/**
 * "Agenda de citas" del doctor en Strapi, o null si no recibe citas en línea. Las horas libres las
 * pide el navegador al abrir el agendador; aquí basta con 5 min de caché.
 */
export async function getAgendaDoctor(slug: string): Promise<{ enPerfil: boolean; duracion: number; horario: BloqueHorario[] } | null> {
  const res = (await strapiGet<unknown>(`citas/disponibilidad?doctor=${encodeURIComponent(slug)}&dias=1`, "agenda del doctor", {
    revalidate: 300,
  })) as { enLinea?: boolean; enPerfil?: boolean; duracion?: number; horario?: BloqueHorario[] } | null;
  if (res?.enLinea !== true) return null;
  return { enPerfil: res.enPerfil !== false, duracion: res.duracion ?? 30, horario: res.horario ?? [] };
}

/** ¿Su perfil abre el agendador? Hay doctores que solo reciben citas desde la página de su farmacia. */
export const tieneAgendaEnLinea = async (slug: string): Promise<boolean> => (await getAgendaDoctor(slug))?.enPerfil === true;
