import { getAuthToken } from "./get-token";
import type { PanelHoy } from "@/types/agente";

/**
 * Panel "Hoy" del asistente: tareas vencidas y de hoy, traspasos por aceptar,
 * último brief y preguntas de seguimiento sin responder (Strapi:
 * GET /api/operacion/hoy con la sesión del usuario). Lo confidencial ya llega
 * filtrado por Strapi según el perfil. Nunca lanza: si falla, null y el panel
 * muestra un aviso en vez de tumbar la página.
 */
export async function cargarPanelHoy(): Promise<PanelHoy | null> {
  const token = await getAuthToken();
  if (!token) return null;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/operacion/hoy`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error("[operacion] /operacion/hoy respondió", res.status);
      return null;
    }
    const json = await res.json();
    return (json?.data ?? null) as PanelHoy | null;
  } catch (e) {
    console.error("[operacion] /operacion/hoy falló", e);
    return null;
  }
}
