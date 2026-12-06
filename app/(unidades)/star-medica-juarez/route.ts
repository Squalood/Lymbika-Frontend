import { paginaUnidad } from "@/lib/unidades/pagina";

// Subsitio de la unidad (diseño propio, fuera del layout de Next). El catálogo de cirugías
// se relee de Strapi cada hora. Lee el host para indexar solo en lymbika.com (no en previews).
export const revalidate = 3600;

export function GET(request: Request) {
  return paginaUnidad("star-medica", request);
}
