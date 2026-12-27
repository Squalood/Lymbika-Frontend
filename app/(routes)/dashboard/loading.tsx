import { PantallaTransicion } from "@/components/features/marca/pantalla-transicion";

/**
 * Mientras `/dashboard` decide a dónde lleva a cada quien (equipo, médico o cliente), en lugar
 * de la barra y el pie del sitio público con la pantalla anterior se ve la marca actual.
 * Solo aparece al entrar al panel: entre pantallas ya abiertas la navegación conserva la vista.
 */
export default function Cargando() {
  return <PantallaTransicion texto="Preparando tu espacio…" />;
}
