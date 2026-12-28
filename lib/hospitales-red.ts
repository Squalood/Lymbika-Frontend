import { sinAcentos } from "@/lib/case/opciones";

/**
 * Relación única entre hospital y unidad digital (27-dic-2026). Antes vivía solo en el menú y la
 * portada, `/hospitals` y Farmacia Juárez mandaban Star Médica y UME al cotizador o a ningún lado.
 * Llave = slug del hospital en Strapi. Las unidades son route handlers: se enlazan con `<a>`.
 */
const UNIDADES: Record<string, string> = {
  "star-medica": "/star-medica-juarez",
  ume: "/ume-juarez",
};

export type CiudadRed = "juarez" | "delicias";
export const NOMBRE_CIUDAD: Record<CiudadRed, string> = { juarez: "Ciudad Juárez", delicias: "Delicias" };

/** «Hospital Star Médica Ciudad Juárez» y «Star Médica» son el mismo hospital. */
const base = (nombre: string) => sinAcentos(nombre).replace(/^hospital /, "").replace(/ (en )?ciudad juarez$/, "").trim();
const SLUG_POR_NOMBRE: Record<string, string> = { "star medica": "star-medica", ume: "ume" };

/** Ruta de la unidad digital por slug o por nombre; null si el hospital no tiene. */
export function unidadDigital({ slug, nombre }: { slug?: string | null; nombre?: string | null }): string | null {
  return (slug && UNIDADES[slug]) || (nombre && UNIDADES[SLUG_POR_NOMBRE[base(nombre)]]) || null;
}

export const mismoHospital = (a: string, b: string) => base(a) === base(b);

/** Enlace al cotizador con lo que el paciente ya eligió. */
export function rutaCotizar(e: { servicio?: string | null; hospital?: string | null; ciudad?: CiudadRed | null; pago?: "meses" | "seguro" } = {}) {
  const q = new URLSearchParams();
  if (e.servicio) q.set("servicio", e.servicio);
  if (e.hospital) q.set("hospital", e.hospital);
  if (e.ciudad === "delicias") q.set("ciudad", e.ciudad);
  if (e.pago) q.set("pago", e.pago);
  const s = q.toString();
  return `/case/start${s ? `?${s}` : ""}`;
}
