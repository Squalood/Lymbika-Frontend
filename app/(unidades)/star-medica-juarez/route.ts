import { paginaUnidad } from "@/lib/unidades/pagina";

// Subsitio de la unidad (diseño propio, fuera del layout de Next). El catálogo de cirugías
// se relee de Strapi cada hora, igual que el resto de las lecturas del sitio.
export const revalidate = 3600;

export function GET() {
  return paginaUnidad("star-medica");
}
