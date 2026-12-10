import { CONSULTA_CIRUGIAS_DESTACADAS, parseCirugiasDestacadas } from "@/lib/featured-surgeries";
import { strapiGet } from "./client";

/**
 * Cirugías destacadas desde el servidor: las mismas, con el mismo precio, que el menú de la
 * home de lymbika.com (tarifa más barata de cada servicio con landing). Si Strapi falla, [].
 */
export async function getCirugiasDestacadas() {
  return parseCirugiasDestacadas(await strapiGet(CONSULTA_CIRUGIAS_DESTACADAS, "cirugias-destacadas"));
}

/**
 * Las mismas tarjetas para servicios elegidos por slug aunque no sean destacados (nodos de
 * farmacia: `preciosCirugia.primero`). Misma consulta sin el filtro de destacado.
 */
export async function getCirugiasPorSlug(slugs: string[]) {
  if (!slugs.length) return [];
  const filtro = slugs.map((s, i) => `filters[medical_service][slug][$in][${i}]=${encodeURIComponent(s)}&`).join("");
  const consulta = CONSULTA_CIRUGIAS_DESTACADAS.replace("filters[destacado][$eq]=true&", filtro);
  return parseCirugiasDestacadas(await strapiGet(consulta, "cirugias-por-slug"));
}
