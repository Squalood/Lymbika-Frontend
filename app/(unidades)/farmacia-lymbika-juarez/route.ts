import { paginaFarmacia } from "@/lib/unidades/pagina-farmacia";

// Farmacia Lymbika (Ciudad Juárez), mismo diseño que R+C Farma. Configuración en
// lib/unidades/farmacias.ts; noindex mientras `indexar` siga apagado.
export const revalidate = 3600;

export function GET(request: Request) {
  return paginaFarmacia("farmacia-lymbika-juarez", request);
}
