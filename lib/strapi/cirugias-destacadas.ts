import { CONSULTA_CIRUGIAS_DESTACADAS, parseCirugiasDestacadas } from "@/lib/featured-surgeries";
import { strapiGet } from "./client";

/**
 * Cirugías destacadas desde el servidor: las mismas, con el mismo precio, que el menú de la
 * home de lymbika.com (tarifa más barata de cada servicio con landing). Si Strapi falla, [].
 */
export async function getCirugiasDestacadas() {
  return parseCirugiasDestacadas(await strapiGet(CONSULTA_CIRUGIAS_DESTACADAS, "cirugias-destacadas"));
}
