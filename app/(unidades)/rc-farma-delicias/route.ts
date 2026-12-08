import { paginaFarmacia } from "@/lib/unidades/pagina-farmacia";

// Nodo de farmacia R+C Farma (Delicias). Configuración en lib/unidades/farmacias.ts; productos
// y cirugías se releen de Strapi cada hora. noindex mientras `indexar` siga apagado.
export const revalidate = 3600;

export function GET(request: Request) {
  return paginaFarmacia("rc-farma-delicias", request);
}
